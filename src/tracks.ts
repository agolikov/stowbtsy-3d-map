/** The five races over the streets of the town: three circuits and two sprints. The server reads this file too, so it imports nothing from the browser. */
type T3 = [be: string, ru: string, en: string];
/** A `loop` ends where it began. `via` are spots the way must pass, in order; `km` is one lap or the whole sprint, measured. */
export interface Track { id: string; loop: boolean; laps: number; km: number; n: T3; t: T3; via: [number, number][] }
export const TRACKS: Track[] = [
  { id: 'park', loop: true, laps: 3, km: 2.3, n: ['Паркавы круг', 'Парковый круг', 'Park circuit'], t: ['Малы круг вакол Цэнтральнага парку і стадыёна: кароткія прамыя і тры вострыя павароты.', 'Малый круг вокруг Центрального парка и стадиона: короткие прямые и три острых поворота.', 'The small one, round the Central Park and the stadium: short straights and three sharp corners.'], via: [[-380, 175], [-700, 640], [180, 430], [-100, 220]] },
  { id: 'town', loop: true, laps: 2, km: 5.5, n: ['Гарадскі круг', 'Городской круг', 'Town circuit'], t: ['Сярэдні круг: Цэнтральная, шаша, вуліца Казлова, стары рынак і назад праз плошчу Бессмяротнасці.', 'Средний круг: Центральная, шоссе, улица Козлова, старый рынок и назад через площадь Бессмертия.', 'The medium one: Tsentralnaya, the highway, Kazlova, the old market and back by Immortality Square.'], via: [[-420, -250], [-1100, -230], [-1080, 430], [-1060, 930], [-1170, 1150], [-900, 1290], [-700, 900], [180, 430], [-300, 80]] },
  { id: 'ring', loop: true, laps: 1, km: 10.4, n: ['Вялікае кальцо', 'Большое кольцо', 'Grand ring'], t: ['Вялікі круг: шаша, цэнтр, пуцеправод і лясная дарога да Слабады.', 'Большой круг: шоссе, центр, путепровод и лесная дорога до Слободы.', 'The large one: the highway, the centre, the flyover and the forest road to Slabada.'], via: [[-400, -1010], [-1100, -230], [-1080, 430], [-700, 640], [180, 430], [1000, -230], [1000, -430], [550, -900], [1180, -1360], [1870, -2580], [800, -2310]] },
  { id: 'neman', loop: false, laps: 1, km: 4.5, n: ['За Нёман', 'За Неман', 'Over the Neman'], t: ['Спрынт ад аўтавакзала праз мост у Новы Свержань.', 'Спринт от автовокзала через мост в Новый Свержень.', 'A sprint from the bus station over the bridge to Novy Sverzhan.'], via: [[290, 360], [-650, 830], [-900, 1290], [-1430, 3260], [-790, 3740]] },
  { id: 'market', loop: false, laps: 1, km: 6.2, n: ['Ад Слабады да рынку', 'От Слободы до рынка', 'Slabada to the market'], t: ['Самы хуткі спрынт: амаль пяць кіламетраў шашы і фініш каля старога рынку.', 'Самый быстрый спринт: почти пять километров шоссе и финиш у старого рынка.', 'The fastest sprint: almost five kilometres of highway and a finish by the old market.'], via: [[1900, -2585], [800, -2310], [-1100, -230], [-1915, 602], [-1800, 770], [-1000, 1240]] },
];
export const trackOf = (id: unknown) => TRACKS.find(t => t.id === id);
/** How many can race together, and how long from the word to the start. */
export const RACERS = 4, COUNTDOWN = 6500;
/** Nothing here is faster than this, in milliseconds. */
export const fastest = (t: Track) => t.km * t.laps * 1e6 / 78;
