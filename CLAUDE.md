# Uszata Kuchnia — instrukcje dla Claude

## Stack

- **Backend:** Go, GORM, Vercel Serverless — jedna funkcja (`api/index.go`) z routerem na `http.ServeMux`
- **Frontend:** Vue 3 + TypeScript, SCSS (DS v2), Vite, Auth0
- **DB:** PostgreSQL (Neon), connection string w `DB_DATABASE_URL`

## Język

- **Po angielsku:** kod (nazwy, komentarze), commit messages, tytuły i opisy PR, odpowiedzi na review w PR.
- **Po polsku:** dokumenty dla nas — `docs/`, `CLAUDE.md`, briefy, prompty, notatki — oraz teksty w UI i treść przepisów/wyzwań (`content/`).
- Gałąź PR z polskimi commitami → squash merge z angielskim komunikatem. Historii `main` nie przepisujemy.

## Zasady kodu — Frontend (Vue)

### Formatowanie
Zawsze uruchamiaj ESLint po zmianach w plikach `.vue` / `.ts`:
```
cd web && npx eslint --fix src/...
```
Projekt używa Prettier przez `eslint-plugin-prettier`. Nie commituj kodu bez przejścia przez linter.

### Struktura plików
- Widoki z logiką > ~150 linii rozbijaj na podkomponenty w katalogu `components/` obok widoku.
- Przykład: `RecipesView.vue` → `components/FilterSidebar.vue`, `components/RecipeCard.vue`
- Nie twórz mega-plików z całą logiką w jednym miejscu.

### Style
- **Zero inline `style="..."`** — cała prezentacja idzie do `<style scoped>` lub klas DS.
- Używaj CSS custom properties (`var(--*)`), klas DS (`btn`, `badge`, `card`, `input`, `chip`, itd.).
- Nie używaj starych klas utility (`d-flex`, `bg-*`, `tx-*`, `col-*`, `border-color-*`).
- Patrz: `web/src/scss/config/_components.scss` i `_tokens.scss`.

### Formularze
- Każdy `<input>` / `<textarea>` / `<select>` musi mieć powiązany `<label>`:
  - przez atrybut `for` + `id` na inpucie, **lub**
  - przez owinięcie inputa wewnątrz `<label>`.
- `field-label` to tylko wizualny styl — samo `class="field-label"` na `<div>` nie wystarczy.

### DS (Design System)
- Tokeny: `web/src/scss/config/_tokens.scss`
- Komponenty: `web/src/scss/config/_components.scss`
- Designy źródłowe: projekt Claude Design — artefakt https://claude.ai/artifact/YEuK2L22otH24hdvcUC5GR (handoff, decyzje, prototypy JSX). To jedyne źródło prawdy; w repo nie trzymamy kopii (`.design/`, `design/` usunięte 18.11.2026), a eksporty w `~/.claude/...` są nieaktualne.

## Wdrażanie designu

Design przygotowuje Claude Design w artefakcie powyżej, pliki pod `project/`: `Handoff - Claude Code.md`, `Decyzje i backlog.md`, ekrany `*.html` → prototypy `*-main.jsx` (np. `Wskazowki.html` → `wk-main.jsx`).
- Czytaj przez narzędzie Artifact: `action: "read"`, `paths: ["project/…"]` (lista plików: `action: "list"`, `scope: "files"`). Zawsze bieżąca wersja — nie pracuj na zapamiętanych kopiach. Sesje wdrażające: tylko odczyt. Nowe designy dopisuje do tego artefaktu wyłącznie subagent-designer uruchomiony przez sesję analityka (nowe strony i własne sekcje na końcu dokumentów, tryb `patch` z aktualnym `base_version`, cudzych ekranów nie zmienia). Nikt nie uruchamia `/design-sync`.
- Każdy punkt **checklisty odbioru** z handoffu = zadanie w planie. Raport końcowy odhacza checklistę: zrobione / pominięte + powód. Niedokończonego zadania nie zostawiaj bez słowa.
- Prototyp to referencja wyglądu i zachowania, nie kod do kopiowania — ale funkcje wskazane w handoffie jako „1:1” przenoś 1:1.
- Jeśli design koliduje z istniejącym zachowaniem albo decyzją z `Decyzje i backlog.md` (np. przyklejony panel, kolejność sekcji) — nie rozwiązuj po cichu. Opisz kolizję i zapytaj.
- Decyzje podjęte samodzielnie (czego design nie rozstrzygnął) wypisz na końcu raportu jako „do potwierdzenia”.
- Przed commitem UI porównaj zrzut ekranu z artboardem: light, dark, 375 px.
- Tokeny: `_tokens.scss` jest źródłem prawdy. Jeśli prototyp używa innej wartości, bierz token i zgłoś rozjazd.

## Zasady kodu — Backend (Go)

- Całe API to **jedna funkcja Vercela**: `api/index.go` (`resp.Begin`, potem router). `vercel.json` kieruje do niej całe `/api/*` jednym rewrite'em. Limitu 12 funkcji na wdrożenie już nie dotykamy.
- **Nowy endpoint:** handler (jedna metoda jednej trasy) w `handlers/` + jedna linijka w tabeli `router/routes.go`, np. `{http.MethodPut, "/api/foo/{id}", h.FooUpdate}`. Nie dodawaj plików do `api/` (każdy plik tam to osobna funkcja; test tego pilnuje), nie ruszaj `vercel.json`, nie używaj `?kind=`.
  - `{id}` w ścieżce przepuszcza tylko liczbę ≥ 1 (inaczej 404); handler czyta go przez `pathID(r)` (`r.PathValue("id")`). Parametry typu `?moveTo=` zostają w query.
  - Router sam odpowiada 404 (nieznana ścieżka) i 405 (zła metoda, z `Allow`) w JSON — handler nie sprawdza metody.
  - Handler **nie woła** `resp.Begin` (robi to raz `api/index.go`).
- Wyjątek: `GET /recipes/{id}`, `/recipes/{id}/zakupy` i `/wiedza/{slug}` (`handlers/share.go`) to strony dla botów podglądu linków (meta OG; szkic = tytuł ogólny, bez treści). `vercel.json` ma dla nich trzy rewrite'y z `has: user-agent`, a `router_test` pilnuje, żeby poza `/api/` były tylko takie trasy.
- Vercel buduje tylko `main` (`ignoreCommand` w `vercel.json`, fail-closed: build tylko gdy `VERCEL_GIT_COMMIT_REF` = `main`; pusty albo inny ref — także wdrożenie z CLI bez gita — jest pomijany): gałęzie i PR-y nie dostają wdrożeń podglądowych, bo podgląd łączyłby się z produkcyjną bazą i odpalał na niej migracje z niezatwierdzonego kodu. Włączenie podglądów = najpierw osobna baza dla Preview (gałąź Neon w `DB_DATABASE_URL`).
- Router to zwykły `http.Handler` — poza Vercelem wystarczy `http.ListenAndServe(addr, http.HandlerFunc(api.Handler))`.
- Encje DB: `db/entities/`, mappery: `db/mappers/`, DTOs: `dtos/`.
- Połączenie z bazą tylko przez `db.Open` (API i `cmd/*`; test pilnuje): pgx w trybie `exec`, bez cache'u przygotowanych zapytań (pooler Neona). Skutek: `Value()` typu zapisywanego do `jsonb` zwraca `string`, nie `[]byte` (`[]byte` idzie jako `bytea`).
- GORM AutoMigrate — nie piszesz ręcznych migracji SQL.

## Zmiany schematu bazy danych

Serwer odpala migracje (AutoMigrate + `db/migrations`) przy pierwszym połączeniu z bazą (`db/connection.go` → `initDB`), pod advisory lockiem. Lokalnie po zmianie encji i tak uruchom migrację ręcznie, żeby od razu zobaczyć błędy.

### Dodanie kolumn / tabel (bez utraty danych)
```
go run ./cmd/migrate
```
Tylko dodaje brakujące kolumny i tabele. Używaj zawsze gdy zmieniasz encje.

### Zmiany, które przenoszą / przekształcają / usuwają dane
AutoMigrate tego nie zrobi (stara kolumna zostaje, nowa jest pusta). Każda taka zmiana = wersjonowana migracja w `db/migrations/`:
- plik `NNNN_opis.go`, funkcja dopisana na końcu listy `migrations.All`,
- wykonuje się raz (tabela `schema_migrations`), w transakcji, **po** AutoMigrate,
- musi działać też na świeżej bazie (resetdb) — sprawdzaj `HasColumn` / `HasTable`,
- wdrożonej migracji nie edytujesz — poprawka = nowa migracja.

**Od 14.11.2026 w bazie są prawdziwe dane — każda zmiana danych/schematu idzie przez migrację. `resetdb` jako skrót odpada.**

### Reset bazy (niszczy dane) — NIE URUCHAMIAĆ
```
go run ./cmd/resetdb
```
Drop → migrate → seed. `.env.local` wskazuje na **produkcyjną** bazę Neon, więc ten skrypt wyczyściłby produkcję. Nie odpalaj go bez osobnej, lokalnej bazy podstawionej w `DB_DATABASE_URL`.

Oba skrypty wymagają `DB_DATABASE_URL` z `.env.local`.

### Kopia zapasowa bazy
- Codziennie (cron ok. 02:17 UTC) workflow `.github/workflows/db-backup.yml` robi `pg_dump` całej bazy, szyfruje gpg (hasło w sekrecie `BACKUP_PASSPHRASE`) i zapisuje jako artefakt na 90 dni: GitHub → Actions → **Kopia bazy** → przebieg → Artifacts.
- **Przed ryzykowną migracją albo operacją na danych produkcji** uruchom kopię ręcznie (Actions → Kopia bazy → Run workflow) albo zrób snapshot / gałąź w Neon Console — i powiedz o tym właścicielowi, zanim ruszysz dane.
- Odtwarzanie (cała baza, jeden przepis przez `go run ./cmd/restore-recipe`, gdzie jest hasło): `docs/backup-bazy.md`. Testuj na lokalnej bazie, nigdy na produkcji.
- Po zmianie wersji głównej Postgresa na Neonie podbij `PG_MAJOR` w workflow.
- `content/` to nie backup — przepisy w stanie z dnia dodania.

## Autoryzacja API

Odczyt opublikowanych treści (lista, przepis, lista zakupów, zdjęcia, słowniki) jest publiczny. **Każdy zapis** (POST / PUT / PATCH / DELETE) i podgląd szkiców (`GET /api/recipes/list?admin=true`, `GET` szczegółów szkicu) wymaga uprawnień właściciela w nagłówku `Authorization: Bearer …`:
- **przeglądarka** — token dostępu Auth0 (JWT, audience `VITE_AUTH0_AUDIENCE`); backend sprawdza podpis (JWKS z Auth0), wystawcę, audience i `sub` = `VITE_AUTH0_OWNER_SUB`. Inne zalogowane konto dostaje 403 i nie widzi UI admina,
- **sesje Claude Code** — klucz `API_ADMIN_KEY` (min. 32 znaki) z `.env.local`; ten sam klucz jest w zmiennych Vercela.

Odpowiedzi: 401 bez tokenu / ze złym kluczem / z wygasłym tokenem, 403 z tokenem cudzego konta, 404 dla szkicu bez uprawnień.

Kod:
- `auth/` — sprawdzenie klucza i JWT (cache kluczy JWKS w pamięci funkcji),
- `http/begin.go` — `resp.Begin(w, r)`: CORS + preflight + bramka zapisu. Woła go **raz jedyna funkcja `api/index.go`, przed routerem** — więc przed każdą trasą, także przed 404 i 405. Nowy endpoint w `router/routes.go` jest chroniony bez dodatkowego kodu. Odczyt, który ma pokazać więcej właścicielowi, sprawdza `resp.IsOwner(r)`. Testy (`go test ./http ./router`):
  - `http/begin_test.go` — w `api/` jest dokładnie jedna funkcja i zaczyna od `if resp.Begin(w, r) { return }`; nikt poza nią nie woła `Begin` (podwójne nagłówki CORS),
  - `router/router_test.go` — po **wszystkich** trasach z tabeli: zapis bez tokenu i ze złym kluczem → 401, preflight → 204 z CORS; Begin przed 404/405; każda trasa trafia do swojego handlera; `vercel.json` ma jeden rewrite API,
- `web/src/data/api/API.ts` — dokleja token do żądań; przy 401 pyta o ponowne logowanie w okienku (`web/src/auth/reauthenticate.ts`) i powtarza żądanie, więc formularz nie traci treści.

CORS: produkcja i podglądy Vercela są z tej samej domeny co API, więc CORS wpuszcza tylko lokalny dev (`localhost:5173`, `:4173`). Dodatkowe domeny: `CORS_ORIGINS="https://a,https://b"`. curl i skrypty CORS nie dotyczy.

Zmienne (Vercel: Production + Preview + Development; lokalnie `.env.local`, frontend dodatkowo `web/.env`):
- `API_ADMIN_KEY` — sekret, tylko Vercel i `.env.local`, **nigdy repo ani frontend**,
- `VITE_AUTH0_DOMAIN`, `VITE_AUTH0_AUDIENCE`, `VITE_AUTH0_OWNER_SUB` — czyta je frontend (build) i backend (runtime). Backend przyjmuje też `AUTH0_DOMAIN` / `AUTH0_AUDIENCE` / `AUTH0_OWNER_SUB`, jeśli są ustawione,
- `CORS_ORIGINS` — opcjonalnie.

Brak konfiguracji = zamknięte: bez `API_ADMIN_KEY` klucz nie działa, bez `VITE_AUTH0_OWNER_SUB` żadne konto nie jest właścicielem.

### Zapis przez API z sesji Claude Code

Klucz czytaj z `.env.local` do zmiennej i nie wypisuj go (repo jest publiczne, logi też bywają):
```bash
KEY=$(sed -n 's/^API_ADMIN_KEY="\{0,1\}\([^"]*\)"\{0,1\}$/\1/p' .env.local | tr -d '\r')
curl -s -X POST https://<domena>/api/ingredients \
  -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' -d @body.json
```
Ten sam nagłówek przy `POST` / `PUT /api/recipes` i `/api/challenges`, `GET /api/recipes/<id>` szkicu przed edycją i `GET /api/recipes/list?admin=true`.

- **401** — w `.env.local` nie ma `API_ADMIN_KEY` albo różni się od klucza w Vercelu. Nie obchodź tego (np. zapisem prosto do bazy) — powiedz właścicielowi; po jego zgodzie `vercel env pull .env.local` ściąga aktualne zmienne (nadpisuje plik).
- Klucz nie wygasa sam. **Rotacja** (np. po wycieku): właściciel generuje nowy (`[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))` w PowerShellu), podmienia `API_ADMIN_KEY` w Vercelu (wszystkie środowiska), robi redeploy i podmienia wartość w `.env.local`. Stary klucz przestaje działać po redeployu.

Lokalnie: `go run ./cmd/...` łączy się z bazą bezpośrednio — autoryzacja API go nie dotyczy. `vercel dev` czyta `.env.local`, więc zapis z lokalnego frontendu wymaga tam `VITE_AUTH0_*` i `VITE_AUTH0_OWNER_SUB`, a curl — `API_ADMIN_KEY`.

## Przepisy i wyzwania dodawane przez Claude (backup)

Przepisy i wyzwania wprowadza się przez API produkcyjne z kluczem `API_ADMIN_KEY` — jak w „Zapis przez API z sesji Claude Code” wyżej.

Przepisy i wyzwania wprowadzane przez API (nie przez formularz) mają kopię w `content/`:
- `content/recipes/<slug>.json` — przepis z nazwami składników, jednostek i wartości taksonomii (nie ID), więc da się go odtworzyć na każdej bazie; `cautions` = lista uwag „czego nie zawalić” (krótkie teksty, maks. 220 znaków, `[]` gdy brak — to nie wskazówki do kroków); opcjonalnie `portion` (rozmiar porcji, migracja 0014): `{ "mode": "sized", "pieceUnit": "placek", "sizes": [{ "diameterCm", "doughG", "isBase" }] }` albo `{ "mode": "form", "form": { "shape": "round" | "rect", "dCm" | "aCm"+"bCm", "pieces" } }` — jednostka po nazwie, w API jako `pieceUnitId`; brak pola = tryb `servings`; opcjonalnie `portionWeightG` (waga gotowego dania w g: porcji / sztuki w rozmiarze bazowym / całej formy; w API brak pola = bez zmian, `null` = bez wagi); opcjonalnie `sources` — źródła w kolejności autora (jedna kolejność dla całej listy): `[{ "name", "url", "note", "relation" }]` (`name` 1–200 znaków, wymagane; `url` tylko `http://` / `https://`, do 2048, `null` gdy brak linku — film może mieć minutę `?t=754` / `t=12m34s` / `#t=`; `note` = „co stąd jest”, do 80 znaków, `null` gdy brak; `relation` = `"based_on"` („Na podstawie” — w praktyce ten sam przepis z drobnymi zmianami) albo `"inspiration"` („Inspiracja” — wzięty pomysł, technika, połączenie smaków; przepis własny), brak pola = `"based_on"`); w API pole ma ten sam kształt, brak pola = bez zmian, `[]` = bez źródeł, całkiem puste wiersze są pomijane, link albo notatka bez nazwy, zły adres i nieznany `relation` = 422 (także w szkicu); w wierszu składnika opcjonalnie `eatenPct` — ile z tego zjadamy, w %: `0` = odcedzany (kości, liść laurowy, kombu, skórka z parmezanu), `1`–`99` = część (olej do głębokiego smażenia, zwykle 10–20), brak pola = `100` (całość; w API tak samo). Zmienia tylko makro i podpowiedź wagi porcji — lista zakupów i alergeny bez zmian, zamienniki dziedziczą ustawienie wiersza; zamiennik w wierszu: `{ "ingredient", "mix", "quantity", "unit" }` — `quantity` + `unit` opcjonalnie, zawsze razem (jednostka po nazwie, w API `unitId`): pełna ilość zamiennika przy całym przepisie, także przy `"mix": true` (strona bierze połowę); brak obu = ilość jak w wierszu; w API tak samo, a ilość bez jednostki (albo odwrotnie), ilość ≤ 0 i nieznana jednostka = 422 (także w szkicu); opcjonalnie `rating` — ocena tej zamiany w tym przepisie: `"good"` (dobry), `"medium"` (średni), `"fallback"` (awaryjny), `null` = bez oceny, inna wartość = 422 `ingredients[i].substitutes[j].rating` (także w szkicu); brak oceny nie blokuje publikacji. **Brak pola:** w `content/` i w `POST` = bez oceny, w `PUT` = zostaje ocena, którą ta sama zamiana już ma (ten sam wiersz po `key`, składnik główny, zamiennik i `mix`; bez `key` albo z nowym `key` po samym składniku głównym, o ile wszystkie jego wiersze mają tę samą ocenę); żeby skasować, wyślij `null`; w `equipment` opcjonalnie `capacityL` — pojemność naczynia w litrach dla porcji bazowej (liczba > 0, najwyżej 9999,99, zaokrąglana do 0,01), strona skaluje ją razem ze składnikami; brak pola albo `null` = bez pojemności (w API tak samo, bo lista sprzętu jest zapisywana w całości); litrów nie wpisujemy w `spec` — tam się nie przeskalują; w kroku opcjonalnie `timeMin` i `timeMax` — ile mniej więcej trwa krok, gdy wszystko jest już pokrojone, w pełnych minutach (0–10080). **Trzy różne stany:** brak / `null` = nie podano, `0` = „chwila”, liczba albo zakres (`timeMax` tylko przy zakresie); braku nigdy nie traktujemy jak 0. Złe dane = 422 `steps[i].timeMin` / `.timeMax` (ujemna, „do” bez „od”, „do” mniejsze niż „od”; także w szkicu), brak czasu nie blokuje publikacji. **Brak obu pól w `PUT`** = krok zachowuje zapisany czas: najpierw po tej samej treści, a gdy treść się zmieniła i liczba kroków jest ta sama, po numerze; krok nowy albo nierozpoznany zostaje bez czasu; `null` kasuje. Wysyłaj czasy zawsze, gdy zmieniasz treść i kolejność naraz; opcjonalnie `mise` — „Mise en place”: co przygotować i do którego kroku, w kolejności autora: `[{ "key", "text", "how", "beforeStep", "when" }]` (`text` = składnik jako odwołanie `{{ing:<key>}}`, opcjonalnie z nazwą przed nim: `pomidory {{ing:x}}`; kilka składników w jednej czynności: `sos {{ing:a}}, {{ing:b}}` = jeden szeroki kafelek; coś spoza składników: sama nazwa, `makaron`; 1–500 znaków razem z odwołaniami; `how` = sposób, „w paski”, do 40 znaków, bez odwołań i bez pełnych zdań; `null` = `text` jest starym pełnym zdaniem i pokazuje się bez ilości; `when` = `null` (liczy aplikacja z czasów kroków), `"start"` (zawsze przed startem), `"later"` (zawsze może poczekać) albo `"fresh"` (nie da się wcześniej); w `PUT` brak `how` / `when` = bez zmian po `key`, `null` czyści; błędy `mise[i].how` / `.when`, także w szkicu; ilości tylko przez `{{ing:<key>}}` / `{{ing:<key>|1/2}}` / `|rest` jak w kroku — części i „reszta” liczą się osobno od kroków, `{{term:…}}` niedozwolone; `beforeStep` = numer kroku, który tego potrzebuje, `null` = krok 1; `key` = stały klucz wiersza, po nim zapisane są odhaczenia czytelnika — brak = nadany przy zapisie, więc w `PUT` odsyłaj klucze z `GET`); to nie flaga kroku `prep` („Przygotuj wcześniej”). W API pole ma ten sam kształt: brak w `PUT` = bez zmian, `[]` = bez przygotowań, złe dane = 422 z kluczami `mise[i].text` / `.beforeStep` / `.key` (numer nieistniejącego kroku i odwołanie do usuniętego składnika blokują tylko publikację, szkic przechodzi). Numery nie przesuwają się same: gdy `PUT` dodaje, usuwa albo przestawia kroki, wyślij też `mise` z nowymi `beforeStep`,
- `content/ingredients/<data>-<temat>.json` — składniki założone przy okazji (makro na 100 g, przeliczniki); opcjonalnie `summary` — czym się różni i do czego, do 160 znaków (w API: brak w `PUT` = bez zmian, `null` albo pusty = bez opisu, dłuższy = 422 `summary`); gdy składnik ma opublikowaną kartę wiedzy, wszędzie pokazuje się krótki opis karty zamiast tego pola; opcjonalnie `pieceSizes` — nazwane rozmiary jednej sztuki, w kolejności sprawdzania: `[{ "forms": ["mała", "małe", "małych"], "gramsMin", "gramsMax", "isDefault" }]` (`forms` = nazwa dla 1 · 2–4 · 5+, wszystkie trzy, każda do 40 znaków; waga jak w sklepie, ze skórką / łupiną; `gramsMin` > 0, `gramsMax` ≥ `gramsMin`; dokładnie jeden domyślny; składnik musi mieć własny przelicznik `sztuka`). Zmienia tylko dopisek „ok. 2 średnie” przy gramach w przepisie i na liście zakupów — makro, waga porcji i alergeny bez zmian. Bez rozmiarów dopisek liczy się z samego przelicznika `sztuka` („ok. 0,5–1 sztuka”). Podskładnik bez własnego przelicznika `sztuka` dziedziczy przelicznik razem z rozmiarami; z własnym — rozmiarów nie dziedziczy. W API pole ma ten sam kształt: brak albo `null` w `PUT` = bez zmian, `[]` = usuń rozmiary, złe dane = 422 z kluczami `pieceSizes[i].forms[k]` / `.gramsMin` / `.gramsMax`; opcjonalnie `traits` — alergeny i pochodzenie w kształcie z API (sekcja „Cechy składników”); starsze pliki mają samo `allergens` (= „zawiera”, reszta nieznana). `2026-12-26-cechy.json` to dane startowe wszystkich składników w osobnym formacie, wczytała je migracja 0017,
- `content/glossary/<data>-<temat>.json` — pojęcia ze słowniczka założone przy okazji: `[{ "id", "name", "explanation" }]` (id z bazy źródłowej). W treści kroku i wskazówki odwołanie to `{{term:<id>|słowo}}` z id z bazy, na której przepis dodano. **Przed wprowadzeniem przepisu na inną bazę albo po cofnięciu bazy** id trzeba przemapować po nazwie — procedura: `docs/content-na-innej-bazie.md`,
- `content/challenges/<slug>.json` — wyzwanie: dokładnie body dla `POST /api/challenges`, z formatem jako nazwą (`"format": "na temat"` zamiast `formatId`) — API przyjmuje oba. Pola: `title`, `format`, `description` (akapity oddzielone `\n\n`), `difficulty` 1–5, `timeLimitMin` (null = bez limitu), `source` (null = nie pokazujemy), `ingredients` (`[{ "name", "required" }]`, tekst bez powiązania z bazą składników), `cautions` (lista uwag jak w przepisie, `[]` gdy brak). Wyzwanie z API jest od razu publiczne (bez szkicu).
- `content/knowledge/<temat>.json` — karty bazy wiedzy jednego tematu (`makarony.json`): lista body dla `POST /api/knowledge/cards`, po jednym żądaniu na kartę, z odwołaniami po nazwie: `[{ "topic", "group", "name", "slug", "aliases", "summary", "body", "facts", "ingredient", "terms", "image", "status" }]`. `topic` (wymagane) i `group` (`null` = bez grupy) muszą już istnieć; `name` do 120 znaków; `slug` = adres `/wiedza/<slug>` (małe litery bez polskich znaków, cyfry, łączniki; brak = z nazwy); `aliases` = inne nazwy, w kolejności autora; `summary` = krótki opis do 160 znaków (wymagany); `body` = akapity oddzielone `\n\n`, `null` gdy brak; `facts` = cechy `[{ "name", "value", "note" }]` (`note` = dopisek pod wartością, `null` gdy brak; te same nazwy cech w całym temacie, wymiary z „ok.”, bez czasu gotowania); `ingredient` = nazwa składnika z bazy albo `null` (jeden składnik prowadzi do najwyżej jednej karty); `terms` = nazwy pojęć słowniczka z linkiem „Więcej” do karty; `image` = `{ "url": "/api/photos/<id>", "alt" }` albo `null` (`alt` wymagany przy zdjęciu; id zdjęcia jest z bazy źródłowej, na innej bazie zdjęcie trzeba wysłać od nowa); `status` = `"draft"` / `"published"` (brak = szkic).

Poprawki zrobione potem w aplikacji nie wracają do tych plików — to backup stanu z dnia dodania.

## Baza wiedzy (API)

Tabele `knowledge_*` (migracja 0016 dodaje temat „Makarony” i 6 grup, bez kart). Karta jest osobna od składnika i pojęcia — oba mogą do niej prowadzić. Szkic nie pojawia się czytelnikowi nigdzie: lista, „Podobne”, wiersze przepisu, dymki, OG.

- Odczyt publiczny: `GET /api/knowledge` (lista bez treści i cech; `?admin=true` = ze szkicami i powiązaniami, tylko właściciel), `GET /api/knowledge/{slug}` (cała karta, „Podobne” z tej samej grupy, opublikowane przepisy ze składnikiem karty albo z czymś pod nim w wierszu głównym — bez zamienników; szkic = 404 bez uprawnień).
- Karty: `POST /api/knowledge/cards`, `GET` / `PUT` / `DELETE /api/knowledge/cards/{id}`. Body jak w `content/knowledge/` albo z id: `topicId`, `groupId`, `ingredientId`, `termIds`. **W `PUT` brak pola = bez zmian**, `null` czyści pole opcjonalne, `[]` czyści listę, `"slug": ""` = z nazwy; sama zmiana nazwy nie zmienia adresu. Złe dane = 422 z kluczami `name`, `slug`, `summary`, `aliases[i]`, `facts[i].name` / `.value` / `.note`, `image.url` / `.alt`, `topicId`, `groupId`, `ingredientId`, `termIds`, `status`.
- Tematy i grupy: `GET` / `POST /api/knowledge/topics`, `PUT` / `DELETE …/topics/{id}` (temat z kartami = 409), `GET …/topics/{id}/fact-names` (nazwy cech użyte w temacie), `POST /api/knowledge/groups` (`topicId`, `name`), `PUT` / `DELETE …/groups/{id}` (używana grupa = 409, chyba że `?moveTo=<id>` albo `?ungroup=true`). W panelu tematy i grupy można tylko dodać. `cards`, `topics` i `groups` nie mogą być adresem karty.
- Słowniczek: `POST` / `PUT /api/glossary` przyjmuje `cardId` (brak = bez zmian, `null` = bez karty) — to samo powiązanie co `terms` w karcie. Usunięcie karty albo składnika tylko zrywa powiązanie.

## Drzewko składników (API)

Składnik ogólny → rodzaj → odmiana, przez `parentId`; najwyżej **trzy poziomy** (środkowy można pominąć). Czwarty poziom (także przy przenoszeniu gałęzi) i pętla = 422 z kluczem `parentId`. Poziomu nie zapisujemy, wynika z miejsca. Nazwa odmiany ma być zrozumiała sama („Ziemniaki Bryza”).

- `POST /api/ingredients/{id}/varieties` — wiele odmian naraz, wszystkie albo żadna: `{ "items": [{ "name", "summary" }], "move": [{ "id", "summary" }] }`. Nowe kopiują z nadrzędnego typ, a alergeny i pozostałe cechy dziedziczą na bieżąco (bez kopii); `move` przenosi istniejące składniki bez nadrzędnego, a `summary` wpisuje tylko, gdy składnik jeszcze go nie ma. Błędy: `items[i].name` / `.summary`, `move[i].id` / `.summary`.
- `GET /api/knowledge/{slug}` ma `tree` (rodzaje i odmiany z cechami opublikowanych kart), a z `?recipe=<id>&ingredient=<id>` także `from`: co kupić do tego przepisu. Szkic przepisu, usunięty przepis, brak składnika w przepisie i składnik ogólny = `from: null`, bez błędu. Na stronie parametry to `?przepis=&skladnik=` i `?odmiana=`. „Przepisy” karty obejmują też przepisy na rodzaje i odmiany (`ingredient` = ich nazwa).
- `GET /api/knowledge/varieties` — podskładniki bez opublikowanej karty, które mają ją wyżej (dla wyszukiwarki Wiedzy); `varieties` nie może być adresem karty.
- `GET /api/knowledge/topics/{id}/fact-names?ingredient=<id>` — nazwy cech użyte przy rodzeństwie przed pozostałymi.
- W przepisie wiersz i zamiennik mają `about` (opis składnika), `hasParent`, a zamiennik `rating`. Szkic karty nie daje opisu, cech ani linku.

## Cechy składników, alergeny i diety

Alergeny i diety muszą być prawdziwe: brak danych to zawsze „nie wiadomo”, nigdy „nie zawiera”, a etykieta diety jest tylko przy pewnym „tak”. Zasady: `docs/koncepcja-cechy-skladnikow.md`.

- **Zapis** (`POST` / `PUT /api/ingredients`): `traits` = własne cechy składnika: `{ "allergens": { "milk": "contains", "eggs": "may", "soy": "no", "nuts": "unknown" }, "origin": ["dairy"], "animalRennet": "yes" | "no" | "unknown", "lactose": "yes" | "traces" | "no" | "unknown" }`. Kody pochodzenia: `plant`, `dairy`, `eggs`, `meat` (też żelatyna), `fish`, `honey`; `[]` = sprawdzone, nic z listy (sól, woda), `null` = nie wiadomo. **Brak klucza = wartość z nadrzędnego** (najbliższa wygrywa, `origin` dziedziczy się w całości), a `unknown` / `null` to własne „nie wiadomo”.
- `traits` w `PUT` zastępuje wszystkie własne cechy (cofnięcie do odziedziczonej = pominięty klucz); brak całego pola = bez zmian. Stare pole `allergens` (lista kodów) działa, ale tylko dokłada „zawiera”, niczego nie usuwa. Złe dane = 422 z kluczami `traits.allergens.<kod>` / `.origin` / `.animalRennet` / `.lactose`.
- **Odczyt:** składnik ma `ownTraits` (własne) i `traits` (po dziedziczeniu; brak alergenu = nie wiadomo; składnik ogólny ma też `varieties`). W przepisie `traits` mają wiersze i zamienniki, a lista przepisów ma `items` (składniki z cechami) do filtra diet.
- Usunięcie składnika najpierw zapisuje odziedziczone cechy w jego odmianach.
- **Jeden silnik reguł:** `web/src/shared/traits/rules.ts` (tak / nie / nie wiadomo + powód), bez stanu; korzystają z niego strona, zamienniki, zakupy, panel i filtry. Backend diet nie ocenia, tylko rozwiązuje dziedziczenie (pakiet `traits/`). To samo dziedziczenie w panelu liczy `inherit.ts`; oba sprawdza wspólny plik `traits/testdata/resolve.json`. Reguł nie powielaj gdzie indziej.
- **Cztery diety wynikają ze składników:** wegetariańskie, wegańskie, bez glutenu, bez laktozy (`taxonomy_values.code`). API pomija je przy zapisie przepisu i nie pozwala ich usunąć (409); w `content/recipes` w `taxonomy.diet` wpisuj tylko pozostałe.
- Tekst „Masz alergię?” (`ALLERGY_NOTICE`) zostaje przy każdej liście alergenów, także pustej.

## Statystyki dania

Orientacyjny dodatek: ostrość, słoność, kwaśność, dym, słodycz, umami, tłustość w skali 0–10. Nie wpływa na alergeny, diety, makro, oceny zamienników ani zakupy i stoi pod nimi. Skala, progi i ograniczenia: `docs/koncepcja-profil-skladnikow.md`.

- **Zapis** (`POST` / `PUT /api/ingredients`): `stats` = własne moce w 100 g składnika: `{ "heat": 1300, "salt": 0, "acid": 0.2, "smoke": 0, "sweet": 5.3, "umami": 15 }`. Jednostki: `heat` SHU w świeżej masie, `salt` g soli, `acid` g kwasów, `smoke` punkty (boczek wędzony = 10), `sweet` g cukrów, `umami` mg glutaminianu z nukleotydami, `fat` g (tylko gdy składnik nie ma tłuszczu w wartościach odżywczych, bo te wygrywają).
- **Brak klucza = z nadrzędnego**, `null` = własne „nie wiadomo”, `0` = sprawdzone, nie ma. Brak całego pola w `PUT` = bez zmian, obiekt zastępuje wszystkie własne. Złe dane = 422 `stats.<kod>`. Składnik wchodzi do liczenia dopiero z kompletem siedmiu, więc przy nowym podaj wszystkie.
- **Odczyt:** składnik ma `ownStats` i `stats` (po dziedziczeniu, brak = nie wiadomo), wiersz przepisu i zamiennik `stats`. Tabela `ingredient_stats`, lista kodów w `db/entities/ingredient_stat.go`.
- **Jeden silnik:** `web/src/shared/stats/engine.ts` (`dishStats`, `swapEffects`), cechy ze słowami, skalą i progiem w `features.ts`. Backend niczego nie ocenia. Nowa cecha = wpis w obu listach i ikona w `StatIcon.vue`.
- W `content/ingredients/` pole `stats` jak w API. `2026-12-26-statystyki.json` to dane startowe wszystkich składników we własnym formacie, ze źródłami i oznaczonymi szacunkami (`estimated`); wczytała je migracja 0018, tylko tam, gdzie nic nie było.

## Mise en place z czasem

Co może poczekać i ile jest na to czasu, liczy tylko frontend, z czasów kroków. Backend sprawdza i przechowuje dane.

- **Jeden silnik:** `web/src/shared/utils/misePlan.ts` (`span`, `plan`, `about`, `ahead`), przeniesiony 1:1 z `os-main.jsx`. Korzystają z niego strona przepisu, notatki przed krokiem, tryb gotowania i podgląd w formularzu; reguł nie powielaj gdzie indziej. `mise.ts` robi z danych kafelki i ekrany gotowania, `miseLayout.ts` decyduje o układzie z szerokości karty.
- Próg: okno od dolnej liczby ma mieć co najmniej 10 minut i po 5 minut na rzecz, inaczej rzeczy idą przed start. Krok opcjonalny i „Przygotuj wcześniej” są poza sumą. Krok bez czasu: najwyżej „co najmniej ok. …”.
- Minuty zawsze z „ok.”, porcje i zamienniki ich nie zmieniają. Rzeczy sprzed startu nie wracają przy krokach.
- To tryb alternatywny: przełącznik jest **domyślnie wyłączony** (ustalenie właściciela, nie zmieniać), `uk:mise-plan` = `1` po włączeniu. Sposób krojenia zostaje w treści kroków, więc kroków nie skracamy.

## Uruchamianie lokalnie

```
cd web && pnpm dev          # frontend
vercel dev                  # backend (Vercel CLI)
```

`vercel dev` podnosi API (jedną funkcję z routerem), ale czyta `.env.local` = produkcja — do testów zapisu go nie używaj.

Zmienne środowiskowe: `.env.local` w rocie projektu (`DB_DATABASE_URL`, `API_ADMIN_KEY`, `VITE_AUTH0_*`, itd. — patrz „Autoryzacja API”). Uwaga: baza z `.env.local` to produkcja.
