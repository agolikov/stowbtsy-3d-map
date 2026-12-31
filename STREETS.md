# Houses along the streets, after photographs

Most private houses in the town still get their walls, roofs and colours from a rule of chance (`plain` in `src/buildings.ts`). This is the plan to give the real look to those that can be seen in photographs taken from the road: about 825 houses on 68 streets. 44 of the 216 named streets have photographs of their own.

**How.** Photographs are looked at only: no picture, texture, position or outline is taken from them. Outlines and places stay those of OpenStreetMap. What is written down is what the eye sees: storeys, the material and colour of the walls, the shape and colour of the roof, the gables. A private house goes into `src/houses.ts`, a block of flats into `FACTS` in `src/facts.ts` (`looks`). A house that cannot be made out keeps its look by chance.

Fences and trees of the front yards go into `src/yards.ts` in words: the make, colour and height of the fence, the kind of a tree, its height judged by eye and the side of the house it stands on. Where exactly they stand follows from the map. A fence or a tree that cannot be seen is not made up.

**A street is done** when `pnpm build` passes, the street has been driven through in the browser and compared with the photographs, and the last column here is filled in.

*Filmed* is the share of the street within 25 m of a photograph. *Houses* are those not yet made by hand that stand within 40 m in the field of view; it is worked out from the map, so trees and fences will hide some.

## 1. Filmed almost end to end, many houses

| Street | Filmed | Photographs | Years | Houses | Done |
| --- | --- | --- | --- | --- | --- |
| Gagarina (улица Гагарина) | 100% | 90 | 2025 | 85 | 102 houses, the shop at 82A, trees and fences, December 2026; the brown stripes on the shop are left out |
| Pervomayskaya (Первомайская улица) | 100% | 56 | 2024 | 69 | 64 houses, trees and fences, December 2026; number 25 is left |
| Tankistov (улица Танкистов) | 95% | 178 | 2024–2025 | 56 | 71 houses, a shop, a block of flats and two offices, trees and fences, December 2026; numbers 54 to 57 are left |
| Leninskaya (Ленинская улица) | 99% | 230 | 2021–2024 | 53 | 34 houses, three blocks of flats, trees and fences, December 2026; behind trees and left as they were: 1 to 3, 35 to 41, 45 to 53, 57, 59, 61, 65 to 69 and 50, 52, 66, 68 |
| Stroiteley (улица Строителей) | 100% | 70 | 2024 | 44 | 39 houses, trees and fences, December 2026; hidden and left as they were: 21, 23, 29, 41, 51; number 15 is not on the map |

## 2. Short streets and blocks of flats

| Street | Filmed | Photographs | Years | Houses | Done |
| --- | --- | --- | --- | --- | --- |
| Tovarnaya (Товарная улица) | 100% | 47 | 2024 | 26 | 13 houses, the ambulance station, three halls and number 27, trees and fences, December 2026; hidden and left as they were: 2, 8, 9, 10, 11, 14, 15; number 4 with yellow siding is not on the map |
| 17 Sentyabrya (улица 17 Сентября) | 96% | 94 | 2020–2024 | 23 | 34 houses, the brick office at the east end, trees and fences, December 2026; hidden and left as they were: 2 behind the green fence, 18, 20 and two without a number |
| Tsvetochnaya (Цветочная улица) | 100% | 68 | 2024 | 17 | 16 houses, the block of flats at the end, trees and fences, December 2026 |
| Podlesnaya (Подлесная улица) | 94% | 50 | 2020–2024 | 12 | 10 houses, the cream block, the shop, the gatehouse and a hall, trees and fences, December 2026; hidden and left as they were: two houses without a number; the painted triangles on the concrete fence are left |
| Olega Koshevogo (улица Олега Кошевого) | 6% | 1 | 2021 | 9 | 10 houses, trees and fences, seen from the road in 25 photographs, December 2026; number 5 is hidden |
| Mira (улица Мира) | 92% | 48 | 2022–2024 | 6 | 11 blocks of flats, two shops and a house, December 2026; the sports hall and the church were drawn before; 2 k3 and 22A are seen too little; the paintings on the walls are left out |

## 3. Filmed in part

| Street | Filmed | Photographs | Years | Houses | Done |
| --- | --- | --- | --- | --- | --- |
| Sotsialisticheskaya (Социалистическая улица) | 32% | 149 | 2024 | 73 | 49 houses, the offices, shops and halls beside them, trees and fences on the filmed stretches, December 2026; numbers 77 to 80, 88, 115 to 119 and a few without a number are hidden |
| Yubileynaya (Юбилейная улица) | 39% | 61 | 2024 | 48 | 45 houses, trees and fences, December 2026; some behind the first row and the ones behind the thujas and garages are left |
| Magistralnaya (Магистральная улица) | 53% | 111 | 2024–2026 | 36 | 31 houses, the green block, trees and fences, December 2026; the houses along the main road stand too far behind the trees |
| Stolbtsovskaya (Столбцовская улица) | 20% | 79 | 2024–2025 | 28 | 27 houses at both ends of the street, trees and fences, December 2026; four without a number are hidden |
| Kommunisticheskaya (Коммунистическая улица) | 31% | 21 | 2025 | 21 | 16 houses, trees and fences, December 2026; the walls of 16 and the houses 7 and one without a number are hidden |
| Stadionnaya (Стадионная улица) | 25% | 25 | 2024 | 19 | 13 houses, trees and fences, December 2026; the walls of 1 and 2 and the house 44 are hidden |
| Senkevicha (улица Сенкевича) | 25% | 22 | 2021 | 17 | 16 houses, trees and fences, December 2026; the pictures are dim, so the colours are rough; 1, 6 and two without a number are hidden |
| Kozlova (улица Козлова) | 67% | 46 | 2018–2024 | 13 | 17 houses with the corner of Golovskogo, a hall, trees and fences, December 2026; looked at again the same month: 8, 15, 19, 25 and both shops drawn by hand, 11, 21, 23, 27 and 35 corrected, the concrete fences, the places for cars and the crossing at the shops |
| Baginskogo (улица Багинского) | 51% | 29 | 2024 | 12 | 8 houses, trees and fences, December 2026; the walls of 31 and two more houses are hidden |
| Polevaya (Полевая улица) | 14% | 10 | 2024 | 10 | 12 houses, trees and fences, December 2026; one without a number is hidden |

## 4. Mostly the road itself

| Street | Filmed | Photographs | Years | Houses | Done |
| --- | --- | --- | --- | --- | --- |
| Motorostroiteley (улица Моторостроителей) | 100% | 53 | 2021 | 2 | the works office, December 2026; the rest is road and wood |
| Brestskaya (Брестская улица) | 86% | 96 | 2024–2026 | 4 | 3 houses and the shop at the corner, a fence, December 2026; the six houses behind Magistralnaya too |
| Mashinostroiteley (улица Машиностроителей) | 78% | 108 | 2021 | 1 | a house and a hall, December 2026; the rest is road |
| Zadvorenskaya (Задворьенская улица) | 73% | 96 | 2021–2024 | 0 | one house and a hall at the end with its trees, December 2026; the rest is road and wood |
| Ivenetskaya (Ивенецкая улица) | 46% | 29 | 2022–2024 | 0 | compared, December 2026: road and wood, nothing to change |
| Tsentralnaya (Центральная улица) | 46% | 70 | 2021–2026 | 0 | compared with the pictures of 2021 to 2026, December 2026: nothing to change |

## 5. What is left: a few houses each, seen from a crossing or a short stretch

| Street | Filmed | Photographs | Years | Houses | Done |
| --- | --- | --- | --- | --- | --- |
| Gayduka (улица Гайдука) | 50% | 24 | 2018 | 9 | 10 houses, trees and fences, December 2026; four are hidden |
| Volodarskogo (улица Володарского) | 0% | 0 | — | 8 | looked for, December 2026: hidden or too far to make out, left as it was |
| Kalinina (улица Калинина) | 69% | 23 | 2024 | 7 | 5 houses, the school, a block of two storeys, trees and fences, December 2026; the walls of one house are hidden |
| Tenistyy lane (Тенистый переулок) | 66% | 13 | 2024 | 7 | 7 houses, trees and fences, December 2026 |
| Sverdlova (улица Свердлова) | 28% | 23 | 2024 | 7 | 4 houses, a shop and a hall, trees and fences, December 2026; 9, 21 are hidden |
| Kolkhoznaya (Колхозная улица) | 21% | 11 | 2018 | 7 | 7 houses, trees and fences, December 2026 |
| Pushkina (улица Пушкина) | 0% | 0 | — | 7 | looked for, December 2026: hidden or too far to make out, left as it was |
| Chkalova (улица Чкалова) | 0% | 0 | — | 7 | looked for, December 2026: hidden or too far to make out, left as it was |
| Zarechnaya (Заречная улица) | 22% | 51 | 2023–2024 | 6 | 3 houses, a hall, trees and fences, December 2026 |
| Maksima Gorkogo (улица Максима Горького) | 6% | 4 | 2024 | 5 | 2 houses, a tree and a fence, December 2026 |
| Uritskogo (улица Урицкого) | 0% | 0 | — | 5 | looked for, December 2026: hidden or too far to make out, left as it was |
| Mitskevicha (улица Мицкевича) | 0% | 0 | — | 4 | looked for, December 2026: hidden or too far to make out, left as it was |
| Stadionnyy lane (Стадионный переулок) | 0% | 0 | — | 4 | 3 houses, seen from Stadionnaya, December 2026 |
| Mayakovskogo (улица Маяковского) | 0% | 0 | — | 4 | 7 houses, seen from the crossing with Kommunisticheskaya, December 2026 |
| Vecherkevicha (улица Вечеркевича) | 0% | 0 | — | 4 | 4 houses, seen from Baginskogo, December 2026 |
| Tovarnyy lane (Товарный переулок) | 53% | 11 | 2024 | 3 | 1 house, trees and fences, December 2026; the rest is hidden |
| Engelsa (улица Энгельса) | 14% | 2 | 2024 | 3 | the block of two storeys, number 6, and a kiosk, December 2026; the rest is hidden |
| Gagarina lane (переулок Гагарина) | 0% | 0 | — | 3 | looked for, December 2026: hidden or too far to make out, left as it was |
| Kominterna (улица Коминтерна) | 0% | 0 | — | 3 | 3 houses, seen from the crossings, December 2026 |
| Lenina square (площадь Ленина) | 100% | 11 | 2024 | 2 | 2 houses, a kiosk, trees and fences, December 2026 |
| Tsaryuka (улица Царюка) | 34% | 11 | 2024 | 2 | 1 house, trees and fences of three, December 2026 |
| Sotsialisticheskiy lane (Социалистический переулок) | 19% | 19 | 2024 | 2 | the two-storey shop, December 2026; the rest is hidden |
| Komarova (улица Комарова) | 11% | 4 | 2024 | 2 | 1 house with its fence, December 2026; the rest is hidden |
| Sovetskaya (Советская улица) | 0% | 0 | — | 2 | the small shop at Brestskaya, December 2026 |
| Kopernika (улица Коперника) | 0% | 0 | — | 2 | looked for, December 2026: hidden or too far to make out, left as it was |
| Mamontova (улица Мамонтова) | 0% | 0 | — | 2 | looked for, December 2026: hidden or too far to make out, left as it was |
| Golovskogo (улица Головского) | 0% | 0 | — | 2 | 2 houses at the corner of Kozlova, December 2026 |
| Titova (улица Титова) | 0% | 0 | — | 2 | 2 houses, one with its fence, December 2026 |
| Yakuba Kolasa lane (переулок Якуба Коласа) | 0% | 0 | — | 2 | 1 house with its fence, December 2026 |
| Lomonosova (улица Ломоносова) | 0% | 0 | — | 2 | looked for, December 2026: hidden or too far to make out, left as it was |
| Budyonnogo (улица Будённого) | 0% | 0 | — | 2 | looked for, December 2026: hidden or too far to make out, left as it was |
| Tereshkovoy (улица Терешковой) | 0% | 0 | — | 2 | looked for, December 2026: hidden or too far to make out, left as it was |
| Bessmertiya square (площадь Бессмертия) | 79% | 5 | 2024 | 1 | looked for, December 2026: hidden or too far to make out, left as it was |
| Zheleznodorozhnaya (Железнодорожная улица) | 4% | 4 | 2025 | 1 | 1 house with its fence, December 2026 |
| Lesnaya (Лесная улица) | 2% | 1 | 2021 | 1 | looked for, December 2026: hidden or too far to make out, left as it was |
| Zelyonaya (Зелёная улица) | 0% | 0 | — | 1 | 1 house, seen from a crossing, December 2026 |
| Nadnyomanskaya (Наднёманская улица) | 0% | 0 | — | 1 | looked for, December 2026: hidden or too far to make out, left as it was |
| Michurina lane (переулок Мичурина) | 0% | 0 | — | 1 | looked for, December 2026: hidden or too far to make out, left as it was |
| Pritytskogo (улица Притыцкого) | 0% | 0 | — | 1 | looked for, December 2026: hidden or too far to make out, left as it was |
| Pionerskaya (Пионерская улица) | 0% | 0 | — | 1 | looked for, December 2026: hidden or too far to make out, left as it was |
| Yakuba Kolasa (улица Якуба Коласа) | 0% | 0 | — | 1 | a fence and a tree at the corner of Stadionnaya, December 2026 |
| Lermontova (улица Лермонтова) | 0% | 0 | — | 1 | looked for, December 2026: hidden or too far to make out, left as it was |
| Tankistov lane (переулок Танкистов) | 0% | 0 | — | 1 | looked for, December 2026: hidden or too far to make out, left as it was |
| Frunze (улица Фрунзе) | 0% | 0 | — | 1 | looked for, December 2026: hidden or too far to make out, left as it was |
| Yantarnaya (Янтарная улица) | 5% | 2 | 2024 | 0 | looked for, December 2026: hidden or too far to make out, left as it was |

## Notes

- Gayduka, Kolkhoznaya and a part of Kozlova were filmed in 2018 and may have changed since.
- On Pervomayskaya and a part of Leninskaya the pictures are upright and narrow, so fewer houses will be made out there.
- The streets of parts 3 to 5 were gone through twice: the second time every building was looked for in its largest and sharpest picture and compared with the town side by side. What is left are houses hidden by trees, fences and garages: they need new pictures.
- Photographs taken on roads without a name were looked through as well, December 2026: about 30 more buildings got their look from them, among them the car services, the hall with the blue roof, the works, the office at 117 and one yard on Naberezhnaya. Some of these were seen from afar, so their storeys and colours are a guess. With this every photograph at hand has been used: whatever is left needs new ones.
- Dormers, balconies, brick trims and paintings on walls are not drawn. Where a fence has no room between the house and the pavement on the map, it is left out: eight yards.
- The place of a photograph on the map is sometimes 10 to 25 m off, so neighbours were told apart by order and size, and a few may have changed places.

## No photographs

144 streets stay as they are: 1-y Borovoy lane, 1-y Polevoy lane, 1-y Sosnovyy lane, 1-y Pritytskogo lane, 2-y Borovoy lane, 2-y Polevoy lane, 2-y Sosnovyy lane, 2-y Pritytskogo lane, 3-y Borovoy lane, 3-y Pritytskogo lane, Belovezhskaya, Belorusskaya, Berezovyy lane, Beryozovaya, Biryuzovaya, Borovaya, Brestskiy lane, Vasilkovaya, Vesennyaya, Vishnyovaya, Vishnyovyy lane, Vosenskaya, Golovenchitskaya, Gospitalnyy lane, Grushevaya, Druzhnaya, Zheleznodorozhnyy lane, Zhemchuzhnaya, Zavodskaya, Zarechnyy lane, Zelyonyy lane, Internatsionalnaya, Kashtanovaya, Kladka, Kolosovskaya, Komsomolskaya, Krinichnaya, Kromanskaya, Lesnoy lane, Lugovaya, Lugovoy lane, Markhachyovshchinskaya, Markhachyovshchinskiy lane, Minsk-Baranovichi, Minskaya, Minskiy lane, Mirskaya, Molodyozhnaya, Naberezhnaya, Naberezhnyy lane, Nadnemanskiy lane, Nesvizhskaya, Nesvizhskiy lane, Novaya, Nyomanskaya, Ozernaya, Parkovaya, Partizanskaya, Podgornaya, Respublikanskaya, Rumovaya, Rumovyy lane, Ryabinovaya, Sadovaya, Severnaya, Slavyanskaya, Solnechnaya, Solnechnyy lane, Sosnovaya, Sportivnaya, Stolbtsovskiy lane, Stolichnaya, Stolichnyy lane, Tenistaya, Tikhiy passage, Traktornaya, Festivalnaya, Shkolnaya, Shkolnyy lane, 17 Sentyabrya lane, Voroshilova lane, Gayduka lane, Golovskogo lane, Dzerzhinskogo lane, Zaslonova lane, Komarova lane, Kominterna lane, Maksima Gorkogo lane, Mamontova lane, Stroiteley lane, Suvorova lane, Tereshkovoy lane, Titova lane, Frantsiska Skoriny lane, Tsaryuka lane, Chernyakhovskogo lane, Chekhova lane, Shevchenko lane, 17 sentyabrya, Adamovicha, Beregovogo, Bogdanovicha, Bogushevicha, Vladislava Syrokomli, Voroshilova, Gritsevtsa, Demidovicha, Dzerzhinskogo, Kagantsa, Kazintsa, Kalinovskogo, Kirova, Klary Tsetkin, Klimuka, Klyueva, Knyazeva, Kosmonavtov, Kostenchika, Krupskoy, Kutuzova, Lyosika, Michurina, Nekrasova, Peramozhtsev, Pobedy, Rokossovskogo, Svobody, Svyazistov, Sinyagovskogo, Skoriny, Sologuba, Suvorova, Tolstogo, Turgeneva, Tyulina, Urochishche Sinyava, Chaykovskogo, Chapaeva, Chernyakhovskogo, Chekhova, Shevchenko, Shchorsa, Entuziastov, Yanki Kupaly.
