# Koncepcja: cechy składników z dziedziczeniem

Pomysł właściciela z 26.12.2026. Status: koncepcja, nic nie jest wdrożone. Wspólna podstawa dla alergenów, diet i statystyk dania (`koncepcja-profil-skladnikow.md`).

## Pomysł

Autor ustawia cechę raz, w jednym miejscu, a reszta wynika sama. Składnik dziedziczy cechy po drzewku, dokłada własne i może odziedziczoną nadpisać. Przepis składa się ze składników, więc jego alergeny, diety i statystyki są wyliczane, a nie wpisywane.

Przykład: „Ser” zawiera mleko. „Ser twardy” to dziedziczy. „Parmezan” dokłada podpuszczkę zwierzęcą. „Ser twardy wegański” nadal jest serem twardym, ale nadpisuje: bez mleka, roślinny.

## Rodzaje cech

- **Alergeny:** zawiera / może zawierać (zależy od producenta) / nie zawiera / nie wiadomo.
- **Pochodzenie:** roślinne, nabiał, jaja, mięso, ryby i owoce morza, podpuszczka zwierzęca. Z tego wynikają diety.
- **Statystyki:** ostrość, słoność i pozostałe, w skali. Orientacyjne.

## Zasady

1. Najbliższa wartość wygrywa: własna, potem rodzica, potem dziadka.
2. Nadpisanie jest jawne. Zdjęcie odziedziczonego alergenu to świadoma decyzja autora, a panel pokazuje, skąd cecha pochodzi.
3. Brak danych to „nie wiadomo”, nigdy „nie zawiera”.
4. Składnik ogólny nie obiecuje więcej, niż spełniają wszystkie jego odmiany. Skoro istnieje ser wegański i zwykły, przepis na „dowolny ser” nie jest wegański, ale może taki być po wyborze odmiany.
5. Przepis dostaje etykietę diety tylko wtedy, gdy spełnia ją każdy składnik, także opcjonalny. Zamiennik, który psuje dietę albo dokłada alergen, ostrzega przy wyborze.
6. Alergeny i diety działają na pewnych danych i mają pierwszeństwo. Statystyki mogą być przybliżone.

## Dziś

- Alergeny kopiują się z nadrzędnego przy dodaniu odmiany i dalej żyją osobno. Późniejsza zmiana u rodzica nie przechodzi.
- Wartości odżywcze składnika ogólnego liczą się z odmian, ale odmiana nie bierze ich od rodzica.
- Diety są zaznaczane ręcznie na przepisie i niesprawdzane.

## Do ustalenia

- Czy zgodność z dietą aplikacja nadaje sama, czy tylko pilnuje tej, którą zaznaczy autor?
- Migracja: skopiowane alergeny trzeba rozdzielić na odziedziczone i własne, bez zgubienia żadnego.
