# Prompt dla Claude Design — źródła przepisu („Na podstawie”)

Zasady ogólne:
- DS v2 i tokeny z istniejących prototypów,
- strony publiczne działają na telefonie (375 px), formularz w panelu na desktopie,
- hover nie przesuwa ani nie skaluje tekstu,
- ułamki zapisujemy dziesiętnie („1,5”, „0,25”), tylko tercje jako „1/3”.

## Problem
Przepisy często powstają na podstawie konkretnych miejsc, a czasem kilku naraz: filmu na YouTube, bloga, książki, programu w TV albo przepisu od kogoś bliskiego. Ciasto może być z jednego filmu, a metoda pieczenia z drugiego. Dziś przepis nie ma gdzie tego zapisać, więc czytelnik nie wie, skąd przepis się wziął, a autor nie oddaje źródłom należnego.

## Feature
Przepis ma listę **źródeł**: zero, jedno albo kilka. Każde źródło ma:
- **nazwę** (wymagana), np. „Kenji López-Alt — NY style pizza”, „MasterChef Polska, sezon 10, odc. 2”, „babcia Hela”,
- **link** (opcjonalny), bo książka czy przepis od kogoś bliskiego go nie mają. Link może prowadzić do konkretnej minuty filmu (`?t=…`),
- **notatkę: co stamtąd jest** (opcjonalna, krótka), np. „proporcje ciasta”, „metoda pieczenia na stali”.

Decyzje właściciela:
- sekcja nazywa się roboczo **„Na podstawie”** (brzmienie do twojej decyzji),
- **pełna lista pod krokami** plus **krótka wzmianka w nagłówku przepisu** (np. „na podstawie 2 źródeł”), która przewija do listy,
- link do YouTube to **zwykły link z ikonką**: bez osadzonego filmu i bez miniatury (waga strony, ciasteczka Google),
- link otwiera się w nowej karcie, jak inne linki wychodzące z przepisu.

## Do rozstrzygnięcia przez ciebie
1. **Wzmianka w nagłówku:** gdzie dokładnie, uwzględniając to, co już tam jest: tytuł, metadane, alergeny, uwagi „czego nie zawalić” i badge typu dania. Jak brzmi przy jednym źródle (pokazać nazwę?), a jak przy kilku.
2. **Lista pod krokami:** układ wiersza (nazwa, notatka, link), ikonka rodzaju źródła. Ikonkę rozpoznajemy po adresie (YouTube, Instagram/TikTok, zwykła strona); bez linku: neutralna ikonka. Czy potrzebny osobny wybór „książka / TV / osoba”, czy wystarczy rozpoznanie po linku?
3. **Długie nazwy i adresy** na 375 px: zawijanie, skracanie, czy pokazujemy domenę.
4. **Tryb gotowania i lista zakupów:** proponuję nic nie pokazywać. Potwierdź albo zaproponuj inaczej.
5. **Formularz przepisu (panel):** dodawanie, usuwanie i kolejność źródeł; gdzie sekcja stoi w formularzu.
6. **Przepis bez źródeł:** proponuję nic nie pokazywać ani w nagłówku, ani pod krokami.

## Poza zakresem
- Wyzwania: zostają z jednym tekstowym polem „źródło”, na razie bez zmian.
- Osadzanie filmów, miniatury, pobieranie tytułu z linku.
- Lista źródeł na karcie przepisu na liście przepisów.

## Do oddania
- **Artboardy:** strona przepisu z jednym i z trzema źródłami (telefon 375 px i desktop, light i dark), formularz w panelu (desktop).
- **Handoff:** model danych (pola i typy), checklista odbioru, sekcja „Nie zmieniaj”, otwarte pytania.
- **Wpis w „Decyzje i backlog.md”.**
