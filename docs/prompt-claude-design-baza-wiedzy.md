# Prompt dla Claude Design — baza wiedzy, pierwszy temat: makarony

Zasady ogólne:
- DS v2 i tokeny z istniejących prototypów,
- strony publiczne działają na telefonie (375 px), panel na desktopie,
- hover nie przesuwa ani nie skaluje tekstu,
- ułamki zapisujemy dziesiętnie („1,5”, „0,25”), tylko tercje jako „1/3”.

## Problem
W przepisie stoi „tagliatelle”, a czytelnik nie wie, czym się różnią od pappardelle i co wziąć ze sklepowej półki. Dziś jedyne miejsce na wyjaśnienie to dymek ze słowniczka: do 280 znaków, bez obrazka i bez własnej strony.

## Feature
**Baza wiedzy**: publiczny zbiór krótkich, rzeczowych kart. Czytelnik szuka nazwy i dostaje konkret: jak to wygląda, jakie ma wymiary, czym się różni od podobnych.

Zaczynamy od **makaronów**, bo to zamknięty i łatwy do opisania zbiór. To test całego pomysłu. Później dojdą inne składniki i techniki, więc układ karty nie może być zrobiony tylko pod makaron.

## Jak jest dziś
- **Słowniczek:** pojęcie ma nazwę i wyjaśnienie. W kroku albo wskazówce autor oznacza słowo (kropkowane podkreślenie), a po dotknięciu otwiera się wyjaśnienie. Listę pojęć prowadzi się w panelu, publicznej listy nie ma.
- **Składniki:** baza z makro i przelicznikami, bez opisów i bez publicznej strony. Z makaronów jest tylko „Makaron spaghetti”.
- **Menu główne:** „Przepisy” i „Wyzwania”.

## Decyzje analityka (właściciel zaakceptował zarys 22.12)

### Karta
| Pole | Przykład |
|---|---|
| nazwa | Tagliatelle |
| inne nazwy (opcjonalnie) | wstążki |
| temat | Makarony |
| grupa w temacie | wstążki |
| obrazek (opcjonalnie) | rysunek albo zdjęcie kształtu |
| krótki opis, 1–2 zdania | do listy i dymka |
| opis, kilka zdań | także: z czym się myli |
| cechy, lista „nazwa: wartość” | szerokość: ok. 5–7 mm · ciasto: jajeczne |
| powiązany składnik (opcjonalnie) | składnik z bazy |

- Wartości w tabeli są przykładowe. Prawdziwą treść przygotowuje analityk, a sprawdza właściciel.
- **Cechy to dowolna lista**, bo mąka będzie miała typ, a makaron szerokość. W jednym temacie nazwy cech powinny się powtarzać, żeby karty dało się porównać.
- **Bez czasu gotowania** (właściciel, 22.12): zależy od zbyt wielu rzeczy. Wymiary są orientacyjne, zawsze z „ok.”.
- Grupy makaronów: długie, wstążki, rurki, małe kształty, płaty, nadziewane.

### Karta a składnik i słowniczek
- **Karta jest osobna od składnika.** Można ją powiązać, ale nie trzeba: technika nie jest składnikiem, a karta pappardelle może istnieć, zanim pojawią się w przepisie.
- **Słowniczek zostaje.** Pojęcie może wskazywać kartę i wtedy w wyjaśnieniu jest link „więcej”. Czytelnik ma widzieć jeden rodzaj dymka, nie dwa.
- **W przepisie** do karty prowadzi pojęcie w kroku oraz składnik powiązany z kartą.
- **Na karcie** widać opublikowane przepisy z powiązanym składnikiem. Gdy ich nie ma, sekcji nie ma.

### Strony
- Lista kart z wyszukiwarką (szuka też po innych nazwach) i podziałem na grupy.
- Osobna strona każdej karty, z adresem do wysłania.
- Karta może być szkicem, widocznym tylko dla właściciela.

### Na start
12 kart: spaghetti, linguine, bucatini, tagliatelle, pappardelle, fettuccine, penne, rigatoni, fusilli, farfalle, orecchiette, lasagne. Lista ma wyglądać dobrze przy 12 kartach i przy 60.

## Do rozstrzygnięcia przez ciebie
1. **Obrazki: rysunki czy zdjęcia.** Proponuję proste rysunki w jednym stylu i w jednej skali, bo wtedy widać różnicę między tagliatelle a pappardelle. Oceń, czy to wykonalne dla 12 kształtów, czytelne w light i dark, i kto ma je zrobić. Jeśli rysujesz ty, oddaj je w SVG. Zaprojektuj też kartę bez obrazka.
2. **Nazwa w menu:** „Baza wiedzy”, „Wiki” albo coś krótszego. Trzecia pozycja musi się zmieścić na 375 px.
3. **Lista:** kafelki czy wiersze, gdzie wyszukiwarka i grupy, stan „nic nie znaleziono”. Jest jeden temat, więc bez pustych zakładek na przyszłe.
4. **Strona karty:** kolejność obrazka, opisu, cech i przepisów na telefonie i desktopie.
5. **Podobne:** czy na karcie pokazać sąsiadów z tej samej grupy, np. linguine przy spaghetti.
6. **Wejście ze składnika w przepisie:** wiersz ma już ikonę zamienników, ikonę linku do przepisu, uwagę i dopiski. Zaproponuj wejście, które go nie zaśmieci. Może być takie samo jak przy pojęciu.
7. **Dymek z linkiem „więcej”:** także w trybie gotowania, gdzie wyjście na inną stronę nie może zgubić postępu.
8. **Panel:** lista kart i formularz, wpisywanie cech z podpowiedzią nazw już użytych w temacie, powiązanie ze składnikiem i z pojęciem słowniczka, usuwanie karty, do której prowadzi pojęcie.

## Stany brzegowe
- Karta bez obrazka, bez cech albo z samym krótkim opisem.
- Długa nazwa i kilka innych nazw.
- Karta z jednym przepisem i z dwudziestoma.
- Szkic: nie widać go na liście ani w linkach z przepisu.
- Zły adres karty.

## Poza zakresem
- Dopasowanie do sosów, rady „do czego użyć” i porównywarka.
- Karty innych składników i technik. Sprawdź tylko, że układ je uniesie (np. mąka, deglasowanie).
- Komentarze, oceny, treści od czytelników.
- Automatyczne wykrywanie nazw w tekście przepisu.
- Zmiany w makro, przelicznikach i liście zakupów.

## Do oddania
- **Artboardy** (telefon 375 px i desktop, light i dark):
  - lista z 12 kartami, wyszukiwanie z wynikiem i bez,
  - karta pełna (tagliatelle), karta bez obrazka i karta z innego tematu na próbę układu,
  - krok z pojęciem i dymkiem z „więcej”, także w trybie gotowania,
  - wiersz składnika z wejściem do karty,
  - menu główne z trzecią pozycją.
- **Panel** (desktop): lista kart i formularz.
- **Obrazki** albo decyzja, skąd je wziąć.
- **Handoff:**
  - model danych (pola i znaczenie ich braku),
  - checklista odbioru,
  - sekcja „Nie zmieniaj”,
  - otwarte pytania.
- **Wpis w „Decyzje i backlog.md”.**
