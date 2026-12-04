import { afterNextRender, DestroyRef, Directive, ElementRef, inject, NgZone } from '@angular/core';

const GLYPHS = 'aeimnorstuvzcxw'; // x-height letters only, so swaps never look taller.
const RADIUS = 48; // Falloff radius of the hover area, in px.
const SWAP_MS = 90; // Minimum time between glyph swaps per letter.
const CYAN = [50, 234, 255]; // Palette accent ring around the cursor.
const SOFT = [105, 184, 194]; // Palette #69b8c2 mid ramp.
const DARK = [10, 32, 38]; // Near-black palette tone: the letter under the cursor fades into the background.
// Color ramp by proximity, inside-out: dark core -> accent ring -> soft blue -> natural white.
const RAMP: [number, number[]][] = [[.3, SOFT], [.6, CYAN], [1, DARK]];

/** Proximity scramble: letters around the pointer flicker and tint in place while the name is hovered. */
@Directive({ selector: '[nameHover]', standalone: true })
export class NameHoverDirective {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      const motion = matchMedia('(prefers-reduced-motion: reduce)');
      if (motion.matches) return;
      // No pointer media-query gate: some embedded browsers report no hover even with a mouse.
      // Non-mouse pointers are filtered in onMove instead.
      this.zone.runOutsideAngular(() => this.start(motion));
    });
  }

  private start(motion: MediaQueryList): void {
    const name = this.element;
    // The accessible label keeps the visual line break as a space for screen readers.
    let label = '';
    for (const node of name.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) label += node.textContent;
      else if ((node as HTMLElement).tagName === 'BR') label += ' ';
      else label += node.textContent;
    }
    label = label.replace(/\s+/g, ' ').trim();
    if (!label) return;
    name.setAttribute('aria-label', label);
    const chars: { span: HTMLElement; original: string; color: number[]; strength: number; swap: number; written: boolean }[] = [];
    const wrap = (text: Text): void => {
      const fragment = document.createDocumentFragment();
      for (const word of text.data.split(/(\s+)/)) {
        if (!word) continue;
        if (/^\s+$/.test(word)) { fragment.append(word); continue; }
        const wordSpan = document.createElement('span');
        wordSpan.setAttribute('aria-hidden', 'true');
        for (const letter of Array.from(word)) {
          const span = document.createElement('span');
          span.setAttribute('data-char', '');
          span.textContent = letter;
          wordSpan.append(span);
        }
        fragment.append(wordSpan);
      }
      text.replaceWith(fragment);
    };
    for (const node of [...name.childNodes]) {
      if (node.nodeType === Node.TEXT_NODE) wrap(node as Text);
      else for (const inner of [...(node as HTMLElement).childNodes]) if (inner.nodeType === Node.TEXT_NODE) wrap(inner as Text);
    }
    name.querySelectorAll<HTMLElement>('[data-char]').forEach(span => {
      span.style.display = 'inline-block';
      chars.push({ span, original: span.textContent ?? '', color: [217, 238, 240], strength: 0, swap: 0, written: false });
    });
    // Lock each letter box to its natural width so scrambles never shift the layout.
    const widths = chars.map(char => char.span.getBoundingClientRect().width);
    chars.forEach((char, index) => {
      char.span.style.width = `${widths[index].toFixed(2)}px`;
      char.span.style.textAlign = 'center';
      const rgb = getComputedStyle(char.span).color.match(/\d+/g);
      if (rgb) char.color = [+rgb[0], +rgb[1], +rgb[2]];
    });
    let pointerX = 0, pointerY = 0, hovering = false, frame = 0;
    const reset = (): void => {
      for (const char of chars) {
        char.strength = 0; char.written = false;
        char.span.style.color = '';
        if (char.span.textContent !== char.original) char.span.textContent = char.original;
      }
    };
    const tick = (now: number): void => {
      frame = 0;
      let active = false;
      for (const char of chars) {
        const rect = char.span.getBoundingClientRect();
        const dx = pointerX - (rect.left + rect.width / 2);
        const dy = pointerY - (rect.top + rect.height / 2);
        const target = hovering ? Math.exp(-(dx * dx + dy * dy) / (RADIUS * RADIUS)) : 0;
        char.strength += (target - char.strength) * .24;
        if (!hovering && char.strength < .02) char.strength = 0;
        if (char.strength > .004) {
          active = true;
          char.written = true;
          const rampColor = (t: number): string => {
            let from = char.color, start = 0;
            for (const [edge, tone] of RAMP) {
              if (t <= edge) {
                const local = (t - start) / (edge - start || 1);
                const mixed = from.map((channel, index) => Math.round(channel + (tone[index] - channel) * local));
                return `rgb(${mixed[0]},${mixed[1]},${mixed[2]})`;
              }
              from = tone;
              start = edge;
            }
            return `rgb(${CYAN[0]},${CYAN[1]},${CYAN[2]})`;
          };
          char.span.style.color = rampColor(char.strength);
          if (char.strength > .45 && now - char.swap > SWAP_MS) {
            char.swap = now;
            char.span.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          } else if (char.strength < .3 && char.span.textContent !== char.original) char.span.textContent = char.original;
        } else if (char.written) {
          char.written = false;
          char.span.style.color = '';
          if (char.span.textContent !== char.original) char.span.textContent = char.original;
        }
      }
      if (hovering || active) frame = requestAnimationFrame(tick);
      else reset();
    };
    const schedule = (): void => { if (!frame) frame = requestAnimationFrame(tick); };
    const onMove = (event: PointerEvent): void => {
      if (event.pointerType !== 'mouse') return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      hovering = true;
      schedule();
    };
    const onLeave = (): void => { hovering = false; schedule(); };
    const onMotion = (): void => { if (motion.matches) { hovering = false; schedule(); } };
    name.addEventListener('pointermove', onMove);
    name.addEventListener('pointerleave', onLeave);
    motion.addEventListener('change', onMotion);
    this.destroyRef.onDestroy(() => {
      cancelAnimationFrame(frame);
      name.removeEventListener('pointermove', onMove);
      name.removeEventListener('pointerleave', onLeave);
      motion.removeEventListener('change', onMotion);
      reset();
    });
  }
}
