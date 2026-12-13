# Prompt dla Claude Design — własna ilość zamiennika i pojemność garnka

Zasady ogólne:
- DS v2 i tokeny z istniejących prototypów,
- strony publiczne działają na telefonie (375 px), formularz w panelu na desktopie,
- hover nie przesuwa ani nie skaluje tekstu,
- ułamki zapisujemy dziesiętnie („1,5”, „0,25”), tylko tercje jako „1/3”.

Dwie części, obie o tym samym: przepis ma się zgadzać z tym, co czytelnik wybrał (zamiennik, liczba porcji).

---

## Część A — zamiennik z własną ilością

### Jak jest dziś
- Składnik w przepisie może mieć zamienniki (Boczek → Pancetta, Parmigiano → Grana Padano), także w wariancie „pół na pół”.
- Zamiennik przejmuje z wiersza głównego składnika ilość, jednostkę i „ile zjadamy”.
- Wybór zamiennika zmienia makro, alergeny, listę zakupów i znacznik ilości w krokach (`[350 g]`, zamiennik z ⇄).

### Problem
Zamiennik nie zawsze idzie w tej samej ilości co oryginał, a dziś nie da się tego zapisać.

Przykład z produkcji, bulion do ramenu:
- docelowo kości wieprzowe szpikowe, ok. 165 g na partię,
- wyjście awaryjne: golonka przednia bez skóry, 0,5 sztuki, kupowana na sztuki.

Jedna z wersji zawsze wychodzi źle: „0,5 sztuki kości” albo „165 g golonki”.

Inne pary z inną ilością:
- drożdże świeże ↔ suche (ok. 3:1),
- świeże zioła ↔ suszone,
- czosnek ↔ granulowany,
- masło ↔ olej.

### Decyzje właściciela i analityka
- **Zamiennik może mieć własną ilość i jednostkę** (opcjonalnie, zawsze obie naraz). Bez nich: „tak samo jak oryginał”, więc istniejące przepisy się nie zmieniają.
- **Skaluje się tym samym mnożnikiem** co główny składnik (porcje, rozmiar, forma).
- **Wybrany wariant** liczy się z własną ilością wszędzie, gdzie dziś liczy się ilość wiersza:
  - składniki,
  - makro i podpowiedź wagi porcji,
  - lista zakupów,
  - znacznik ilości w krokach (krok pokazuje ilość wybranego wariantu, np. „⇄ 0,5 szt.”),
  - tryb gotowania.
- **„Pół na pół”:** połowa ilości głównego + połowa ilości zamiennika (np. 83 g kości + 0,25 szt. golonki).
- **„Ile zjadamy”** dalej dziedziczone z wiersza.
- **Proporcji nie przeliczamy automatycznie:** autor wpisuje ilość zamiennika sam.

### Do rozstrzygnięcia przez ciebie
1. **Formularz (panel):** jak wpisać ilość zamiennika, tak żeby prosty zamiennik (ta sama ilość) został prosty. Proponuję domyślnie ukryte pole i akcję „inna ilość”. Co przy „pół na pół”?
2. **Składniki na stronie przepisu:**
   - jak wygląda zamiennik z inną ilością, np. „165 g kości szpikowych · albo 0,5 szt. golonki”, przed wyborem i po wyborze,
   - jak wygląda „pół na pół” z dwiema różnymi jednostkami.
3. **Znacznik w kroku:** jak pokazać ilość zamiennika z ⇄, gdy jednostka jest inna niż u oryginału.
4. **Lista zakupów i tryb gotowania:** czy coś się zmienia poza samą liczbą i jednostką.

---

## Część B — pojemność garnka skaluje się z porcjami

### Jak jest dziś
- Sprzęt w przepisie ma nazwę i opis tekstem, np. „Garnek — ok. 4 l”.
- Opis się nie zmienia, więc po zmianie liczby porcji przepis nadal mówi „4 l”, nawet jeśli bulion przy 6 porcjach się w nim nie zmieści.

### Decyzje właściciela i analityka
- Wiersz sprzętu może mieć **pojemność w litrach** (liczba) dla porcji bazowej. Skaluje się tym samym mnożnikiem co składniki.
- Dotyczy naczyń na objętość: garnek, miska, słoik, pojemnik.
- Średnic patelni i form nie skalujemy: form pilnuje rozmiar porcji, a patelnia to inny problem.
- Reszta opisu zostaje tekstem (np. „z grubym dnem”).
- Bez pojemności nic się nie zmienia.

### Do rozstrzygnięcia przez ciebie
1. **Wyświetlanie na stronie przepisu:**
   - jak wygląda pojemność po przeskalowaniu (np. „ok. 8 l” zamiast „ok. 4 l”),
   - czy zaznaczyć, że zmieniła się względem bazowej,
   - zaokrąglanie (proponuję do 0,5 l).
2. **Formularz:** pole pojemności obok opisu sprzętu.
3. **Tryb gotowania:** czy sprzęt z pojemnością pokazujemy tak samo.

---

## Poza zakresem
- **Kroki dotyczące tylko jednego wariantu** („zdejmij skórę z golonki”). To osobny temat; na razie writer pisze krok warunkowo.
- **Automatyczne proporcje** zamienników (drożdże 3:1).
- **Notatka przy zamienniku.**
- **Własne „ile zjadamy” dla zamiennika.**
- **Skalowanie średnicy patelni i form.**

## Do oddania
- **Artboardy** (telefon 375 px i desktop, light i dark):
  - składniki z zamiennikiem o innej ilości: przed wyborem, po wyborze, „pół na pół”,
  - krok ze znacznikiem ilości zamiennika,
  - sprzęt z pojemnością przy porcji bazowej i po przeskalowaniu.
- **Formularz** w panelu (desktop): zamiennik z inną ilością, sprzęt z pojemnością.
- **Handoff:**
  - model danych (nowe pola i znaczenie ich braku),
  - checklista odbioru,
  - sekcja „Nie zmieniaj”,
  - otwarte pytania.
- **Wpis w „Decyzje i backlog.md”.**
