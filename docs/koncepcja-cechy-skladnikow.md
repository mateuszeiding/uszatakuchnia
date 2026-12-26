# Koncepcja: cechy składników z dziedziczeniem

Pomysł właściciela z 26.12.2026. Status: alergeny i diety na produkcji od 26.12 (PR #23, `fbf9b7d`), według designu „Cechy składników”; statystyki dania wdrożone 26.12 na gałęzi, czekają na zatwierdzenie tabel przez właściciela. Wspólna podstawa dla alergenów, diet i statystyk dania (`koncepcja-profil-skladnikow.md`).

## Pomysł

Autor ustawia cechę raz, w jednym miejscu, a reszta wynika sama. Składnik dziedziczy cechy po drzewku, dokłada własne i może odziedziczoną nadpisać. Przepis składa się ze składników, więc jego alergeny, diety i statystyki są wyliczane, a nie wpisywane.

Przykład: „Ser” zawiera mleko. „Ser twardy” to dziedziczy. „Parmezan” dokłada podpuszczkę zwierzęcą. „Ser twardy wegański” nadal jest serem twardym, ale nadpisuje: bez mleka, roślinny.

## Rodzaje cech

- **Alergeny:** zawiera / może zawierać (zależy od producenta) / nie zawiera / nie wiadomo.
- **Pochodzenie:** roślinne, nabiał, jaja, mięso, ryby i owoce morza, podpuszczka zwierzęca. Z tego wynikają diety.
- **Statystyki:** ostrość, słoność, kwaśność, dym, słodycz, umami i tłustość. Zapisane jako moc w 100 g składnika (SHU, gramy, miligramy), na skalę 0–10 przelicza je dopiero danie. Orientacyjne. Dziedziczą się klucz po kluczu jak reszta; brak = nie wiadomo, 0 = sprawdzone, nie ma. Inaczej niż przy alergenach odmiany nie ograniczają składnika ogólnego: ma on własne, typowe wartości.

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

## Rozstrzygnięte (właściciel, 26.12)

- **„Może zawierać”** (gluten, mleko, jaja) odbiera etykietę diety, której dotyczy. Wynik to „nie wiadomo”.
- **Śladowa laktoza** (parmezan, pecorino): bez etykiety „bez laktozy”.
- **Wino:** pochodzenie „nie wiadomo”, bo bywa klarowane białkiem zwierzęcym. Danie z winem nie jest „wegetariańskie” ani „wegańskie”, dopóki nie wskażemy konkretnego wina.
- **Miód** ma własne pochodzenie: wegetariański, nie wegański. **Żelatyna** liczy się jak mięso.

## Dane na start

`content/ingredients/2026-12-26-cechy.json`: cechy wszystkich 94 składników, przygotowane przez Claude z etykiet, stron producentów i wiedzy ogólnej. Do bazy wczytała je migracja 0017; po wdrożeniu cechy wszystkich 94 składników na produkcji zgadzają się z plikiem. Żaden dzisiejszy alergen nie zniknął, a dzisiejsze etykiety czterech diet w przepisach zostają.

- Sól i woda nie są ani roślinne, ani zwierzęce. Mają stan „sprawdzone, nic z listy”, inny niż „nie wiadomo”. W designie go nie było, w panelu jest jako „nic z listy”.
- `traceCheck` przy przyprawach: etykiety bywają z ostrzeżeniem o śladach z zakładu. Czy to odbiera „bez glutenu”, jest do ustalenia.

## Dziś

- Alergeny, pochodzenie, podpuszczka i laktoza dziedziczą się na bieżąco. Zmiana u rodzica przechodzi na odmiany bez własnej wartości, a panel przed zapisem pokazuje, co się zmieni.
- Wartości odżywcze składnika ogólnego liczą się z odmian, ale odmiana nie bierze ich od rodzica.
- Cztery diety wynikają ze składników, pozostałe autor zaznacza ręcznie.

## Do ustalenia

- Ślady z zakładu przy przyprawach: czy odbierają „bez glutenu”.
