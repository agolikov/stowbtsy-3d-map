import type { Bld, Way } from './world';

/** Front yards along the streets as photographs from the road show them: the fence and the trees. The plan and what is done: STREETS.md.
 *  Nothing is measured in a photograph. A tree is told by its house, by the side of it and by a height judged by eye, a fence by its make, colour and height;
 *  where they stand follows from the map: the fence behind the pavement, the trees beside the walls, on the nearest free spot.
 *  A tree which the canopy map has near that spot already keeps its place and only gets its kind and height.
 *
 *  'L birch 7, R apple 4 | sheet 7a2f42 1.5 posts' — looking from the street at the house: L and R beside it, LL and RR farther on, l and r before its corners, F before the middle, B behind.
 *  The fence: picket, sheet, boards, mesh, brickfence, slab, lattice, hedge, `balus` (concrete with balusters above a solid foot) or `petal` (concrete flowers in a frame); its colour, two with a slash:
 *  every other board of a picket, the upper and the lower part of slab and balus, pattern and frame of petal and lattice; its height; `posts` for stone posts, with a colour if they are not grey.
 *  A yard without `|` keeps the fence it had. */
export const KINDS = ['pine', 'birch', 'linden', 'maple', 'spruce', 'apple', 'willow', 'bush', 'poplar', 'thuja'];
/** Height and half the width of each kind at scale 1, as in `trees.ts`. */
const SIZE = [[19, 3.3], [15, 2.9], [14, 4.2], [13, 4.3], [18, 3.2], [5.2, 2.4], [10, 4.2], [2.4, 1.5], [20, 2], [4, .8]];
export interface Look { kind: string; colour: number; second?: number; h: number; /** the colour of stone posts, 0 without them */ posts: number; gate: boolean }
export type Fence = [style: number, seed: number, points: number[], look?: Look];

export const YARDS: Record<string, Record<number, string>> = {
  // seen in April 2024; the even side from the church to the park, then the odd one
  'Ленинская улица': {
    48184748: 'F apple 4.5, R apple 4, L apple 4.5 | mesh 3a3c40 1.3', 48184759: 'R apple 5, R apple 4, F linden 14 | lattice a9aba8 1.5', 48184760: 'F linden 14, F maple 5 | sheet 4a2a2e 1.8 posts', 48184761: 'R thuja 3.5, R thuja 3 | slab 8a8a84 1.6',
    48184829: 'F thuja 2.5, F thuja 2.5, F thuja 2.5, R apple 5, R apple 5.5 | sheet 6a2434 1.7', 48184620: 'L linden 12 | boards 4a3034 1.6', 48184999: 'F linden 11, F apple 3.5, L spruce 6 | lattice 3a3234 1.5', 48184998: 'L maple 8 | lattice 3a3234 1.6',
    48184997: '| picket 4a3032 1.6', 48184983: '| sheet 6f2436 1.8 posts', 48185017: 'L linden 10 | sheet 4a5058 1.7', 48185027: 'R apple 5 | lattice c9a092 1.6',
    48183696: '| sheet 3a2a2a 1.9', 48186665: 'R apple 6 | sheet 3a2c2e 1.6', 48186664: 'F birch 12 | sheet 5a2a30 1.7 posts', 48186662: 'F birch 11, F linden 9, R thuja 5, R thuja 5, R thuja 5 | lattice 6a3236 1.5',
    48186661: 'F linden 10 | boards 7a3f38 1.6', 48186660: 'F linden 11 | picket 4a2e34 1.7 posts', 48186659: 'F apple 5, F maple 9 | mesh 8a5a4c 1.4', 48186628: 'F apple 5, R apple 5.5, L apple 5 | lattice a5a49a 1.7',
    48186622: 'F apple 6, L apple 6 | lattice 1f5a48 1.5', 48184724: 'R maple 5, F maple 5 | slab a5a8a6 1.5', 48184763: 'L bush 2.4 | picket 2f5a48 1.2', 48184762: '| lattice 8fd0c4 1.3',
    48184765: 'F maple 6 | lattice c9cccc 1.2', 48184764: '| sheet 23507a 1.4', 48184649: 'F apple 4, R apple 4.5 | sheet 1f5a48 1.4', 48184834: 'L apple 5 | picket 3a2c30 1.5',
    48184840: 'F linden 8, F linden 7 | picket 2c2a30 1.4', 48184994: 'F linden 6 | sheet 5a3034 1.3', 48185018: 'F linden 6 | slab d5d8d8 1.5', 48186636: 'F apple 6 | sheet 4f2c34 1.5',
    48186624: 'F apple 5, F maple 5 | sheet 4f2c34 1.5', 48186667: 'F linden 5 | sheet 4a2c30 1.5 posts', 48186668: 'F linden 5, F linden 5 | picket 5a3a38 1.4 posts', 48186666: 'F apple 5 | sheet 3a2c34 1.6',
    48186658: 'F apple 5 | sheet 3a2c34 1.6', 971773007: 'F apple 5 | sheet 2f4a44 1.4', 48186685: '| sheet 5a2436 1.6', 48186683: 'F apple 5 | sheet 1f4a44 1.4',
    48186682: 'F apple 5 | picket 2f3a44 1.4', 48186672: 'F apple 5, F maple 6 | picket 2f3a44 1.4', 48186689: 'F linden 6, F linden 6 | sheet 5a2a34 1.3', 48187197: 'F apple 3.5, R maple 7 | sheet 4a2a2c 1.3',
    48187198: 'F linden 7 | sheet 4a2a2c 1.4', 48187258: 'F linden 6.5, F linden 6.5', 48187259: 'F linden 6.5, F linden 6.5', 48187260: 'F linden 6.5, F linden 6.5',
    963581000: 'F bush 3, F thuja 3 | sheet 4a3230 1.8',
  },
  // seen in December 2024; the odd side, then the even one
  'улица Строителей': {
    48186310: 'F birch 12, F spruce 5, F birch 11 | sheet 2a8090 1.4 posts d0c0a8', 48186305: 'F bush 1.8 | sheet 4a2a26 1.7 posts', 48186325: 'F apple 4 | lattice 6a2a26 1.5', 48186326: 'R apple 4 | picket 2a3a34 1.4 posts',
    48186328: 'F apple 4, L spruce 7, L spruce 6, L thuja 5, L thuja 5 | boards 2c3034 1.6', 48186322: 'F spruce 9, F spruce 8, F thuja 7 | hedge 4a6a3a 1', 48186321: 'R thuja 6, R thuja 6, F bush 1.8', 48186320: 'F apple 4, F apple 4, L apple 4, R thuja 3 | lattice 2a4a40 1.4 posts',
    48186293: 'L spruce 8 | lattice 2a5a48 1.5 posts', 48186443: 'R apple 5, R apple 5, L thuja 3 | sheet 5a2230 1.9 posts', 48186457: 'F bush 3 | sheet 4a2026 1.5 posts c8a898', 48186447: 'F spruce 4, F thuja 5, L thuja 6, L thuja 6, F bush 2.2 | sheet 3a2226 1.8 posts',
    48186445: 'L spruce 8 | slab cfae98 1.7', 48186458: 'F spruce 8 | balus d8c8b4/cbb8a4 1.9', 48186452: 'F thuja 6, F thuja 6, F thuja 6, F thuja 5 | sheet 2a2a2c 1.4 posts ece4d8', 48186433: '| lattice 4a2a2a 1.4 posts',
    48186432: 'F apple 4.5 | lattice 3e2622 1.5 posts', 48186501: 'F apple 4, F apple 4 | lattice 5a2028 1.5', 48186503: 'F apple 4, F apple 4, L apple 5.5 | lattice 4a2226 1.5', 48186502: 'F apple 5, F apple 4.5 | slab e09a84 1.5',
    48186504: 'L thuja 7, L thuja 7, F apple 4 | sheet 4a2a2c 1.6', 48186505: 'F thuja 8, F thuja 8, F apple 5 | sheet 3a2a2c 1.4 posts ece4d8', 48186012: 'R thuja 5, R thuja 5, F thuja 4, F thuja 4, F thuja 4 | picket 4a4c52 1.4 posts', 48186816: 'F thuja 4, F thuja 4, F apple 5.5, L spruce 5, L birch 8 | lattice 1f5a48 1.5',
    527632972: 'L apple 6, L maple 7 | slab d4d2cc 1.8', 48186454: 'F thuja 2.5, F thuja 2.5, F thuja 2.5, F thuja 2.5 | slab 8f8f8a 1.4', 48186456: 'F spruce 8, F apple 4 | slab 8f8f8a 1.4', 48186440: 'F thuja 3.5, F thuja 2.5, F thuja 2.5, R willow 4.5 | lattice c9c8c0 1.3',
    48186460: 'F spruce 5.5, R thuja 5, L thuja 3 | sheet 4a2a30 1.6 posts', 48186461: 'F thuja 4, F thuja 4 | sheet 5a2834 1.6 posts', 48186462: 'F apple 5.5, F thuja 2.5 | lattice a39a92 1.5', 48186463: 'F apple 4.5 | sheet 3a2a30 1.7',
    48186494: 'R thuja 7, R thuja 7, R thuja 7, R thuja 7, F bush 2 | picket 6f7274 1.5 posts', 48186496: 'F apple 4 | sheet 5a2630 1.7 posts', 48186495: 'R thuja 5.5, R thuja 6.5 | sheet 7f93ac 1.7 posts', 48186497: 'F apple 4 | lattice 8a3a30 1.4',
    48186499: 'F thuja 3, F thuja 3, F thuja 3, F apple 4, R bush 2.4 | picket 8a8f92 1.3', 48186498: 'F apple 4.5, F apple 4.5, F apple 4.5 | boards 5a3a30 1.6 posts', 48186500: 'F apple 4, F apple 4 | boards 5a2a28 1.5 posts f0ece4', 48185936: 'F apple 4.5, R spruce 8, F bush 1.8 | lattice e4e4e0 1.2',
    48185933: 'F thuja 5, F thuja 4.5 | slab a09c94 1.5', 48186962: 'F thuja 5, F apple 4 | balus b0aaa0/b0aaa0 1.3', 48186963: 'L thuja 5, F apple 4 | sheet 3a2830 1.7',
  },
  // seen in July 2024; the odd side, then the even one
  'Товарная улица': {
    48185495: 'F maple 7, F maple 6, F bush 3', 48185494: 'F maple 6, F bush 3', 48185516: 'R apple 5, R apple 5, R bush 2.6 | picket 4a9a8c 1.2', 48185526: 'F bush 2.6, R apple 5 | petal 2f4f90/d8c878 1.4',
    48185527: 'F apple 6, F maple 6 | picket 3fa08c/d8c48a 1.3', 48185524: 'F maple 7, F linden 7, F apple 5 | picket 1f5a48 1.6', 48185523: 'F bush 3, F bush 3, R apple 5 | mesh 3a5a50 1.3', 48185533: 'F maple 8, F maple 6 | sheet 1f5a48 1.9',
    48185546: 'F bush 3 | picket 4a3a34 1.3 posts', 48185545: 'R bush 2 | picket 6a2f30 1.5', 48185543: 'R apple 5 | sheet 6f3a42 1.9', 48185503: 'F bush 2.4, F bush 2.4, F bush 2.4, F bush 2.4, F maple 7 | picket 3a2a28 1.7 posts',
    48185490: 'F thuja 4, F bush 3 | picket 4a3430 1.3 posts', 48185489: 'F bush 1.8, F bush 1.8, F bush 1.8, F apple 5, F apple 5', 48185522: 'F bush 3 | picket 1f5a40 1.6', 48185534: 'F maple 9, F spruce 10, F apple 5 | picket 4a4440 1.2',
    48185541: 'R apple 5, R maple 6 | picket 2f6a54 1.6', 48185542: '| sheet 5a2f2c 1.8', 48185540: 'F bush 3 | picket 8a3f38 1.4', 48185537: '| brickfence 9a4a3a 1.6',
    48185539: 'L thuja 3, L thuja 3, L apple 5 | brickfence 9a4a3a 1.6',
  },
  // seen in November 2024; the north side, then the south one
  'улица 17 Сентября': {
    931836319: 'F linden 15, L thuja 4, L apple 4 | sheet 6a2430 1.6', 931836320: 'F thuja 5, F bush 2.5 | sheet 1f5a40 1.5', 931836321: 'F maple 9, F bush 4, F bush 3', 931836327: 'R bush 2, R bush 2, R bush 2 | boards 6a5a3a 1.4',
    931836329: 'F bush 3 | sheet 3a3c42 1.6 posts', 931836328: '| sheet 3a3c42 1.6 posts', 931836326: 'F bush 3, F bush 3, F apple 5 | sheet 1f4a40 1.7 posts', 931836323: 'F apple 5, L spruce 9, L thuja 5, L thuja 5, L thuja 5 | slab b0aaa4 1.5',
    1157121961: 'F thuja 4 | picket 3a5a4c 1', 593153509: 'F bush 4, F bush 4', 593153741: '| sheet 24403a 1.8', 48185480: '| sheet 1f5a4a 1.9',
    48185479: 'F bush 4 | hedge 4a5a34 2', 48185478: 'F bush 2, F bush 2, F apple 6 | hedge 6a2c34 1.2', 48185476: 'F bush 1.6, F bush 1.6, F bush 1.6 | picket 2f4f8a 1.4', 48185302: 'F apple 4, F apple 4, F thuja 4, L spruce 14 | lattice 2f7a58 1.5',
    601199469: 'F apple 4 | lattice c9c8c2 1.1', 601199575: 'F apple 4.5 | picket 2a2c2e 1 posts', 601199576: 'F bush 1, F bush 1, F bush 1, F maple 8', 601199578: 'F bush 1.2, R bush 3, R maple 14, R maple 14, R maple 13',
    601208763: '| lattice 9fd0c0 1', 601208762: 'R spruce 3 | sheet 1f4a42 1', 601208766: 'F bush 2.5, F bush 2.5, F apple 6, R thuja 5', 601208772: 'F bush 1.6, F bush 1.6, F bush 1.6, L maple 10',
    601208771: 'R thuja 4, F bush 1.5, F bush 1.5', 593153092: 'F birch 8, R spruce 6', 48185293: 'F maple 12 | boards 3a302e .9', 653570634: 'F apple 6 | sheet 6a3a3a 1',
    48185289: '| picket 3a5a50 1.1', 48185162: 'F bush 3 | lattice 7a4a42 1.2', 48185475: 'F bush 4 | sheet 5a2430 1.6', 48185474: 'L apple 5, R thuja 4 | lattice 6a5248 1.2',
    48185473: '| lattice a8785a 1.2', 48185301: '| sheet 1f6a50 1.3',
  },
  // seen in November 2024
  'Цветочная улица': {
    48186851: '| sheet 4a5058 1.6', 48186850: 'F apple 5 | boards 5a3c34 1.3 posts', 48186000: 'F apple 5, L spruce 7 | boards 7a4a34 1.5 posts', 48186723: 'R thuja 8, R thuja 7, F apple 4 | lattice 8a3c30 1.3 posts',
    48186719: 'F apple 5, F thuja 2 | sheet 3a302e 1.5 posts', 48186725: 'F apple 5 | boards 5a3a30 1.4 posts', 48186724: 'L thuja 5, F apple 4 | boards 5a4034 1.5 posts', 48186716: 'F apple 5, L spruce 7 | sheet 5a3a30 1.5 posts',
    48186706: 'F apple 5, F thuja 5, R thuja 8 | sheet 4a3a36 1.6 posts', 48186531: 'F thuja 7, F thuja 7, F bush 3, F bush 2, R thuja 6 | sheet 3a302c 1.6', 48186609: 'R thuja 7, R thuja 7, F maple 7 | sheet 2a62b4 1.8', 528528653: '| sheet 4a302c 2',
    528528654: '| sheet 4a302c 2 posts', 528528655: 'F thuja 4, F thuja 4, F thuja 3.5 | picket 2a2a2c 1.6 posts', 528528656: '| picket 3a302c 1.6 posts', 528528657: 'F thuja 2, F thuja 2, F thuja 2, L apple 6 | picket 1f3a34 1.7 posts',
  },
  // seen in November 2024, from the pines on
  'Подлесная улица': {
    1157121973: '| lattice 5a3a34 .8', 1157121972: 'F bush 2.5, F bush 2 | lattice 5a3a34 .8', 1157121971: 'F spruce 5, F bush 2, F bush 2', 1157121970: 'F apple 4, F apple 4, L spruce 4 | picket 2f5a44 1.3 posts',
    1157121969: 'F thuja 2.5, F thuja 2.5, F thuja 2.5, F apple 5', 1157121968: 'F pine 9, F bush 4, F maple 7, F thuja 2.5 | lattice 6a3a34 1.2', 1157121967: 'F spruce 6, F spruce 6 | sheet 3a2e34 1.8', 48185555: '| sheet 3a3236 2',
    1157121982: 'F bush 4, F thuja 4, F maple 5', 1157121983: 'F thuja 4.5, F thuja 4, F thuja 4 | picket 2c2e30 1', 48185609: 'F bush 2.5, F bush 2.5, F bush 2.5, F maple 9, F maple 9',
    1157121966: 'F spruce 8, F spruce 7 | sheet 3a3230 1.7',
  },
  // seen from the road in April 2021
  'улица Олега Кошевого': {
    48185668: 'F apple 6 | mesh 5a5a58 1.2', 48185703: 'F apple 5, F maple 9', 48185702: 'F maple 11', 48185701: 'F maple 11, F apple 5',
    48185700: 'F apple 4, F apple 4 | mesh 5a5a58 1.2', 48185699: 'F apple 4, F apple 5 | boards 4a403a 1', 48185698: 'F apple 6, F apple 5 | boards 4a403a 1', 48185697: 'F apple 4 | picket 3f6a50 1',
    48185696: 'F apple 6 | boards 4a403a 1.2', 48185695: 'F apple 7, F bush 3 | boards 4a403a 1.2',
  },
  // seen in November 2024
  'улица Мира': {
    433844224: 'F willow 5, F willow 5', 433847061: 'R willow 5', 527645482: 'R birch 10, R birch 9, R spruce 4',
  },
  // seen in November 2024, from the wood on
  'Юбилейная улица': {
    467325531: '| sheet 6a5450 1.8', 467325528: 'F apple 5 | slab c8c8c4 1.8', 467325529: '| picket 1f5a4a 1.5', 352506149: '| brickfence 7a2e30 1.2',
    467325525: 'F apple 4 | slab c8c8c4 1.9', 467325523: 'F apple 4 | picket c8a45a/4a3430 1.3', 467325522: 'F bush 3 | boards 5a3a34 1.3', 467325521: 'F apple 6, F apple 5 | boards 5a3a34 1.3',
    467325520: 'F bush 3 | picket e8e8e4 1.3', 467325519: '| mesh 6a6a68 1.3', 467325517: 'F willow 10, F thuja 5, F thuja 4 | picket 5a3034 1.3 posts', 467325516: 'F apple 5 | mesh 5a5a58 1.3',
    467325514: 'F apple 6, F apple 6 | boards 8a8a88 1.2', 467325513: 'F thuja 3 | mesh 6a6a68 1.4 posts', 467325512: 'L spruce 11, F bush 3 | picket 7a746a 1.2', 467325511: 'F apple 6, F apple 5 | picket 7f7f48 1.2',
    467325510: 'F apple 5 | sheet 7a4a38 1.3', 467325509: 'F bush 2.5 | sheet 6a2a34 1.6', 467325508: 'F thuja 6 | petal 5a2430 1.5', 467325507: 'F apple 5 | lattice 6a3434 1.4',
    467325506: 'F thuja 6, F thuja 5 | sheet 5a2630 1.6 posts 8a5048', 467325505: 'F maple 9 | picket 1f5a48 1.5', 467325504: 'F birch 9 | mesh 4a5a50 1.3', 467325503: 'R apple 5 | picket 1f3f7a 1.3',
    467325502: 'F apple 7, F apple 6 | picket 5a2630 1.3 posts', 467325500: 'F apple 6, F apple 5 | picket 6a3a34 1.1', 467325499: '| sheet 3a2e34 1.5', 467325498: '| sheet 5a2a30 1.4',
    467325497: '| sheet 6a2230 1.6', 467325496: 'F apple 5, F bush 2 | boards 7a7268 1', 467325495: 'F maple 13, F bush 2', 467325493: 'F maple 12 | picket d8b868 1.2',
    467325492: 'F spruce 6, F apple 5 | sheet 6a3a34 1.3', 467325490: 'F apple 5, F apple 5 | balus b8b8b0/b8b8b0 1.5', 467325489: 'F apple 5 | lattice 1f3a7a 1.3', 467325483: 'F apple 5 | sheet 3a3034 1.6',
    467325481: 'F thuja 2.5, F thuja 2.5, F thuja 2.5, F apple 5 | mesh 3a7a5a 1.3', 467325482: '| picket 3a2e2c 1.1', 467325480: '| mesh 4a7a64 1.3', 467325478: '| picket 3a2a28 1.2',
    467325477: '| boards 2e2624 1.2', 467325476: 'F apple 6, F apple 5 | picket 6a8a68 1.1', 467325474: 'F apple 7, F apple 6 | picket 6a8290 1.2', 467325473: 'F apple 6, F apple 6 | picket 2c2624 1.3',
    467325534: '| sheet 3a2226 1.5',
    467325621: 'F apple 5, F bush 3 | sheet 3a1c28 1.8', 467325527: '| balus e8e4dc/7a2a26 1.3', 467325425: 'F apple 4 | sheet 8a9298 1.6',
  },
  // the quiet end, seen in December 2024
  'Магистральная улица': {
    48186054: 'F apple 5 | lattice 2a5a9a 1', 670056828: 'F birch 11', 48186055: 'F apple 4 | sheet 3a2228 1.5', 48186056: '| sheet 2e2226 1.6',
    48186053: '| lattice 5a3034 1.2', 48186043: 'F apple 5 | sheet 2a2024 1.6', 48186044: '| sheet 2e2226 1.8', 48186088: 'F apple 6 | sheet 5a2228 1.6',
    48186090: 'F thuja 6 | sheet 5a2630 1.5', 48186091: 'F thuja 7, F thuja 7, F thuja 6 | slab c8c8c4 1.3', 48186046: 'R spruce 8 | slab c8c8c4 1.5', 48186045: '| picket 2a2426 1.4 posts',
    48186103: 'F thuja 2.5, F thuja 2 | picket 2a2a2c 1.5 posts', 48186104: 'F apple 5 | sheet 1f3a38 1.6 posts', 48186021: 'F apple 6 | sheet 1f2a2e 1.6 posts', 48186141: '| boards 2e2626 1.5',
    527632947: 'F apple 5, F thuja 3 | sheet 2e2426 1.6', 48186137: 'F apple 7, F thuja 1.8, F thuja 1.8, F thuja 1.8 | picket 1f5a44 1.5', 48186139: 'F apple 6, F thuja 2, F thuja 2 | sheet 1f4a3a 1.3', 48186057: 'L spruce 6, F apple 5 | boards 4a4a4c 1.3',
    48186058: 'F thuja 3, F thuja 3, F thuja 3, R thuja 8 | sheet 2a2226 1.7 posts', 48186109: 'R pine 11 | sheet 2e2426 1.6 posts', 48186108: 'F thuja 3 | lattice 3a2a2a 1.3 posts', 48186113: 'F apple 7 | picket 2a2224 1.5 posts',
    48186115: 'F apple 6, F bush 3 | slab c8c8c4 1.2', 48186114: 'F apple 5 | lattice 2a2a2c 1.2', 48186020: '| boards 7a7468 1.1', 527632949: 'F bush 2, F bush 2',
    48186140: 'F apple 5, F apple 5, L pine 9 | sheet 2c2022 1.5 posts',
    48186110: 'F spruce 5 | boards 7a6a60 1.3', 48186112: 'F bush 3 | petal 5a3a3a/e0e0e0 1.3', 48186106: 'F pine 10 | sheet 24408a 1.2 posts c0bcb4',
  },
  // the centre seen in November 2024, the way along the railway in July 2024
  'Социалистическая улица': {
    48186576: 'F apple 4 | picket 2e2a2a 1', 48186577: 'F thuja 3, F thuja 3, F thuja 3, F apple 5 | picket 2a2a2a 1.3', 48186580: 'F thuja 3.5, F thuja 3.5, F thuja 3.5 | sheet 4a2e30 1.4', 48186578: 'F thuja 5, F thuja 5, F thuja 5 | sheet 7a323c 1.5',
    48183750: 'F apple 5 | sheet 7a2434 1.3', 48184864: '| sheet 1f5a44 1.2', 48186574: 'F maple 12, F maple 12, F maple 11', 48186573: 'F apple 6, F apple 5 | sheet 5a2a34 1.4',
    48183677: 'F apple 5 | mesh 5a4a40 1.2', 48184841: '| lattice 4a3430 1.4', 48184863: '| boards 3a4048 1.4 posts', 48184861: '| picket 3a2e28 1.4',
    48184859: '| boards 2f4a40 1.2', 48184624: '| picket 2f5a48 1.6 posts', 48185046: '| sheet 2e2628 1.6 posts', 48187366: '| picket 3a9a84/7aa8d8 1.6',
    48187378: 'F apple 6 | lattice 1f5a48 1.4', 48187642: 'F birch 11, F apple 6 | balus ecece4/7fb8a8 1.8', 48187641: 'F bush 2 | picket 1f5a48 1.2', 670056827: 'F apple 5 | sheet 24448a 1.5',
    48187652: 'F apple 5, F thuja 5 | balus ecece8/6a2a30 1.6', 48187677: '| sheet 3a3234 1.7', 48187678: 'F bush 3 | picket e0b050/2f5f94 1.3', 48187676: 'F apple 5 | sheet d4d8d4 1.4',
    48187608: 'F apple 5, F apple 5 | picket 3a3638 1.6 posts a08078', 48187749: 'F apple 6, F bush 3 | picket e0b050/2f5f94 1.4', 48187748: 'F apple 6 | picket 6f9fc0/e0b860 1.3', 48187846: 'F apple 5 | sheet 1f3a34 1.5 posts',
    48187848: '| sheet 3a2a2c 1.7', 48187850: 'F bush 3 | sheet 1f4a44 1.8', 154194328: '| picket 3a4044 1.4', 48187842: '| sheet 6a2434 1.9',
    48187844: 'F apple 5, F apple 4 | sheet 2e2628 1.3', 48187843: 'F bush 3, F bush 3 | sheet 2e2628 1.4', 48187825: 'F apple 6, F apple 5 | sheet 2c2428 1.4', 48187868: 'F apple 6, F bush 3 | lattice 5a90c8 1.3',
    48187869: 'R spruce 8 | sheet 2c262c 1.6', 48187830: 'F apple 5, F apple 5, F apple 5, F bush 3 | mesh 4a9ac0 1.2', 48187838: 'R birch 8 | picket 4a4440 1.1', 48187877: 'F apple 4, F apple 4 | slab c8c8c4 1.1',
    48187876: 'F apple 4 | lattice 6a2c34 1.2', 48188034: 'F apple 4 | sheet 2a2428 1.4', 48188033: 'F willow 9 | sheet 9ab0b8 1.5', 48188035: '| sheet 7a8a90 1.3',
    48188036: 'F apple 4 | lattice d8d0b0 1.2', 48185850: 'F apple 5, F bush 3 | mesh 5a5a58 1.2', 48188233: 'F maple 9, R spruce 9 | sheet 2e2226 1.6',
    48185444: 'F apple 4 | sheet 2c2422 1.7', 48186541: '| balus 9a9e9c/7f8482 1.7',
    48187644: 'F apple 6, F apple 5 | petal 2f4a40 1.5', 1390006207: 'F spruce 7, F spruce 6, F bush 2 | slab dfe8e0/3fa088 1.3', 1390006206: '| slab dfe8e0/3fa088 1.3', 48187854: '| balus dfe8d0/dfe8d0 1.6',
    48188234: 'F linden 8 | sheet 3a2628 1.5', 48188240: 'F birch 12, F birch 11, F bush 3', 48185311: 'F maple 8, F bush 4 | picket 7a7468 1.2', 48186538: '| balus dcdcd0/dcdcd0 1.1',
  },
  // seen in July 2018
  'улица Гайдука': {
    48184799: 'F apple 5, F thuja 5 | balus f0f0ee/f0f0ee 1.3', 48184796: 'F apple 6, L apple 5 | picket 1f4a3c 1.4', 48184813: 'F bush 2 | picket 8f8f5c/4f7f98 1.2', 48184812: 'F apple 5, F bush 3 | picket 1f5a44/d8b03c 1.2',
    48184827: 'F apple 6', 48184808: 'F linden 9, F apple 6 | balus dfe8ea/dfe8ea 1.4', 48184800: 'F apple 6, F apple 6, L poplar 15 | petal 7a2f3c 1.7',
    48184798: 'F maple 7, F apple 5 | picket 1f5a44 1.6', 48184804: '| sheet 7f9490 1.3',
  },
  // seen in July 2018
  'Колхозная улица': {
    48184802: 'F apple 6, F bush 3 | lattice 5a4a40 1.3', 48184801: 'F apple 5 | lattice 5a4038 1.2', 48184371: 'F bush 2.4 | balus e4e4e0/6a2f34 1.4', 48184363: '| picket 3a3432 1.4 posts',
    48184805: 'F apple 6, F maple 9 | picket 3f6a50 1.4', 48184797: 'F apple 4, F apple 4, F apple 4, L apple 5 | mesh 4a4038 1.1',
  },
  // seen in July 2018
  'переулок Гайдука': {
    48184825: 'F spruce 12, F spruce 10 | brickfence 6a3a3a 1.7', 48184826: 'F maple 14, F apple 6 | slab 8a8a84 1.5',
  },
  // seen in July 2018 and November 2024
  'улица Козлова': {
    48186545: 'F apple 5, F apple 5, R pine 14 | petal 6a3034 1.3', 48186544: 'F bush 3, F bush 3, F bush 2.5 | petal 7a4038 1.3', 48186565: 'F apple 5, F bush 3 | sheet 7a3436 1.2', 48186563: 'F thuja 3, F thuja 3, F thuja 3 | brickfence 3a3436 1.3',
    48186552: 'F apple 6, F bush 2 | picket 4a3030 1.2', 48186571: 'F apple 5, F bush 2 | picket 4a3030 1.2', 48186570: 'F thuja 2.5, F thuja 2.5, F bush 2 | picket 5a2a2e 1.2', 48186520: 'F maple 8, F apple 6 | sheet 2a3a3a 1.6',
    48186599: 'F apple 6, F apple 6 | sheet 2e2c30 1.6', 48186586: 'F pine 6, F apple 6 | sheet 6f8078 1.4', 48186602: 'F apple 6, F apple 5 | sheet 5f6f66 1.3', 48186601: 'F maple 8, F apple 5 | sheet 2a2d30 1.5', 48186564: '| lattice 3a3032 1.1 posts 3a3638',
    48186567: 'F spruce 10, F apple 5, F bush 3', 48186539: 'F bush 4, F bush 4, F apple 6 | balus c8ccc8/c0c4c0 1.2',
    48186600: 'F apple 5, F bush 3 | picket 3a2c28 1.3', 48186583: 'l spruce 5.5 | picket 1f5a40 1.1', 48186605: 'F spruce 12',
  },
  // seen in April 2021
  'улица Сенкевича': {
    593267981: 'F maple 13, F maple 13, R birch 12 | boards 3a3a3c 1.2', 593267982: 'F birch 9 | slab c4c8c8 1.1', 593267986: '| slab c4c8c8 1.1', 593267985: '| balus c8ccc8/c8ccc8 1.1',
    593267984: '| balus c4ccd0/c4ccd0 1.1', 593267987: 'F apple 5 | lattice 3f7a6a 1.1', 931836317: 'F willow 7 | boards 2c3a40 1.1', 967830047: 'F linden 12 | boards 2c3634 1.3',
    48185794: 'F apple 6 | picket 2e2a2a 1.1', 48185796: 'F apple 6, F apple 6, L maple 13 | picket 2c2c2c 1', 48185793: 'F apple 6 | sheet 1f5a48 1.6', 48185682: 'F maple 10, R spruce 8 | balus e4e0d4/e4e0d4 1.6',
    48185708: 'F linden 12 | boards 3a2c28 1.7 posts', 967830057: 'L birch 11, F spruce 11, R spruce 9, F maple 12 | mesh 6fb09c 1.2',
  },
  // seen in September 2025
  'Коммунистическая улица': {
    48184382: 'F thuja 4, F thuja 4, F thuja 4, F thuja 4, F thuja 4 | petal 9accdc/e8ecec 1.2', 48184516: 'F maple 9, F bush 4 | lattice c4c8cc 1.4', 48184517: 'F maple 10, F maple 9 | sheet 4a3434 1.3 posts', 48184514: 'F maple 9, F bush 4 | picket a07858 1.3 posts c0b098', 48184498: 'F apple 6, F apple 5 | mesh 3a5a50 1.2',
    48183886: 'F maple 9, F maple 8 | petal 3a6a5a 1.2', 48184740: 'F apple 4, F bush 3 | mesh 5a4a44 1.2', 48184746: 'F maple 7, F apple 5 | mesh 6a4a48 1.1', 48184669: 'F apple 5 | picket 2a4a44 1.1',
    48184691: 'F apple 6 | picket 2a4a44 1.1', 48184512: 'F thuja 3, F bush 3 | sheet 5a2630 1.5', 48183883: 'F apple 4 | petal 4a3a3a/d0ccc0 1.1', 48183884: 'F thuja 5 | petal 4a3a38 1.1',
    48184734: 'F thuja 4, F thuja 3 | petal 2f7a60 1.1', 48184737: 'F thuja 6, F thuja 6, F thuja 6 | lattice 3f7a64 1.4', 48184735: 'F thuja 4, F thuja 4, F apple 4 | sheet 6a2434 1.2', 48184745: 'F apple 4, F bush 4 | petal 2a5a48/d8c890 1.1',
    48184574: 'F bush 3 | mesh 2a5a44 1.7', 48184582: 'F apple 5 | mesh 2a4a40 1.6', 48184671: 'F apple 6',
  },
  // seen in November 2024 and September 2025
  'Столбцовская улица': {
    467325613: 'F birch 11, F maple 10 | sheet 2c2a2c 1.6 posts c8b48a', 467325614: 'F apple 5, F apple 5 | mesh 5a3a38 1.5', 1067203486: 'F spruce 5 | slab b0b0aa 1.8', 467325615: '| slab b8b8b4 1.6',
    352496648: '| picket 5a2a30 1.2', 352496650: '| picket 2e2a2c 1.5 posts 3a3638', 352496658: '| sheet a8b0b8 1.5', 352496660: 'F apple 6, F spruce 10 | picket 6a665e 1.2',
    467325620: 'F birch 9, F bush 3 | picket 8a8880 1.3', 145691346: 'F maple 8, F maple 8', 145691353: '| sheet 4a2c2e 1.2', 145691382: 'F thuja 2, F thuja 2, F thuja 2, F thuja 2 | sheet 3a3234 1.2 posts',
    920868702: 'F apple 5 | sheet 3a3234 1.3 posts', 920868860: 'F apple 6 | sheet 3a3234 1.4 posts', 145691398: 'F apple 5 | boards 4a3434 1.4 posts', 145691309: 'F thuja 3, F thuja 3 | sheet 3a2e34 1.5',
    920868856: 'R maple 11 | mesh 6a5a48 1', 145691394: 'F maple 12 | sheet 1f4a40 1.3', 549892385: 'F apple 6, F apple 5', 920868854: 'R apple 6, R apple 6',
    549892422: 'F apple 6, F apple 6 | picket 5a3034 1.1', 549892421: 'F bush 3 | picket 1f5a48 1.1', 549892419: 'F thuja 5, F thuja 5', 920868848: 'F apple 4 | boards c8a878 1.5',
    549892387: 'F birch 14, F apple 5 | petal 7a2c38 1.2',
    1067203485: 'R spruce 5', 920868849: 'F apple 5, F bush 4',
  },
  // seen in November 2024
  'Полевая улица': {
    1067203527: '| sheet 3a2c2e 1.3', 352496664: 'F bush 2 | slab d4d0c8 2', 352496659: 'F thuja 5, F thuja 4 | slab d4d0c8 1.9', 352496662: 'F bush 3 | picket 6a4640 1.3',
    467325616: '| picket 5f3a38 1.2', 352496652: 'F apple 5 | sheet 3a2c2e 1.7 posts b0a898', 352496649: 'F apple 5 | sheet 3a3436 1.6 posts', 352496654: 'R thuja 3, R thuja 3, F bush 2 | slab d8d8d8 1.4',
    352496679: 'F pine 12 | slab b8bcbc 1.9', 352496647: 'F pine 13 | boards 3a3a3a 1.5', 1067203525: 'F bush 1.5, F bush 1.5, F apple 5 | mesh 4a4a4a 1.1 posts',
    1067203488: '| picket 24403a 1.3',
  },
  // seen in November 2024
  'улица Багинского': {
    48185361: 'F thuja 7, F thuja 7, F thuja 6 | sheet 2e2a2c 1.5', 48185363: 'F birch 11, F apple 5 | balus dce8dc/dce8dc 1.3', 48185325: 'F thuja 6, F spruce 4, F apple 5 | hedge 5a4a38 1.5', 48185323: 'F thuja 3, F bush 2 | mesh 4a9a74 1.3',
    48185348: 'F apple 5 | picket 3a7a60 1.2', 48185320: 'F maple 8, F maple 7 | sheet 5a2630 1.4', 48183795: 'F apple 4 | sheet 5a6870 1.6', 48184972: 'F apple 4 | sheet 4a3834 1.5',
    48184973: 'F apple 6, F spruce 8 | picket 2a6a48 1.4 posts e4e0d8', 48184971: 'F maple 8 | mesh 7a7c7c 1.3',
  },
  // seen in November 2024
  'улица Вечеркевича': {
    48185345: '| sheet 4a2c30 1.5',
    48184878: '| sheet 3a2a2c 1.7',
  },
  // seen in November 2024
  'улица Коминтерна': {
    48185352: 'F apple 5, F apple 5 | sheet 4a2628 1.6 posts e0d4bc',
  },
  // seen in November 2024
  'Стадионная улица': {
    48185455: 'F apple 5, F apple 5 | sheet 3a2c2e 1.3', 48185382: 'F apple 4 | sheet 3a2c2e 1.4', 48185437: 'F thuja 6 | sheet 3a2e30 1.5', 48185438: 'F thuja 5 | sheet 4a4e58 1.5',
    48185434: 'F bush 2 | sheet 22503f 1.5', 48183745: 'F apple 6, F apple 5 | picket 7a7058 1.2', 48185466: 'F apple 6 | sheet 3a2e30 1.9', 48185453: 'F apple 4 | petal 8a3a38 1.4',
    48185383: 'F thuja 5, F apple 4 | petal 8a4a48 1.3', 48183738: 'F apple 4 | picket 4a3230 1.4', 48183739: 'F apple 4 | picket 4a3230 1.3', 48187187: 'F apple 4 | petal 4a3230 1.4',
    48187188: 'F bush 3 | sheet 4a3a3c 1.5', 48187178: 'F maple 6, F maple 6 | picket 2a5a48/8a7a60 1.2',
  },
  // seen in November 2024
  'Стадионный переулок': {
    48183746: 'F apple 4, F apple 4 | picket 8a7050 1.1',
  },
  // seen in November 2024
  'улица Якуба Коласа': {
    48185452: 'F apple 6, F thuja 5 | sheet 2e2628 1.7',
  },
  // seen in November 2024
  'Товарный переулок': {
    48185456: 'F apple 5, F apple 5, F apple 4 | picket 2a4f3a/d8b888 1.5',
  },
  // seen in November 2024
  'улица Калинина': {
    48186729: 'F linden 8, F linden 8 | balus e8e0c0/ece4dc 1.5', 48186731: '| sheet 3a2a2e 1.8', 48186732: '| petal 6a4a48 1.4', 48186508: 'F apple 4 | petal 2a3a38 1.4 posts e4e0d8',
    48187196: 'F maple 8, F maple 8 | petal 3a8a58 1.3', 48185876: 'F maple 8, F maple 8 | hedge 5a5038 1.2', 48186717: 'F maple 7 | picket 8a8074 1.4 posts e4dcd0',
    528528659: 'F spruce 7 | sheet 2a4a44 1.6',
  },
  // seen in November 2024
  'улица Царюка': {
    48186680: 'F apple 5 | petal 4a8a70 1.4', 48186681: 'F maple 7 | boards 5a5450 1.5 posts', 48186509: 'F apple 6, F maple 7 | picket 8a8478 1.5 posts e8e6e2',
  },
  // seen in November 2024
  'Тенистый переулок': {
    48186715: 'F thuja 4 | picket 5f5450 1.4 posts e0d4c8', 48186714: 'F thuja 5, F thuja 5, F thuja 5, F thuja 5 | sheet 8a969a 1.5', 48186718: 'F spruce 4, F thuja 6 | picket e8e8ea 1.3 posts 8a7a6c', 48186721: 'F thuja 5, F thuja 5, F thuja 5, F thuja 5, F thuja 5',
    48186722: 'F thuja 6, F thuja 6, F thuja 6, F apple 4 | mesh 3a3236 1.4', 48186844: 'F spruce 5, F spruce 6, F thuja 5 | picket 4a3032 1.1', 48186710: 'F apple 6 | picket 4a3a3a 1.4 posts b8a898',
    1464904338: '| boards 3a4048 1.6',
  },
  // seen in November 2024
  'Заречная улица': {
    352506151: 'F bush 4 | sheet 4a5068 1.7', 653589081: 'F bush 4 | boards 6a4a50 1.6', 653589082: 'F apple 5, F spruce 7 | picket 5f3a38 1.3', 352541748: 'F apple 6 | picket 7a9a90 1.2',
    653587648: 'F pine 12, F pine 12, F pine 11 | picket c8c8c4 1.2',
  },
  // seen in November 2024
  'Задворьенская улица': {
    653588035: 'F pine 9, F maple 8, F bush 4 | picket 9a8a8a 1.1 posts',
  },
  // seen in April 2024 and April 2026
  'Брестская улица': {
    48186067: 'F pine 12, F pine 12, F pine 11 | sheet 2f4a8a 1.4',
  },
  // seen in April 2024
  'улица Максима Горького': {
    48184445: 'F apple 5, F apple 5 | brickfence 4a3032 1.5',
  },
  // seen in April 2024
  'площадь Ленина': {
    48184679: '| picket 3a86b0 1.3', 48184450: 'F apple 5, F apple 5 | brickfence 3a2a30 1.7',
  },
  // seen in July 2024
  'улица Свердлова': {
    48187121: 'F thuja 6, F bush 3, F bush 3 | petal a8584a 1.3', 48187646: 'F apple 5, F bush 4 | petal 5a3a34/6fb8d8 1.4', 48187374: 'F apple 6, F apple 6 | sheet 1f4a3e 1.9',
    48187373: '| sheet 5a1f2a 2', 48187287: 'F apple 5, F thuja 4 | picket 4a5e64 1.2',
  },
  // seen in July 2024
  'улица Титова': {
    48187377: 'F pine 6, F pine 6 | balus e4e0d8/dcd8d0 1.5',
  },
  // seen in November 2021
  'улица Машиностроителей': {
    527645501: '| sheet 4a1f28 2.2',
    780286307: '| sheet 24487a 1.8',
  },
  // seen in September 2025; the even side, then the odd one
  'улица Гагарина': {
    48184672: '| sheet 6a2f3c 1.8', 48183881: '| boards 6f7f68 1.3', 48184295: 'F apple 3.5, L apple 4.5 | lattice b9b5a0 1.3', 48184294: 'F apple 4 | picket 8b8577 1.5', 48184275: 'R apple 3.5 | sheet 6a2f3c 1.7',
    48184276: 'B spruce 13 | sheet 6a2f3c 1.9', 48184277: '| lattice 8c6a64 1.2', 48184286: 'F willow 10, B maple 10 | boards 7f7a70 1.7', 48184177: '| sheet 6a2f3c 1.5', 48184240: '| picket 4a5054 1.3',
    48184239: 'R apple 4 | sheet 5a3a3c 1.3', 48184238: '| sheet 6a2f3c 1.6', 48184237: 'L apple 5, R apple 6 | picket 7f9a6a 1.3', 48183991: 'L apple 5.5 | sheet 2a5246 1.3', 48184317: 'R apple 5.5 | sheet 2f5f50 1.7',
    48184318: '| boards 5d4a42 1.5', 48184319: 'F apple 4.5 | sheet 4a5058 1.7', 48184320: '| slab 9a9a92 1.6', 48184322: 'F apple 5 | sheet 4a4e50 1.2', 48183994: 'R apple 7.5, R apple 6 | picket 2f6a4e 1.5',
    48184141: '| picket 4f3c36 1.2', 48184127: 'R linden 7, F apple 4.5, F apple 4.5 | lattice 7d625c 1.3', 48184148: 'F thuja 3.5, F thuja 3.5, F thuja 3.5 | sheet 5f4e48 1.5', 48184144: 'L apple 4.5 | sheet 5a4844 1.7', 48184126: '| picket 2a5a48 1.3',
    48184135: 'F bush 3 | picket 2a3a38 1', 48184138: 'F maple 6, F apple 5 | picket 4a3434 1.2', 48184136: 'L apple 3.5 | sheet 5c4a48 1.4', 48184133: '| boards 5f4a42 1.6', 48184134: 'F thuja 3.5, F thuja 3.5, F thuja 3.5, L apple 5 | picket 5f4a42 1.4',
    48184077: '| sheet 2f5a4c 1.4', 48184121: '| picket c2a878 1.2', 48184123: 'R maple 7, L thuja 4.5 | sheet 5a4844 1.7', 48184118: '| picket 6a4a42 1.3', 48184117: 'F apple 4.5, L thuja 4.5, L thuja 4.5, L linden 8, LL maple 11 | sheet 2f6a58 1.5 posts',
    527632921: 'R linden 5.5 | sheet 6a2f3c 1.9', 48183586: 'F apple 5, L apple 6.5, R apple 6, B spruce 10 | picket b5b8b4 1.1 posts', 48183581: 'L apple 6, F apple 3.5, F apple 3.5, R birch 8 | sheet 5a4844 1.5', 48183575: 'R apple 6.5, L apple 4 | mesh 6f7672 1.3', 48183573: 'L apple 4.5 | sheet 5a3f3e 1.6 posts',
    48183594: '| mesh 3a3d40 1.3', 48183602: '| picket 2f6a4e 1.2', 48183601: '| picket 2e2f33 1.3', 48183593: 'F thuja 3, F thuja 3, L linden 8.5 | picket 5f4a42 1.4 posts', 48183605: 'F linden 9, F thuja 3.2, F thuja 3.2, L thuja 3.2, L thuja 3.2 | sheet 5a4844 1.4 posts',
    48183606: '| lattice 7a2f3e 1.3', 48183460: 'L thuja 4 | mesh 3f7a5c 1.2', 48183615: 'R thuja 3.5, F spruce 6, L maple 8, L apple 5 | picket 5f4a42 1.3 posts', 48183915: 'F apple 5, R linden 6.5', 48184269: 'L birch 7, L birch 7 | lattice 8a7468 1',
    48184185: 'F apple 4.5 | picket 4c4644 1.4', 48184292: '| boards 7a4f48 1.2', 48184273: 'R thuja 2.6, R thuja 2.6 | boards 7f7a6c 1.3', 48184283: 'F thuja 2.3, F thuja 2.3 | lattice 9a8276 1.2', 48184282: '| sheet 4a3436 1.6',
    48184284: '| slab 8f9290 1.3', 48184280: '| picket 9fb45e 1.2', 48184178: 'F linden 7 | sheet 5a3a3c 1.5', 48184232: 'L apple 4 | sheet 2f5548 1.4', 48184236: 'L maple 7.5, R thuja 5 | picket 6e6660 1.3',
    48184235: '| sheet 7a4a48 1.3', 48184233: 'L apple 5, R linden 6 | lattice 8f6f66 1.2', 48184231: 'F linden 6.5 | picket 4f8a70 1.2', 48184229: 'F apple 5.5', 48184230: 'L apple 6, F apple 5 | picket 6b6966 1.2',
    48183999: '| sheet 5a2f3a 1.7', 48184001: '| sheet 7a2f42 1.5', 48184143: 'F apple 5 | mesh 6f7672 1.3', 48184142: '| picket 86837a 1.4', 48184140: 'L thuja 3.5 | lattice c8c4bc 1.3',
    48184139: '| lattice 9a7d74 1.4 posts', 48184125: 'F willow 6 | picket c8d0d4 1.1 posts 9a9088', 48184128: '| picket dfe8e2 1.1', 48184124: 'R willow 3.2 | picket cfd4d0 1.1', 48184130: 'F thuja 3.6, F thuja 3.6, L thuja 3.8, L thuja 3.8 | sheet 5c4a48 1.7 posts',
    48184131: 'F linden 7, L apple 6 | sheet 5c4a48 1.6', 48184132: '| sheet a08a84 1.6', 48184063: 'R apple 3.5 | sheet 5f4a40 1.6', 48184099: 'R apple 5 | lattice 8a5f58 1.2', 48184097: '| sheet 5a463f 1.3',
    48184101: 'F thuja 5, F maple 6, F birch 8', 48184069: '| picket 4f7f68 1.2', 48184070: '| sheet 6a2f3c 1.4', 48184110: '| sheet 6a2f3c 1.3', 48184109: 'B linden 8, R linden 7 | picket 5f8f8a 1.1 posts',
    48183281: 'R birch 13, R birch 12', 48183580: 'L birch 13 | lattice 5fa088 1.1', 48183570: 'F bush 2.4 | picket 4f9a74 .9', 48183501: 'F apple 4.5, L apple 4.5 | picket 5fa585 1', 48183598: 'F apple 5, F apple 4 | picket 5f4a44 1.2',
    48183599: '| boards 4a3a36 1.4', 48183600: '| boards 4a3a36 1.4', 48183534: 'F apple 6, R linden 8 | picket 6f8a78 1.2', 48183566: 'F bush 1.8 | sheet 6a3540 1.3', 48183568: 'F spruce 4.5 | lattice 8a5a58 1.2',
    48183453: '| sheet 4a3a3c 1.3',
    48184285: 'F thuja 4, F thuja 3', 48184234: 'F apple 4 | sheet 2a4a44 1.3',
  },
  // seen in April 2024; the even side, then the odd one
  'Первомайская улица': {
    266076302: 'F apple 5 | picket 6a3034 1.1', 48184263: 'R apple 4.5 | picket 2a6658 1.2', 48184252: 'F apple 5.5, F apple 5.5, R apple 5.5 | lattice 8a5a58 1.2', 48184247: 'F apple 5 | slab e0eeee 1.2', 48184258: 'F apple 4.5, F apple 4.5 | sheet 2a5448 1.2',
    48184260: 'L linden 8, R apple 5', 48184220: 'R apple 4.5 | picket 5a2f38 1.2', 48184216: '| sheet 2a7a64 1.2 posts', 48184218: '| boards 3c4650 1.3', 48184219: 'F apple 5, F apple 5 | sheet 6a2f3c 1.2',
    48184179: 'L apple 7.5, F apple 7.5 | picket 6a2f3c 1.2', 48184224: '| picket 6a3a38 1.2', 48184225: 'L apple 6.5 | lattice d8ece4 1.5', 48184000: 'L apple 4 | sheet 2a5448 1.3', 48184041: 'F apple 4.5 | sheet 44505a 1.4',
    48184042: 'F apple 5 | sheet 2a5448 1.3', 48184061: 'F linden 8, F apple 5 | sheet 6a2f3c 1.2', 48184052: 'F linden 10, R linden 9 | picket 4a4644 1.2', 48184051: 'F linden 10, R linden 10 | sheet 24574a 1.4', 48184054: '| sheet 2a6a4e 1.3',
    48184053: 'F linden 7 | sheet 3a424c 1.5', 48183982: 'F apple 4, R apple 6 | sheet 6f2b3b 1.2', 48183983: '| sheet 6f2b3b 1.4 posts', 48184096: '| picket 35302f 1.2', 48184094: '| lattice 2a5aa0 1.2',
    48184091: '| sheet 3a3034 1.4', 48184092: 'F apple 4 | sheet 3a3034 1.4', 48184084: 'L apple 5 | sheet 5a2c38 1.3', 48184083: '| picket b8bab4 1.2', 48184082: 'R linden 6, R linden 6 | sheet 2a6a58 1.4',
    48184080: 'F linden 5 | sheet 2a6a58 1.4', 48184079: '| sheet 4a3432 1.5', 48183916: 'R thuja 4.5, R thuja 4.5, F spruce 5 | sheet 1f5a48 1.6', 48184266: 'F thuja 3.5, F thuja 3.5, L spruce 4.5 | sheet 2f5a4c 1.1 posts', 48184254: 'F apple 4 | picket b8a070 1.3',
    48184249: '| boards 3c3a40 1.4', 48184255: 'R apple 4.5, R apple 4.5 | picket 5a3038 1.4 posts', 48184251: '| sheet 3f6a60 1.6', 48184250: '| lattice 8a3040 1.4 posts', 48184174: 'F bush 1.8, F bush 1.8, F bush 1.8 | sheet 6a2334 1.7',
    48184188: 'F apple 4 | boards 7a3040 1.5', 48184215: '| slab d8dadc 1.4', 48184221: '| picket 3c3a3c 1.4', 48184213: '| lattice a8d0c4 1.4', 48184203: 'F linden 7, R apple 8, L maple 6.5 | lattice b4b8b8 1.6',
    48184175: 'R apple 5.5, R apple 5.5, F apple 3.5 | boards 7a4a50 1.4', 48184173: 'F apple 4.5, F apple 4.5, L apple 4.5 | sheet 6a3038 1.4', 48184012: '| boards 2f6a94 1.5', 48184057: '| mesh 5a5c5e 1.3', 48184058: '| picket 5a6068 1.4 posts',
    48184060: '| boards 6f6458 1.6', 48184056: '| picket 40383a 1.5', 48184040: '| boards 463c3c 1.3', 48184046: '| sheet 24574a 1.3', 48184038: 'R apple 3.5 | picket 6f2b3b 1.3 posts',
    48184048: 'R apple 4.5 | sheet 6f2b3b 1.5', 48184055: 'F thuja 4, R apple 5.5 | sheet 6f2b3b 1.5', 48184050: 'F apple 6.5 | mesh 7a4a48 1.3', 48184018: 'L apple 5.5, L apple 5.5 | picket 6a2f3c 1.3 posts', 48184022: '| sheet 6a2f3c 1.4',
    48184023: 'F thuja 4, F thuja 4 | lattice 2f8a62 1.3', 48184024: '| sheet 4f4442 1.6', 48184026: 'F apple 6.5 | boards 8a7a5c 1.5', 48183979: 'L apple 5, L apple 5, F apple 4 | sheet 2a5448 1.5', 48184078: 'F thuja 3.5, L thuja 3 | sheet 74293f 1.7',
    48184085: 'L spruce 8 | lattice 9a3f3c 1.7', 48184087: 'L linden 7, F apple 5 | sheet 4a3234 1.7', 48184088: '| picket 4a525c 1.7', 48184089: '| sheet 3f4a54 1.7', 48184090: '| lattice b8bab8 1.3',
    48183343: 'F apple 4.5, F apple 4.5, B birch 9 | lattice 2f4f3e 1.3', 48183344: 'F apple 3.5, F apple 3.5',
  },
  // seen in September 2025 from the road along the river
  'Набережная улица': {
    48184478: 'R apple 4, F apple 3.5, L apple 5 | lattice efe2c4/7a2c34 1.2 posts 7a2c34',
  },
  // seen in November 2024, the first houses in September 2025; northwards
  'улица Танкистов': {
    48184479: 'L apple 6, L apple 5 | sheet 2a2f3c 1.6', 1340491327: 'L apple 6', 48184488: 'F apple 5.5, R apple 6.5, L apple 8, L maple 8 | picket 23503c 1.2', 48184480: 'F apple 5.5, R apple 6, R apple 5 | picket 23483f 1.2', 48184481: 'F thuja 2.2, R bush 2.6, LL linden 11 | mesh 2f5a44 1.3',
    48184491: 'R apple 8 | mesh 2f5a44 1.3', 48184416: '| sheet 6a2538 1.3', 48184494: '| picket 1f4a38 1.4', 48184511: 'F apple 4, F apple 3.5 | mesh 2f5a44 1.6', 48184510: 'L apple 7 | lattice 8a8684 1.4',
    48184399: 'L apple 7 | lattice 8f9d9c 1.5', 48184513: 'F apple 4 | picket 7a8a80 1.2', 48184584: 'F bush 2.5, R apple 7 | mesh 2f5a44 1.5', 48184382: 'F thuja 4, F thuja 4, F thuja 4, F thuja 4, F thuja 4 | petal 9accdc/e8ecec 1.2', 48184580: '| sheet 3a4048 1.9',
    48183885: '| boards 2a6a4e 1.2', 48183918: 'L apple 6 | sheet 3a4048 1.9', 48184887: 'F apple 3.5, F thuja 2 | lattice 5a2a30 1.2', 48184886: '| sheet 1f4a3c 1.5', 48184881: '| sheet 1f4a3c 1.5',
    48184883: 'F apple 5, R thuja 3, R thuja 3, R thuja 3 | mesh 2f5a44 1.5', 48184890: '| mesh 3a4a40 1.2', 48184902: 'L apple 6 | sheet 7a2434 1.5', 48184904: 'L apple 5 | sheet 4e3038 1.9', 48184926: 'F linden 4, L spruce 3.5 | picket 4f3a34 1.4 posts',
    48184924: '| sheet 2c3440 1.5 posts', 48184923: '| sheet 22303a 1.3 posts c0b0a0', 48184908: '| lattice 7f9fb8 1.4', 48184921: 'F apple 5 | mesh 3a8a68 1.3', 48184869: 'F apple 6, L apple 5',
    48184930: '| picket 8a3a42 1', 48184651: 'F apple 4.5, L thuja 5.5 | lattice 7a5f58 1.3', 48184967: '| sheet 1f6a50 1.7 posts', 48184968: 'F apple 4.5, F apple 4.5 | sheet 7a2a34 1.5 posts', 48185038: 'R linden 14, R linden 14',
    48185037: 'F thuja 2.5, F thuja 2.5, F thuja 2.5 | sheet 1f4f3c 1.4', 48185045: 'F apple 4 | picket 4f3a36 1.1', 48185056: '| picket 5a4440 1.2 posts', 48184992: 'L spruce 4, F bush 1.6, F bush 1.6 | picket 1f7a5c 1.5', 48185073: 'L linden 13 | sheet 1f5f48 1.6',
    48185072: '| sheet 3a2c2e 1.4 posts', 48185071: 'L linden 13, R linden 12 | sheet 1f5f48 1.5', 48185058: '| picket 2f5a48 1.2', 48185069: 'l linden 12, F thuja 3, F apple 4, L linden 12 | picket 2a5a48 1.5', 48185059: '| picket 5a2430 1.3 posts',
    48183744: 'F apple 5 | lattice 2f7f72 1.3', 48185424: 'L thuja 3, L thuja 3 | sheet 7a2a38 1.6 posts', 48183690: 'L thuja 2.5, L thuja 2.5 | sheet 7a2a38 1.5 posts', 48187181: '| picket 3a3434 1.3 posts', 48187182: 'F apple 5 | lattice 6a4a44 1.2',
    48187183: 'F bush 2.4, r thuja 5.5, R thuja 5.5, R thuja 5.5, R thuja 5.5 | sheet 3f3034 1.5', 48187180: 'L apple 5 | picket 5a2a32 1.4 posts', 48187176: '| picket 4f2830 1.4', 48187193: '| picket 24503c 1.3', 48187191: '| boards 8a6a6a 1.3',
    48187171: '| picket 1f5f4a 1.3', 48187245: 'F apple 4 | lattice 4f3430 1.2', 48187244: '| sheet 4f2a30 1.3', 48187234: 'F spruce 4, F thuja 4.5, L spruce 5 | lattice 4f2c2c 1.3 posts', 48187239: '| boards 33507a 1.6',
    48187240: '| picket 33302f 1.2 posts', 48187130: 'F apple 5, R apple 7, L thuja 4, L thuja 4, L thuja 4 | picket 8a9498 1.3', 48187286: 'L spruce 6 | lattice 8a4a48 1.2', 48187285: 'F spruce 8, F apple 5 | petal 8a3a44 1.4', 48187417: 'F thuja 2.5, F linden 8 | picket 3f4448 1.3 posts',
    48187433: 'L thuja 3, L birch 8 | picket 4f3834 1.2 posts', 48187401: '| lattice 6a2f38 1.2', 48187449: 'F bush 1.5 | sheet 5a2a30 1.4', 48187453: '| sheet 33292a 1.6', 48187455: '| sheet 1f5a44 1.3',
    48185080: 'F apple 4 | picket 2a8a7c 1.2', 48185081: 'F spruce 3, F bush 3 | picket 2a6a50 1.3', 48185425: 'F apple 6, F apple 5 | picket 2a6a54 1.2',
    48187199: 'F maple 11 | mesh 6a3a38 1.6', 48184581: '| sheet 2e3236 1.4', 48183796: 'F apple 5 | picket 5a2a30 1.4 posts f0ece4',
  },
  'переулок Якуба Коласа': {
    48187175: 'F apple 6 | picket 5a2a34 1.4 posts c0b498',
  },
  'улица Комарова': {
    527632953: 'F pine 9, F pine 8',
  },
  'Железнодорожная улица': {
    1229796540: 'F apple 5, F bush 3',
  },
  'Советская улица': {
    48184108: '| sheet 4a3438 1.3',
  },
};

/** Fences that belong to no house, along lines of the map or straight between them, and rows of trees: `row <kind> <height> <distance>`. A fence of the map on the same line gives way. */
export const LINES: [what: string, along: P[]][] = [
  // Kozlova: concrete painted with blue waves beside the hall behind the shops, in line with their fronts, red brick farther on; young thujas before it, young trees along the footpath
  ['slab eef1f3/b4cfe6 2', [[-1063.6, 245.6], [-1063.6, 160]]], ['brickfence 8a4a3e 1.7', [[-1063.6, 160], [-1063.6, 111.5], [-1044.5, 111.5]]], ['row thuja 2.2 8', [[-1065.4, 240], [-1065.4, 166]]], ['row maple 5 10', [[-1069.4, 203], [-1069.4, 114]]], ['row maple 6 12', [[-1069, -20], [-1071, -205]]],
  // the garages by the main road: white concrete with a mint foot
  ['slab e6ece9/8fcfc0 2', [[-1167.17, -144.56], [-1178.43, -133.55], [-1137.36, -96.63], [-1102.92, -135.66], [-1102.92, -194.71], [-1105.92, -199.01]]], ['slab e6ece9/8fcfc0 2', [[-1108.09, -202.12], [-1111.47, -206.94], [-1163.13, -150.12]]],
];

export type Around = (x: number, z: number, r: number) => (x: number, z: number, m: number) => boolean;
interface Town { names: [string, string][]; nodes: number[]; ways: Way[]; blds: Bld[]; fence: Fence[] }
export interface Trees { p: Uint16Array; k: Uint8Array; s: Uint32Array }
type P = [number, number];
const SPOTS: Record<string, [side: number, out: number, past: number]> = { F: [0, 1, 0], l: [-.7, 1, 0], r: [.7, 1, 0], L: [-1, .5, 2.5], R: [1, .5, 2.5], LL: [-1, .5, 7], RR: [1, .5, 7], B: [0, -1, 4] };
const near = (a: P, b: P, x: number, z: number) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
/** How far a point is from an outline; below zero inside it. */
function gap(b: Bld, x: number, z: number) {
  let best = 1e9, inside = false; const n = b.p.length / 2;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = b.p[2 * i] / 100, az = b.p[2 * i + 1] / 100, bx = b.p[2 * j] / 100, bz = b.p[2 * j + 1] / 100, dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t)); if (az > z !== bz > z && x < ax + (z - az) / (bz - az) * dx) inside = !inside; }
  return inside ? -best : best;
}
/** The yards as `tools/yards.ts` lays them into public/world/yards.json, for the search for free spots takes too long to be made at every visit.
 *  `of` counts the fences and the trees of the map it was made for, `gone` the fences that give way, `kinds` names trees that get another kind and size (number, kind, size), `more` the planted ones (x, z, kind, size). */
export interface Laid { of: [number, number]; gone: number[]; looks: Look[]; fence: [look: number, seed: number, gate: number, x0: number, z0: number, x1: number, z1: number][]; kinds: number[]; more: number[] }
/** Finds the places of those fences and trees; changes nothing. `around(x, z, r)` gives for a place what tells of a street, a drive or a pavement closer than `m` to a point. */
export function layYards(W: Town, trees: Trees, around: Around): Laid {
  const byId = new Map(W.blds.map(b => [b.id, b])), p = trees.p, k = trees.k.slice(), more: number[][] = [], kept = new Set<number>(), planted: number[][] = [];
  const mid = (b: Bld): P => { const n = b.p.length / 2; let x = 0, z = 0; for (let i = 0; i < n; i++) { x += b.p[2 * i] / 100 / n; z += b.p[2 * i + 1] / 100 / n; } return [x, z]; };
  let all = W.fence;
  const mids = W.blds.map(b => ({ b, c: mid(b) }));
  for (const [street, yards] of Object.entries(YARDS)) {
    const name = W.names.findIndex(n => n[1] === street), line: [P, P, number][] = [], across: [P, P, number][] = [], node = (i: number): P => [W.nodes[2 * i] / 100, W.nodes[2 * i + 1] / 100]; if (name < 0) continue;
    for (const w of W.ways) if (w[1] === name || w[0] < 4) for (let i = 0; i + 1 < w[4].length; i++) (w[1] === name ? line : across).push([node(w[4][i]), node(w[4][i + 1]), w[2]]);
    const foot = (x: number, z: number, lines = line) => { let d = 1e9, at: P = [0, 0], width = 0; for (const [a, b, w] of lines) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), q: P = [a[0] + dx * t, a[1] + dz * t], e = Math.hypot(x - q[0], z - q[1]); if (e < d) { d = e; at = q; width = w; } } return { d, at, width }; };
    const lx = line.flatMap(s => [s[0][0], s[1][0]]), lz = line.flatMap(s => [s[0][1], s[1][1]]), reach = [Math.min(...lx) - 60, Math.max(...lx) + 60, Math.min(...lz) - 60, Math.max(...lz) + 60];
    const close = mids.filter(({ c: [x, z] }) => x > reach[0] && x < reach[1] && z > reach[2] && z < reach[3] && foot(x, z).d < 60);
    // only what grows and stands near this street is looked through
    const xs = close.map(e => e.c[0]), zs = close.map(e => e.c[1]), box = [Math.min(...xs) - 40, Math.max(...xs) + 40, Math.min(...zs) - 40, Math.max(...zs) + 40], inBox = (x: number, z: number) => x > box[0] && x < box[1] && z > box[2] && z < box[3];
    const old: number[][] = []; for (let q = 0; q < 256; q++) if ((q % 16 - 7) * 480 > box[0] - 9 && (q % 16 - 8) * 480 < box[1] + 9 && ((q >> 4) - 7) * 480 > box[2] - 9 && ((q >> 4) - 8) * 480 < box[3] + 9) for (let i = trees.s[q]; i < trees.s[q + 1]; i++) { const x = p[3 * i] / 8 - 3840, z = p[3 * i + 1] / 8 - 3840; if (inBox(x, z) && k[2 * i + 1]) old.push([x, z, i]); }
    const far: Fence[] = []; let here: Fence[] = []; for (const f of all) (inBox(f[2][0] / 100, f[2][1] / 100) ? here : far).push(f);
    for (const [id, text] of Object.entries(yards)) {
      const b = byId.get(+id); if (!b) continue; const c = mid(b), road = around(...c, 60), { d, at, width } = foot(...c), n: P = [(c[0] - at[0]) / d, (c[1] - at[1]) / d], t: P = [-n[1], n[0]];       // n from the street to the house, t to the right of who looks at it
      const span = (e: Bld) => { let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = 0; i < e.p.length; i += 2) { const x = e.p[i] / 100 - at[0], z = e.p[i + 1] / 100 - at[1], u = x * t[0] + z * t[1], v = x * n[0] + z * n[1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } return { u0, u1, v0, v1 }; };
      // the streets that cross this one keep room for their pavements at the corner
      const side = across.filter(([p, q]) => Math.min(p[0], q[0]) < c[0] + 60 && Math.max(p[0], q[0]) > c[0] - 60 && Math.min(p[1], q[1]) < c[1] + 60 && Math.max(p[1], q[1]) > c[1] - 60 && foot(...c, [[p, q, 0]]).d < 60), corner = (q: P) => side.some(s => foot(...q, [s]).d < s[2] / 2 + 3.2);
      const own = span(b), round = close.filter(e => e.b !== b && Math.hypot(e.c[0] - c[0], e.c[1] - c[1]) < 70), P = (u: number, v: number): P => [at[0] + t[0] * u + n[0] * v, at[1] + t[1] * u + n[1] * v], [green, fence] = text.split('|').map(s => s.trim()), seed = b.id % 9973;
      let line0 = width / 2 + 2.8;
      if (fence) {
        // the plot reaches half way to the next house on either side
        let u0 = own.u0 - 12, u1 = own.u1 + 12; for (const e of round) { if (e.b.t === 4 || e.b.t === 2 || e.b.t === 8) continue; const s = span(e.b); if (s.v0 < 0 || s.v0 > own.v0 + 12) continue; if (s.u0 >= own.u1 - 1) u1 = Math.min(u1, Math.max(own.u1, (own.u1 + s.u0) / 2)); else if (s.u1 <= own.u0 + 1) u0 = Math.max(u0, Math.min(own.u0, (own.u0 + s.u1) / 2)); }
        const us: number[] = [], outs: number[] = []; for (let u = u0; u < u1; u += .5) us.push(u); us.push(u1);
        // from the house towards the street, up to the first way
        const first = width / 2 + 2, steps = Math.ceil((Math.max(own.v0, width / 2 + 8) - first) / .2 - 1e-9);
        for (const u of us) { let i = steps; while (i > 0 && !road(...P(u, first + (i - 1) * .2), .35)) i--; if (i < steps) outs.push(first + i * .2); }
        outs.sort((a, b) => a - b); line0 = outs.length ? outs[outs.length * .6 | 0] : line0;
        const [kind, colours, h, posts, stone] = fence.split(' '), [colour, second] = colours.split('/').map(c => parseInt(c, 16)), look: Look = { kind, colour, second, h: +h, posts: posts ? stone ? parseInt(stone, 16) : 0xdbd4c7 : 0, gate: false };
        // what stood here by guess goes, and what the map has on the same line
        here = here.filter(([s, sd, q]) => { let u = 0; for (let i = 0; i < q.length; i += 2) { const x = q[i] / 100 - at[0], z = q[i + 1] / 100 - at[1], a = x * t[0] + z * t[1], v = x * n[0] + z * n[1]; u += a / (q.length / 2); if (v < 0 || Math.abs(v - line0) > ((s & 7) < 5 ? sd === seed ? 6 : 3 : 1.5)) return true; } return u < u0 - 1 || u > u1 + 1; });
        const ok = us.map(u => { const q = P(u, line0); return !road(...q, .25) && !corner(q) && !round.some(e => gap(e.b, ...q) < .3) && gap(b, ...q) > .3; }), runs: [number, number][] = [];
        for (let i = 0; i < us.length; i++) if (ok[i]) { let j = i; while (j + 1 < us.length && ok[j + 1]) j++; if (us[j] - us[i] > 1) runs.push([us[i], us[j]]); i = j; }
        const put = (a: number, b: number, gate: boolean) => { if (b - a > .4) here.push([gate ? 9 : 1, seed, [P(a, line0), P(b, line0)].flat().map(v => Math.round(v * 100)), { ...look, gate }]); };
        const long = runs.reduce((m, r, i) => r[1] - r[0] > (runs[m] ? runs[m][1] - runs[m][0] : 0) ? i : m, 0);
        runs.forEach(([a, b], i) => { if (i !== long || b - a < 9) return put(a, b, false); const g = seed % 2 ? a + .8 : b - 4.2; put(a, g, false); put(g, g + 3.4, true); put(g + 3.4, b, false); });
      }
      for (const one of green ? green.split(',') : []) {
        const [spot, kind, tall] = one.trim().split(' '), [side, out, past] = SPOTS[spot], j = KINDS.indexOf(kind), h = +tall, r = SIZE[j][1] * h / SIZE[j][0], hw = (own.u1 - own.u0) / 2, m = (own.u0 + own.u1) / 2;
        const u = m + side * (Math.abs(side) === 1 ? hw + past : hw), v = out > 0 ? out === 1 ? Math.max(line0 + .8, (line0 + own.v0) / 2) : (own.v0 + line0) / 2 + 1.5 : own.v1 + past, want = P(u, v);
        const fits = (q: P, room: number) => !road(...q, .5) && !corner(q) && q.every(e => Math.abs(e) < 3839) && (q[0] - at[0]) * n[0] + (q[1] - at[1]) * n[1] > line0 + .4 && gap(b, ...q) > room && !round.some(e => gap(e.b, ...q) < room) && !planted.some(e => Math.hypot(e[0] - q[0], e[1] - q[1]) < Math.max(1, .75 * (r + e[2])));
        // a tree of the canopy map near by is the very one
        let near = -1, best = 4.5; for (const [x, z, i] of old) if (Math.abs(x - want[0]) < best) { const e = Math.hypot(x - want[0], z - want[1]); if (e < best && !kept.has(i)) { best = e; near = i; } }
        if (near >= 0) { const q: P = [p[3 * near] / 8 - 3840, p[3 * near + 1] / 8 - 3840]; if (fits(q, .5)) { kept.add(near); k[2 * near] = j; k[2 * near + 1] = Math.min(255, Math.round(h / SIZE[j][0] * 100)); planted.push([...q, r]); continue; } }
        look: for (const room of [Math.min(1.6, .6 + r * .4), .7]) for (let e = 0; e < 5; e += .5) for (let i = 0; i < (e ? 12 : 1); i++) { const q: P = [want[0] + Math.cos(i * .5236) * e, want[1] + Math.sin(i * .5236) * e]; if (!fits(q, room)) continue; planted.push([...q, r]); more.push([...q, j, h / SIZE[j][0]]); break look; }
      }
    }
    all = [...far, ...here];
  }
  for (const [what, along] of LINES) {
    const [kind, colours, h, posts] = what.split(' ');
    if (kind !== 'row') all = all.filter(([, , q]) => { for (let i = 0; i < q.length; i += 2) if (!along.some((a, k) => k + 1 < along.length && near(a, along[k + 1], q[i] / 100, q[i + 1] / 100) < .6)) return true; return false; });
    for (let k = 0; k + 1 < along.length; k++) {
      const [ax, az] = along[k], [bx, bz] = along[k + 1], l = Math.hypot(bx - ax, bz - az), road = around((ax + bx) / 2, (az + bz) / 2, l / 2 + 12), at = (t: number): P => [ax + (bx - ax) * t / l, az + (bz - az) * t / l], clear = (q: P, m: number) => !road(...q, m) && !W.blds.some(b => Math.abs(b.p[0] / 100 - q[0]) < 80 && Math.abs(b.p[1] / 100 - q[1]) < 80 && gap(b, ...q) < m);
      if (kind === 'row') { const j = KINDS.indexOf(colours); for (let t = 0; t <= l; t += +posts) { const q = at(t); if (clear(q, .8)) more.push([...q, j, +h / SIZE[j][0]]); } continue; }
      const [colour, second] = colours.split('/').map(c => parseInt(c, 16)), n = Math.ceil(l / 12);
      for (let i = 0; i < n; i++) { const a = at(l * i / n), b = at(l * (i + 1) / n); let ok = true; for (let s = 0; s <= 1; s += .1) if (!clear(at(l * (i + s) / n), .2)) ok = false; if (ok) all.push([1, 7, [...a, ...b].map(v => Math.round(v * 100)), { kind, colour, second, h: +h, posts: posts ? 0xdbd4c7 : 0, gate: false }]); }
    }
  }
  const left = new Set(all), was = new Set(W.fence), keys: string[] = [], out: Laid = { of: [W.fence.length, k.length / 2], gone: [], looks: [], fence: [], kinds: [], more: [] };
  W.fence.forEach((f, i) => { if (!left.has(f)) out.gone.push(i); });
  for (const f of all) if (!was.has(f)) { const { gate, ...look } = f[3]!, key = JSON.stringify(look); let i = keys.indexOf(key); if (i < 0) { i = keys.push(key) - 1; out.looks.push({ ...look, gate: false }); } out.fence.push([i, f[1], gate ? 1 : 0, f[2][0], f[2][1], f[2][2], f[2][3]]); }
  for (let i = 0; i < k.length; i += 2) if (k[i] !== trees.k[i] || k[i + 1] !== trees.k[i + 1]) out.kinds.push(i / 2, k[i], k[i + 1]);
  for (const [x, z, j, h] of more) out.more.push(Math.round((x + 3840) * 8), Math.round((z + 3840) * 8), j, Math.min(255, Math.round(h * 100)));
  return out;
}
/** Puts up the fences and plants the trees that were laid out beforehand. */
export function setYards(W: Pick<Town, 'fence'>, trees: Trees, laid: Laid): Trees {
  const { p, k } = trees, n = k.length / 2;
  if (laid.of[0] !== W.fence.length || laid.of[1] !== n) { console.error('public/world/yards.json was made for another map: run node tools/yards.ts'); return trees; }
  const gone = new Set(laid.gone); W.fence = W.fence.filter((_, i) => !gone.has(i));
  for (const [i, seed, gate, ...q] of laid.fence) W.fence.push([gate ? 9 : 1, seed, q, { ...laid.looks[i], gate: !!gate }]);
  for (let i = 0; i < laid.kinds.length; i += 3) { k[2 * laid.kinds[i]] = laid.kinds[i + 1]; k[2 * laid.kinds[i] + 1] = laid.kinds[i + 2]; }
  // the trees lie sorted by squares of 480 m, 16 by 16
  const m = laid.more, all = n + m.length / 4, P2 = new Uint16Array(all * 3), K2 = new Uint8Array(all * 2), S2 = new Uint32Array(257), fresh: number[][] = Array.from({ length: 256 }, () => []); let o = 0;
  for (let i = 0; i < m.length; i += 4) fresh[Math.min(15, m[i + 1] / 3840 | 0) * 16 + Math.min(15, m[i] / 3840 | 0)].push(i);
  for (let c = 0; c < 256; c++) {
    S2[c] = o; const a = trees.s[c], b = trees.s[c + 1]; P2.set(p.subarray(a * 3, b * 3), o * 3); K2.set(k.subarray(a * 2, b * 2), o * 2); o += b - a;
    for (const i of fresh[c]) { P2[o * 3] = m[i]; P2[o * 3 + 1] = m[i + 1]; K2[o * 2] = m[i + 2]; K2[o * 2 + 1] = m[i + 3]; o++; }
  }
  S2[256] = o; return { p: P2, k: K2, s: S2 };
}
