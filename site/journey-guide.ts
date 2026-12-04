import { profileHandoff } from './profile-handoff';
import { contactArrivalPoints, dockingProgress, GuidePoint } from './guide-arrival';
import { cardLeftBorder } from './card-border';

/** Scroll-driven top-view pointer; no animation loop or wheel handling of its own. */
export class JourneyGuide {
  private readonly observer = new ResizeObserver(() => this.measure());
  private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)');
  private points: GuidePoint[] = [];
  private lengths: number[] = [];
  /** Legs lying on a card border: the border itself is the visible line there. */
  private readonly onBorder = new Set<GuidePoint>();
  private start = 0;
  private experienceStart = 0;
  private fadeFrame = 0;
  private lastFade = 0;
  private opacity = 0;
  private targetOpacity = 0;
  private lastScroll = scrollY;
  private travelTimer = 0;
  private arrived = false;
  private desktop = false;
  private readonly destination: HTMLElement;

  constructor(private readonly svg: SVGSVGElement, private readonly journey: HTMLElement) {
    this.destination = journey.querySelector<HTMLElement>('#contact .contact-destination')!;
    this.observer.observe(journey);
    // The inline grid control can move the centered dock by resizing the closing metadata.
    journey.querySelectorAll('.chapter, .step-card, .contact-closing, .contact-destination, .closing-meta')
      .forEach(element => this.observer.observe(element));
    window.addEventListener('resize', this.measure);
    this.reduced.addEventListener('change', this.measure);
    this.measure();
  }

  private readonly measure = (): void => {
    const origin = this.journey.getBoundingClientRect();
    const top = origin.top + scrollY;
    const position = (selector: string): number => {
      const element = this.journey.querySelector<HTMLElement>(selector)!;
      return element.getBoundingClientRect().top + scrollY;
    };
    const experience = position('#experience-1');
    const stack = position('#stack');
    const contact = position('#contact');
    const mobile = innerWidth <= 960;
    this.desktop = !mobile;
    const timeline = this.journey.querySelector('.experience')!.getBoundingClientRect();
    const xExperience = timeline.left - origin.left + (mobile ? 6 : timeline.width / 2);
    const camera = innerHeight * .5;
    this.experienceStart = experience;
    this.start = experience - innerHeight * .95;
    const underline = this.destination.querySelector('.contact-underline')!.getBoundingClientRect();
    const cardEdge = (selector: string): number => Math.min(origin.width + (mobile ? 12 : 0),
      this.journey.querySelector(selector)!.getBoundingClientRect().right - origin.left + 24);
    const experienceSteps = () => Array.from(this.journey.querySelectorAll<HTMLElement>('.experience .content-step')).map(step => {
      const rect = step.getBoundingClientRect();
      return {x:xExperience,y:rect.top+scrollY+rect.height/2-top,scroll:rect.top+scrollY};
    });
    const xClosing = Math.max(cardEdge('#stack'), cardEdge('#contact'));
    const stackBorder = cardLeftBorder(this.journey.querySelector<HTMLElement>('.stack-panel')!, this.journey);
    const stackLeft = Math.min(...stackBorder.map(point => point.x));
    // Beside Contact's text, but never outside the Stack border it leaves from.
    const contactLane = Math.max(stackLeft,
      this.journey.querySelector('.contact-closing')!.getBoundingClientRect().left - origin.left - 28);
    const arrival = contactArrivalPoints({
      stackTop: stack, contactTop: contact, journeyTop: top, viewportHeight: innerHeight,
      maxScroll: document.documentElement.scrollHeight - innerHeight,
      startX: cardEdge('.project-card'), edgeX: mobile ? xClosing : contactLane,
      targetX: (mobile ? underline.left : underline.right) - origin.left,
      targetY: underline.top + underline.height / 2 + scrollY,
      desktopMotion: this.desktop && !this.reduced.matches,
    });
    let route: GuidePoint[];
    this.onBorder.clear();
    if (mobile) {
      const projects = position('#projects-1');
      const turn = projects - innerHeight * .48;
      const xProjects = cardEdge('.project-card');
      route = [
        {x:xExperience,y:this.start+camera-top,scroll:this.start},
        ...experienceSteps(),
        {x:xExperience,y:turn+camera-top,scroll:turn},
        {x:xProjects,y:turn+camera-top,scroll:turn+innerHeight*.28},
        {x:xProjects,y:projects+camera-top,scroll:projects},
        ...arrival,
      ];
    } else {
      // Desktop: the centre line meets the first project, then the bike stays on the
      // left of every card, next to the text, down to the email in Contact.
      // `height` is where on screen (as a share of the viewport) the bike is at that point.
      const at = (x: number, y: number, height: number): GuidePoint => {
        const point = {x, y, scroll: y + top - innerHeight * height};
        route.push(point);
        return point;
      };
      route = [
        {x:xExperience,y:this.start+camera-top,scroll:this.start},
        ...experienceSteps(),
      ];
      const cards = this.journey.querySelectorAll<HTMLElement>('.project-card');
      cards.forEach((card, index) => {
        const border = cardLeftBorder(card, this.journey);
        const left = Math.min(...border.map(point => point.x));
        const bottom = border[border.length - 1].y;
        if (!index) {
          at(xExperience, border[0].y, .75);
          border.slice(0, -1).forEach(point => this.onBorder.add(at(point.x, point.y, .5)));
        } else {
          // Scroll is filled in below, keeping one steady pace between two stops.
          at(left, border.find(point => point.x === left)!.y, 0).scroll = NaN;
        }
        // Each stop finds the bike further down its card, so it reads as progress.
        // The rest point divides every card evenly: with N projects each one owns 1/N
        // of the ride, sliding from 20% down the first card to 85% down the last.
        const stop = position('#' + card.closest('.content-step')!.id);
        const share = cards.length > 1 ? index / (cards.length - 1) : 1;
        const rest = Math.min(border[0].y + (bottom - border[0].y) * (.2 + share * .65),
          stop + innerHeight * .86 - top);
        const pause = {x:left, y:rest, scroll:stop};
        route.push(pause);
        this.onBorder.add(pause);
        const end = at(left, bottom, 0);
        end.scroll = NaN;
        this.onBorder.add(end);
      });
      // Leave along the last card's bottom edge, enter Stack from above like Projects,
      // and come out underneath it, so every turn happens on a border.
      const stackBottom = stackBorder[stackBorder.length - 1].y;
      this.onBorder.add(at(xExperience, route[route.length - 1].y, .55));
      at(xExperience, stackBorder[0].y, .64);
      stackBorder.slice(0, -1).forEach(point => this.onBorder.add(at(point.x, point.y, .47)));
      this.onBorder.add(at(stackLeft, stackBottom, .68));
      this.onBorder.add(at(contactLane, stackBottom, .6));
      route.push(...arrival.slice(-2));
      const leg = (index: number): number => Math.hypot(route[index].x - route[index - 1].x, route[index].y - route[index - 1].y);
      route.forEach((point, index) => {
        if (!Number.isNaN(point.scroll)) return;
        const from = route[index - 1];
        let next = index, distance = leg(index);
        while (Number.isNaN(route[next].scroll)) distance += leg(++next);
        point.scroll = from.scroll + (route[next].scroll - from.scroll) * leg(index) / distance;
      });
      // Very short or tall screens must still never run the route backwards.
      route.forEach((point, index) => {
        if (index) point.scroll = Math.max(point.scroll, route[index - 1].scroll);
      });
    }
    this.points = route;
    this.lengths = [0];
    this.points.slice(1).forEach((point,index) => {
      const previous=this.points[index];
      this.lengths.push(this.lengths[index]+Math.hypot(point.x-previous.x,point.y-previous.y));
    });
    const d='M'+this.points.map(point=>`${point.x} ${point.y}`).join(' L');
    this.svg.querySelector('.guide-tail')!.setAttribute('d',d);
    this.svg.querySelector('.guide-line')!.setAttribute('d',this.points.map((point,index)=>
      `${!index || this.onBorder.has(point) ? 'M' : 'L'}${point.x} ${point.y}`).join(' '));
    this.svg.setAttribute('viewBox',`0 0 ${origin.width} ${origin.height}`);
    this.svg.setAttribute('preserveAspectRatio','none');
    this.draw(scrollY);
  };

  draw(scroll: number): void {
    if (!this.points.length) return;
    this.setVisibility(profileHandoff(scroll,this.experienceStart,innerHeight));
    const end = this.points[this.points.length - 1].scroll;
    // A small deadband prevents a trackpad resting near the endpoint from
    // repeatedly restarting the completion pulse.
    this.arrived = scroll >= end - 1 || (this.arrived && scroll >= end - 12);
    this.svg.classList.toggle('is-arrived', this.arrived);
    this.destination.classList.toggle('is-arrived', this.arrived);
    if (this.arrived) {
      window.clearTimeout(this.travelTimer);
      this.svg.classList.remove('is-travelling');
    } else if (Math.abs(scroll-this.lastScroll)>1 && !this.reduced.matches) {
      this.svg.classList.add('is-travelling');
      window.clearTimeout(this.travelTimer);
      this.travelTimer=window.setTimeout(()=>this.svg.classList.remove('is-travelling'),160);
    }
    this.lastScroll=scroll;
    let index=1;
    while(index<this.points.length-1 && this.points[index].scroll<scroll) index++;
    const from=this.points[index-1],to=this.points[index];
    const progress=Math.max(0,Math.min(1,(scroll-from.scroll)/Math.max(1,to.scroll-from.scroll)));
    const docking = index === this.points.length - 1;
    const t = docking ? (this.arrived ? 1 : dockingProgress(progress, this.reduced.matches, this.desktop)) : progress;
    const x=from.x+(to.x-from.x)*t,y=from.y+(to.y-from.y)*t;
    let angle=Math.atan2(to.y-from.y,to.x-from.x)*180/Math.PI-90;
    if (docking && this.desktop && !this.reduced.matches && !this.arrived && progress < .22) {
      // Finish rotating while the bike is still moving slowly around the corner.
      const previous=this.points[index-2];
      const previousAngle=Math.atan2(from.y-previous.y,from.x-previous.x)*180/Math.PI-90;
      const turn=progress/.22;
      const delta=(angle-previousAngle+540)%360-180;
      angle=previousAngle+delta*turn*turn*(3-2*turn);
    }
    this.svg.querySelector('.guide-head')!.setAttribute('transform',`translate(${x} ${y}) rotate(${angle})`);
    const distance=this.lengths[index-1]+(this.lengths[index]-this.lengths[index-1])*t;
    const tail=Math.min(280,innerHeight*.3,distance);
    const trail=this.svg.querySelector('.guide-tail')!;
    trail.setAttribute('stroke-dasharray',`${tail} ${this.lengths[this.lengths.length-1]+280}`);
    trail.setAttribute('stroke-dashoffset',String(tail-distance));
    // Reduced motion keeps the location cue, without the luminous trailing effect.
    (trail as SVGPathElement).style.opacity=this.reduced.matches || this.arrived ? '0' : '.65';
  }

  private setVisibility(alpha: number): void {
    this.targetOpacity=alpha;
    if (this.reduced.matches) {
      cancelAnimationFrame(this.fadeFrame); this.fadeFrame=0;
      this.opacity=alpha; this.svg.style.opacity=String(alpha);
      this.svg.classList.toggle('is-visible',alpha>.005);
      return;
    }
    if (!this.fadeFrame && Math.abs(this.opacity-alpha)>.001) {
      this.lastFade=performance.now();
      this.fadeFrame=requestAnimationFrame(this.fade);
    }
  }

  private readonly fade = (now: number): void => {
    const dt=Math.min(.1,(now-this.lastFade)/1000);
    this.lastFade=now;
    this.opacity+=(this.targetOpacity-this.opacity)*(1-Math.exp(-dt*5));
    if (Math.abs(this.opacity-this.targetOpacity)<.002) this.opacity=this.targetOpacity;
    this.svg.style.opacity=String(this.opacity);
    this.svg.classList.toggle('is-visible',this.opacity>.005);
    this.fadeFrame=this.opacity===this.targetOpacity?0:requestAnimationFrame(this.fade);
  };

  destroy(): void {
    cancelAnimationFrame(this.fadeFrame);
    window.clearTimeout(this.travelTimer);
    this.observer.disconnect();
    window.removeEventListener('resize',this.measure);
    this.reduced.removeEventListener('change',this.measure);
    this.destination.classList.remove('is-arrived');
  }
}
