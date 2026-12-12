# Prompt dla Claude Design — źródła: „na podstawie” czy „inspiracja”

Zasady ogólne:
- DS v2 i tokeny z istniejących prototypów,
- strony publiczne działają na telefonie (375 px), formularz w panelu na desktopie,
- hover nie przesuwa ani nie skaluje tekstu.

## Kontekst
Źródła przepisu są już na produkcji, zgodnie z twoim handoffem „Na podstawie”. Działają:
- jedna linijka w nagłówku przepisu pod opisem: „Na podstawie: <nazwa> ↓” albo „Na podstawie N źródeł ↓”, przewija do listy,
- lista „Na podstawie” pod krokami: nazwa, notatka „co stąd jest”, domena, ikonka rodzaju,
- sekcja „06 Na podstawie” w formularzu w panelu.

## Problem
Właściciel dodaje przepisy z dwóch rodzajów źródeł i czytelnik musi widzieć, z którym ma do czynienia:
- **na podstawie** — w praktyce ten sam przepis, z drobnymi zmianami. Autor nie chce udawać, że to jego pomysł,
- **inspiracja** — wzięty pomysł, technika albo połączenie smaków, a przepis jest już własny.

W jednym przepisie bywa jedno i drugie, np. przepis na podstawie filmu A plus sposób pieczenia podpatrzony u B.

Dziś wszystko nazywa się „Na podstawie”, więc przepis luźno inspirowany wygląda jak kopia. Do tego wzmianka w nagłówku to szara linijka 14 px, którą łatwo przeoczyć. Właściciel chce, żeby informacja o pochodzeniu przepisu była wyraźna.

## Decyzje właściciela
- **Każde źródło ma rodzaj:** „na podstawie” albo „inspiracja”. Wybór należy do źródła, nie do całego przepisu. Domyślnie „na podstawie”.
- Notatka „co stąd jest” zostaje bez zmian.
- **Wzmianka w nagłówku ma być wyraźniejsza** niż dziś: nie przypis, tylko informacja, którą widać od razu. Nadal nie może przykryć tytułu ani konkurować z uwagami „czego nie zawalić”.
- Gdy przepis jest „na podstawie” czegoś, ma to być jasne już w nagłówku. To uczciwość wobec autora źródła.

## Do rozstrzygnięcia przez ciebie
1. **Nagłówek przepisu:** jak wygląda wzmianka w trzech przypadkach:
   - tylko „na podstawie” (jedno albo kilka),
   - tylko „inspiracja”,
   - mieszanka — tu proponuję, żeby „na podstawie” miało pierwszeństwo, np. „Na podstawie: Kenji · + 1 inspiracja ↓”.
   
   Do tego forma (linijka, etykieta, ikonka), kolor i waga względem tytułu, opisu, metadanych, alergenów i uwag. Polska odmiana: 1 inspiracja, 2–4 inspiracje, 5 inspiracji (tak samo „źródło”).
2. **Lista pod krokami:** dwie grupy z osobnymi nagłówkami („Na podstawie”, „Inspiracje”) czy jedna lista z oznaczeniem przy każdym wierszu? Jak nazywa się sekcja przy mieszance?
3. **Formularz (panel):** jak wybiera się rodzaj w wierszu źródła (przełącznik, segment, select). Czy sekcja formularza zmienia nazwę, np. na „Źródła”?
4. **Słowa:** „Na podstawie” / „Inspiracja” to propozycja robocza. Jeśli masz lepsze, zaproponuj (np. „Według”, „Zainspirowane”).

## Bez zmian
- Model źródła poza nowym polem rodzaju: nazwa wymagana, link i notatka opcjonalne, kolejność autora.
- Tryb gotowania i lista zakupów: źródeł nie pokazujemy.
- Przepis bez źródeł: nic w nagłówku ani pod krokami.
- Wyzwania: bez zmian.

## Do oddania
- **Artboardy strony przepisu** (telefon 375 px i desktop, light i dark) w trzech wariantach:
  - jedno źródło „na podstawie”,
  - jedna „inspiracja”,
  - mieszanka: 1 „na podstawie” i 2 „inspiracje”.
- **Wiersz źródła w formularzu** w panelu (desktop).
- **Handoff:**
  - nowe pole (nazwa i wartości),
  - checklista odbioru,
  - sekcja „Nie zmieniaj” (co z obecnego wdrożenia zostaje),
  - otwarte pytania.
- **Wpis w „Decyzje i backlog.md”.**
