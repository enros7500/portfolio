export interface GuidePoint { x: number; y: number; scroll: number }

interface ContactArrival {
  stackTop: number;
  contactTop: number;
  journeyTop: number;
  viewportHeight: number;
  maxScroll: number;
  startX: number;
  edgeX: number;
  targetX: number;
  targetY: number;
  desktopMotion?: boolean;
}

/** Pass Stack in the gutter and finish alongside the email in Contact. */
export function contactArrivalPoints(layout: ContactArrival): GuidePoint[] {
  const { stackTop, contactTop, journeyTop, viewportHeight: height, maxScroll, startX, edgeX, targetX, targetY } = layout;
  const end = Math.min(maxScroll, Math.max(contactTop, targetY - height * .65));
  const entryY = stackTop - 32 - journeyTop;
  const dockY = targetY - journeyTop;
  const standardApproach = height * .27;
  // Give the wide desktop leg more scroll while keeping the turn in view.
  const desktopApproach = Math.min(Math.abs(edgeX - targetX) * .6,
    end - targetY + height * .98, end - stackTop - 1);
  const approach = layout.desktopMotion ? Math.max(standardApproach, desktopApproach) : standardApproach;
  return [
    { x: startX, y: entryY, scroll: stackTop - height * .70 },
    { x: edgeX, y: entryY, scroll: stackTop - height * .51 },
    { x: edgeX, y: stackTop + height / 2 - journeyTop, scroll: stackTop },
    { x: edgeX, y: dockY, scroll: end - approach },
    { x: targetX, y: dockY, scroll: end },
  ];
}

export function dockingProgress(t: number, reduced: boolean, desktop = false): number {
  if (reduced) return t;
  // Zero slope at both endpoints eases the bike out of the turn and into the dock.
  if (desktop) return t ** 3 * (4 - 3 * t);
  const brakeStart = .35;
  // Match the initial pace to the braking curve so there is no speed jump.
  return t <= brakeStart
    ? 2 * t / (1 + brakeStart)
    : 1 - (1 - t) ** 2 / (1 - brakeStart ** 2);
}
