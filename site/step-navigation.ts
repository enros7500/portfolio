/** One deliberate wheel gesture per stop; native touch scrolling remains available. */
export class StepNavigation {
  private frame = 0;
  private releaseTimer = 0;
  private lastWheel = -Infinity;
  private wheelDelta = 0;
  private locked = false;
  private settledY = 0;
  private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)');

  start(): void {
    window.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('scroll', this.holdPosition, { passive: true });
    window.addEventListener('resize', this.cancel);
    window.addEventListener('pointerdown', this.cancel);
    window.addEventListener('touchstart', this.cancel, { passive: true });
    document.addEventListener('click', this.onClick);
    this.reduced.addEventListener('change', this.cancel);
  }

  private stops(): HTMLElement[] {
    return Array.from(document.querySelectorAll<HTMLElement>('.hero, .content-step, #stack, #contact'));
  }

  private top(element: HTMLElement): number {
    return Math.min(element.getBoundingClientRect().top + scrollY,
      document.documentElement.scrollHeight - innerHeight);
  }

  private readonly onWheel = (event: WheelEvent): void => {
    if (document.querySelector('.boot') || event.ctrlKey || event.metaKey || event.shiftKey ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY) || !event.deltaY) return;
    // Do not steal scrolling from a nested, independently scrollable control.
    for (let el = event.target instanceof Element ? event.target : null; el && el !== document.body; el = el.parentElement) {
      if (/(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1) return;
    }
    if (event.cancelable) event.preventDefault();
    const now = performance.now();
    const idle = now - this.lastWheel > 240;
    this.lastWheel = now;
    if (this.locked) { this.releaseAfterIdle(); return; }
    if (idle || Math.sign(event.deltaY) !== Math.sign(this.wheelDelta)) this.wheelDelta = 0;
    this.wheelDelta += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    if (Math.abs(this.wheelDelta) < 48) return;
    this.advance(Math.sign(this.wheelDelta));
    this.wheelDelta = 0;
  };

  private advance(direction: number): void {
    const stops = this.stops();
    if (!stops.length) return;
    let index = 0;
    stops.forEach((stop, i) => { if (this.top(stop) <= scrollY + 3) index = i; });
    const current = stops[index];
    const start = this.top(current);
    const bottom = current.getBoundingClientRect().bottom + scrollY - innerHeight;
    // Oversized content must be readable before leaving its stop, but micro-overflows
    // (under 120px) skip directly to the next stop.
    if (direction > 0 && scrollY < bottom - 3 && bottom - scrollY > 120) {
      this.move(Math.min(bottom, scrollY + innerHeight * .65));
    } else if (direction < 0 && scrollY > start + 3 && scrollY - start > 120) {
      this.move(Math.max(start, scrollY - innerHeight * .65));
    } else {
      const next = stops[Math.max(0, Math.min(stops.length - 1, index + direction))];
      this.move(this.top(next));
    }
  }

  private move(target: number): void {
    this.cancel();
    this.locked = true;
    document.documentElement.classList.add('step-transition');
    const from = scrollY;
    const started = performance.now();
    const duration = this.reduced.matches ? 0 : 550;
    const tick = (now: number): void => {
      const t = duration ? Math.min(1, (now - started) / duration) : 1;
      const eased = 1 - (1 - t) ** 3;
      this.settledY = from + (target - from) * eased;
      window.scrollTo({ top: this.settledY, behavior: 'instant' });
      this.frame = t < 1 ? requestAnimationFrame(tick) : 0;
      if (t === 1) this.releaseAfterIdle();
    };
    this.frame = requestAnimationFrame(tick);
  }

    private releaseAfterIdle(): void {
    window.clearTimeout(this.releaseTimer);
    if (this.frame) return;
    // Both the transition and the wheel's inertial tail must finish first.
    this.releaseTimer = window.setTimeout(() => {
      this.locked = false;
      // Keep CSS snap disabled while parked inside a card's overflow zone:
      // re-enabling mandatory snap here would yank the page back to the stop top.
      const parked = this.stops().some(stop => Math.abs(this.top(stop) - scrollY) < 3);
      if (parked) document.documentElement.classList.remove('step-transition');
    }, Math.max(200, 240 - (performance.now() - this.lastWheel)));
  }

  private readonly holdPosition = (): void => {
    if (this.locked && !this.frame && Math.abs(scrollY - this.settledY) > 1) {
      window.scrollTo({ top: this.settledY, behavior: 'instant' });
    }
  };

  private readonly onKey = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
        target?.closest('input, textarea, select, [contenteditable="true"]') || document.querySelector('.boot')) return;
    if (event.key === ' ' && target?.closest('a, button')) return;
    const direction = ['ArrowDown', 'PageDown', ' '].includes(event.key) ? (event.shiftKey ? -1 : 1)
      : ['ArrowUp', 'PageUp'].includes(event.key) ? -1 : 0;
    if (direction) {
      event.preventDefault();
      if (!this.locked && !event.repeat) this.advance(direction);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const stops = this.stops();
      if (stops.length) this.move(this.top(stops[event.key === 'Home' ? 0 : stops.length - 1]));
    } else if (event.key === 'Tab' || event.key === 'Escape') this.cancel();
  };

  private readonly onClick = (event: MouseEvent): void => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link || !link.closest('.site-header, .workspace')) return;
    const id = link.hash.slice(1);
    let target = document.getElementById(id);
    if (!target) return;
    if (id === 'profile') target = document.querySelector<HTMLElement>('.hero') ?? target;
    if (id === 'experience' || id === 'projects') target = target.querySelector<HTMLElement>('.content-step') ?? target;
    event.preventDefault();
    history.pushState(null, '', link.hash);
    if (event.detail === 0 && target.hasAttribute('tabindex')) target.focus({ preventScroll: true });
    this.move(this.top(target));
  };

  private readonly cancel = (): void => {
    cancelAnimationFrame(this.frame);
    window.clearTimeout(this.releaseTimer);
    this.frame = 0;
    this.locked = false;
    document.documentElement.classList.remove('step-transition');
  };

  destroy(): void {
    this.cancel();
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('scroll', this.holdPosition);
    window.removeEventListener('resize', this.cancel);
    window.removeEventListener('pointerdown', this.cancel);
    window.removeEventListener('touchstart', this.cancel);
    document.removeEventListener('click', this.onClick);
    this.reduced.removeEventListener('change', this.cancel);
  }
}
