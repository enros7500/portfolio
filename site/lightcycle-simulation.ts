export interface TrailPoint { x: number; y: number; time: number }
export interface Cycle {
  x: number; y: number; column: number; row: number;
  targetColumn: number; targetRow: number; heading: number;
  color: string; speed: number; trail: TrailPoint[]; alive: boolean; openingLow: number; openingHigh: number;
}
export interface Burst { x: number; y: number; color: string; born: number; seed: number }
export const ARENA = { size: 1600, divisions: 22, min: 3, max: 19, trailLifetime: 14, maxTrailPoints: 180 } as const;
const GAP = ARENA.size / ARENA.divisions;
const coordinate = (index: number): number => -800 + index * GAP;
const DIRECTIONS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const PROFILES = [
  { name: 'crossfire', straight: 4, aggression: .35, error: .01 },
  { name: 'pursuit', straight: 3, aggression: .8, error: .015 },
  { name: 'cutoff', straight: 2, aggression: 1.1, error: .02 },
] as const;

const pointDistance = (x: number, y: number, a: TrailPoint, b: TrailPoint): number => {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - a.x - t * dx, y - a.y - t * dy);
};

/** Fixed-step CPU lightcycle rounds with wall/trail collisions and finite trails. */
export class LightcycleSimulation {
  cycles: Cycle[] = [];
  bursts: Burst[] = [];
  readonly preset: string;
  private readonly profile: typeof PROFILES[number];
  time = 0;
  crashes = 0;
  round = 0;
  private accumulator = 0;
  private nextRound = Infinity;
  private roundStarted = 0;

  constructor(private readonly random: () => number = Math.random) {
    this.profile = PROFILES[Math.min(2, Math.floor(random() * 3))];
    this.preset = this.profile.name;
    this.startRound();
  }

  private create(column: number, row: number, heading: number, color: string, speed: number): Cycle {
    const [dx, dy] = DIRECTIONS[heading];
    const x = coordinate(column), y = coordinate(row);
    return { x, y, column, row, targetColumn: column + dx, targetRow: row + dy,
      heading, color, speed, alive: true, openingLow: 4, openingHigh: 18, trail: [{ x, y, time: this.time }] };
  }

  private startRound(): void {
    this.round++;
    this.roundStarted = this.time;
    // Separate nested racing lanes give the opening room to breathe, without immunity.
    const starts = [[6,4,0],[8,6,0],[14,10,1]];
    this.cycles = starts.map(([x,y,h],i) => Object.assign(this.create(x,y,h, ['#32eaff','#ffbc66','#839fff'][i], [190,206,220][i]), {openingLow:4+i*2,openingHigh:18-i*2}));
    this.bursts = [];
    this.nextRound = Infinity;
  }

  advance(delta: number): void {
    this.accumulator += Math.max(0, Math.min(.1, delta));
    while (this.accumulator >= 1 / 60) {
      this.accumulator -= 1 / 60;
      this.time += 1 / 60;
      if (this.time >= this.nextRound) this.startRound();
      this.tick();
    }
  }

  private wallDistance(x: number, y: number, owner: Cycle): number {
    let nearest = Infinity;
    for (const other of this.cycles) {
      const points = [...other.trail, { x: other.x, y: other.y, time: this.time }];
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        if (this.time - a.time > ARENA.trailLifetime || (other === owner && this.time - b.time < .42)) continue;
        nearest = Math.min(nearest, pointDistance(x, y, a, b));
      }
    }
    return nearest;
  }

  private routeClearance(x: number, y: number, dx: number, dy: number, owner: Cycle): number {
    const end = { x: x + dx * GAP, y: y + dy * GAP, time: this.time };
    const start = { x, y, time: this.time };
    let nearest = Infinity;
    for (const other of this.cycles) {
      const points = [...other.trail, { x: other.x, y: other.y, time: this.time }];
      for (let i = 1; i < points.length; i++) {
        const a = points[i-1], b = points[i];
        if (this.time - a.time > ARENA.trailLifetime || (other === owner && this.time - b.time < .42)) continue;
        // Axis-aligned segments: exact crossing test prevents skipping thin walls.
        const horizontal = dx !== 0;
        const crosses = horizontal
          ? Math.abs(a.x-b.x) < .01 && a.x >= Math.min(x,end.x)-.01 && a.x <= Math.max(x,end.x)+.01 && y >= Math.min(a.y,b.y)-.01 && y <= Math.max(a.y,b.y)+.01
          : Math.abs(a.y-b.y) < .01 && a.y >= Math.min(y,end.y)-.01 && a.y <= Math.max(y,end.y)+.01 && x >= Math.min(a.x,b.x)-.01 && x <= Math.max(a.x,b.x)+.01;
        if (crosses) return 0;
        nearest = Math.min(nearest, pointDistance(x,y,a,b), pointDistance(end.x,end.y,a,b), pointDistance(a.x,a.y,start,end), pointDistance(b.x,b.y,start,end));
      }
    }
    return nearest;
  }

  private chooseHeading(cycle: Cycle): void {
    const age = this.time - this.roundStarted;
    const index = this.cycles.indexOf(cycle);
    // A real, collision-enabled racing opening, followed by pursuit/cutoff decisions.
    if (age < 12) {
      const low = cycle.openingLow, high = cycle.openingHigh;
      const atCorner = (cycle.heading === 0 && cycle.column === high) || (cycle.heading === 1 && cycle.row === high)
        || (cycle.heading === 2 && cycle.column === low) || (cycle.heading === 3 && cycle.row === low + 1);
      if (atCorner) {
        if (cycle.heading === 3) { cycle.openingLow++; cycle.openingHigh--; }
        cycle.heading = (cycle.heading + 1) % 4;
      }
    } else {
      const rivals = this.cycles.filter(other => other !== cycle && other.alive);
      const target = rivals[(index + this.round) % Math.max(1,rivals.length)];
      const lead = this.preset === 'cutoff' ? 1.2 : this.preset === 'pursuit' ? .45 : .8;
      const options = [cycle.heading, (cycle.heading + 1) % 4, (cycle.heading + 3) % 4].map(heading => {
        const [dx,dy] = DIRECTIONS[heading];
        const column = cycle.column + dx, row = cycle.row + dy;
        if (column < ARENA.min || column > ARENA.max || row < ARENA.min || row > ARENA.max) return {heading, score:-10000};
        const clearance = this.routeClearance(cycle.x,cycle.y,dx,dy,cycle);
        let headRisk = false;
        for (const rival of rivals) {
          const [rx,ry] = DIRECTIONS[rival.heading];
          const vx = dx*cycle.speed-rx*rival.speed, vy=dy*cycle.speed-ry*rival.speed;
          const px=cycle.x-rival.x, py=cycle.y-rival.y;
          const t=Math.max(0,Math.min(GAP/cycle.speed,-(px*vx+py*vy)/(vx*vx+vy*vy||1)));
          if (Math.hypot(px+vx*t,py+vy*t)<48) headRisk=true;
        }
        const [tx,ty] = target ? DIRECTIONS[target.heading] : [0,0];
        const chase = target ? -Math.hypot(cycle.x+dx*GAP-target.x-tx*target.speed*lead,cycle.y+dy*GAP-target.y-ty*target.speed*lead)/GAP : 0;
        const second = this.routeClearance(cycle.x+dx*GAP,cycle.y+dy*GAP,dx,dy,cycle);
        return {heading,score:(clearance<12||headRisk?-1000:0)+(second<12?-3:1)+(heading===cycle.heading?this.profile.straight:0)+chase*this.profile.aggression+this.random()*2};
      });
      const safe=options.filter(option=>option.score>-900);
      const choices=safe.length?safe:options;
      const selected=this.random()<this.profile.error?choices[Math.floor(this.random()*choices.length)]:[...choices].sort((a,b)=>b.score-a.score)[0];
      cycle.heading=selected.heading;
    }
    const [dx,dy]=DIRECTIONS[cycle.heading];
    cycle.targetColumn=cycle.column+dx;cycle.targetRow=cycle.row+dy;
  }

  private crash(cycle: Cycle): void {
    if (!cycle.alive) return;
    cycle.alive = false;
    cycle.trail.push({ x: cycle.x, y: cycle.y, time: this.time });
    this.crashes++;
    this.bursts.push({ x: cycle.x, y: cycle.y, color: cycle.color, born: this.time, seed: this.random() * Math.PI * 2 });
    if (this.bursts.length > 12) this.bursts.shift();
  }

  private tick(): void {
    for (const cycle of this.cycles) {
      if (!cycle.alive) continue;
      let distance = cycle.speed / 60;
      while (distance > 0) {
        const tx = coordinate(cycle.targetColumn), ty = coordinate(cycle.targetRow);
        const remaining = Math.hypot(tx - cycle.x, ty - cycle.y);
        if (remaining > distance) {
          cycle.x += (tx - cycle.x) / remaining * distance;
          cycle.y += (ty - cycle.y) / remaining * distance;
          break;
        }
        cycle.x = tx; cycle.y = ty; distance -= remaining;
        cycle.column = cycle.targetColumn; cycle.row = cycle.targetRow;
        cycle.trail.push({ x: tx, y: ty, time: this.time });
        this.chooseHeading(cycle);
      }
    }
    const alive = this.cycles.filter(cycle => cycle.alive);
    // Detect all head contacts before killing either participant (symmetric result).
    const hits = new Set<Cycle>();
    for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) {
      if (Math.hypot(alive[i].x - alive[j].x, alive[i].y - alive[j].y) < 22) { hits.add(alive[i]); hits.add(alive[j]); }
    }
    for (const cycle of alive) {
      if (Math.abs(cycle.x) > coordinate(ARENA.max) + 1 || Math.abs(cycle.y) > coordinate(ARENA.max) + 1 ||
          this.wallDistance(cycle.x, cycle.y, cycle) < 4) hits.add(cycle);
    }
    hits.forEach(cycle => this.crash(cycle));
    for (const cycle of this.cycles) {
      const last = cycle.trail[cycle.trail.length - 1];
      if (cycle.alive && this.time - last.time >= .12) cycle.trail.push({ x: cycle.x, y: cycle.y, time: this.time });
      while (cycle.trail.length > ARENA.maxTrailPoints || (cycle.trail.length > 1 && this.time - cycle.trail[1].time > ARENA.trailLifetime)) cycle.trail.shift();
    }
    this.bursts = this.bursts.filter(burst => this.time - burst.born < 1.2);
    if (this.cycles.filter(cycle => cycle.alive).length <= 1 && this.nextRound === Infinity) this.nextRound = this.time + 3;
  }
}
