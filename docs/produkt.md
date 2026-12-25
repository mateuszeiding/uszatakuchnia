# Uszata Kuchnia — stan produktu

Aktualizacja: 18.11.2026 · prowadzi: analityk (sesja Claude Code od featurów)

Żywy dokument: co jest, co się dzieje, co dalej. Szczegóły wyglądu i zachowania są w projekcie Claude Design — [artefakt](https://claude.ai/artifact/YEuK2L22otH24hdvcUC5GR), pliki `project/Decyzje i backlog.md` (decyzje) i `project/Handoff - Claude Code.md` (prompty i checklisty wdrożeń). Ten plik ich nie powtarza, tylko do nich odsyła.

## Po co

Aplikacja z przepisami właściciela, publiczna do czytania, bez kont użytkowników. Jeden autor tworzy całą treść.

Odbiorcy (18.11.2026): właściciel i kilku znajomych. Później może szersze grono. Główny cel: zbieranie przepisów.

Trzy filary:
1. **Przepisy** — wpisywane ręcznie, z naciskiem na gotowanie przy kuchence: skalowanie porcji, postęp, tryb gotowania, lista zakupów.
2. **Wyzwania** — lista zadań kulinarnych w duchu kulinarnych programów konkursowych. Wdrożone lokalnie 19.11 (patrz „W toku”).
3. **Wiki** — baza wiedzy o składnikach i technikach. Start od makaronów: strona `/wiedza` na produkcji 22.12, 12 kart opublikowanych tego samego dnia.

Zasady:
- Strony publiczne działają na telefonie. Admin pracuje tylko na desktopie.
- Bez funkcji na zapas: elementy „wkrótce” nie trafiają do UI.
- Od 14.11.2026 w bazie są prawdziwe dane. Wszystkie zmiany idą przez migracje (`CLAUDE.md`).

## Jak pracujemy

Pomysł → **brief dla designera** (`docs/prompt-claude-design-<temat>.md`) → **design + handoff** w artefakcie (Claude Design) → **wdrożenie** (Claude Code, commity na `main`) → **przegląd** (designer porównuje wdrożenie z projektem i dopisuje rozjazdy do „Decyzji i backlogu”).

Praca bez UI (backend, dane, infrastruktura) omija designera: brief dla inżyniera w `docs/prompt-claude-code-<temat>.md`.

Przepisy wpisuje Claude przez API, jako szkic. Właściciel je poprawia i publikuje. Kopia przepisów w `content/`.

## W toku

| Feature | Etap | Gdzie |
|---|---|---|
| **Zdjęcia przepisów — ODŁOŻONE (18.11)** | wracamy przy decyzji o przenosinach infrastruktury. Niedokończony kod sesji inżyniera w `git stash` („zdjęcia przepisów — niedokończone (odłożone 18.11)”; zawiera też niechciany import z linku). Porównanie magazynów (18.11): rekomendacja Cloudflare R2 (S3, 10 GB za darmo, transfer bez opłat, przenośne); Vercel Blob prostszy, ale związany z Vercelem (1 GB); bytea odpada (limit Neona). Stan obecny: jedyne obsługiwane źródło obrazów to **Unsplash** — obraz po id zdjęcia z Unsplash, pobierany przez ich API (`db/helpers/unsplash_image.go`, `services/image_provider.go`, encja `images`, wymaga `UNSPLASH_ACCESS_KEY`), używany w seedzie. Ich utrata nic nie szkodzi (właściciel, 18.11) — kandydat do usunięcia. Właściciel nie może dodać własnego zdjęcia. Aplikacja trzyma zdjęcie jako adres lub id z obcej strony, a własnego pliku nie ma gdzie zapisać. Cel: upload własnych zdjęć z pliku | `docs/prompt-claude-code-zdjecia.md` |
| Autoryzacja zapisów w API | na produkcji (c65e2cb, bf16955): zapis bez klucza → 401, klucz z `.env.local` działa. Czeka na sprawdzenie przez właściciela w przeglądarce (logowanie, panel, zapis) | `CLAUDE.md` |
| Codzienna kopia zapasowa bazy | działa: przebiegi nocne i ręczne kończą się sukcesem (sprawdzone 19.11). Odtwarzanie pojedynczej rzeczy tylko dla przepisów (`cmd/restore-recipe`), wyzwania — razem z całą bazą | `docs/backup-bazy.md` |
| Poprawki z przeglądu 18.11 | rozdzielone 20.11. **Inżynier** (bez designu): #1 sprawdzić (pewnie naprawione przy Uwagach), #3, #4 meta OG (rewrite tylko dla botów), #7, #8, #12, #13, #14, #15 (podpowiedź o strzałkach), #18 — oddelegowane 20.11 (sesja „Wdrożenie: poprawki z przeglądu”). **Designer:** #5 przepis bez zdjęcia, #6 reset postępu, #9 filtry z zerem, #10 404 / brak przepisu, #15 arkusz w trybie gotowania, #16 „Zaloguj” i czyja to strona, + obraz podglądu linku — brief gotowy. **Właściciel (treść):** #2 makaron w Ragù, #17. **Odłożone:** #11 (z „odwołaniami w kroku”) | `docs/przeglad-uzycia-2026-11-18.md`, `docs/prompt-claude-code-poprawki-przegladu.md`, `docs/prompt-claude-design-poprawki-przegladu.md` |
| Wyzwania | design zaakceptowany (artefakt: Handoff → „Wyzwania”, prototyp `Wyzwania.html`); **na produkcji 19.11** (push po kopii bazy z 18:18 UTC; migracja 0009 przeszła, 3 formaty startowe są). Pierwsze wyzwanie dodane przez właściciela 20.11. Zakładki Klasyfikacji: przewijanie (decyzja 19.11). Do potwierdzenia: 7 decyzji inżyniera | `docs/prompt-claude-design-wyzwania.md` |
| Jedno wejście do API (router) | **na produkcji 19.11** (290b90c), sprawdzone curlem: odczyty 200, zapis bez klucza 401, nieznany adres 404. Zmiana celowa: nieznany `/api/…` → 404 JSON zamiast index.html. Znosi limit 12 funkcji Vercela (ryzyko 8), adresy API bez zmian. Bez migracji | `docs/prompt-claude-code-router-api.md` |
| Hover kart bez rozmytego tekstu | design zaakceptowany 20.11 (wariant B: ramka `--rule-strong` + tytuł w akcencie, przycisk akcentowy ciemnieje zamiast podjeżdżać; zasada „hover nie przesuwa tekstu”); wdrożone lokalnie 20.11 (9ce7752), niewypchnięte, bez migracji. Odkrycie: lista składników (`IngredientsView`) nie ma trasy — martwy widok | `docs/prompt-claude-design-hover-kart.md` |
| Linki do przepisów w nowej karcie | decyzja właściciela 20.11: ikona przy składniku i karty „Przydatne przepisy” otwierają nową kartę także na stronie przepisu (zmienia decyzję z 17.11 — wcześniej tylko tryb gotowania; designerowi do odnotowania w „Decyzje i backlog”). **Na produkcji 20.11** (8137aa4). Karty „Przydatne przepisy” bez ikony „nowa karta” (decyzja właściciela) | — |
| Sesja Auth0 (błąd, 21.11) | logowanie tylko w pamięci karty → „Podgląd szkicu” w nowej karcie niezalogowany, odświeżenie wylogowuje. Naprawa: `cacheLocation: 'localstorage'` + refresh tokeny z rotacją — **zmergowane 21.11** (PR #6, 799ba88; przy okazji naprawiony test `recipeForm.test.ts`). Do sprawdzenia przez właściciela na żywo. Wygasła sesja (zalogowany bez tokenu → okienko logowania zamiast „Nie ma takiego przepisu”) — zmergowane 21.11 (PR #7, 86aade4), niesprawdzone na prawdziwym Auth0. Auth0 ustawione przez właściciela 21.11: rotacja refresh tokenów (overlap 30 s, reszta domyślnie) i „Allow Offline Access” w API — rotacja jest na darmowym planie | — |
| Słowniczek pojęć + kroki opcjonalne (21.11) | design zaakceptowany 21.11 (`Slowniczek i kroki opcjonalne.html`), **na produkcji 22.11** (PR #10, squash f5d8627, migracja 0012 po kopii z 21.11 20:22 UTC; CodeRabbit: 11 + 3 uwagi poprawione; `/api/glossary` działa, słowniczek pusty — do wypełnienia; procedura przenoszenia pojęć w CLAUDE.md → `docs/content-na-innej-bazie.md`); plan zaakceptowany 21.11: tabela `glossary_terms`, `{{term:id|słowo}}` w krokach i wskazówkach, `/api/glossary`, panel „Słowniczek”, skrót Ctrl+Shift+L; `recipe_steps.optional`, postęp liczy obowiązkowe, tryb gotowania „Pomiń”. Ułamki ujednolicone (decyzja 21.11): połówki i ćwiartki dziesiętnie („0,25”, „1,5”), tylko tercje „1/3” — wszędzie. Przekazane designerowi w briefie kadru zastępczego (21.11). Briefy (jeden plik, dwa zadania): pojęcie oznacza słowo autora w kroku/wskazówce (`term`, kropkowane podkreślenie, wyjaśnienie po dotknięciu), lista pojęć w panelu; krok opcjonalny z flagą, postęp i tryb gotowania do rozstrzygnięcia | `docs/prompt-claude-design-slowniczek-kroki-opcjonalne.md` |
| Kadr zastępczy — redesign (21.11) | właścicielowi obecny (gradient z id + „talerz”) się nie podoba. Kolor ma iść z typu dania (badge, `--c-*`). Brief: 5 szybkich koncepcji (jeden widok, desktop, jasny motyw), wybór, potem pełny design. W briefie też format ułamków dla designera. **Wybrany wariant B** (21.11): ikona typu dania (9 SVG) na tle `color-mix` koloru pierwszego typu; wdrożenie w toku (sesja „kadr: ikona typu dania”, PR); **na produkcji 22.11** (PR #11, 89fd26c; migracja 0013 przeszła, 9 typów ma ikony). Po migracji przez ~1–2 min część zapytań dawała 500 („cached plan must not change result type”, „prepared statement name is already in use” — cache zapytań sterownika vs pooler Neona po zmianie schematu), potem samo przeszło; utwardzone 22.11 (PR #12, d875a95: pgx w trybie exec, wszystkie połączenia przez `db.Open`). Zgłoszony błąd aplikacji Claude (wiadomości „hold” zniknęły po limicie): anthropics/claude-code#111607. Wiązanie ikony: pole `icon` na wartości osi + migracja 0013 (decyzja właściciela 21.11); picker ikony w panelu — później, po designie (do tego czasu ikona przez API) | `docs/prompt-claude-design-placeholder-zdjecia.md` |
| Karta przepisu: kadr zastępczy (21.11) | decyzja właściciela zmienia ustalenie z 20.11: na liście kadr 1:1 zawsze, bez zdjęcia gradient w odcieniu przepisu + „talerz” (h = id·47 mod 360), „wymaga przygotowania” na kadrze; strona przepisu dalej bez kadru. Zmergowane 21.11 (PR #9, c3f686d) | — |
| Ułamki bez znaków ½ ⅓ ¼ (21.11) | decyzja właściciela: glify nieczytelne. Wyświetlanie: połówki „1,5”, tercje/ćwiartki „1/3”, „1 1/4”; parser dalej przyjmuje ½. Zmergowane 21.11 (PR #8, 2d3699a) | — |
| CodeRabbit (próba, 21.11) | **Od 12.12 nie działa** (wygasła licencja; wcześniej i tak przestał sam przeglądać repo z <10 gwiazdkami) — PR-y przegląda analityk (`/code-review`). podłączony do repo przez właściciela. Pierwszy PR: ilości w krokach + tryb gotowania. Podglądy Vercela dla gałęzi wyłączone (b22dd22, `ignoreCommand`) — inaczej otwarcie podglądu PR-a odpaliłoby migrację na produkcyjnej bazie (jedna `DB_DATABASE_URL` dla wszystkich środowisk). Brak `gh` na komputerze — do decyzji | — |
| Kolejka wdrożeń (20.11) | jeden checkout, więc po kolei: ① poprawki P1–P9 (**na produkcji 20.11**, 42ba50f…56d34bf; meta dla botów sprawdzone curlem z user-agentem Facebooka i WhatsAppa) → ② poprawki z designem (**na produkcji 20.11**, 77a584c…a5dc10f; og-image sprawdzony curlem) → ③ podgląd szkicu (**na produkcji 20.11** przez PR #2, squash f06b413, po 2 rundach review CodeRabbita; → ③½ tłumaczenie i przesiew komentarzy w kodzie (**zmergowane 21.11**, PR #4, 206d788: 1384 → 1056 linii komentarzy, 2 rundy); Vercel Web Analytics na produkcji 21.11 (PR #3, c672342, bez /admin); drobiazg na później: cudza lista zakupów szkicu pokazuje „Nie udało się wczytać” zamiast „Nie ma takiego przepisu”) → ④ ilości w krokach + tryb gotowania bez przewijania (**na produkcji 21.11**, PR #5, squash 491232f, po kopii bazy z 01:32 UTC; migracja 0011 przeszła — wiersze mają klucze i1, i2…; CodeRabbit: 12 uwag, wszystkie poprawione; plan zaakceptowany 21.11: stały klucz wiersza `recipe_ingredients.key`, odwołania `{{ing:key|część}}` w treści kroku, migracja 0011; „Zanim zaczniesz” gdy uwagi lub przygotowanie; desktop bez zmian. 21.11 dopisane odwołania z ilościami do Bułek (12) i Ragù (10) — teksty właściciela co do słowa, bez przeredagowania (decyzja właściciela; za długie kroki Bułek zostają, limit trybu gotowania to tylko ostrzeżenie). Otwarte: makaron w składnikach Ragù; migracja — przed merge'em kopia bazy). Zmiana decyzji „Uwagi”: w trybie gotowania osobny ekran „Zanim zaczniesz” przed krokiem 1 | — |
| Ilości składników w treści kroku | design zaakceptowany 20.11 (wariant (a): słowo autora + znacznik ilości `[350 g]`, zamiennik w znaczniku z ⇄, części ½…¾ i „reszta”, wstawianie przez „@”). Brief: 20.11 (feedback znajomego: „dodaj mąkę — ile?”). Odwołanie do wiersza składnika w kroku, skaluje się z porcjami i zamiennikiem; kluczowa decyzja: gramatyka (słowo autora + ilość vs stała forma). Słowniczek później tym samym mechanizmem. Po wdrożeniu Claude przepisuje kroki istniejących przepisów | `docs/prompt-claude-design-ilosci-w-krokach.md` |
| Tryb gotowania bez przewijania | design zaakceptowany 20.11 (tekst 26→23→20 px, zwijane wskazówki, „Dalej” 3/4 × 72 px, limit kroku 280 znaków). Brief: 20.11 (feedback znajomego: przewijanie brudnymi rękami). Krok mieści się na ekranie, duża strefa „Dalej”, limit długości kroku w formularzu | `docs/prompt-claude-design-tryb-gotowania-bez-przewijania.md` |
| Podgląd szkicu | design zaakceptowany 20.11 (pasek „SZKIC · Widzisz go tylko ty” + Edytuj, bez „Opublikuj”; „Podgląd ↗” w formularzu). Brief: 20.11 (mały): oko przy szkicach w panelu + pasek „Szkic — widzisz go tylko ty”. Backend już zwraca szkic właścicielowi. Potem „Test” (id 7) może wrócić do szkiców | `docs/prompt-claude-design-podglad-szkicu.md` |
| Poprawki z przeglądu — część z designem | design zaakceptowany 20.11 (Handoff → „Poprawki po przeglądzie żywej strony”, prototyp `Poprawki 18.11.html`). Do wdrożenia przez sesję „poprawki z przeglądu” jako 2. etap, po P1–P9 | — |
| Uwagi (przepis i wyzwanie) | design zaakceptowany 20.11 (Handoff → „Uwagi — przepis i wyzwanie”, prototyp `Uwagi.html`); **na produkcji 20.11** (5873b08…8eff6f9, push po kopii bazy z 01:05 UTC; migracja 0010 przeszła — przepisy i wyzwania mają `cautions: []`). 6 drobnych decyzji inżyniera do potwierdzenia (m.in. ramka pola jak reszta formularza zamiast mocniejszej z prototypu). Blok zastępuje baner „Wymaga przygotowania”. Lista 0–n krótkich punktów „czego nie zawalić” (zakupy, bezpieczeństwo, czas) — inna kategoria niż wskazówki przy krokach; brief odnosi się do odrzuconego „Zanim zaczniesz” | `docs/prompt-claude-design-uwagi.md` |

Przegląd żywej strony 18.11: wskazówki, sprzęt i zamienniki działają zgodnie z projektem. Tryb gotowania ucina długie kroki na telefonie (błąd). Nadal niesprawdzone: linki do przepisów i „Przydatne przepisy” (żaden opublikowany przepis nie ma linku), Wake Lock, wydruk listy zakupów.

## Co działa

### Lista przepisów `/recipes`
- Filtry: typ dania, baza, kuchnia, czas, trudność, diety (zawsze wszystkie naraz), praktyczne. Stan filtrów w adresie. Wyszukiwarka szuka też po składnikach. „Pokaż więcej”. Na telefonie filtry w arkuszu od dołu. · 14.10
- `~520 kcal` na karcie · 7.11
- Szkielety w docelowym układzie zamiast spinnerów; panel filtrów nie skacze · 17.11

### Strona przepisu `/recipes/:id`
- Skalowanie porcji. Ilości jako liczby, ułamki i zakresy · 14.10, czytelne ułamki · 14.11
- Alergeny wyliczone ze składników (14 alergenów UE) · 14.10
- Krok „wymaga przygotowania wcześniej” → badge na przepisie i filtr na liście · 14.10
- Postęp gotowania zapamiętany na urządzeniu (składniki, kroki, porcje), „Zacznij od nowa” · 14.10
- Tryb gotowania: jeden krok naraz, ekran nie gaśnie · 14.10
- Wartości odżywcze: orientacyjne zakresy, kcal na porcję, „Nie wliczono: …” · 7.11
- Grupy składników (nagłówki, liczniki, odhaczanie grupy) · 14.11
- Linki ze składnika do przepisu na ten składnik (np. bułki do burgera) + blok „Przydatne przepisy” · 17.11
- Wskazówki pod krokami (zamiast jednej wskazówki na końcu przepisu) · 18.11
- Sprzęt potrzebny do przepisu, karta nad krokami · 18.11
- Zamienniki składnika: wybór zmienia makro, alergeny i listę zakupów; „pół na pół” · 18.11
- Źródła przepisu: każde „Na podstawie” (w praktyce ten sam przepis) albo „Inspiracja” (wzięty pomysł); w nagłówku wiersz „etykieta + wartość” (na podstawie ma pierwszeństwo, inspiracje jako liczba), pod krokami dwie grupy (ikona rodzaju, domena, „od m:ss” przy filmach) · 12.12
- Składniki odcedzane i częściowo zjadane (olej do smażenia): makro i waga porcji liczą wiersz × „ile zjadamy”, znacznik przy składniku, stan „niemiarodajne” · 12.12
- Zamiennik z własną ilością i jednostką (też „pół na pół”), pojemność naczyń skalowana z porcjami · 13.12
- Orientacyjne sztuki przy gramach („400 g, ok. 0,25–0,5 sztuki”) w składnikach, trybie gotowania i na liście zakupów (tam całe sztuki w górę); nazwane rozmiary sztuki ustawiane w panelu przy składniku · 21.12
- Alergeny w nagłówku przepisu (też w arkuszu składników trybu gotowania i na liście zakupów), zmiany przez zamiennik, osobna linia dla składników opcjonalnych · 02.12
- Waga porcji („1 porcja ≈ 350 g”) wpisana przez autora, skaluje się z porcjami i rozmiarem; formularz podpowiada wagę z surowych składników · 02.12

### Lista zakupów `/recipes/:id/zakupy` · 14.11
- Osobna strona z linkiem do wysłania. Pozycje według działów sklepu, sumowanie tych samych składników, linia „do: …”, druk A4. Odhaczenia niezależne od gotowania.
- Składnik może być pominięty na liście (np. woda) · 17.11

### Formularz przepisu `/recipes/new`, `/recipes/:id/edit` (admin)
- Bez autozapisu: `Zapisz szkic` / `Opublikuj`. Walidacja przed publikacją, ostrzeżenie przy wyjściu, przeciąganie wierszy · 14.10
- Zdjęcie: **nie działa dla właściciela** — patrz „W toku”, zdjęcia przepisów.
- Ustawianie linków do przepisów, wskazówek, sprzętu i zamienników · 17–18.11

### Panel `/admin` (admin)
- Przepisy: jedyna lista admina, zakładki statusów, usuwanie z potwierdzeniem · 14.10
- Składniki: alergeny, drzewo (rodzic → odmiany), makro jako zakres min–max, przeliczniki jednostek, dziedziczenie makro z podskładników · 7.11
- Klasyfikacja: osie (typ dania, baza, kuchnia, diety, praktyczne), jednostki z odmianą („1 ząbek / 3 ząbki”), słownik sprzętu · 14.10, sprzęt 18.11
- Pomysły: lista tylko dla właściciela (tytuł, notatki z autozapisem, zrobione, powiązanie z przepisem), działa na telefonie · 02.12

## Następne i pomysły

Kolejność ustalamy w rozmowie. Tu jest pula.

**Feedback od znajomego (20.11, gotował z aplikacji):**
- W krokach brakuje ilości: „dodaj mąkę”, a nie pamięta ile, tym bardziej gdy mąka jest podzielona na zaczyn i ciasto. Chce ilości w treści kroku, najlepiej wyróżnionych kolorem → potwierdza pomysł „składniki w treści kroku” (niżej), podnosi go na pierwsze miejsce.
- Tryb gotowania: trzeba przewijać w dół, żeby doczytać krok, a ręce w mące brudzą telefon. Krok ma się mieścić na ekranie (krótsze kroki albo mniejszy font), a „Dalej” wcisnąć byle czym.

**NASTĘPNY (22.11, właściciel: „ważny i prosty”, robimy jako kolejny):**
- **Lista pomysłów dla admina.** Właściciel trzyma dziś w telefonie, co chce zrobić albo ugotować. W panelu ma być lista pomysłów (krótki tytuł) z możliwością dopisywania notatek do każdego. Tylko dla admina, bez widoku publicznego. Do rozpisania: telefon (właściciel notuje w biegu — panel jest dziś desktopowy), status (do zrobienia / zrobione / przepis powstał), powiązanie z przepisem albo szkicem, kolejność. Brief dla designera 01.12 (razem z alergenami i wagą porcji): `docs/prompt-claude-design-pomysly-alergeny-waga.md`. Design zaakceptowany 01.12 (`Pomysly alergeny waga.html`), wdrożenie w toku (sesja „pomysły, alergeny, waga porcji”, PR, migracja 0015 → kopia bazy przed merge'em). Decyzja właściciela 01.12: alergeny tylko ze składników opcjonalnych w osobnej, stonowanej linii („Tylko w składnikach opcjonalnych: …”), nie w głównym wierszu — do odnotowania u designera. Z review PR #14 (01.12): „brak wpisanych alergenów” zamiast „brak z 14 alergenów UE”; przy wylogowaniu notatki pomysłów najpierw się zapisują, potem kopia w przeglądarce jest czyszczona; późny zapis przy zamykaniu karty — świadomie pominięty. Odzyskiwanie notatek (w przeglądarce jest inna, niezapisana wersja: „Pokaż tę wersję”, „Wstaw ją” / „Odrzuć”, nic nie wstawia się samo) — wybór właściciela w sesji inżyniera. **Na produkcji 02.12** (PR #14, squash 5f68d10, po kopii bazy z 01.12 22:32 UTC; migracja 0015 przeszła: `/api/ideas` → 401 bez tokenu, `[]` dla właściciela; żaden przepis nie ma jeszcze wpisanej wagi porcji). Dwie uwagi CodeRabbita o starszym kodzie (pełny PUT przepisu, błąd inicjalizacji bazy w `sync.Once`) zostają w backlogu. Ostatnich dwóch commitów CodeRabbit nie przejrzał. **Błąd 11.12:** na telefonie nie dało się zalogować („Zaloguj” w stopce ukryte na ≤ 900 px od poprawek 20.11, pkt 6), więc link do pomysłów — widoczny dopiero po zalogowaniu — był nieosiągalny. Decyzja właściciela: „Zaloguj” w stopce na każdym ekranie (zmienia decyzję z 20.11; designerowi do odnotowania).

**Źródła przepisu (11.12, właściciel):** lista „Na podstawie” — 0–n źródeł: nazwa, opcjonalny link, opcjonalna notatka „co stamtąd jest”; pełna lista pod krokami + wzmianka w nagłówku; YouTube jako zwykły link z ikonką (bez osadzania); wyzwania bez zmian. Brief dla designera 11.12: `docs/prompt-claude-design-zrodla.md`. **Na produkcji 12.12** (PR #15, squash 07bfbef; tabela `recipe_sources` przez AutoMigrate po kopii bazy z 12.12 14:11 UTC). Review analityka zamiast CodeRabbita: „od m:ss” tylko przy filmach, adres spoza http(s) = źródło bez linku. Żaden opublikowany przepis nie miał źródła w treści.

**Na podstawie czy inspiracja (12.12, właściciel):** część przepisów to w praktyce ten sam przepis co źródło, część tylko inspiracja — każde źródło ma rodzaj `relation` (`based_on` domyślnie | `inspiration`). Nagłówek: wyraźny wiersz „etykieta + wartość” jak „Alergeny”; przy mieszance „Na podstawie: X · + n inspiracji”. Brief dla designera 12.12: `docs/prompt-claude-design-zrodla-inspiracja.md`. **Na produkcji 12.12** (PR #17, squash ea531d7; kolumna `relation` DEFAULT 'based_on' z CHECK przez AutoMigrate po kopii bazy z 12.12 21:00 UTC). Kotwica listy to `#zrodla`, stara `#na-podstawie` dalej działa. Jedyny przepis ze źródłem (bulion, id 10) = na podstawie. Do potwierdzenia u designera: zaokrąglenia segmentu z tokenów (6/4 px zamiast 7/5), z podpowiedzi w formularzu wypadła wzmianka o minucie filmu. Uwaga dla zapisu przez API: wiersz źródła bez `relation` zapisuje się jako `based_on`, więc przy PUT trzeba odesłać rodzaj.

**Zamiennik z własną ilością i pojemność naczyń (13.12, zgłosił writer przy bulionie: kości 165 g ↔ golonka 0,5 szt.):** zamiennik może mieć własną ilość i jednostkę (brak = jak wiersz; „pół na pół” = połowa głównego + połowa zamiennika), liczoną w składnikach, wyborze, znaczniku w kroku, makro, liście zakupów i trybie gotowania; „ile zjadamy” z wiersza. Sprzęt ma opcjonalną pojemność w litrach dla porcji bazowej, skalowaną mnożnikiem składników i zaokrąglaną w górę (0,25 / 0,5 / 1 l). Brief dla designera 13.12: `docs/prompt-claude-design-zamiennik-ilosc.md`. **Na produkcji 13.12** (PR #18, squash b28486e; kolumny `quantity`/`unit_id` przy zamienniku i `capacity_l` przy sprzęcie przez AutoMigrate po kopii bazy z 13.12 02:44 UTC; istniejące dane bez zmian). Decyzje inżyniera do potwierdzenia: 85 g zamiast 83 g (reguła zaokrąglania od 50 g do 5 g), lista zakupów zaokrągla sztuki w górę (golonka pół na pół przy 4 porcjach = 1 sztuka), podpowiedź sprzętu przy rozmiarze/formie „dla ilości z przepisu”, usunięcie jednostki bez zastępczej czyści ilość zamiennika. Review: przeniesienie jednostki na „do smaku” zostawia ilość przy zamienniku; ostrzeżenie o litrach łapie też „3 lub 4” (drobne, nie blokuje). Writer uzupełnił bulion (golonka jako zamiennik kości, garnek 4 l) i Ragù (garnek 4 l).

**Orientacyjne sztuki przy gramach (21.12, właściciel):** przy ilości w gramach strona dopisuje sztuki i skaluje je z porcjami: „75 g cebuli (ok. 1 mała)”, „400 g kapusty (ok. 0,25–0,5 sztuki)”. Gramy zawsze widoczne. Działa tylko dla składników z przelicznikiem na „sztukę”; nazwane rozmiary (mała / średnia / duża) są opcjonalne. Waga jak w sklepie, ze skórką i skorupką. Wyrzucone z zakresu: rozmiar jako pole w wierszu przepisu (klasa jajek zostaje uwagą), wybór rozmiaru przez czytelnika, ogólny mechanizm automatycznych uwag. Brief dla designera 21.12: `docs/prompt-claude-design-sztuki-przy-gramach.md`. **Do zrobienia:** właściciel sprawdza wagi rozmiarów cebuli; przelicznik jajka 50–65 g → 53–73 g (ze skorupką); po wdrożeniu writer usuwa ręczną uwagę „ok. 1/4–1/2 główki” z bulionu. **Na produkcji 21.12** (PR #19, squash 65e3537; nowa tabela `ingredient_piece_sizes`, na razie pusta — dopiski liczą się z samego przelicznika „sztuka”). Lista zakupów zaokrągla sztuki w górę; w krokach dopisku nie ma. Podskładnik z własnym przelicznikiem „sztuka” nie dziedziczy rozmiarów po nadrzędnym.

**Baza wiedzy, pierwszy temat: makarony (22.12, właściciel):** publiczne karty: nazwa, obrazek, krótki opis, cechy „nazwa: wartość”, lista z wyszukiwarką i strona karty. Na start 12 makaronów jako sprawdzenie pomysłu, sama sucha wiedza; sosy, techniki i inne składniki później. Karta jest osobna od składnika (powiązanie opcjonalne), słowniczek zostaje i może linkować do karty. Treść kart pisze analityk, sprawdza właściciel. Bez czasu gotowania, wymiary tylko orientacyjne. Brief dla designera 22.12: `docs/prompt-claude-design-baza-wiedzy.md`. **Na produkcji 22.12** (PR #20, squash c72fffb; tabele `knowledge_*`, migracja 0016). Rysunki z designu odrzucone przez właściciela: karty bez obrazków, zdjęcie można dodać w panelu. 12 kart opublikowanych 22.12 na polecenie właściciela (kopia: `content/knowledge/makarony.json`); Spaghetti powiązane ze składnikiem „Makaron spaghetti”.

**Mise en place (25.12, właściciel):** opcjonalny dodatek do przepisu: linijki „cebulę 350 g pokrój w grubą kostkę” z momentem „na start” albo „przed krokiem N”, wpisywane przez autora. Lista nad krokami, notatka przed krokiem, osobne ekrany w trybie gotowania. Przełącznik domyślnie wyłączony, wybór zapamiętany; bez momentu „w trakcie kroku”. Design: `Mise en place.html` w artefakcie Claude Design (pierwszy zrobiony przez /design w subagencie, bez wklejania promptu). **Wdrożone 25.12 (PR #21)**, API sprawdzone na produkcji; żaden przepis nie ma jeszcze przygotowań, więc widok do sprawdzenia na żywo na telefonie.

**Drzewko składników widoczne dla czytelnika (25.12, właściciel):** składnik ogólny → typ → odmiana, np. ziemniaki → typ C (mączyste) → konkretna odmiana ze sklepu; cebula → czerwona, szalotka. Przepis prosi o tyle, ile trzeba: zwykle o „ziemniaki”, czasem o typ. W sklepie wpisujesz nazwę odmiany w Wiedzy i widzisz, co to za typ i do czego. Składnik ogólny w przepisie to zwykły tekst albo link do karty, bez „pasuje każda odmiana” (właściciel: pusta adnotacja). Konkretny rodzaj ma dymek: co to jest i do czego. Na karcie najważniejsze są rodzaje i odmiany, potem cechy, przepisy na dole. Karta otwarta z przepisu mówi, co kupić do tego przepisu. Design: `Drzewko skladnikow.html`. **Na produkcji 25.12** (PR #22, squash fcf57a8, po kopii bazy z 25.12 22:38 UTC; kolumna `ingredients.summary` przez AutoMigrate, przepisy bez zmian). W bazie jest na razie jeden podskładnik (pierś z kurczaka), więc odmian jeszcze nie widać: trzeba je dodać w panelu („+ Odmiany”). Nowa odmiana dostaje przy dodaniu typ i alergeny składnika nadrzędnego; późniejsze zmiany alergenów nie przechodzą. Do zrobienia osobno: odmiana bez własnych wartości odżywczych bierze je ze składnika wyżej.

**Ocena zamiennika (25.12, właściciel):** jak dobra jest zamiana, trzy poziomy: „dobry” (wyjdzie jak trzeba), „średni” (trochę gorzej albo inaczej), „awaryjny” (gdy nie masz nic innego). Ocena i krótki opis, co to jest, stoją przy każdej opcji w oknie „Czym zastąpić”, w chwili wyboru, a nie w dymku składnika: czytelnik niczego nie pamięta ani nie szuka. Zamiennik bez wpisanej oceny nie ma etykiety. Design: `Ocena zamiennika.html`. **Na produkcji 25.12** razem z drzewkiem (kolumna `rating`). Ta sama para składników może mieć inną ocenę w innym przepisie. Ser do posypania: każdy twardy, słony ser do tarcia jest dobry, liczy się słoność. Oceny i krótkie opisy wpisuje Claude, nie właściciel.

Oceny omówione z właścicielem i wpisane 25.12, razem z krótkimi opisami 19 składników (oryginałów i zamienników); kopia w `content/`. Dobre: all'ubriaco: chili, parmezan, grana padano; kurczak 5 smaków: cukier biały; ragù: pancetta, wieprzowina (sama i pół na pół), pomidory krojone, grana padano, pecorino. Średnie: bulion do ramenu: golonka; ragù: bulion warzywny i wino bezalkoholowe zamiast wina. Awaryjne: ragù: woda zamiast wina.

**Czego brakuje w kartach Wiedzy (25.12, wnioski z pisania 48 kart, do przegadania):** (1) linki do innych kart w treści oraz „nie myl z” i „następny krok”, także między grupami; (2) osobne pole „uważaj”, jak `cautions` w przepisie; (3) kroki, z opcjonalnym zdjęciem; (4) porównanie kilku kart obok siebie; (5) krótki film albo pętla dla ruchów; (6) kilka zdjęć z podpisami (blade / dobre / spalone, dobrze / źle, skala z linijką); (7) „co poszło nie tak → co zrobić”; (8) karta techniki pokazuje przepisy, w których występuje, i prowadzi do niej słowo z kroku; (9) źródła na karcie. Punkty 1–3 dotyczą najwięcej kart i nie wymagają zdjęć.

**Składniki odcedzane (12.12, zgłosił writer przy bulionie do ramenu, id 10: 860–1540 kcal/porcję):** wiersz składnika w przepisie ma „ile z tego zjadamy”: całość / odcedzany (0%) / część % (olej do smażenia). Zmienia tylko wartości odżywcze i podpowiedź wagi porcji; lista zakupów i alergeny bez zmian. Znacznik przy składniku dla czytelnika; dopisek w karcie wartości; ponad ~50% kcal odcedzone → „wartości niemiarodajne”, bez „~kcal” na karcie listy. Decyzje analityka z upoważnienia właściciela („sam zdecyduj”). Brief dla designera 12.12: `docs/prompt-claude-design-odcedzane-skladniki.md`. Po wdrożeniu writer oznacza składniki bulionu. **Na produkcji 12.12** (PR #16, squash 76efdeb; kolumna `eaten_pct` DEFAULT 100 — istniejące przepisy bez zmian, kcal na liście te same). Słowo w dopisku zależy od typu dania: zupa „do wywaru”, sos „do sosu”, reszta „do potrawy”. Wiersz bez `eatenPct` w zapisie = 100 (jak inne pola wiersza). Writer oznaczył odcedzane w bulionie (id 10): ~75 kcal/porcję.

**Do poprawy (22.11, uwaga właściciela) — oba punkty na produkcji 02.12 (PR #14):**
- **Wielkość porcji przy makro.** Makro jest „na porcję”, ale nie wiadomo, ile to — ile nałożyć na talerz. Przy porcji pokazać przybliżoną wagę (np. „1 porcja ≈ 350 g”). **Decyzja właściciela (23.11):** autor wpisuje wagę gotowej porcji sam, a formularz podpowiada wartość z sumy surowych składników (gramy na jednostkę) — przy duszeniu/smażeniu gotowe waży mniej, więc podpowiedź to tylko punkt wyjścia. Plus tryby rozmiaru porcji (placek, kawałek z formy).
- **Alergeny bardziej widoczne.** Dziś giną na stronie przepisu. Właściciel chce je w dużo bardziej widocznym miejscu. Do briefu dla designera: gdzie (hero / przy składnikach / na karcie listy), jak przy zamiennikach (alergeny wg wybranego wariantu) i w trybie gotowania.

**Pomysły właściciela (22.11, odzyskane po zgubionych wiadomościach):**
- **Rozmiar porcji** — design zaakceptowany 22.11 (`Rozmiar porcji.html`; tryby servings / sized / form, skala z rozmiarów autora albo z pól dna), wdrożenie w toku (sesja „rozmiar porcji”, PR, migracja 0014 → kopia bazy przed merge'em); plan zaakceptowany 22.11: `portion_mode`, tabela `recipe_piece_sizes`, jednostka „placek”, jedna funkcja `portionScale`, URL `?sztuki=&rozmiar=` / `?forma=o26`. PR #13; decyzje z review (22.11): jednostki będącej nazwą sztuki nie da się usunąć bez przeniesienia; ostrzeżenia „za cienkie / podziel na dwie formy” tylko w trybie formy. Kopia bazy 22.11 14:10 UTC. **Na produkcji 22.11** (PR #13, 7ccc347; migracja 0014 przeszła, jednostka „placek” jest, API bez błędów po wdrożeniu). Następny krok: pizza NY (id 8) na tryb „sztuki w rozmiarach”. Po wdrożeniu: pizza NY (id 8) na tryb sized. Przy cieście na pizzę porcja to nie „1 osoba”, tylko placek danego rozmiaru: 30 cm ≈ 250 g ciasta, 40 cm ≈ 420 g. Czytelnik wybiera liczbę i rozmiar („2 placki po 40 cm”), a ilości skalują się z łącznej masy. Ten sam mechanizm pasuje do ciast w formie (średnica formy → skala po powierzchni). Zastąpiłby „ściągawkę rozmiarów” wpisaną w uwagi albo wskazówki.
- **Blok „Informacje”** obok Uwag — ten sam styl i miejsce, ale treść informacyjna zamiast ostrzeżeń. Właściciel nie jest pewien, czy potrzebny; główny przypadek (rozmiary pizzy) lepiej załatwia rozmiar porcji.

**Pomysły właściciela (18.11, w analizie):**
- Składniki w treści kroku, z ilością skalowaną razem z porcjami. Dziś w krokach nie piszemy ilości, bo skaler ich nie zmienia.
- Słowniczek: dymki przy pojęciach w krokach („reakcja Maillarda”, „deglasowanie”). Zaczątek Wiki. Ten sam mechanizm „odwołania w treści kroku” co ilości wyżej.
- Kroki opcjonalne. Dziś opcjonalny może być składnik, a krok nie. Krok opcjonalny nie musi mieć składnika opcjonalnego: może dotyczyć samego przepisu (np. technika, dłuższe odstawienie).
- Nadkategoria jako składnik przepisu („ser twardy” zamiast wymieniania Grana Padano, pecorino…). Drzewo składników już jest (`ParentID`, makro dziedziczone z podskładników) i formularz pozwala wybrać rodzica. Brakuje tego, co widzi czytelnik.

**Mniejsze, odłożone w backlogu jako „później”:**
- Strona 404, przepis bez zdjęcia, strona logowania.
- Czytelne adresy (slugi) i meta OG, czyli podgląd linku po wysłaniu przepisu albo listy zakupów. Rośnie w znaczeniu, kiedy aplikacja ma iść do ludzi.
- „Cofnij” po usunięciu.

**Rozszerzenia istniejących featurów (zapisane, nieplanowane):**
- Filtr po sprzęcie na liście przepisów.
- Kroki zależne od wybranego zamiennika („zdejmij skórę z golonki”) — osobny temat po wdrożeniu własnej ilości zamiennika (13.12); na razie krok warunkowy.
- Lista zakupów z kilku przepisów naraz.

**Z pierwotnej wizji (czerwiec 2026), nierozpisane:**
- Przepisy wielopoziomowe: kroki w wersji podstawowej / średniej / mistrzowskiej, z coraz większą liczbą szczegółów.
- Kalkulator jednostek imperialnych jako osobna strona, bez zmian w bazie.

**Duże obszary:**
- **Wyzwania** → w toku (brief dla designera, 18.11). Ustalenia z właścicielem: trening i zabawa, zadania w stylu kulinarnych programów konkursowych, ale ogólne (nic pod konkretny program); bez linku do przepisu; trudność 1–5 w atrakcyjnej formie; limit czasu tylko jako informacja, bez zegara; lista + „Losuj”; „zrobione” na urządzeniu; filtry później; bez zadań zespołowych.
- **Wiki.** Składniki (opis, przechowywanie, odmiany, zamienniki, przepisy z tym składnikiem), techniki, style gotowania; słowa kluczowe w krokach z dymkiem i linkiem. Publiczna karta składnika z makro jest zaprojektowana (`Makro.html`) i odłożona do Wiki.

## Ryzyka i dług

1. ~~Zapisy w API bez autoryzacji~~ — zamknięte 18.11 (c65e2cb): zapis tylko z tokenem właściciela albo kluczem `API_ADMIN_KEY`, szkice niewidoczne publicznie. Rotacja klucza: `CLAUDE.md`.
2. **`.env.local` wskazuje na produkcję.** Każda lokalna sesja pracuje na prawdziwych danych. `resetdb` jest zakazany.
3. **Zdjęcia w bazie** (tabela `photos`, bytea) — rozwiązanie tymczasowe od 10.2026. Wgrywanie własnych zdjęć odłożone 18.11 do przenosin infrastruktury (kod w git stash). Codzienny backup obejmuje tylko bazę.
4. **Infrastruktura do przemyślenia.** Baza (darmowy Neon, 0,5 GB), a może i API (limity Vercel serverless) pewnie kiedyś się przeniosą. Nie wiadomo jeszcze kiedy ani dokąd. Do tego czasu nowe rzeczy nie powinny się mocno wiązać z Vercelem.
5. ~~Brak kopii zapasowej bazy~~ — zamknięte: codzienna kopia działa (sprawdzone 21.12, wszystkie przebiegi od 13.12 zakończone sukcesem). Zostaje próbne odtworzenie prawdziwej kopii na lokalnej bazie — nie ma śladu, że ktoś je zrobił (`docs/backup-bazy.md`).
7. ~~Test `web` `recipeForm.test.ts` pada~~ — naprawiony przy PR #6 (21.11), przechodzi 21.12.
6. **Repo jest publiczne.** Wszystko, co trafia do repo, logów i artefaktów GitHub Actions, jest widoczne dla świata.
8. ~~Limit 12 funkcji na Vercelu~~ — zamknięte 19.11 (290b90c): całe API to jedna funkcja z routerem, nowy endpoint = linijka w `router/routes.go`. Historia: Każdy plik w `api/` to osobna funkcja. Od Wyzwań (19.11) nowe endpointy doklejamy do istniejących plików (wyzwania siedzą w `api/taxonomy/units.go`). Wyjścia: jeden plik-router na całe API (znosi limit na stałe), plan Pro, albo przenosiny API (pkt 4). Decyzja 19.11: router (prompt `docs/prompt-claude-code-router-api.md`).

## Otwarte pytania

- Kiedy aplikacja ma wyjść do ludzi? Od tego zależy, kiedy robimy slugi, meta OG, 404 i przepis bez zdjęcia.
- `ml = 1 g`, `l = 1000 g` bez przelicznika — rekomendacja z makro: zostawić. Do potwierdzenia.
- Wyzwania: czy wracamy do tego filaru, a jeśli tak, od jakiego typu wyzwania zaczynamy?
