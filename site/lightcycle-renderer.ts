import mesh from './lightcycle/upitis-mesh.json';

type Point = [number, number, number];
type Bike = { x: number; y: number; heading: number; color: string };
// Screen X/Y and reciprocal camera distance (larger values are nearer).
type Project = (x: number, y: number, z: number) => Point;

// Complete Upitis source mesh, uniformly scaled to the existing traffic footprint.
// Attribution and adaptation details: lightcycle/CREDITS.txt (CC BY 4.0).
const LENGTH = 70;
const normals = mesh.faces.map(([a, b, c]) => {
  const p = mesh.vertices[a], q = mesh.vertices[b], r = mesh.vertices[c];
  const u = q.map((v, i) => v - p[i]), v = r.map((n, i) => n - p[i]);
  const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const length = Math.hypot(...normal) || 1;
  return normal.map(n => n / length);
});
const palettes = new Map<string, number[][]>();

function faceColors(color: string, heading: number): number[][] {
  const key = color + heading;
  let colors = palettes.get(key);
  if (colors) return colors;
  const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  const angle = heading * Math.PI / 2, cos = Math.cos(angle), sin = Math.sin(angle);
  colors = mesh.faces.map((face, i) => {
    const [x, y, z] = normals[i];
    const light = Math.max(0, (x * cos - y * sin) * .25 + (x * sin + y * cos) * -.45 + z * .85);
    const shade = .48 + light * .52;
    const material = mesh.materials[face[3]];
    const base = material === 'hull' ? rgb
      : material === 'chassis' ? rgb.map(v => 105 + v * .22)
      : material === 'windows' ? [7, 19, 25] : [5, 12, 17];
    return base.map(v => Math.round(v * shade));
  });
  palettes.set(key, colors);
  return colors;
}

/** Depth-test each pixel, including overlapping carenados and wheel dishes. */
export function rasterizeTriangle(points: Point[], color: number[], pixels: Uint8ClampedArray,
  depth: Float32Array, width: number, height: number): void {
  const [a, b, c] = points;
  const area = (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
  if (Math.abs(area) < 1e-8) return;
  const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const maxX = Math.min(width-1, Math.ceil(Math.max(a[0], b[0], c[0])));
  const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const maxY = Math.min(height-1, Math.ceil(Math.max(a[1], b[1], c[1])));
  for (let y=minY; y<=maxY; y++) for (let x=minX; x<=maxX; x++) {
    const px=x+.5, py=y+.5;
    const u=((b[0]-px)*(c[1]-py)-(b[1]-py)*(c[0]-px))/area;
    const v=((c[0]-px)*(a[1]-py)-(c[1]-py)*(a[0]-px))/area;
    const w=1-u-v;
    if (u < -1e-7 || v < -1e-7 || w < -1e-7) continue;
    const z=u*a[2]+v*b[2]+w*c[2], index=y*width+x;
    if (z < depth[index]) continue;
    depth[index]=z;
    pixels[index*4]=color[0]; pixels[index*4+1]=color[1];
    pixels[index*4+2]=color[2]; pixels[index*4+3]=255;
  }
}

export function rasterizeLightcycle(bike: Bike, project: Project) {
  const angle=bike.heading*Math.PI/2, cos=Math.cos(angle), sin=Math.sin(angle);
  const points=mesh.vertices.map(([x,y,z])=>project(
    bike.x+LENGTH*(x*cos-y*sin), bike.y+LENGTH*(x*sin+y*cos), z*LENGTH));
  const left=Math.floor(Math.min(...points.map(p=>p[0])))-1;
  const top=Math.floor(Math.min(...points.map(p=>p[1])))-1;
  const width=(Math.ceil(Math.max(...points.map(p=>p[0])))-left+1)*2;
  const height=(Math.ceil(Math.max(...points.map(p=>p[1])))-top+1)*2;
  const pixels=new Uint8ClampedArray(width*height*4);
  const depth=new Float32Array(width*height).fill(-Infinity);
  const local: Point[]=points.map(([x,y,z])=>[(x-left)*2,(y-top)*2,z]);
  const colors=faceColors(bike.color,bike.heading);
  mesh.faces.forEach(([a,b,c],i)=>rasterizeTriangle([local[a],local[b],local[c]],colors[i],pixels,depth,width,height));
  return {pixels,width,height,left,top};
}

let surface: HTMLCanvasElement | undefined;
/** Composite a tiny supersampled mesh tile into the existing 2D scene. */
export function drawLightcycle(ctx: CanvasRenderingContext2D, bike: Bike, project: Project): void {
  const tile=rasterizeLightcycle(bike,project);
  surface ??= document.createElement('canvas');
  surface.width=tile.width; surface.height=tile.height;
  surface.getContext('2d')!.putImageData(new ImageData(tile.pixels,tile.width,tile.height),0,0);
  ctx.drawImage(surface,tile.left,tile.top,tile.width/2,tile.height/2);
}
