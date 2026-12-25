/** Where things go while one of them is dragged to another place. Pure geometry, in pixels. */

export interface Point {
  x: number;
  y: number;
}

export interface Box extends Point {
  width: number;
  height: number;
}

/** "list": one under the other, of any height. "grid": in rows, of one size. */
export type Layout = 'list' | 'grid';

const middle = (box: Box): Point => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

/** The place (from 0) an item would take if it were let go `moved` away from its own. */
export function placeFor(
  layout: Layout,
  boxes: readonly Box[],
  from: number,
  moved: Point,
): number {
  const start = middle(boxes[from]!);
  const held = { x: start.x + moved.x, y: start.y + moved.y };
  if (layout === 'list') {
    let to = from;
    while (to < boxes.length - 1 && held.y > middle(boxes[to + 1]!).y) to++;
    while (to > 0 && to <= from && held.y < middle(boxes[to - 1]!).y) to--;
    return to;
  }
  const distances = boxes.map((box) => {
    const { x, y } = middle(box);
    return (x - held.x) ** 2 + (y - held.y) ** 2;
  });
  return distances.indexOf(Math.min(...distances));
}

/** How close to the edge of the open area dragging scrolls the page, and how fast at most. */
const EDGE = 90;
const SPEED = 14;
/** Left beside the list when it has scrolled to its end. */
const ROOM = 16;

interface Span {
  top: number;
  bottom: number;
}

/**
 * How far the page scrolls, for each frame that something is held at `y`. `open` is the part of
 * the window that nothing covers. It stops where the list ends. All of it counts from the top of
 * the window.
 */
export function scrollStep(y: number, open: Span, list: Span): number {
  const speed = (depth: number) => Math.min(1, depth / EDGE) * SPEED;
  const below = y - (open.bottom - EDGE);
  const above = open.top + EDGE - y;
  if (below > 0) return Math.max(0, Math.min(speed(below), list.bottom + ROOM - open.bottom));
  if (above > 0) return Math.min(0, -Math.min(speed(above), open.top + ROOM - list.top));
  return 0;
}

/** How far each item moves to show the order with `from` at place `to`. */
export function shiftsFor(
  layout: Layout,
  boxes: readonly Box[],
  from: number,
  to: number,
): Point[] {
  const order = boxes.map((_, i) => i).filter((i) => i !== from);
  order.splice(to, 0, from);
  const shifts: Point[] = [];
  const gap = boxes.length > 1 ? boxes[1]!.y - boxes[0]!.y - boxes[0]!.height : 0;
  let y = boxes[0]?.y ?? 0;
  order.forEach((i, place) => {
    const box = boxes[i]!;
    const target = layout === 'list' ? { x: box.x, y } : boxes[place]!;
    shifts[i] = { x: target.x - box.x, y: target.y - box.y };
    y += box.height + gap;
  });
  return shifts;
}
