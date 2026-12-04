import { afterNextRender, DestroyRef, Directive, ElementRef, inject, NgZone } from '@angular/core';

/** Decorative pointer feedback; it never captures clicks, touch or scrolling. */
@Directive({ selector: '[projectVisual]', standalone: true })
export class ProjectVisualDirective {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => this.zone.runOutsideAngular(() => this.start()));
  }

  private start(): void {
    const element = this.element;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const pointer = matchMedia('(hover: hover) and (pointer: fine)');
    const rows = Array.from(element.querySelectorAll<HTMLElement>('.grid-sketch-row'));
    const repos = Array.from(element.querySelectorAll<HTMLElement>('.repo-nodes span'));
    let frame = 0;
    let x = .5, y = .5;
    const allowed = (): boolean => !motion.matches && pointer.matches;
    const reset = (): void => {
      cancelAnimationFrame(frame); frame = 0;
      element.classList.remove('is-reacting');
      for (const [name,value] of Object.entries({ '--tilt-x':'0deg', '--tilt-y':'0deg', '--parallax-x':'0px', '--parallax-y':'0px', '--pointer-x':'50%', '--pointer-y':'50%' })) element.style.setProperty(name,value);
      [...rows,...repos].forEach(node => node.classList.remove('is-focused'));
    };
    const paint = (): void => {
      frame = 0;
      if (!allowed()) { reset(); return; }
      element.classList.add('is-reacting');
      element.style.setProperty('--tilt-x',`${(y-.5)*-6}deg`);
      element.style.setProperty('--tilt-y',`${(x-.5)*6}deg`);
      element.style.setProperty('--parallax-x',`${(x-.5)*8}px`);
      element.style.setProperty('--parallax-y',`${(y-.5)*8}px`);
      element.style.setProperty('--pointer-x',`${x*100}%`);
      element.style.setProperty('--pointer-y',`${y*100}%`);
      rows.forEach((row,index) => row.classList.toggle('is-focused',index===Math.min(rows.length-1,Math.floor(y*rows.length))));
      repos.forEach((repo,index) => repo.classList.toggle('is-focused',index===Math.min(repos.length-1,Math.floor(x*repos.length))));
    };
    const move = (event: PointerEvent): void => {
      if (event.pointerType !== 'mouse' || !allowed()) return;
      const rect = element.getBoundingClientRect();
      x = Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width));
      y = Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height));
      if (!frame) frame = requestAnimationFrame(paint);
    };
    element.addEventListener('pointerenter',move);
    element.addEventListener('pointermove',move);
    element.addEventListener('pointerleave',reset);
    element.addEventListener('pointercancel',reset);
    window.addEventListener('scroll',reset,{passive:true});
    window.addEventListener('resize',reset);
    motion.addEventListener('change',reset);
    pointer.addEventListener('change',reset);
    this.destroyRef.onDestroy(() => {
      reset();
      element.removeEventListener('pointerenter',move);
      element.removeEventListener('pointermove',move);
      element.removeEventListener('pointerleave',reset);
      element.removeEventListener('pointercancel',reset);
      window.removeEventListener('scroll',reset);
      window.removeEventListener('resize',reset);
      motion.removeEventListener('change',reset);
      pointer.removeEventListener('change',reset);
    });
  }
}
