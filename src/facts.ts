import { HOUSES } from './houses.ts';

/** What photographs and views from above say about buildings that the map leaves at one storey or without a type.
 *  Storeys are counted in photographs where there are any, else judged by the shadow a building throws beside its neighbours. */
export interface Looks { wall?: number; tiers?: [from: number, colour: number][]; pylon?: number; roof?: number; balcony?: number; end?: number; trim?: number;
  /** Where the staircases stand along the front, 0 to 1; openings like shields in their shafts; the colour of the lift houses on the roof. */
  stairs?: number[]; shield?: boolean; cap?: number;
  /** Windows only, not one balcony. */
  flush?: boolean }
/** How a private house, a shop or an office looks: layer and colour of its walls, roof and gables. */
export interface Home { wall: [number, number]; roof: [number, number]; gable?: [number, number]; pitch?: number; /** 1 for slopes to all four sides, -1 for a broken slope, .01 for plain gables where the map leaves the roof flat */ hip?: number; /** a flat roof whatever the map says */ flat?: boolean }
/** `f` is the side with the doors; `p` is a new outline in metres, where the house was rebuilt or the map draws a canopy as a wall. */
export interface Fact { t?: number; l: number; f?: number; looks?: Looks; home?: Home; p?: number[] }
const FLAT = 1, PUBLIC = 5, SHOP = 7;
export const FACTS: Record<number, Fact> = {
  // Tsentralnaya: five storeys on both sides, three towers of nine
  48187291: { l: 5, looks: { wall: 0xe9dcc4, roof: 0x7d2b35, balcony: 0xf0ece2 } }, 48187541: { l: 5, looks: { wall: 0xb9b4aa, roof: 0x9fa5aa } }, 48187539: { t: FLAT, l: 5, looks: { wall: 0xb9b4aa, roof: 0x9fa5aa } }, 48187538: { t: FLAT, l: 5 }, 48187567: { t: FLAT, l: 5 }, 48187568: { t: FLAT, l: 5 }, 48187537: { t: FLAT, l: 5 }, 48187540: { t: FLAT, l: 5 }, 48187586: { t: FLAT, l: 5, looks: { wall: 0xc9a98c, roof: 0x7a4a3c } }, 48187548: { l: 5, looks: { wall: 0xb4aea2, roof: 0xa8532f } }, 48185871: { t: FLAT, l: 5, looks: { wall: 0xb7b0a3, pylon: 0xd9b469 } }, 48186902: { l: 5 }, 48186759: { l: 5, looks: { wall: 0xa39c92, pylon: 0xd6b577, balcony: 0xe8e8e4, end: 0x8d867d, shield: true } },
  48187057: { l: 9, looks: { wall: 0xb9c472, tiers: [[0, 0x93b06a], [2, 0xb9c472], [7, 0x8fbcaa]], pylon: 0xe6ecd8, balcony: 0xdfe8a0, end: 0xa3bb68 } }, 48185874: { l: 9, f: 2, looks: { wall: 0xa9a194, tiers: [[0, 0xa9a194], [7, 0xcfa468], [8, 0x8a909f]], pylon: 0xe6e5df, balcony: 0xeceae4, end: 0x2f8468, stairs: [.27, .75], shield: true, cap: 0x6a72a0 } },
  48186874: { l: 9, looks: { wall: 0x978f84, pylon: 0xd8b878, balcony: 0xe9e8e4, end: 0x1f6f60, stairs: [.27, .75], shield: true, cap: 0xcdb070 } }, 48186886: { l: 9, looks: { wall: 0x8f8a82, tiers: [[0, 0x8f8a82], [6, 0x8d90a0]], pylon: 0xd8b878, balcony: 0xeceded, end: 0x2196ab, stairs: [.27, .75], shield: true, cap: 0xcdb070 } },
  // Leninskaya 77, 79 and 81: two storeys under hipped roofs, not five
  48187258: { l: 2, looks: { wall: 0xe9ddc4, tiers: [[0, 0xe9ddc4], [1, 0xe6cdb0]], roof: 0x5a4c4a, flush: true } }, 48187259: { l: 2, looks: { wall: 0xe9ddc4, tiers: [[0, 0xe9ddc4], [1, 0xd9ab92]], roof: 0x5a4c4a, flush: true } }, 48187260: { l: 2, looks: { wall: 0xebe4cc, tiers: [[0, 0xebe4cc], [1, 0xd9d2b6]], roof: 0x5a4c4a, flush: true } },
  48186900: { t: PUBLIC, l: 2 }, 48186878: { l: 2, p: [-541.39, -269.28, -565.46, -288.51, -549.68, -308.29, -550.64, -316.27, -544.35, -319.35, -539.74, -309.89, -542.67, -308.42, -533.39, -300.66, -536.34, -297.13, -525.91, -288.4] }, 443449858: { t: SHOP, l: 2 }, 48187554: { l: 3 }, 48187558: { l: 2 }, 390071016: { t: SHOP, l: 2 }, 48187246: { t: SHOP, l: 2 }, 98714778: { l: 3 }, 48186832: { l: 2 }, 48186761: { t: PUBLIC, l: 2 }, 443449861: { t: PUBLIC, l: 2 }, 963581001: { t: PUBLIC, l: 2 }, 48186691: { t: PUBLIC, l: 2 }, 48187249: { t: FLAT, l: 5 }, 48187276: { t: FLAT, l: 5 }, 48187521: { l: 2 }, 48187599: { l: 2 }, 48187980: { l: 2 }, 757731464: { l: 2 }, 780282946: { t: SHOP, l: 2 }, 780282945: { l: 2 }, 780282950: { t: SHOP, l: 1, home: { wall: [6, 0x3c4644], roof: [6, 0x6a6e70], flat: true } }, 1067172875: { l: 3 },
  // Olega Koshevogo: brick houses of two storeys, numbers 7 and 15 under slate
  48185812: { t: 0, l: 2, home: { wall: [2, 0xd9cdb8], roof: [6, 0x7d7f80], flat: true } }, 48185668: { t: 0, l: 2, home: { wall: [2, 0xd9cdb8], roof: [6, 0x7d7f80], flat: true } }, 48185701: { t: 0, l: 2, home: { wall: [2, 0xd9cdb8], roof: [6, 0x7d7f80], flat: true } }, 48185700: { t: 0, l: 2, home: { wall: [2, 0xd9cdb8], roof: [6, 0x7d7f80], flat: true } },
  48185702: { t: 0, l: 2, home: { wall: [2, 0xd9cdb8], roof: [7, 0x9a9ea2], pitch: .5, hip: 1 } }, 48185698: { t: 0, l: 2, home: { wall: [2, 0xd9cdb8], roof: [7, 0x9a9ea2], pitch: .5, hip: 1 } }, 48185699: { t: 0, l: 2, home: { wall: [2, 0xd9cdb8], roof: [6, 0x7d7f80], flat: true } }, 48185697: { t: 0, l: 2, home: { wall: [2, 0xd9cdb8], roof: [6, 0x7d7f80], flat: true } }, 48185696: { t: 0, l: 2, home: { wall: [2, 0xd9cdb8], roof: [6, 0x7d7f80], flat: true } }, 48185695: { t: 0, l: 2, home: { wall: [2, 0xd9cdb8], roof: [6, 0x7d7f80], flat: true } },
  // Podlesnaya: the cream block of two storeys, the shop, the gatehouse of the yard and its hall
  48185623: { t: FLAT, l: 2, looks: { wall: 0xefe6cc, roof: 0x5f6266, balcony: 0x2f7a5a } }, 48185609: { l: 1, home: { wall: [0, 0xd6dcd2], roof: [6, 0x8d8f90], flat: true } }, 1157122339: { t: PUBLIC, l: 1, home: { wall: [0, 0x5fc4b4], roof: [6, 0x5e5450], pitch: .5, hip: 1 } }, 1157122338: { t: 3, l: 1, home: { wall: [0, 0x86cfc0], roof: [6, 0x2f5a50] } },
  // Tsvetochnaya: the block at its end
  48186849: { l: 5, looks: { wall: 0xe4e2da, tiers: [[0, 0x8db592], [2, 0xe4e2da], [4, 0xdcb96a]], end: 0xd6c07a, balcony: 0xe8e8e4 } },
  // Mira: the blocks of five storeys and a shop, the odd side, then the even one
  757731458: { l: 5, looks: { wall: 0xe6bfa6, tiers: [[0, 0xe0ad86], [1, 0xe6bfa6], [3, 0xd6d6d4]], pylon: 0xc98350, balcony: 0xe6bfa6, roof: 0x7a3a34 } }, 1340491315: { l: 5, looks: { wall: 0xe6e8ea, pylon: 0x34383e, balcony: 0x4a5058, end: 0xdcdad0, roof: 0x5a4a48 } },
  433853466: { t: SHOP, l: 1, home: { wall: [0, 0xe9dcc4], roof: [6, 0x6a3c38], pitch: .35, hip: 1 } }, 352586000: { l: 5, looks: { wall: 0xe6e4e2, balcony: 0xe0b8aa, roof: 0x6a3238 } }, 352585992: { l: 5, looks: { wall: 0xe4d4ba, pylon: 0x9c5a48, balcony: 0xb87a62, roof: 0x5a4a48 } },
  141802246: { l: 5, looks: { wall: 0xd9d8d4, pylon: 0xc98a50, balcony: 0xa04a3c, end: 0xd0d0ce, roof: 0x8a4038 } }, 433846550: { l: 5, looks: { wall: 0xdcdad6, pylon: 0xc98a50, balcony: 0xa04a3c, end: 0xe2c4ae, roof: 0x8a4038 } }, 433847061: { l: 5, looks: { wall: 0xe2dcd0, pylon: 0xd9b48c, balcony: 0xe0d8cc, end: 0xe4c6a2, roof: 0x9a3a34 } },
  527645482: { l: 5, looks: { wall: 0xe2d8c8, pylon: 0xb8946c, balcony: 0xe0d8cc, end: 0xa88a64, roof: 0xa03a30 } }, 527645481: { l: 5, looks: { wall: 0xe2d8c8, pylon: 0xb8946c, balcony: 0xe0d8cc, end: 0xb09470, roof: 0xa03a30 } }, 433852419: { l: 5, looks: { wall: 0xead8ac, pylon: 0xc97a5a, balcony: 0xd9b48c, end: 0xead8ac, roof: 0x7a5a50 } }, 757731460: { l: 5, looks: { wall: 0xe8e6e2, balcony: 0x9aa0a6, end: 0xc8604e, roof: 0x5a5456 } },
  // Sotsialisticheskaya: three offices of two storeys in the centre, a shop, a store and the long brick shed by the railway
  48185065: { t: PUBLIC, l: 2, home: { wall: [0, 0xeeeeea], roof: [6, 0x6a5a58], flat: true } }, 48185023: { t: PUBLIC, l: 2, home: { wall: [0, 0xeceeec], roof: [6, 0x7a7c7e], flat: true } }, 48184984: { t: PUBLIC, l: 2, home: { wall: [0, 0xe4d4c4], roof: [6, 0x7a7c7e], flat: true } },
  48187839: { l: 1, home: { wall: [3, 0xe0d8c8], roof: [8, 0x565654] } }, 48187604: { l: 1, home: { wall: [2, 0xe0deda], roof: [8, 0x5c5c5a] } }, 48187875: { l: 1, home: { wall: [2, 0xcdb9a6], roof: [8, 0x5a5a5e], pitch: .4, hip: 1 } },
  // Magistralnaya: the green house of flats behind the trees
  48185980: { l: 2, looks: { wall: 0xb8dcb8, roof: 0x6a6a66 } },
  // Kalinina and Engelsa: two storeys of brick, not five; the school of beige brick
  48185876: { l: 2, looks: { wall: 0xd0c1ae, roof: 0x5a5454 } }, 48185952: { l: 2, looks: { wall: 0xc8b49c, roof: 0x8a8c90, balcony: 0x5a2a34 } }, 48186729: { t: PUBLIC, l: 2, home: { wall: [2, 0xe0cdb9], roof: [6, 0x5a5a5c], flat: true } },
  // Small shops and halls seen from the road: Lenina square, Brestskaya, Sverdlova, Engelsa, Sotsialisticheskiy lane, Motorostroiteley
  48184693: { t: SHOP, l: 1, home: { wall: [3, 0xe4dcc8], roof: [6, 0x4a3028], flat: true } }, 48184108: { t: SHOP, l: 1, home: { wall: [0, 0xf0ece2], roof: [8, 0x6a4a40], pitch: .6, hip: .01 } }, 48187373: { t: SHOP, l: 1, home: { wall: [0, 0xf2d6c8], roof: [6, 0x4a2a2c], pitch: .4, hip: .01 } }, 888078073: { t: SHOP, l: 1, home: { wall: [0, 0xf0e6d6], roof: [6, 0xa03028], flat: true } },
  1390006180: { t: SHOP, l: 1, home: { wall: [0, 0xecc4c0], roof: [9, 0x8a2f38], pitch: .45, hip: 1 } }, 530867429: { t: 3, l: 1, home: { wall: [0, 0xe8e6e0], roof: [6, 0x8a8c90] } }, 780286307: { t: 3, l: 1, home: { wall: [6, 0xd4d8da], roof: [6, 0x2f4f8a] } }, 432096116: { t: 3, l: 1, home: { wall: [6, 0xdce0e4], roof: [6, 0x3a4a6a], flat: true } },
  // Mira 13; the works office on Motorostroiteley, five storeys of grey panels; the hall by Kozlova
  352585997: { l: 5, looks: { wall: 0xf2e8dc, roof: 0x7a3038 } }, 48188077: { t: FLAT, l: 5, looks: { wall: 0xb8b2a8, roof: 0x7a7a78, flush: true } }, 1340491321: { t: 3, l: 2, home: { wall: [6, 0xd8dcde], roof: [6, 0x3a6a9a] } },
  // Halls, garages and shops seen from roads without a name: by the bypass, by the railway crossing, on the market square, at the works; the brick blocks of Zayamnoye
  1132255698: { t: SHOP, l: 1, home: { wall: [0, 0xb4bac0], roof: [9, 0x2f6a52], pitch: .5, hip: 1 } }, 530853372: { t: 3, l: 1, home: { wall: [0, 0x9a8a86], roof: [9, 0x8a3038], pitch: .5, hip: .01 } }, 1132255694: { t: 3, l: 1, home: { wall: [2, 0xa8685a], roof: [6, 0x7a3034], pitch: .4, hip: .01 } }, 48185440: { t: 3, l: 1, home: { wall: [0, 0xe4d2c0], roof: [9, 0x66666a], pitch: .5, hip: .01 } },
  // a drive goes right through this one, so it is a hall with gates; the guard's booth of the hospital and the lifeguards' hut stood on the way
  1132967541: { t: 3, l: 1 }, 1596062279: { l: 1, p: [19.90, -116.08, 21.40, -117.78, 23.60, -115.78, 22.00, -114.08] }, 1157122340: { l: 1, p: [395.51, 1303.91, 398.61, 1299.61, 400.71, 1301.11, 397.61, 1305.31] },
  48183784: { t: 3, l: 1, home: { wall: [2, 0xd2d0c8], roof: [6, 0x2f62a0], gable: [6, 0x2f62a0], pitch: .3, hip: .01 } }, 48183783: { t: 3, l: 1, home: { wall: [2, 0xd2d0c8], roof: [6, 0x3a62b0] } }, 1132967569: { t: 3, l: 1, home: { wall: [2, 0xd2d0c8], roof: [6, 0x3a62b0] } }, 48185651: { t: 3, l: 1, home: { wall: [2, 0xd6d4ce], roof: [6, 0x4a4846], flat: true } },
  48187624: { t: 3, l: 1, home: { wall: [0, 0xecd8bc], roof: [6, 0x4a78b0], pitch: .5, hip: .01 } }, 48187622: { t: 3, l: 1, home: { wall: [0, 0xecd8bc], roof: [6, 0x4a78b0], pitch: .5, hip: .01 } }, 48185811: { t: 3, l: 1, home: { wall: [1, 0x8a4a44], roof: [6, 0x5a5858], flat: true } }, 481852382: { t: 3, l: 2, home: { wall: [0, 0xdccaa4], roof: [6, 0x7a7672], flat: true } }, 48188251: { t: 3, l: 1, home: { wall: [0, 0xd2d2ce], roof: [6, 0x7c7e80], flat: true } },
  48183637: { t: PUBLIC, l: 2, home: { wall: [6, 0xdfe4ea], roof: [6, 0x9a3a48], flat: true } }, 920704347: { t: PUBLIC, l: 3, home: { wall: [6, 0xe2a83a], roof: [6, 0x9a3a48], flat: true } }, 48186743: { l: 3, looks: { wall: 0xc4baae, end: 0xc4baae, balcony: 0x5a4246, roof: 0x8a8a88 } }, 443449860: { l: 3, looks: { wall: 0xecd2a0, roof: 0x7a7876 } },
  143889561: { l: 2, looks: { wall: 0xdccfb6, end: 0xdcc6a4, roof: 0x7a7876 } }, 143889568: { l: 2, looks: { wall: 0xdccfb6, end: 0xdcc6a4, roof: 0x7a7876 } },
  // 17 Sentyabrya: the brick office at its east end and two white houses, all of two storeys
  601207334: { t: PUBLIC, l: 2, home: { wall: [2, 0xe2d6bc], roof: [6, 0x4a4e54], pitch: .5, hip: 1 } },
  601199468: { l: 2, looks: { wall: 0xe6e6e0, roof: 0x9a9c9e, flush: true } }, 601199576: { l: 2, home: { wall: [2, 0xe9e9e4], roof: [6, 0x9a9c9e], flat: true } },
  // Tovarnaya: the ambulance station, the halls opposite and the grey house at the end
  48185487: { t: PUBLIC, l: 2, home: { wall: [0, 0xe6d6bf], roof: [6, 0x8d8f90], flat: true } }, 556862392: { l: 2, home: { wall: [2, 0xe0d8ca], roof: [6, 0x8d8f90] } }, 556862393: { l: 1, home: { wall: [6, 0x8a9098], roof: [6, 0x8d8f90] } },
  383583755: { l: 1, home: { wall: [6, 0x3f4a56], roof: [6, 0x6a7078] } }, 48183687: { l: 1, home: { wall: [0, 0xb8c2cc], roof: [6, 0x6a7078], pitch: .3 } },
  // Tankistov: a shop, a block of flats and two offices
  48184885: { t: SHOP, l: 2, home: { wall: [0, 0x8f9296], roof: [6, 0x55585c] } }, 48184869: { t: FLAT, l: 2, looks: { wall: 0xe9d3ae, roof: 0x6a4a48 } }, 48185034: { t: PUBLIC, l: 2, home: { wall: [2, 0xd9dad8], roof: [9, 0x5f4c46], pitch: .6 } }, 48185035: { t: PUBLIC, l: 2, home: { wall: [0, 0xeeeeec], roof: [6, 0x8d8f90] } },
  // the old centre and the offices, counted in photographs
  48185346: { t: PUBLIC, l: 3 }, 530867425: { t: PUBLIC, l: 3 }, 48184744: { l: 3 }, 383482: { l: 3 }, 48185015: { l: 3 }, 48183722: { l: 2 }, 48185011: { t: PUBLIC, l: 2 }, 48184979: { t: PUBLIC, l: 2 }, 48186528: { l: 3 }, 48186643: { t: PUBLIC, l: 3 }, 48187647: { t: PUBLIC, l: 2 }, 48184933: { l: 2 }, 48183915: { l: 2 }, 48185387: { t: PUBLIC, l: 2 }, 48184687: { t: PUBLIC, l: 2 }, 48184995: { t: PUBLIC, l: 2 }, 48184981: { t: PUBLIC, l: 1 }, 48183676: { t: PUBLIC, l: 1 },
  // Belorusneft: the shop of the new station, on the west part of the old outline
  48186782: { t: SHOP, l: 1, p: [-986.42, -410.74, -996.89, -420.04, -989.58, -428.26, -979.11, -418.96] }, 48185501: { t: PUBLIC, l: 1, p: [-98.59, 703.86, -103.01, 711.19, -113.44, 704.9, -109.01, 697.56] },
  // the market, the corner of Magistralnaya and the houses along Ivyanetskaya
  48186799: { t: SHOP, l: 1 }, 98867070: { t: SHOP, l: 1 }, 527645503: { t: SHOP, l: 1 }, 527645504: { t: SHOP, l: 1 }, 527645506: { t: SHOP, l: 1 }, 1088979268: { t: SHOP, l: 1 }, 48186805: { l: 2 }, 48186954: { l: 2 },
  48186796: { l: 1, home: { wall: [2, 0xefeee9], roof: [6, 0x4a4e52], pitch: .95 } }, 48186965: { l: 1, home: { wall: [2, 0xe9e8e2], roof: [6, 0x35433c], pitch: .85 } }, 48186964: { l: 1, home: { wall: [2, 0xe6e4dc], roof: [8, 0xa9b4bd], pitch: .75 } }, 48186963: { l: 1, home: { wall: [2, 0xe9e7df], roof: [8, 0xa5afb8], pitch: .8 } }, 48186815: { l: 2, home: { wall: [2, 0xe2e0d8], roof: [6, 0x4d5256], pitch: .7 } }, 48186820: { l: 1, home: { wall: [2, 0xe4e2da], roof: [6, 0x8fa6bb], pitch: .4 } }, 48186818: { l: 1, home: { wall: [0, 0xe8dcb4], roof: [9, 0x5a4540], pitch: .85 } }, 48186819: { l: 1, home: { wall: [2, 0xe8e4da], roof: [9, 0x6a5250], pitch: .8 } }, 48186829: { l: 1, home: { wall: [2, 0xe9e8e4], roof: [6, 0x4a4b4d], pitch: .7 } }, 352563140: { l: 1, home: { wall: [2, 0xefece4], roof: [9, 0xb0433c], pitch: .85 } },
  // the hospital
  556474396: { t: PUBLIC, l: 1 },
  // Kozlova, Magistralnaya, Leninskaya and the kindergartens
  48186583: { t: PUBLIC, l: 2 }, 48186564: { t: PUBLIC, l: 2 }, 48186563: { t: PUBLIC, l: 3 }, 48186599: { t: 0, l: 2 }, 48186602: { t: 0, l: 1 }, 48186568: { t: SHOP, l: 1 }, 48186572: { t: SHOP, l: 1 }, 48184836: { t: SHOP, l: 1 }, 530853355: { t: SHOP, l: 1 }, 431074408: { t: SHOP, l: 1 }, 48185296: { t: SHOP, l: 1 }, 527633009: { t: SHOP, l: 1 }, 48186726: { t: PUBLIC, l: 2 }, 48187375: { t: PUBLIC, l: 2 }, 3667265: { t: PUBLIC, l: 2 },
  // shops, halls and low blocks seen at the second look
  48187367: { t: 0, l: 1, home: { wall: [0, 0xeef2f4], roof: [9, 0x5a6470], pitch: .45, hip: 1 } }, 48187657: { t: 0, l: 1, home: { wall: [0, 0xf0d088], roof: [9, 0x2f5a9a], pitch: .5, hip: 1 } }, 48187672: { t: PUBLIC, l: 2, home: { wall: [0, 0xece4c8], roof: [6, 0x4a5a70], flat: true } }, 530867437: { t: 3, l: 1, home: { wall: [0, 0xf0ece8], roof: [6, 0x4a2c38], pitch: .5, hip: .01 } },
  48187671: { t: SHOP, l: 1, home: { wall: [0, 0xe4dcd4], roof: [6, 0x3a3236], flat: true } }, 48187674: { t: 3, l: 1, home: { wall: [0, 0xf4dc30], roof: [6, 0x4a3830], flat: true } }, 48187673: { l: 2, looks: { wall: 0xe8dcbc, roof: 0x44536e } }, 1390006207: { t: 0, l: 1, home: { wall: [0, 0xecebe6], roof: [8, 0x5a5c5e], pitch: .4, hip: .01 } },
  1390006206: { t: 0, l: 1, home: { wall: [0, 0xe8e0dc], roof: [8, 0x5a5c5e], pitch: .4, hip: .01 } }, 48187854: { t: 0, l: 1, home: { wall: [3, 0xe4e8cc], roof: [8, 0x5a5c5a], pitch: .5, hip: 1 } }, 481852397: { t: PUBLIC, l: 3, home: { wall: [2, 0xf0d8bc], roof: [6, 0x5a5a5c], flat: true } }, 601207357: { t: SHOP, l: 1, home: { wall: [0, 0xecece8], roof: [8, 0x6a706c], pitch: .5, hip: .01 } },
  48186731: { t: SHOP, l: 1, home: { wall: [0, 0xf0dfcd], roof: [6, 0x3a3a40], flat: true } }, 48187563: { t: SHOP, l: 1, home: { wall: [6, 0x3a3e42], roof: [6, 0x3a4248], pitch: .4, hip: .01 } }, 48186538: { t: FLAT, l: 2, looks: { wall: 0xccbaa8 } }, 48184115: { t: SHOP, l: 1, home: { wall: [0, 0xf3efeb], roof: [6, 0x6a4a48], flat: true } },
  48183585: { t: SHOP, l: 1, home: { wall: [6, 0xe4e2dc], roof: [6, 0x3a3032], flat: true } }, 143889564: { t: PUBLIC, l: 2, home: { wall: [2, 0xd8c8b0], roof: [6, 0x5a5a5c], flat: true } },
  ...HOUSES,
};
interface Plan { id: number; t: number; l: number; h: number; f: number; p: number[]; r: 0 | number[][] }
/** A house on a corner with an address on each street is drawn on OpenStreetMap as two triangles. Here it gets its four walls back:
 *  either address has its half, cut across the ridge, so that both lie under one roof. */
function mend(blds: Plan[]) {
  const seen = new Map<string, Plan>(), corner = (b: Plan, i: number): [number, number] => [b.p[i % 3 * 2], b.p[i % 3 * 2 + 1]], mid = (a: [number, number], b: [number, number]): [number, number] => [Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2)], far = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (const b of blds) if ((b.t === 0 || b.t === 4) && b.p.length === 6) for (let i = 0; i < 3; i++) {
    const A = corner(b, i + 1), C = corner(b, i), key = [A, C].map(String).sort().join(), o = seen.get(key); if (!o) { seen.set(key, b); continue; }
    // the walls in order: C, A, the third corner of this half, and between them the third corner of the other
    const X = corner(b, i + 2), k = [0, 1, 2].find(j => far(corner(o, j), A) > 1 && far(corner(o, j), C) > 1); if (k === undefined) continue; const Y = corner(o, k), q = [C, Y, A, X];
    const s = far(q[0], q[1]) + far(q[2], q[3]) >= far(q[1], q[2]) + far(q[3], q[0]) ? 0 : 1, [P, Q, R, S] = [0, 1, 2, 3].map(j => q[(j + s) % 4]), m = mid(P, Q), n = mid(R, S), h = Math.max(b.h, o.h);
    // P and S lie in one half, Q and R in the other; Y is Q when the ridge runs along the first wall, P otherwise
    const halves = [[P, m, n, S], [m, Q, R, n]], mine = halves[s ? 1 : 0], other = halves[s ? 0 : 1];
    for (const [to, w] of [[b, mine], [o, other]] as const) {
      const g = corner(to, to.f), e = corner(to, to.f + 1), front = mid(g, e), inner = w === halves[0] ? 1 : 3, u = mid(w[0], w[3]), v = mid(w[1], w[2]), x = mid(w[0], w[1]), y = mid(w[2], w[3]);
      to.r = [[(u[0] + v[0]) / 200, (u[1] + v[1]) / 200, far(u, v) / 200, far(x, y) / 200, Math.atan2(v[1] - u[1], v[0] - u[0])]]; to.h = h;
      to.f = [0, 1, 2, 3].filter(j => j !== inner).sort((c, d) => far(mid(w[c], w[(c + 1) % 4]), front) - far(mid(w[d], w[(d + 1) % 4]), front))[0]; to.p = w.flat(); to.t = 0;
    }
  }
}
/** Changes the plan of the town by those facts, before anything is built. */
export function correct(blds: Plan[]) {
  mend(blds);
  for (const b of blds) { const f = FACTS[b.id]; if (!f) continue; b.t = f.t ?? b.t; b.l = f.l; if (f.f !== undefined) b.f = f.f; if (f.p) { b.p = f.p.map(v => Math.round(v * 100)); b.r = 0; } if (b.t === FLAT) { b.h = 2.85 * b.l + 1.5; if (b.l > 2) b.r = 0; } else if (b.t === PUBLIC) { b.h = 3.4 * b.l + .9; if (b.l > 2) b.r = 0; } else if (b.t === SHOP) b.h = 3.9 * b.l; else if (f.home && b.l > 1 && b.t !== 3) b.h = 2.85 * b.l + .75; if (f.home?.flat) b.r = 0; else if (f.home?.hip && !b.r && b.p.length === 8) b.r = [frame(b.p)]; }
}
/** The rectangle under a roof (middle, half length, half width, heading) for an outline of four corners in centimetres. */
function frame(p: number[]) { const [u, v] = [[p[2] - p[0], p[3] - p[1]], [p[4] - p[2], p[5] - p[3]]], [a, b] = Math.hypot(u[0], u[1]) >= Math.hypot(v[0], v[1]) ? [u, v] : [v, u]; return [(p[0] + p[4]) / 200, (p[1] + p[5]) / 200, Math.hypot(a[0], a[1]) / 200, Math.hypot(b[0], b[1]) / 200, Math.atan2(a[1], a[0])]; }
/** Gates that OpenStreetMap marks on fences: there the fence is open. */
/** Places for cars between a street and its footpath, laid with asphalt and left without a kerb: corners, and the cars that stand there (x, z, heading, look). Kozlova, before the shops. */
export const BAYS: { p: [number, number][]; cars: [number, number, number, number][] }[] = [{
  p: [[-1080.8, 208], [-1078.95, 259], [-1073.6, 259], [-1074.7, 208]],
  cars: [212, 215.4, 222.2, 225.6, 229, 235.8, 239.2, 246, 249.4, 256].map((z, i) => [-1076.95 + (z - 208) * .029, z, -.87, 13 * (i * 7 + 3) + [0, 2, 3, 1, 8, 5, 7, 11, 6, 9][i]]),
}];
/** Crossings that are missing on the map: x, z, the direction of the street, its width, and that it is marked. Kozlova, at the shops. */
export const ZEBRAS: number[][] = [[-1078.55, 320, .047, -.999, 7.4, 1]];
export const GATES: [number, number][] = [[-989, 916], [-1144, 864.8], [-391.3, -404.3], [2450.1, -164.6], [2463.8, -170.3], [916.5, -1808.2], [617.5, -426], [711.8, -559.4], [55.7, 906.6], [-883.6, 970.8], [891.7, -1832.7], [921.2, -1785.7], [-228.6, -954.2], [-2511.2, -310.7], [-252, -889.9], [1844.8, 2429], [1820.4, 2447.6], [925.6, -1781.5], [1839.2, 2456.9], [-1903, -3526.5], [-186.6, 811.2], [-1850.9, 3008.3], [-1844.2, 3042.9], [-1445, 2929.4], [-1431, 2925.5], [-1171, 2921.5], [-2201.2, 3433], [124.2, 766.8], [131.5, 774.7], [956, -4.2], [973.2, 927.4], [858, 1226.6], [967.9, 5.5], [-792.4, 3772.7]];
