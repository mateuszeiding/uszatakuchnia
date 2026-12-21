# Prompt dla Claude Design — orientacyjne sztuki przy gramach

Zasady ogólne:
- DS v2 i tokeny z istniejących prototypów,
- strony publiczne działają na telefonie (375 px), panel na desktopie,
- hover nie przesuwa ani nie skaluje tekstu,
- ułamki zapisujemy dziesiętnie („1,5”, „0,25”), tylko tercje jako „1/3”.

## Problem
Przepis podaje gramy, a w sklepie bierze się sztuki. Same sztuki też nie wystarczą, bo nie wiadomo, jak duże.

Przykłady z produkcji (bulion do ramenu, 3 porcje):
- **Kapusta pekińska:** 400 g z ręczną uwagą „ok. 1/4–1/2 główki”. Przy 6 porcjach robi się 800 g, a uwaga zostaje ta sama.
- **Cebula:** „1/3 sztuki” przepisane ze źródła, w którym cebule są dużo większe. Chodzi o ok. 75 g, czyli jedną małą.

## Feature
Przy ilości w gramach strona sama dopisuje orientacyjną liczbę sztuk i przelicza ją z porcjami:
- „75 g cebuli (ok. 1 mała)”,
- „400 g kapusty pekińskiej (ok. 0,25–0,5 sztuki)”.

**Gramy są zawsze widoczne i zawsze ważniejsze.** Sztuki to dopisek obok, nigdy zamiast. Samo „1 mała” nic nie mówi komuś, kto nie wie, jaka cebula jest mała.

## Jak jest dziś
- Składnik może mieć przelicznik „1 sztuka = od–do g”, np. cebula 100–150 g, kapusta pekińska 800–1500 g, marchew 60–100 g.
- Przelicznik służy do liczenia wartości odżywczych. Czytelnik go nie widzi.
- Wiersz składnika ma już ilość, nazwę, uwagę autora oraz znaczniki „(opcjonalnie)”, „(odcedzany)”, „zamiast: …” i „pół na pół”.

## Decyzje właściciela i analityka

### Kiedy pojawia się dopisek
- Ilość w wierszu jest w g albo kg, a składnik ma przelicznik na jednostkę **„sztuka”**.
- Innych jednostek nie bierzemy pod uwagę (plaster, ząbek, filet, pęczek). Dzięki temu boczek nie dostaje „ok. 6–10 plastrów” i nie trzeba żadnego włącznika.
- Składnik bez przelicznika na sztuki albo z ilością w sztukach wygląda jak dziś.

### Rozmiary (opcjonalne)
- Składnik może mieć nazwane rozmiary z wagą jednej sztuki. Jeden z nich jest domyślny.
- Przykład dla cebuli (wagi do potwierdzenia przez właściciela):

| Rozmiar | Waga sztuki |
|---|---|
| mała | 60–100 g |
| średnia (domyślny) | 100–150 g |
| duża | 150–250 g |

- Waga jest taka jak w sklepie, ze skórką albo skorupką.

### Jak strona liczy
- **Składnik z rozmiarami:** strona szuka rozmiaru, przy którym wychodzą całe sztuki. Najpierw sprawdza domyślny, potem pozostałe.

| Cebula | Dopisek |
|---|---|
| 75 g | ok. 1 mała |
| 150 g | ok. 1 średnia |
| 200 g | ok. 2 średnie |
| 400 g | ok. 3 średnie |

- Rozmiar może się więc zmienić razem z liczbą porcji (75 g → 1 mała, 150 g → 1 średnia). To celowe.
- **Mniej niż najmniejszy rozmiar:** dopisek ze zwykłego przelicznika, np. 40 g cebuli → „ok. 0,25–0,5 sztuki”.
- **Składnik bez rozmiarów:** zakres ze zwykłego przelicznika, np. 400 g kapusty → „ok. 0,25–0,5 sztuki”, 800 g → „ok. 0,5–1 sztuka”.
- **Lista zakupów:** gramy są sumowane jak dziś, a sztuki zaokrąglane w górę do całych, np. „400 g (ok. 1 sztuka)”.

### Gdzie widać
- Tak:
  - składniki na stronie przepisu,
  - arkusz składników w trybie gotowania,
  - lista zakupów (także wydruk),
  - zamienniki z ilością w gramach.
- Nie: znacznik ilości w kroku. Tam składnik jest już odmierzony, zostają same gramy.

### Bez wpływu na resztę
- Dopisek to tylko tekst. Wartości odżywcze, waga porcji i alergeny się nie zmieniają.
- Uwaga autora („drobno posiekana”) zostaje osobno.

## Do rozstrzygnięcia przez ciebie
1. **Miejsce i styl dopisku w wierszu składnika:** przy ilości, pod nią czy przy nazwie. Kolumna ilości jest wąska, a „ok. 0,25–0,5 sztuki” długie. Dopisek ma być wyraźnie słabszy od gramów.
2. **Wiersz, w którym zbiera się dużo naraz:** dopisek, uwaga autora, „(odcedzany)” i „zamiast: … · 165 g”. Kolejność i zawijanie na 375 px.
3. **„Pół na pół”:** gdzie dopisek przy dwóch ilościach.
4. **Lista zakupów:** układ „400 g” i „ok. 1 sztuka”, na ekranie i na wydruku.
5. **Panel, edycja składnika:** jak dodaje się rozmiary obok przelicznika na sztukę (nazwa, waga od–do, który domyślny).
6. **Odmiana nazw rozmiarów:** „1 mała”, „2 małe”, „5 małych”, a przy innych składnikach „1 mały” (por). Proponuję trzy formy wpisywane w panelu, tak jak przy jednostkach. Przy ułamkach bez nazwy rozmiaru: „ok. 0,5 sztuki”.

## Poza zakresem
- Wybór rozmiaru przez czytelnika („mam duże cebule”).
- Rozmiar jako osobne pole przy ilości w sztukach („2 jajka L”). Klasa jajek zostaje zwykłą uwagą autora.
- Dopisek w drugą stronę, czyli gramy przy ilości w sztukach.
- Ogólny mechanizm „warunek → automatyczna uwaga”.
- Łączenie „1 sztuka + 75 g” w jedną liczbę na liście zakupów.

## Do oddania
- **Artboardy** (telefon 375 px i desktop, light i dark):
  - składniki: cebula z rozmiarem, kapusta z zakresem, wiersz z uwagą i znacznikiem „(odcedzany)”, zamiennik w gramach,
  - ten sam przepis przy 3 i 6 porcjach,
  - arkusz składników w trybie gotowania,
  - lista zakupów i jej wydruk.
- **Panel** (desktop): edycja składnika z rozmiarami i bez.
- **Handoff:**
  - model danych (nowe pola i znaczenie ich braku),
  - reguła doboru rozmiaru z tabelą przykładów,
  - checklista odbioru,
  - sekcja „Nie zmieniaj”,
  - otwarte pytania.
- **Wpis w „Decyzje i backlog.md”.**
