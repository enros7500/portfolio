import { ARENA, Cycle, LightcycleSimulation } from './lightcycle-simulation';
import { profileHandoff } from './profile-handoff';
import { drawLightcycle } from './lightcycle-renderer';

/** Wallpaper-inspired perspective grid and decorative classic-style lightcycles. */
export class PerspectiveGrid {
  private readonly traffic = new LightcycleSimulation();
  private protection: DOMRect[] = [];
  private trafficOpacity = 1;
  private targetTrafficOpacity = 1;
  private readonly context: CanvasRenderingContext2D | null;
  private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly resizeObserver: ResizeObserver;
  private readonly contentObserver = new ResizeObserver(() => {
    this.measureProtection();
    if (!this.frame) this.draw();
  });
  private frame = 0;
  private last = 0;
  private angle = .35;
  private width = 0;
  private height = 0;
  private paused = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.context = canvas.getContext('2d', { alpha: false });
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(canvas);
    this.reduced.addEventListener('change', this.refresh);
    document.addEventListener('visibilitychange', this.refresh);
    window.addEventListener('scroll', this.measureProtection, { passive: true });
    document.querySelectorAll('.identity-content, .hero .overview .panel, .chapter-heading, .step-card, .experience-detail, #stack .panel, .contact-closing')
      .forEach(element => this.contentObserver.observe(element));
    this.resize();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.refresh();
  }

  private readonly resize = (): void => {
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    this.context?.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.measureProtection();
    this.trafficOpacity = this.targetTrafficOpacity;
    this.refresh();
  };

  private readonly refresh = (): void => {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.last = 0;
    this.draw();
    if (this.context && !this.paused && !this.reduced.matches && !document.hidden) {
      this.frame = requestAnimationFrame(this.tick);
    }
  };

  private readonly tick = (now: number): void => {
    this.frame = 0;
    if (!this.last) this.last = now;
    // Limit decorative rendering to 30 fps and freeze time while hidden/paused.
    if (now - this.last >= 1000 / 30) {
      const delta = Math.min((now - this.last) / 1000, .1);
      this.angle = (this.angle + delta * .12) % (Math.PI * 2);
      this.trafficOpacity += (this.targetTrafficOpacity - this.trafficOpacity) * (1 - Math.exp(-delta * 5));
      if (Math.abs(this.targetTrafficOpacity - this.trafficOpacity) < .002) this.trafficOpacity = this.targetTrafficOpacity;
      if (this.trafficOpacity > 0) this.traffic.advance(delta);
      this.last = now;
      this.draw();
    }
    this.frame = requestAnimationFrame(this.tick);
  };

  private project(x: number, y: number, z: number): [number, number] {
    const [screenX, screenY] = this.projectWithDepth(x, y, z);
    return [screenX, screenY];
  }

  private projectWithDepth(x: number, y: number, z: number): [number, number, number] {
    const cos = Math.cos(this.angle), sin = Math.sin(this.angle);
    const rx = x * cos - y * sin;
    const ry = x * sin + y * cos + 100;
    const tilt = -65 * Math.PI / 180;
    const py = ry * Math.cos(tilt) - z * Math.sin(tilt);
    const pz = ry * Math.sin(tilt) + z * Math.cos(tilt);
    const focal = this.height / (2 * Math.tan(Math.PI / 6));
    const scale = focal * .9 / (1000 - pz * .9);
    // Reciprocal camera distance interpolates correctly across projected triangles.
    return [this.width / 2 + rx * scale, this.height * .58 - py * scale, 1 / (1000 - pz * .9)];
  }

  private line(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, opacity: number): void {
    const ctx = this.context!;
    const a = this.project(x1, y1, z1), b = this.project(x2, y2, z2);
    ctx.strokeStyle = `rgba(50,234,255,${opacity})`;
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.stroke();
  }

  private draw(): void {
    const ctx = this.context;
    if (!ctx || !this.width || !this.height) return;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.lineWidth = .8;
    const radius = 800, gap = ARENA.size / ARENA.divisions;
    // Segment the lines to reproduce the source shader's radial edge fade.
    for (let i = 0; i <= ARENA.divisions; i++) {
      const fixed = -radius + i * gap;
      for (let moving = -radius; moving < radius; moving += 32) {
        const fade = Math.max(0, 1 - Math.hypot(fixed, moving + 16) / radius);
        if (fade <= 0) continue;
        this.line(fixed, moving, 0, fixed, moving + 32, 0, fade * .3);
        this.line(moving, fixed, 0, moving + 32, fixed, 0, fade * .3);
      }
      for (let j = 0; i % 2 === 0 && j <= ARENA.divisions; j += 2) {
        const y = -radius + j * gap;
        const fade = Math.max(0, 1 - Math.hypot(fixed, y) / radius);
        for (let z = 0; z < 120; z += 20) {
          if (fade > 0) this.line(fixed, y, z, fixed, y, z + 20, fade * (1 - z / 120) * .19);
        }
      }
    }
    if (this.trafficOpacity > 0) this.drawTraffic();
    this.protectContent();
  }

  private readonly measureProtection = (): void => {
    const first = document.getElementById('experience-1');
    if (first) {
      const end = first.getBoundingClientRect().top + scrollY;
      this.targetTrafficOpacity = 1 - profileHandoff(scrollY, end, innerHeight);
      if (this.paused || this.reduced.matches) this.trafficOpacity = this.targetTrafficOpacity;
    }
    this.protection = Array.from(document.querySelectorAll<HTMLElement>(
      '.identity-content, .hero .overview .panel, .chapter-heading, .step-card, .experience-detail, #stack .panel, .contact-closing'
    )).map(element => element.getBoundingClientRect()).filter(rect => rect.bottom > 0 && rect.top < innerHeight);
    if (this.paused || this.reduced.matches) this.draw();
  };

  private protectContent(): void {
    const ctx = this.context!;
    ctx.save();
    // Fade the scene under text; the canvas itself always stays behind the HTML.
    for (const rect of this.protection) {
      ctx.fillStyle = '#000';
      ctx.globalAlpha = .86;
      ctx.fillRect(rect.left, rect.top, rect.width, rect.height);
      ctx.globalAlpha = 1;
      for (const side of [-1, 1]) {
        const edge = side < 0 ? rect.left : rect.right;
        const gradient = ctx.createLinearGradient(edge, 0, edge + side * 28, 0);
        gradient.addColorStop(0, '#000d'); gradient.addColorStop(1, '#0000');
        ctx.fillStyle = gradient;
        ctx.fillRect(side < 0 ? edge - 28 : edge, rect.top, 28, rect.height);
      }
    }
    ctx.restore();
  }

  private polygon(points: number[][], fill: string, stroke?: string): void {
    const ctx = this.context!;
    ctx.beginPath();
    points.forEach(([x, y, z], index) => {
      const screen = this.project(x, y, z);
      if (index) ctx.lineTo(...screen); else ctx.moveTo(...screen);
    });
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  }

  private drawTraffic(): void {
    const ctx = this.context!;
    ctx.save();
    ctx.lineWidth = 1;
    for (const cycle of this.traffic.cycles) {
      const points = [...cycle.trail, { x: cycle.x, y: cycle.y, time: this.traffic.time }];
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        const fade = Math.max(0, 1 - (this.traffic.time - a.time) / ARENA.trailLifetime);
        ctx.globalAlpha = fade ** 1.5 * this.trafficOpacity;
        this.polygon([[a.x, a.y, 1], [b.x, b.y, 1], [b.x, b.y, 12], [a.x, a.y, 12]], cycle.color + '20');
        const from = this.project(a.x, a.y, 12), to = this.project(b.x, b.y, 12);
        ctx.globalAlpha *= .8;
        ctx.strokeStyle = cycle.color;
        ctx.beginPath(); ctx.moveTo(...from); ctx.lineTo(...to); ctx.stroke();
      }
    }
    ctx.globalAlpha = this.trafficOpacity;
    [...this.traffic.cycles].filter(cycle => cycle.alive).sort((a, b) => this.project(a.x, a.y, 0)[1] - this.project(b.x, b.y, 0)[1])
      .forEach(cycle => this.drawCycle(cycle));
    this.drawBursts();
    ctx.restore();
  }

  private drawCycle(cycle: Cycle): void {
    drawLightcycle(this.context!, cycle, (x, y, z) => this.projectWithDepth(x, y, z));
  }

  private drawBursts(): void {
    const ctx = this.context!;
    ctx.save();
    for (const burst of this.traffic.bursts) {
      const age = (this.traffic.time - burst.born) / 1.2;
      ctx.globalAlpha = (1 - age) ** 2 * .8 * this.trafficOpacity;
      ctx.strokeStyle = burst.color;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 14; i++) {
        const angle = burst.seed + i * 2.4;
        const distance = age * (45 + i * 3);
        const x = burst.x + Math.cos(angle) * distance;
        const y = burst.y + Math.sin(angle) * distance;
        const z = 6 + Math.sin(age * Math.PI) * (12 + i);
        const a = this.project(x, y, z), b = this.project(x + Math.cos(angle) * 7, y + Math.sin(angle) * 7, z + 3);
        ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      }
    }
    ctx.restore();
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.contentObserver.disconnect();
    this.reduced.removeEventListener('change', this.refresh);
    document.removeEventListener('visibilitychange', this.refresh);
    window.removeEventListener('scroll', this.measureProtection);
  }
}
