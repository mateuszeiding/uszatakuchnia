# Koncepcja: profil składnika i skutki zamiany

Pomysł właściciela z 26.12.2026, wyszedł przy gotowaniu leczo. Status: koncepcja, nic nie jest wdrożone.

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

## Do ustalenia

- Skala: miara (g soli na 100 g) tam, gdzie się da, i prosta skala tam, gdzie się nie da (ostrość, dym)?
- Od jakiej różnicy pokazujemy podpowiedź, żeby nie pojawiała się przy każdej zamianie?
- Czy podpowiedź ma radzić („daj mniej chili”), czy tylko opisywać („ostrzej”)?
