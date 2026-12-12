# Prompt dla Claude Design — składniki odcedzane i wartości odżywcze

Zasady ogólne:
- DS v2 i tokeny z istniejących prototypów,
- strony publiczne działają na telefonie (375 px), formularz w panelu na desktopie,
- hover nie przesuwa ani nie skaluje tekstu,
- ułamki zapisujemy dziesiętnie („1,5”, „0,25”), tylko tercje jako „1/3”.

## Kontekst
Strona przepisu ma kartę „Wartości odżywcze” (`Makro.html`): kcal i makro na porcję, liczone z sumy składników, jako orientacyjne zakresy, z linią „Nie wliczono: …” dla składników bez danych. Karta na liście przepisów pokazuje „~520 kcal”. Od 02.12 przy porcji jest waga gotowej porcji, a formularz podpowiada ją z sumy surowych składników.

## Problem
Część składników służy tylko do nadania smaku i na końcu się je odcedza albo wyjmuje: kości, korpusy, golonka, łapki kurze, liść laurowy, kombu, skórki z parmezanu, marynata wylewana do zlewu. Kalkulator liczy je tak, jakby się je jadło w całości. Przykład z produkcji: szkic „Bulion drobiowo-wieprzowy do ramenu” wychodzi 860–1540 kcal na porcję, a w misce jest sam płyn.

Odwrotny przypadek tego samego błędu: olej do smażenia w głębokim tłuszczu. Do przepisu idzie litr, a w jedzeniu zostaje kilkanaście procent.

Nie da się tego załatwić w słowniku składników: ta sama golonka w innym przepisie jest jedzona i tam ma się liczyć. To cecha **wiersza składnika w konkretnym przepisie**.

## Feature (decyzje właściciela)
- Wiersz składnika w przepisie ma ustawienie **„ile z tego zjadamy”**:
  - **całość** — domyślnie, jak dziś,
  - **odcedzany** — 0%, nie wlicza się do wartości odżywczych,
  - **część: __%** — np. olej do smażenia.
- Ustawienie zmienia **tylko** wartości odżywcze i podpowiedź wagi porcji w formularzu (odcedzane nie wchodzą do sumy surowych składników). **Lista zakupów i alergeny bez zmian** — alergen przechodzi do wywaru (np. skorupiaki z suszonych krewetek).
- **Znacznik przy składniku na stronie przepisu** (roboczo „do wywaru” / „odcedzany”, przy części np. „wchłania się ok. 15%”): czytelnik od razu widzi, czego nie je.
- **Karta wartości odżywczych** dopisuje, co wyłączono, w stylu „Nie wliczono: …”, z informacją, że część tłuszczu i żelatyny przechodzi do wywaru, więc realnie jest więcej.
- **Gdy odcedzone składniki to większość kalorii** (roboczo: ponad 50% kcal z surowych), karta nie pokazuje konkretnej liczby, tylko stan „wartości niemiarodajne” z wyjaśnieniem, a karta na liście przepisów nie pokazuje „~kcal”. Pokazanie ~0 kcal przy bulionie byłoby kłamstwem w drugą stronę.

## Do rozstrzygnięcia przez ciebie
1. **Formularz:** jak autor ustawia „całość / odcedzany / część %” na wierszu, żeby nie zagracić wiersza, który już ma ilość, jednostkę, notatkę, link i zamienniki. Ewentualne podpowiedzi dla typowych przypadków (olej do smażenia).
2. **Znacznik na liście składników:** brzmienie i wygląd dla „odcedzany” i dla „część %”, telefon i desktop. Czy ten sam znacznik w trybie gotowania.
3. **Karta wartości odżywczych:** brzmienie dopisku, stan „niemiarodajne”, próg (50% to propozycja), wygląd karty na liście przepisów w tym stanie.
4. **Zamienniki:** ustawienie należy do wiersza, więc zamiennik je dziedziczy. Potwierdź albo zaproponuj inaczej.
5. **Grupy składników:** czy przydaje się skrót „cała grupa odcedzana” (np. grupa „Wywar”), czy wystarczy ustawienie na każdym wierszu.

## Poza zakresem
- Ręczne wpisywanie makro całego przepisu przez autora.
- Baza gotowych wartości dla wywarów.
- Zmiany w liście zakupów i alergenach.

## Do oddania
- **Artboardy:** strona przepisu z odcedzanymi składnikami — lista składników i karta wartości, także w stanie „niemiarodajne” (telefon 375 px i desktop, light i dark); karta na liście przepisów; formularz w panelu (desktop).
- **Handoff:** model danych (pola i typy), checklista odbioru, sekcja „Nie zmieniaj”, otwarte pytania.
- **Wpis w „Decyzje i backlog.md”.**
