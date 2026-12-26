# Koncepcja: profil składnika i skutki zamiany

Pomysł właściciela z 26.12.2026, wyszedł przy gotowaniu leczo. Status: próba na papierze zrobiona 26.12.2026 (wyniki niżej), nic nie jest wdrożone.

## Pomysł

Leczo to w praktyce szablon: stała baza (papryka, cebula, pomidory) i miejsca, w które można włożyć różne rzeczy (kiełbasa, ostrość, kwas). Tak samo da się patrzeć na inne przepisy, a techniki (np. podsmażanie) to klocki, z których są złożone.

- Składnik ma **profil**: ile wnosi soli, kwasu, słodyczy, umami, goryczy, ostrości i tłuszczu oraz jakie ma aromaty (np. dymny).
- **Przepis jest punktem odniesienia.** Nie opisujemy ideału dania, liczymy tylko różnicę względem tego, co napisał autor.
- Przy zamianie aplikacja mówi, co się zmieni i co z tym zrobić: „Wyjdzie ostrzej i tłuściej. Daj mniej chili albo więcej kwasu”.
- Liczy to zwykły kod z parametrów, bez AI. Zawsze wiadomo, skąd wzięła się podpowiedź.
- To rozszerzenie zamienników i wiedzy o składnikach, nie osobny projekt.

## Co już mamy

- ilości w gramach, przeliczniki jednostek i tłuszcz (z wartości odżywczych),
- drzewko składników (rodzaj może mieć inny profil niż składnik ogólny),
- okno „Czym zastąpić” z oceną i opisem, czyli miejsce na podpowiedź,
- 14 ocen zamienników omówionych z właścicielem, na których można sprawdzić model.

## Ograniczenia

- Model liczy **balans, nie smak**. Powie „bardziej słone”, nie powie „smaczne”. Ocena autora zostaje i jest ważniejsza od wyliczenia.
- Liczy się ilość w całym daniu, nie sam składnik: szczypta chili w garnku to co innego niż łyżka.
- Obróbka zmienia wynik (przysmażona kiełbasa, zredukowany sos). W pierwszej wersji tego nie liczymy.
- Składnik ma też rolę: wiąże, daje objętość, tłuszcz do smażenia, strukturę ciasta. Profil smaku tego nie widzi, więc wypieków na początku nie obejmujemy.
- Produkty tego samego typu różnią się między markami (kiełbasy, chili), więc profil to przybliżenie, a podpowiedź mówi o kierunku („ostrzej”), nie o liczbach.
- Odczuwanie ostrości jest osobiste: właściciel w leczo jej prawie nie czuje, ktoś inny może uznać je za ostre.

## Plan

1. **Próba na papierze, bez kodu.** Profile 19 składników, które mają już opisy, policzenie 14 zamian i porównanie z ocenami. Do tego leczo: ostra papryka → chili, druga kiełbasa → chorizo. Wynik: czy podpowiedzi są prawdziwe i przydatne, które cechy są potrzebne, a które zbędne.
2. **Profil w bazie i podpowiedź w oknie zamiany.** Tylko dla zamienników wpisanych przez autora. Najpierw design, potem wdrożenie. Profile wpisuje Claude.
3. **Zamienniki proponowane przez aplikację**, wyraźnie oznaczone jako wyliczone i niesprawdzone. Wymaga dodatkowo roli składnika.
4. **Przepis jako szablon z wymiennymi miejscami** i pytanie „co zrobię z tego, co mam w lodówce”. Dopiero gdy 2 i 3 się sprawdzą.

Po każdym etapie decyzja, czy iść dalej. Jeśli próba na papierze da ogólniki albo nieprawdę, kończymy na niej.

## Wynik próby (26.12.2026)

Policzone 14 ocenionych zamian i 2 z leczo. Cechy składników, masy dań i ilości „do smaku” (ser: 60 g w ragù, 40 g w all'ubriaco) to szacunki Claude, niesprawdzone w źródłach. Dlatego każdą cechę poza ostrością policzono też 2000 razy z losowym błędem do 40%. „Pewność” mówi, w ilu próbach podpowiedź się utrzymała.

| Zamiana | Ocena | Co wyszło | Pewność |
|---|---|---|---|
| Boczek wędzony → pancetta | dobry | bez aromatu dymu | 100% |
| Pecorino → grana padano | dobry | mniej słone | 97% |
| Pecorino → parmezan | dobry | mniej słone | 94% |
| Wino → woda | awaryjny | mniej kwaśne | 87% |
| Wino → bulion warzywny | średni | mniej kwaśne | 84% |
| Peperoncino → świeża papryczka chili (sztuka za sztukę) | dobry | ostrzej | zakresy się nie pokrywają |
| Leczo: ostra papryka → chili mielone (tyle samo) | – | ostrzej | zakresy się nie pokrywają |
| Leczo: kiełbasa podsuszana → chorizo | – | ostrzej | zakresy się nie pokrywają |
| Parmezan → pecorino | dobry | bardziej słone | 63%, za mało |
| Wołowina → wieprzowina | dobry | tłuściej | 57%, za mało |
| Wołowina → pół na pół, passata → krojone, parmezan → grana, cukier brązowy → biały, kości → golonka, wino → wino bezalkoholowe | różne | nic pewnego | – |

**Działa:** ostrość, sól, kwas i dym. Osiem podpowiedzi jest wyraźnych, a przy zamianach prawie bez różnicy model milczy.

**Nie działa:**

- Oceny nie da się wyliczyć. Bulion (średni) i woda (awaryjny) zamiast wina dają ten sam wynik, bo model nie widzi aromatu ani głębi smaku.
- Golonka zamiast kości i wino bezalkoholowe: model nie pokazuje nic, choć obie zamiany są „średnie”. Nie widzi kleistości wywaru, a dosłodzenie wina wychodzi poniżej progu.
- Tłuszcz, słodycz i umami są zbyt niepewne, żeby o nich pisać. Chorizo miało wyjść też „tłuściej”, a to się nie utrzymało.
- Dym to cecha konkretnego produktu: „Boczek” w bazie może być surowy albo wędzony. Potrzebne byłyby odmiany w drzewku.

**Wniosek:** warto iść do etapu 2 w węższej wersji: tylko ostrość, sól, kwas i dym, wyłącznie kierunek, bez liczb. Ocena autora zostaje obok. Etap 3 (zamienniki proponowane przez aplikację) nie ma na razie podstaw, bo podobny profil nie znaczy dobry zamiennik. Przed wpisaniem do bazy cechy trzeba sprawdzić w źródłach.

## Kierunek po próbie: statystyki dania (26.12.2026, właściciel)

Małe, orientacyjne statystyki potrawy, trochę jak w grze: ostrość, słoność, kwaśność i dym w skali 0–10, każda z własną ikoną (ostrość = płomyki). Bajer z pożytkiem: po zamianie od razu widać, że danie wyjdzie ostrzejsze albo bardziej octowe, niż miało być.

- Pokazujemy różnicę względem przepisu: ile miało być i ile przybyło albo ubyło (innym kolorem i innym kształtem, nie samym kolorem).
- **Design przyjęty 26.12** (`Statystyki dania.html`: blok w nagłówku, pod kaloriami), z jedną zmianą: podpis „Statystyki · orientacyjnie” zamiast „Smak · orientacyjnie”. „Smak” brzmi zbyt poważnie i ogranicza, co można tam dodać. Do poprawienia w artefakcie razem z progami, przed wdrożeniem.
- Mają zajmować mało miejsca. To informacja przy okazji, nie główna treść strony.
- Bez połówek i bez liczb udających dokładność.
- Liczenie: moc składnika × gramy, suma dla całego dania, podzielona przez jego wagę, przeliczona na skalę 0–10. Ostrość skalą logarytmiczną, bo różnice są kilkunastokrotne.
- Cech może być więcej niż cztery (właściciel, po obejrzeniu designu). Słodycz, umami i tłustość wyszły w próbie niepewnie, więc o ich zmianie piszemy tylko przy wyraźnej różnicy, z osobnym progiem dla każdej cechy.
- Blok stoi poza listą składników: tam są dokładne ilości, a to dodatek orientacyjny, który można zignorować.

Na później, osobno:

- Przeliczanie ilości zamiennika z jego mocy, np. ocet 10% zamiast ryżowego: mniej więcej połowa. Do ustalenia, czy ilość zmienia się sama, czy to tylko podpowiedź.
- Efekty specjalne, np. mrowienie pieprzu syczuańskiego.
- Dokładność wyboru określa przepis przez drzewko: czasem konkretny składnik (biały pieprz), czasem cała gałąź („dowolny makaron”).

## Do ustalenia

- Jak ustawić progi skali 0–10 dla każdej cechy, żeby typowe dania nie lądowały wszystkie w tym samym miejscu?
- „Do smaku” (sól, ser): przepis nie podaje ilości, więc słoności nie da się policzyć wprost. Pomijamy cechę czy zakładamy ilość?
- Co, gdy składnik nie ma jeszcze wpisanych cech?
