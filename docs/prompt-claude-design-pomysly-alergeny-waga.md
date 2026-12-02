# Prompt dla Claude Design — lista pomysłów, alergeny, waga porcji

Trzy osobne zadania. Rób je po kolei, każde z osobnym handoffem i wpisem w „Decyzje i backlog.md”. Wszystkie trzy są niewielkie.

Zasady ogólne:
- DS v2 i tokeny z istniejących prototypów,
- strony publiczne działają na telefonie (375 px),
- hover nie przesuwa ani nie skaluje tekstu,
- ułamki zapisujemy dziesiętnie („1,5”, „0,25”), tylko tercje jako „1/3”.

---

## 1. Lista pomysłów (admin)

### Problem
Właściciel trzyma w notatkach w telefonie, co chce zrobić albo ugotować: przepisy do sprawdzenia, techniki do przećwiczenia, rzeczy do kupienia na próbę. Chce mieć to w aplikacji.

### Feature
W panelu admina pojawia się **lista pomysłów**. Pomysł ma:
- krótki tytuł,
- **notatki**: zwykły tekst, kilka akapitów, dopisywany z czasem (link, źródło, „spróbować z mniejszą ilością soli”).

Lista jest tylko dla właściciela, bez widoku publicznego.

### Do rozstrzygnięcia
1. **Telefon.** Panel jest dziś projektowany pod desktop, ale pomysły właściciel notuje w biegu, z telefonu. Lista pomysłów musi działać na 375 px: szybkie dodanie tytułu jednym polem, potem notatki. Rozstrzygnij, jak się do niej wchodzi na telefonie (dziś na ≤ 900 px panelu nie widać w nawigacji).
2. **Status.** Np. „do zrobienia / zrobione” albo „powstał przepis”. Ile stanów, jak je pokazać, czy zrobione chowamy, czy zostają na dole.
3. **Powiązanie z przepisem.** Pomysł zamienia się w szkic przepisu albo prowadzi do istniejącego szkicu lub przepisu. Czy to potrzebne teraz? Jeśli tak, to jak: link „Powstał przepis: …” czy przycisk „Zrób z tego szkic”?
4. **Kolejność:** najnowsze na górze czy ręczne przeciąganie.
5. **Usuwanie:** z potwierdzeniem, jak wszędzie w panelu.

### Poza zakresem
Tagi i kategorie pomysłów, zdjęcia, przypomnienia, udostępnianie.

### Do oddania
- **Artboardy:** lista i szczegóły pomysłu z notatkami (telefon 375 px i desktop, light i dark), szybkie dodawanie, pusta lista.
- **Handoff:** model danych (pola i typy), checklista odbioru, otwarte pytania.

---

## 2. Alergeny w widocznym miejscu

### Kontekst
Przepis zna swoje alergeny (14 alergenów UE wynikających ze składników). Liczy je według wybranych zamienników: wybór zamiennika potrafi dodać alergen, np. Grana Padano dodaje jaja. Dziś lista „Alergeny” stoi **na samym dole panelu składników** (strona przepisu, `Przepis.html`), więc łatwo jej nie zauważyć.

### Problem
Właściciel: alergeny trzeba przenieść „w o wiele bardziej widoczne miejsce”. To informacja, którą ktoś z alergią sprawdza **przed** czytaniem przepisu, a nie po składnikach.

### Do rozstrzygnięcia
1. **Gdzie na stronie przepisu.** Np. na górze, przy metadanych albo w hero. Telefon i desktop. Uwzględnij to, co już jest w górnej części: tytuł, metadane, uwagi „czego nie zawalić” i badge typu dania.
2. **Karta na liście przepisów:** czy pokazujemy alergeny i jak, żeby karta nie zrobiła się ciężka.
3. **Zamienniki:** jak pokazać, że alergen pojawił się albo zniknął przez wybrany zamiennik.
4. **Tryb gotowania i lista zakupów:** czy i gdzie.
5. **Przepis bez alergenów:** nic nie pokazujemy czy „bez alergenów z listy UE”?

### Poza zakresem
Filtr „bez alergenu X” na liście przepisów — zaznacz tylko, gdzie by kiedyś stał.

### Do oddania
- **Artboardy:** strona przepisu (telefon 375 px i desktop, light i dark), karta na liście, stan z zamiennikiem.
- **Handoff:** checklista odbioru, sekcja „Nie zmieniaj”.

---

## 3. Waga porcji przy wartościach odżywczych

### Kontekst
Strona przepisu ma kartę „Wartości odżywcze” (`Makro.html`), w której kcal i makro są liczone **na porcję**. Porcja może być zwykła (osoba), w rozmiarach (np. placek pizzy) albo kawałkiem formy (decyzja „Rozmiar porcji”).

### Problem
Nie wiadomo, ile to jest porcja, więc nie wiadomo, ile nałożyć na talerz, żeby zgadzało się makro.

### Feature (decyzja właściciela)
- Przy porcji pokazujemy przybliżoną wagę **gotowego** dania, np. „1 porcja ≈ 350 g”.
- Wagę **wpisuje autor w formularzu**. Formularz **podpowiada** wartość policzoną z sumy surowych składników (aplikacja zna gramy na jednostkę), ale to tylko punkt wyjścia: przy duszeniu czy smażeniu gotowe danie waży mniej, bo woda odparowuje.
- Waga skaluje się razem z porcjami i rozmiarem porcji.

### Do rozstrzygnięcia
1. **Gdzie widać wagę:** w karcie wartości odżywczych, przy liczniku porcji, w metadanych. Telefon i desktop.
2. **Tryby rozmiaru porcji:** waga na placek, na kawałek z formy.
3. **Formularz:** pole wagi z podpowiedzią („z surowych składników: ok. 420 g” plus „Użyj”) i informacją, że gotowe zwykle waży mniej.
4. **Przepis bez wpisanej wagi:** nic nie pokazujemy czy podpowiedź z surowych składników jako „ok.”?

### Do oddania
- **Artboardy:** strona przepisu (karta wartości odżywczych i licznik porcji; 375 px i desktop, light i dark), formularz.
- **Handoff:** checklista odbioru, model danych.
