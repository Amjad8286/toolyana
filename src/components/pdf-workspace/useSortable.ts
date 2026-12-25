import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import { placeFor, scrollStep, shiftsFor, type Box, type Layout, type Point } from './sorting';

/** A press that moves less than this is a click. */
const SLACK = 4;
const SETTLE_MS = 140;

interface Drag {
  list: HTMLElement;
  pointer: number;
  from: number;
  to: number;
  /** Where each item was when the drag began, in the page rather than the window. */
  boxes: Box[];
  start: Point;
  at: Point;
  moving: boolean;
  frame: number;
}

/** The part of the window between the sticky header and, on phones, the sticky button. */
function openArea() {
  const header = document.querySelector('header');
  const bar = document.querySelector<HTMLElement>('[data-sticky-actions]');
  return {
    top: header?.getBoundingClientRect().bottom ?? 0,
    bottom: bar?.offsetHeight ? bar.getBoundingClientRect().top : window.innerHeight,
  };
}

const items = (list: HTMLElement) => Array.from(list.children) as HTMLElement[];

/**
 * Dragging the items of a list into another order, with a mouse, a finger or a pen. The items
 * only look moved while one is held: the list itself changes once, when it is let go. Give the
 * list `listRef`, and each item's handle `onPointerDown` and `touch-action: none`.
 */
export function useSortable({
  layout,
  count,
  onMove,
}: {
  layout: Layout;
  /** How many items there are. If that changes during a drag, it is called off. */
  count: number;
  onMove: (from: number, to: number) => void;
}): {
  listRef: RefObject<HTMLUListElement | null>;
  /** The item being dragged, or null. */
  held: number | null;
  onPointerDown: (event: PointerEvent<HTMLElement>, index: number) => void;
} {
  const listRef = useRef<HTMLUListElement>(null);
  const drag = useRef<Drag | null>(null);
  const [held, setHeld] = useState<number | null>(null);

  const place = (d: Drag) => {
    const moved = {
      x: d.at.x + window.scrollX - d.start.x,
      y: d.at.y + window.scrollY - d.start.y,
    };
    if (layout === 'list') moved.x = 0;
    d.to = placeFor(layout, d.boxes, d.from, moved);
    const shifts = shiftsFor(layout, d.boxes, d.from, d.to);
    items(d.list).forEach((el, i) => {
      const { x, y } = i === d.from ? moved : shifts[i]!;
      el.style.transform = x || y ? `translate(${x}px, ${y}px)` : '';
    });
  };

  const follow = () => {
    const d = drag.current;
    if (!d) return;
    if (d.moving) {
      const by = scrollStep(d.at.y, openArea(), {
        top: Math.min(...d.boxes.map((box) => box.y)) - window.scrollY,
        bottom: Math.max(...d.boxes.map((box) => box.y + box.height)) - window.scrollY,
      });
      if (by) window.scrollBy({ top: by, behavior: 'instant' });
      place(d);
    }
    d.frame = requestAnimationFrame(follow);
  };

  /** Puts everything back where the page has it. */
  const release = (d: Drag) => {
    cancelAnimationFrame(d.frame);
    for (const el of items(d.list)) {
      el.style.transform = '';
      el.style.transition = '';
      el.style.zIndex = '';
    }
    if (drag.current === d) drag.current = null;
    setHeld(null);
  };

  const begin = (d: Drag) => {
    d.moving = true;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    d.boxes = items(d.list).map((el) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      return { x: left + window.scrollX, y: top + window.scrollY, width, height };
    });
    items(d.list).forEach((el, i) => {
      if (i === d.from) el.style.zIndex = '20';
      else if (!calm) el.style.transition = 'transform 160ms ease';
    });
    setHeld(d.from);
  };

  const drop = (d: Drag) => {
    cancelAnimationFrame(d.frame);
    const { from, to } = d;
    const el = items(d.list)[from];
    const { x, y } = shiftsFor(layout, d.boxes, from, to)[from]!;
    if (el) {
      el.style.transition = `transform ${SETTLE_MS}ms ease`;
      el.style.transform = `translate(${x}px, ${y}px)`;
    }
    setTimeout(() => {
      if (drag.current !== d) return;
      // The new order and the end of the moves show in the same frame, so nothing jumps.
      if (from !== to) flushSync(() => onMove(from, to));
      release(d);
    }, SETTLE_MS);
  };

  const onEvent = useEffectEvent((event: globalThis.PointerEvent | KeyboardEvent) => {
    const d = drag.current;
    if (!d) return;
    if (event instanceof KeyboardEvent) {
      if (event.key !== 'Escape' || !d.moving) return;
      event.preventDefault();
      return release(d);
    }
    if (event.pointerId !== d.pointer) return;
    if (event.type === 'pointermove') {
      d.at = { x: event.clientX, y: event.clientY };
      const { x, y } = {
        x: d.at.x + window.scrollX - d.start.x,
        y: d.at.y + window.scrollY - d.start.y,
      };
      if (!d.moving && Math.hypot(x, y) > SLACK) begin(d);
    } else if (event.type === 'pointerup' && d.moving) {
      place(d);
      drop(d);
    } else release(d);
  });

  useEffect(() => {
    const types = ['pointermove', 'pointerup', 'pointercancel', 'keydown'] as const;
    for (const type of types) window.addEventListener(type, onEvent);
    return () => {
      for (const type of types) window.removeEventListener(type, onEvent);
    };
  }, []);

  const callOff = useEffectEvent(() => {
    if (drag.current) release(drag.current);
  });
  useEffect(() => callOff, [count]);

  return {
    listRef,
    held,
    onPointerDown(event, index) {
      const list = listRef.current;
      if (!list || drag.current || event.button !== 0 || !event.isPrimary) return;
      // Keeps the moves coming when the mouse leaves the window.
      event.currentTarget.setPointerCapture(event.pointerId);
      const at = { x: event.clientX, y: event.clientY };
      drag.current = {
        list,
        pointer: event.pointerId,
        from: index,
        to: index,
        boxes: [],
        start: { x: at.x + window.scrollX, y: at.y + window.scrollY },
        at,
        moving: false,
        frame: requestAnimationFrame(follow),
      };
    },
  };
}
