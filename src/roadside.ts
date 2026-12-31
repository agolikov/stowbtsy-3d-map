import { BAYS } from './facts.ts';
import { W, collide, heightAt, insideOf, nearestWay, onRoad, surfaceAt, waterAt } from './world.ts';

type Point = [number, number];
type Sign = { x: number; z: number; yaw: number };

/** What is left of a kerb beside the places for cars: they are driven into over no kerb. */
function pastBays(ax: number, az: number, bx: number, bz: number): [number, number, number, number][] {
  const dx = bx-ax, dz = bz-az, bay = BAYS.find(({ p }) => Math.min(az,bz) < p[1][1] && Math.max(az,bz) > p[0][1] && Math.abs(ax-p[0][0]) < 9 && Math.abs(bx-p[0][0]) < 9);
  if (!bay || Math.abs(dz) < .01) return [[ax,az,dx,dz]];
  const [s,e] = [(bay.p[0][1]-az)/dz,(bay.p[1][1]-az)/dz].sort((a,b) => a-b), left: [number, number, number, number][] = [];
  if (s > 0) left.push([ax,az,dx*s,dz*s]);
  if (e < 1) left.push([ax+dx*e,az+dz*e,dx*(1-e),dz*(1-e)]);
  return left;
}
/** A straight kerb meets a different ground plane on each grid line and diagonal.
 * Keep a single instance across nearly flat joins. */
export function kerbSpans(emit: (x: number, z: number, endX: number, endZ: number) => void) {
  for (const q of W.kerb) for (let j = 0; j + 3 < q.length; j += 2) for (const [x,z,dx,dz] of pastBays(q[j]/100,q[j+1]/100,q[j+2]/100,q[j+3]/100)) {
    const length = Math.hypot(dx,dz);
    if (length < .05) continue;
    const cuts = [0,1];
    const split = (a: number, d: number) => {
      const first = Math.floor(Math.min(a, a+d)/W.cell) + 1;
      for (let i = first; i * W.cell < Math.max(a, a+d); i++) cuts.push((i*W.cell-a)/d);
    };
    split(x,dx); split(z,dz); split(x+z,dx+dz);
    cuts.sort((a,b) => a-b);
    const y = cuts.map(t => heightAt(x+dx*t,z+dz*t));
    let a = 0;
    for (let b = 1; b < cuts.length; b++) {
      const span = cuts[b]-cuts[a];
      let fits = length*span <= 6;
      for (let i = a+1; i < b && fits; i++) {
        const h = y[a] + (y[b]-y[a]) * (cuts[i]-cuts[a])/span;
        if (Math.abs(y[i]-h) > .008) fits = false;
      }
      if (!fits && b > a+1) {
        emit(x+dx*cuts[a],z+dz*cuts[a],x+dx*cuts[b-1],z+dz*cuts[b-1]);
        a = b-1;
      }
    }
    emit(x+dx*cuts[a],z+dz*cuts[a],x+dx,z+dz);
  }
}

/** Work in the road frame. A driver approaching the zebra sees the front of
 * the sign on the right, even when the nearest free verge is around a bend. */
export function crossingSigns() {
  const signs: Sign[] = [];
  for (const [cx,cz,a,b,w] of W.cross) for (const side of [1,-1]) {
    const k = side / Math.hypot(a,b), u = a*k, v = b*k;
    let best = Infinity, post: Sign | undefined;
    for (const back of [2.4,2.1,2.8,3.3,4,5,6,-2.4,-3.3,-4,-5,-6]) {
      for (const margin of [.7,.5,1,1.4,1.9,2.5,3.2,4.2,5.4]) {
        // An asphalt apron or traffic island may be outside all driving lanes.
        // Prefer an unpaved shoulder, then the far edge of the zebra.
        const cost = Math.abs(back-2.4) + 1.3*Math.abs(margin-.7);
        if (cost >= best) continue;
        const x = cx-u*back-v*(w/2+margin), z = cz-v*back+u*(w/2+margin);
        const score = cost + (surfaceAt(x,z) === 'asphalt' ? 3 : 0);
        if (score >= best || onRoad(x,z,.45) || waterAt(x,z) > heightAt(x,z)) continue;
        if (signs.some(p => (p.x-x)**2+(p.z-z)**2 < 1.4**2)) continue;
        const path = nearestWay(x,z,3,way => way[0] >= 6 && way[0] <= 8);
        if (path && path.d < Math.max(.8, path.way[2]/2-.1)) continue;
        if (collide({x,z},.38,heightAt(x,z)).hit || insideOf(x,z) >= 0) continue;
        post = {x, z, yaw: Math.atan2(v,-u)};
        best = score;
      }
      if (best === 0) break;
    }
    if (post) signs.push(post);
  }
  return signs;
}

/** Short missing links across a grass strip, from a zebra to existing paving.
 * Stop at a road, wall or water. Never pave a route into an unmapped yard. */
export function crossingLinks() {
  const links: Point[][] = [];
  for (const [x,z,a,b,w] of W.cross) for (const side of [1,-1]) {
    const k = side/Math.hypot(a,b), u = -b*k, v = a*k;
    const at = (d: number, off = 0): Point => [x + u*d - v*off, z + v*d + u*off];
    let start = w/2;
    while (start < w/2+2 && surfaceAt(...at(start)) === 'asphalt') start += .2;
    if (surfaceAt(...at(start)) !== 'grass') continue;
    for (let d = start+.2; d <= start+7; d += .2) {
      const [x,z] = at(d), surface = surfaceAt(x,z);
      if (surface === 'asphalt' || surface === 'dirt' || waterAt(x,z) >= heightAt(x,z) || collide({x,z},.91,heightAt(x,z)).hit) break;
      if (surface !== 'path') continue;
      if (insideOf(x,z) < 0 && surfaceAt(...at(d+.35)) === 'path') {
        links.push([at(start-.25,-.95),at(d+.25,-.95),at(d+.25,.95),at(start-.25,.95)]);
      }
      break;
    }
  }
  return links;
}

/** Fit the distinct name boards on each wall in order of their mapped doors.
 * Two tenants can share an entrance. Leave a gap instead of drawing both at
 * the same depth and letting their letters flicker through each other. */
export function shopBoards(entries: typeof W.signs) {
  type Board = { bi: number; edge: number; text: string; slot: number; centre: number; width: number };
  const walls = new Map<string, Board[]>();
  entries.forEach(([bi,edge,text,t = .5],slot) => {
    const key = bi + ':' + edge, row = walls.get(key) ?? [];
    if (row.some(b => b.text.toLowerCase() === text.toLowerCase())) return;
    row.push({bi,edge,text,slot,centre:t,width:Math.min(4.2,1.6+text.length*.2)});
    walls.set(key,row);
  });
  const result = [];
  for (const row of walls.values()) {
    const {bi,edge} = row[0], b = W.blds[bi], p = b.p;
    const i = edge*2 % p.length, j = (i+2) % p.length;
    const dx = (p[j]-p[i])/100, dz = (p[j+1]-p[i+1])/100, length = Math.hypot(dx,dz);
    if (length < .5) continue;
    const inset = length*.03, gap = Math.min(.12, length*.06/row.length);
    const total = row.reduce((sum, board) => sum + board.width,0);
    const scale = Math.min(1,(length-2*inset-gap*(row.length-1))/total);
    let next = inset, remaining = total*scale + gap*(row.length-1);
    for (const board of row.sort((a,b) => a.centre-b.centre)) {
      const width = board.width*scale, height = Math.max(.34,width/8);
      const left = Math.max(next, Math.min(board.centre*length-width/2, length-inset-remaining));
      const t = (left+width/2)/length;
      const x = p[i]/100 + dx*t + dz/length*.16, z = p[i+1]/100 + dz*t - dx/length*.16;
      const y = b.y1 + Math.min(b.t === 0 ? 2.5 : 2.72, b.h-height-.12);
      result.push({...board,centre:left+width/2,width,height,x,y,z,yaw:Math.atan2(dz,-dx)});
      next = left+width+gap;
      remaining -= width+gap;
    }
  }
  return result;
}
