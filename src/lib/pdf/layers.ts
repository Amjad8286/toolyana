import {
  PDFArray,
  PDFDict,
  PDFName,
  PDFRef,
  type PDFContext,
  type PDFObject,
} from '@cantoo/pdf-lib';
import { arrayAt, at, dictAt, nameAt } from './objects';
import type { OpenPdf } from './open';

/** The references in a list, and in the lists inside it, in order. */
function* refsIn(list: PDFArray | undefined): Generator<PDFRef> {
  const waiting: PDFObject[] = list ? list.asArray().reverse() : [];
  while (waiting.length > 0) {
    const value = waiting.pop();
    if (value instanceof PDFRef) yield value;
    else if (value instanceof PDFArray) waiting.push(...value.asArray().reverse());
  }
}

/**
 * The layers that came along with the pages, shown or hidden as the author left them. Without
 * this list readers show every layer, including the ones that were switched off.
 */
export class Layers {
  private readonly all: PDFRef[] = [];
  private readonly hidden: PDFRef[] = [];
  /** What the reader's list of layers shows, in order. */
  private readonly listed: PDFRef[] = [];
  /** Layers meant only for the screen, or only for print. */
  private readonly automatic: { Event: PDFName; Category: PDFName[]; OCGs: PDFRef[] }[] = [];

  /** `copies` says which of the file's objects came along, and as what. */
  add({ catalog }: OpenPdf, copies: ReadonlyMap<PDFRef, PDFRef>) {
    const properties = dictAt(catalog, 'OCProperties');
    const settings = properties && dictAt(properties, 'D');
    if (!settings) return;
    const copied = (list: PDFArray | undefined) =>
      [...refsIn(list)].flatMap((ref) => copies.get(ref) ?? []);

    const groups = copied(arrayAt(properties, 'OCGs'));
    const on = new Set(copied(arrayAt(settings, 'ON')));
    const off = new Set(copied(arrayAt(settings, 'OFF')));
    const startsHidden = nameAt(settings, 'BaseState') === 'OFF';
    this.all.push(...groups);
    this.hidden.push(...groups.filter((g) => off.has(g) || (startsHidden && !on.has(g))));
    this.listed.push(...copied(arrayAt(settings, 'Order')));

    const rules = arrayAt(settings, 'AS');
    for (let i = 0; rules && i < rules.size(); i++) {
      const rule = rules.lookup(i);
      if (!(rule instanceof PDFDict)) continue;
      const Event = at(rule, 'Event');
      const Category = (arrayAt(rule, 'Category')?.asArray() ?? []).filter(
        (value) => value instanceof PDFName,
      );
      const OCGs = copied(arrayAt(rule, 'OCGs'));
      if (Event instanceof PDFName && OCGs.length > 0)
        this.automatic.push({ Event, Category, OCGs });
    }
  }

  finish(to: PDFContext): PDFDict | undefined {
    if (this.all.length === 0) return undefined;
    return to.obj({
      OCGs: this.all,
      D: { Order: this.listed, OFF: this.hidden, AS: this.automatic },
    });
  }
}
