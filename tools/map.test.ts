/** Check the shipped town, without a renderer or network. Run with node --test tools/map.test.ts. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { F, W, arr, collide, deckAt, groundAt, heightAt, insideOf, loadWorld, nearestWay, node, onRoad, surfaceAt, surfaceTriangle, waterAt } from '../src/world.ts';
import { crossingLinks, crossingSigns, kerbSpans, shopBoards } from '../src/roadside.ts';
import { footing, layPavements, spots, zebraAt } from '../src/pavement.ts';

const fetchOriginal = globalThis.fetch;
try {
  globalThis.fetch = async path => new Response(await readFile(new URL('../public/' + path, import.meta.url)));
  await loadWorld(() => {});
} finally {
  globalThis.fetch = fetchOriginal;
}

test('each zebra has two signs outside driving lanes and clear of foot traffic', () => {
  const signs = crossingSigns();
  assert.equal(signs.length, W.cross.length * 2);
  for (const [i, {x,z,yaw}] of signs.entries()) {
    const [cx,cz,u,v,width] = W.cross[i >> 1], side = i % 2 ? -1 : 1;
    assert.ok(!onRoad(x,z,.44) && insideOf(x,z) === -1);
    assert.ok(((z-cz)*u - (x-cx)*v)*side > width/2+.4);
    assert.ok((v*Math.sin(yaw) - u*Math.cos(yaw))*side > .99);
    assert.ok(signs.every((p,j) => i === j || Math.hypot(p.x-x,p.z-z) >= 1.4));
    const foot = nearestWay(x,z,2,way => way[0] >= 6 && way[0] <= 8);
    assert.ok(!foot || foot.d >= .8);
  }
});

test('pavement links reach existing paths and stay clear of obstacles', () => {
  const links = crossingLinks();
  assert.ok(links.length > 0);
  for (const [a,b,c,d] of links) {
    const x = (b[0]+c[0])/2, z = (b[1]+c[1])/2;
    assert.equal(surfaceAt(x,z), 'path');
    for (let t = .1; t <= 1; t += .1) {
      const px = t*x + (1-t)*(a[0]+d[0])/2, pz = t*z + (1-t)*(a[1]+d[1])/2;
      assert.equal(collide({x:px,z:pz},.3,heightAt(px,pz)).hit,0);
      assert.ok(waterAt(px,pz) < heightAt(px,pz));
    }
  }
});

test('kerbs follow the terrain to within a centimetre', () => {
  let total = 0;
  kerbSpans((x,z,a,b) => {
    const h = heightAt(x,z), y = heightAt(a,b);
    total += Math.hypot(a-x,b-z);
    for (let i = 1; i < 16; i++) {
      const t = i/16;
      const diff = h + (y-h)*t - heightAt(x+(a-x)*t,z+(b-z)*t);
      assert.ok(Math.abs(diff) < .01);
    }
  });
  const expected = W.kerb.reduce((sum,p) => {
    for (let i = 2; i < p.length; i += 2) sum += Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1])/100;
    return sum;
  }, 0);
  assert.ok(total > expected*.999);
});

test('ground underfoot matches mapped triangles, including paving without a path centreline', () => {
  for (const [layer,kind] of [['asph','asphalt'],['pave','path'],['dirt','dirt']] as const) {
    const p = arr(layer), s = arr(layer+'_s');
    for (let k = 0; k < s.length-1; k++) for (let i = 2*s[k]; i < 2*s[k+1]; i += 6) {
      const area = Math.abs((p[i+2]-p[i])*(p[i+5]-p[i+1]) - (p[i+4]-p[i])*(p[i+3]-p[i+1])) / 20000;
      if (area < .1) continue; // thin slivers along rounded edges can overlap another surface
      const x = (p[i]+p[i+2]+p[i+4])/300 + k%W.nch*W.chunk - W.half;
      const z = (p[i+1]+p[i+3]+p[i+5])/300 + Math.floor(k/W.nch)*W.chunk - W.half;
      assert.equal(surfaceAt(x,z),kind);
    }
  }
});

test('no sharp humps on the paved street network inside the playing area', () => {
  for (const [cls,,,flags,ids] of W.ways) {
    if (cls > 3 || (flags & (F.dirt | F.bridge))) continue;
    for (let i = 1; i < ids.length; i++) {
      const [x,z] = node(ids[i-1]), [a,b] = node(ids[i]), len = Math.hypot(a-x,b-z);
      const u = (a-x)/len, v = (b-z)/len;
      for (let t = 0; t < len; t++) {
        const px = x+u*t, pz = z+v*t;
        if (Math.max(Math.abs(px),Math.abs(pz)) > 3770) continue;
        const h = heightAt(px,pz), next = heightAt(px+u,pz+v);
        assert.ok(Math.abs(next-h) < .16);
        assert.ok(Math.abs(next + heightAt(px-u,pz-v) - 2*h) < .14);
      }
    }
  }
});

test('bridge approaches meet the bank and no footbridge passes through water', () => {
  for (const d of W.decks) {
    if (d.k === 'rail' || d.rails) continue;
    const p = d.pts;
    for (const i of [0,p.length-3]) {
      const x = p[i], z = p[i+2];
      if (Math.max(Math.abs(x),Math.abs(z)) > W.half) continue;
      assert.ok(Math.abs(p[i+1]-heightAt(x,z)) < .1, String(d.id));
    }
    for (let j = 0; j+5 < p.length; j += 3) for (let i = 0; i <= 12; i++) {
      const x = p[j]+(p[j+3]-p[j])*i/12, z = p[j+2]+(p[j+5]-p[j+2])*i/12;
      if (Math.max(Math.abs(x),Math.abs(z)) > W.half) continue;
      const h = p[j+1]+(p[j+4]-p[j+1])*i/12;
      assert.ok(Math.abs(deckAt(x,z,h)-h) < .025, String(d.id));
      if (d.k === 'foot') assert.ok(h > waterAt(x,z));
    }
  }
});

test('station fence blocks the ground path but not the deck above it', () => {
  const x = 550.85, z = 486.92;
  assert.ok(collide({x,z},.3,heightAt(x,z)).hit > 0);
  assert.equal(collide({x,z},.3,groundAt(x,z)).hit,0);
});

test('shop signs fit below the roof and do not overlap at shared entrances', () => {
  const boards = shopBoards(W.signs);
  assert.ok(boards.length > 0);
  for (const [i,a] of boards.entries()) {
    const b = W.blds[a.bi];
    assert.ok(a.y + a.height < b.y1+b.h);
    assert.ok(a.centre >= a.width/2);
    for (const other of boards.slice(i+1)) {
      if (other.bi !== a.bi || other.edge !== a.edge) continue;
      assert.notEqual(other.text.toLowerCase(),a.text.toLowerCase());
      assert.ok(Math.abs(other.centre-a.centre) > (a.width+other.width)/2);
    }
  }
});

test('people keep to the pavements and cross a street only by a zebra', async () => {
  for (const p of crossingLinks()) for (let i = 1; i+1 < p.length; i++) surfaceTriangle('path', ...p[0], ...p[i], ...p[i+1]);
  layPavements(JSON.parse(await readFile(new URL('../public/world/walk.json', import.meta.url), 'utf8')));
  assert.ok(spots.length > 5000);
  const zebras = new Set<number>(); let paved = 0, bare = 0;
  for (const [i,a] of spots.entries()) for (const t of a.to) {
    const b = spots[t]; if (t < i) continue;
    const n = Math.max(2, Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.5));
    for (let k = 0; k <= n; k++) {
      const x = a.x+(b.x-a.x)*k/n, z = a.z+(b.z-a.z)*k/n, on = footing(x,z);
      if (on === 'zebra') zebras.add(zebraAt(x,z));
      if (on) { paved++; continue; }
      if (deckAt(x,z,1e9) > -1e8) continue;
      assert.notEqual(surfaceAt(x,z), 'asphalt', `out on the street at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      bare++;
    }
  }
  assert.ok(bare < paved*.01, `${bare} of ${paved} off the paving`);
  assert.ok(zebras.size > W.cross.length*.85, `${zebras.size} zebras in use`);
});
