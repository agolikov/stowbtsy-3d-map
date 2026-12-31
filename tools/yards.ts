/** Lays the fences and trees of the front yards out, into public/world/yards.json: node tools/yards.ts
 * Run after a change of src/yards.ts, facts.ts, houses.ts or setback.ts and after the town is rebuilt; then node tools/pavements.ts. */
import { readFile, writeFile } from 'node:fs/promises';
import { loadWorld } from '../src/world.ts';
import { layYards } from '../src/yards.ts';

const root = new URL('../public/', import.meta.url), get = globalThis.fetch; let text = '';
globalThis.fetch = async path => new Response(await readFile(new URL(String(path), root)));
await loadWorld(() => {}, (W, trees, around) => { const laid = layYards(W, trees, around); text = JSON.stringify(laid); console.log(laid.fence.length, 'pieces of fence,', laid.gone.length, 'gone,', laid.kinds.length / 3, 'trees changed,', laid.more.length / 4, 'planted'); return laid; });
globalThis.fetch = get; await writeFile(new URL('world/yards.json', root), text);
