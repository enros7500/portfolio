export interface BorderPoint { x: number; y: number }

/** Layout position inside `ancestor`, ignoring transforms such as the entry reveal. */
function layoutOffset(element: HTMLElement, ancestor: HTMLElement): BorderPoint {
  let x = element.offsetLeft, y = element.offsetTop;
  let parent = element.offsetParent as HTMLElement | null;
  while (parent && parent !== ancestor) {
    x += parent.offsetLeft + parent.clientLeft;
    y += parent.offsetTop + parent.clientTop;
    parent = parent.offsetParent as HTMLElement | null;
  }
  return { x, y };
}

/** Resolve the lengths computed styles give us: `12px`, `100%`, `calc(100% - 12px)`. */
function resolve(value: string, size: number): number {
  let total = 0;
  for (const [, sign, amount, unit] of value.replace(/\s+/g, '').matchAll(/([+-]?)([\d.]+)(px|%)/g)) {
    total += (sign === '-' ? -1 : 1) * (unit === '%' ? Number(amount) / 100 * size : Number(amount));
  }
  return total;
}

/** The frame's clip-path as points, or its plain rectangle when there is no polygon. */
function outline(element: HTMLElement, width: number, height: number): BorderPoint[] {
  const polygon = /^polygon\((.+)\)$/.exec(getComputedStyle(element).clipPath)?.[1];
  if (!polygon) return [{x:0,y:0},{x:width,y:0},{x:width,y:height},{x:0,y:height}];
  return polygon.replace(/^(nonzero|evenodd),\s*/, '').split(',').map(pair => {
    const [x, y] = pair.trim().match(/calc\([^)]*\)|\S+/g)!;
    return { x: resolve(x, width), y: resolve(y, height) };
  });
}

/**
 * A card's visible left side, top to bottom: the end of its top edge, any cut
 * corner, then the full left edge.
 */
export function cardLeftBorder(card: HTMLElement, ancestor: HTMLElement): BorderPoint[] {
  const frame = card.querySelector<HTMLElement>('.hud-frame') ?? card;
  const origin = layoutOffset(frame, ancestor);
  // Ride the middle of the one-pixel stroke rather than its outer side.
  const width = frame.offsetWidth - 1, height = frame.offsetHeight - 1;
  return outline(frame, width, height)
    .filter(point => point.x < width / 2)
    .map(point => ({ x: origin.x + .5 + point.x, y: origin.y + .5 + point.y }))
    .sort((a, b) => a.y - b.y || b.x - a.x);
}
