interface TerminalRun { node: Text; characters: string[] }
type TerminalMode = 'language' | 'reveal';
interface TerminalWriter {
  source: HTMLElement;
  layer: HTMLElement;
  caret: HTMLElement;
  runs: TerminalRun[];
  total: number;
  duration: number;
  delay: number;
  count: number;
  current?: Text;
  started: number;
  mode: TerminalMode;
  clip?: HTMLElement;
}

/** The real translated DOM remains intact and accessible under decorative typing. */
export class CopyTransition {
  private frame = 0;
  private writers: TerminalWriter[] = [];
  private pendingLanguage = false;
  private readonly pendingReveals = new Set<HTMLElement>();
  private listening = false;

  play(): void {
    this.cancel();
    this.pendingLanguage = true;
    this.schedule();
  }

  reveal(target: HTMLElement): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.pendingReveals.add(target);
    this.schedule();
  }

  private schedule(): void {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
    if (!this.listening) {
      this.listening = true;
      window.addEventListener('scroll', this.onScroll, { passive: true });
      window.addEventListener('resize', this.cancel);
      document.addEventListener('visibilitychange', this.onVisibility);
    }
  }

  private prepare(time: number): void {
    const candidates = new Map<HTMLElement, TerminalMode>();
    if (this.pendingLanguage) {
      document.querySelectorAll<HTMLElement>('[data-copy]').forEach(source => candidates.set(source, 'language'));
      this.pendingLanguage = false;
    }
    for (const source of this.pendingReveals) {
      if (!candidates.has(source)) candidates.set(source, 'reveal');
    }
    this.pendingReveals.clear();
    let order = 0;
    for (const [source, mode] of candidates) {
      if (this.writers.some(writer => writer.source === source)) continue;
      const rect = source.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1 || rect.bottom <= 0 || rect.top >= innerHeight) continue;
      const clip = source.closest<HTMLElement>('.project-window') ?? undefined;
      if (clip) {
        const bounds = clip.getBoundingClientRect();
        if (rect.right <= bounds.left || rect.left >= bounds.right) continue;
      }
      const reveal = source.closest('.reveal-target');
      if (mode === 'language' && reveal && getComputedStyle(reveal).opacity === '0') continue;
      this.addWriter(source, rect, time, Math.min(order++ * 12, 100), mode, clip);
    }
  }

  private addWriter(source: HTMLElement, rect: DOMRect, started: number, delay: number, mode: TerminalMode, clip?: HTMLElement): void {
    const style = getComputedStyle(source);
    const layer = source.cloneNode(true) as HTMLElement;
    layer.removeAttribute('id');
    layer.removeAttribute('data-copy');
    layer.removeAttribute('data-terminal');
    layer.querySelectorAll('[id], [data-copy], [data-terminal]').forEach(child => {
      child.removeAttribute('id');
      child.removeAttribute('data-copy');
      child.removeAttribute('data-terminal');
    });
    layer.classList.add('terminal-layer');
    layer.setAttribute('aria-hidden', 'true');
    layer.inert = true;
    if (source.id) layer.dataset.terminalFor = source.id;
    layer.dataset.terminalTrigger = mode;
    for (const property of ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight',
      'letterSpacing', 'wordSpacing', 'textTransform', 'textAlign', 'whiteSpace',
      'wordBreak', 'overflowWrap', 'display', 'justifyContent', 'alignItems',
      'flexDirection', 'columnGap', 'rowGap', 'color'] as const) {
      layer.style[property] = style[property];
    }
    Object.assign(layer.style, {
      position: 'fixed', left: `${rect.left}px`, top: `${rect.top}px`,
      width: `${rect.width}px`, height: `${rect.height}px`,
      zIndex: source.closest('.site-header, .journey-nav') ? '8' : '4',
    });
    const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
    const runs: TerminalRun[] = [];
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      // Static numbering and heading indices retain their original positions.
      if (!node.textContent?.trim() || node.parentElement?.closest('.index, .areas span')) continue;
      runs.push({ node, characters: Array.from(node.data) });
      node.data = '';
    }
    const total = runs.reduce((sum, run) => sum + run.characters.length, 0);
    if (!total) return;
    const caret = document.createElement('span');
    caret.className = 'terminal-caret';
    caret.setAttribute('aria-hidden', 'true');
    Object.assign(caret.style, { left: `${rect.left}px`, top: `${rect.top}px`, height: style.fontSize, zIndex: layer.style.zIndex });
    document.body.append(layer, caret);
    source.classList.add('terminal-source');
    this.writers.push({ source, layer, caret, runs, total,
      duration: Math.min(1100, Math.max(320, total * 12)),
      delay, started, mode, clip, count: -1 });
  }

  private readonly tick = (time: number): void => {
    this.frame = 0;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { this.cancel(); return; }
    this.prepare(time);
    // Follow any still-running entry reveal without moving the real text layout.
    const positions = this.writers.map(writer => {
      let opacity = 1;
      for (let parent: HTMLElement | null = writer.source; parent; parent = parent.parentElement) {
        if (parent.classList.contains('reveal-target') || parent.classList.contains('experience-detail')) opacity *= Number(getComputedStyle(parent).opacity);
      }
      return { writer, rect: writer.source.getBoundingClientRect(), opacity, clip: writer.clip?.getBoundingClientRect() };
    });
    for (const { writer, rect, opacity, clip } of positions) {
      if (!writer.source.isConnected || rect.bottom <= 0 || rect.top >= innerHeight
          || (clip && (rect.right <= clip.left || rect.left >= clip.right))) {
        writer.count = writer.total;
        this.restore(writer);
        continue;
      }
      Object.assign(writer.layer.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
      writer.layer.style.opacity = String(opacity);
      writer.caret.style.opacity = String(opacity);
      if (clip) writer.layer.style.clipPath = `inset(0 ${Math.max(0, rect.right - clip.right)}px 0 ${Math.max(0, clip.left - rect.left)}px)`;
      if (!writer.current) {
        Object.assign(writer.caret.style, { left: `${rect.left}px`, top: `${rect.top}px` });
        if (clip) writer.caret.style.visibility = rect.left < clip.left ? 'hidden' : 'visible';
      }
      const elapsed = Math.max(0, time - writer.started - writer.delay);
      const count = Math.min(writer.total, Math.floor(elapsed / writer.duration * writer.total));
      if (count === writer.count) continue;
      writer.count = count;
      if (count === writer.total) { this.restore(writer); continue; }
      let remaining = count;
      for (const run of writer.runs) {
        const visible = Math.min(remaining, run.characters.length);
        run.node.data = run.characters.slice(0, visible).join('');
        if (visible) writer.current = run.node;
        remaining -= visible;
      }
    }
    this.writers = this.writers.filter(writer => writer.count < writer.total);
    // Measure cursors after all text writes to avoid repeated layout flushes.
    for (const writer of this.writers) {
      if (!writer.current?.length) continue;
      const range = document.createRange();
      const last = Array.from(writer.current.data).at(-1)!;
      range.setStart(writer.current, writer.current.length - last.length);
      range.setEnd(writer.current, writer.current.length);
      const rect = range.getBoundingClientRect();
      writer.caret.style.left = `${rect.right + 1}px`;
      writer.caret.style.top = `${rect.top}px`;
      const clip = writer.clip?.getBoundingClientRect();
      writer.caret.style.visibility = clip && (rect.right < clip.left || rect.right >= clip.right) ? 'hidden' : 'visible';
    }
    if (this.writers.length) this.frame = requestAnimationFrame(this.tick);
    else this.cancel();
  };

  private restore(writer: TerminalWriter): void {
    writer.source.classList.remove('terminal-source');
    writer.layer.remove();
    writer.caret.remove();
  }

  private readonly onVisibility = (): void => { if (document.hidden) this.cancel(); };

  private readonly onScroll = (): void => {
    this.pendingLanguage = false;
    this.writers = this.writers.filter(writer => {
      if (writer.mode === 'reveal') return true;
      this.restore(writer);
      return false;
    });
    if (!this.writers.length && !this.pendingReveals.size) this.cancel();
  };

  readonly cancel = (): void => {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.pendingLanguage = false;
    this.pendingReveals.clear();
    for (const writer of this.writers) this.restore(writer);
    this.writers = [];
    this.listening = false;
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('resize', this.cancel);
    document.removeEventListener('visibilitychange', this.onVisibility);
  };
}
