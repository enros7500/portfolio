/** Native scroll drives chapter state; effects never control scrolling. */
export class ScrollJourney {
  private frame = 0;
  private started = false;
  private observer?: IntersectionObserver;
  private textObserver?: IntersectionObserver;
  private readonly typed = new WeakSet<Element>();
  private resizeObserver?: ResizeObserver;
  private stages: HTMLElement[] = [];

  constructor(
    private readonly onState: (active: number, progress: number, experience: number, project: number) => void,
    private readonly onTextReveal: (target: HTMLElement) => void = () => {},
  ) {}

  start(): void {
    if (this.started) { this.schedule(); return; }
    this.started = true;
    this.stages = Array.from(document.querySelectorAll<HTMLElement>('[data-stage]'));
    const targets = document.querySelectorAll<HTMLElement>('.reveal-target');
    if ('IntersectionObserver' in window) {
      this.textObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting || this.typed.has(entry.target)) continue;
          let ready = true;
          for (let owner = entry.target.closest('.reveal-target'); owner; owner = owner.parentElement?.closest('.reveal-target') ?? null) {
            if (!owner.classList.contains('is-visible')) { ready = false; break; }
          }
          if (!ready) continue;
          this.typed.add(entry.target);
          this.onTextReveal(entry.target as HTMLElement);
          this.textObserver?.unobserve(entry.target);
        }
      }, { threshold: 0.1 });
      document.querySelectorAll<HTMLElement>('.workspace [data-copy], .workspace [data-terminal]')
        .forEach(source => this.textObserver!.observe(source));
      this.observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-visible');
          // Re-check text that intersected before its enclosing panel was ready.
          entry.target.querySelectorAll<HTMLElement>('[data-copy], [data-terminal]').forEach(source => {
            if (this.typed.has(source)) return;
            this.textObserver?.unobserve(source);
            this.textObserver?.observe(source);
          });
          this.observer?.unobserve(entry.target);
        }
      }, { threshold: 0.1, rootMargin: '0px 0px -10% 0px' });
      targets.forEach(target => this.observer!.observe(target));
    } else {
      targets.forEach(target => target.classList.add('is-visible'));
    }
    window.addEventListener('scroll', this.schedule, { passive: true });
    window.addEventListener('resize', this.schedule);
    this.resizeObserver = new ResizeObserver(this.schedule);
    this.resizeObserver.observe(document.documentElement);
    this.schedule();
  }

  private readonly schedule = (): void => {
    if (!this.started || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      const travel = document.documentElement.scrollHeight - innerHeight;
      const progress = travel > 0 ? Math.min(1, Math.max(0, scrollY / travel)) : 0;
      let active = 0;
      for (const stage of this.stages) {
        if (stage.getBoundingClientRect().top <= innerHeight * 0.45) {
          active = Number(stage.dataset.stage);
        }
      }
      const advanced = CSS.supports('animation-timeline: view()') && CSS.supports('timeline-scope: --experience-entry') && matchMedia('(min-width: 961px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)').matches;
      document.querySelectorAll<HTMLElement>('.identity, .hero .overview').forEach(panel => {
        panel.inert = advanced && Number(getComputedStyle(panel).opacity) < 0.01 && !panel.contains(document.activeElement);
      });
      const stepIndex = (id: string): number => {
        let index = 0;
        document.querySelectorAll<HTMLElement>(`#${id} [data-substep]`).forEach(step => {
          if (step.getBoundingClientRect().top <= innerHeight * 0.5) index = Number(step.dataset.substep);
        });
        return index;
      };
      this.onState(active, progress, stepIndex('experience'), stepIndex('projects'));
    });
  };

  destroy(): void {
    this.started = false;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.observer?.disconnect();
    this.textObserver?.disconnect();
    this.resizeObserver?.disconnect();
    window.removeEventListener('scroll', this.schedule);
    window.removeEventListener('resize', this.schedule);
  }
}
