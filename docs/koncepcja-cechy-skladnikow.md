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

## Silnik reguł

Osobny moduł, niezależny od reszty systemu (właściciel, 26.12). Wejście: worek składników z cechami. Wyjście: co to mówi o daniu. Nie zna bazy, strony ani przepisu, tylko listę składników i reguły.

- Każda reguła odpowiada **tak / nie / nie wiadomo** i podaje powód: „nie jest wegetariańskie: parmezan (podpuszczka zwierzęca)”.
- Wystarczy jedno „nie”, żeby całość była „nie”. Bez „nie”, ale z choćby jednym „nie wiadomo”, wynik to „nie wiadomo” i etykiety nie ma.
- Nowa dieta albo statystyka to nowa reguła, bez zmian w reszcie.
- Te same reguły działają przy zapisie przepisu i przy zamianie składnika u czytelnika, więc wynik jest wszędzie taki sam.
- Bez stanu: ten sam zestaw składników daje zawsze ten sam wynik. Łatwo to pokryć testami.

**Diety nadaje aplikacja, nie autor.** Wegetariańskie, wegańskie, bez glutenu i bez laktozy wynikają z cech składników. Wysokobiałkowe, niskokaloryczne i keto można liczyć z wartości odżywczych, gdy ustalimy progi. Low FODMAP i „bez cukru” zostają na razie ręczne.

## Dziś

- Alergeny kopiują się z nadrzędnego przy dodaniu odmiany i dalej żyją osobno. Późniejsza zmiana u rodzica nie przechodzi.
- Wartości odżywcze składnika ogólnego liczą się z odmian, ale odmiana nie bierze ich od rodzica.
- Diety są zaznaczane ręcznie na przepisie i niesprawdzane.

## Do ustalenia

- Laktoza to nie to samo co mleko: masło i długo dojrzewające sery mają jej śladowe ilości, a mleko bez laktozy nadal zawiera alergen. Potrzebna osobna cecha.
- „Może zawierać gluten”: czy danie dostaje wtedy „bez glutenu”? Propozycja: nie.
- Migracja: skopiowane alergeny trzeba rozdzielić na odziedziczone i własne, bez zgubienia żadnego.
