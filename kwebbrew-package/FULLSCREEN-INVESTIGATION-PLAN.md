# Plan dalszych badań: pełny ekran i orientacja w KWebBrew

## Cel

Ustalić osobno, czy Kindle Basic 10 (KT4) z firmware 5.16.2.1.1 może:

1. ukryć elementy interfejsu Experimental Browser i udostępnić aplikacji większy obszar;
2. obrócić ekran lub aplikację do orientacji poziomej;
3. zrobić to bez zmian systemowych, instalacji dodatkowych komponentów ani utraty obsługi dotyku.

Nie należy utożsamiać wypełnienia obszaru HTML z pełnym ekranem urządzenia. CSS `100vh` może dopasować stronę do viewportu przeglądarki, ale samo nie ukrywa pasków przeglądarki.

## Co już wiadomo

- Kindle Weather Station uruchamia się jako lokalna aplikacja HTML przez KWebBrew.
- Manifest KWebBrew aplikacji nie ma ustawienia orientacji ani trybu pełnoekranowego.
- KWebBrew dokumentuje lokalne aplikacje HTML i ich launcher, ale nie dokumentuje API do przełączania orientacji ani ukrywania interfejsu przeglądarki.
- Poprawiony dashboard nie ma poziomego przepełnienia w sprawdzonych desktopowych viewportach; cała strona jest wyższa niż 800 px i przewija się pionowo.
- Test desktopowy nie potwierdza zachowania Experimental Browser na KT4.

## Proponowana kolejność

### 1. Audyt dokumentacji i kodu publicznego

- Sprawdzić kod KWebBrew v1.2.1, manifest Sudoku oraz sposób, w jaki launcher otwiera aplikację.
- Poszukać udokumentowanego parametru fullscreen/orientation, dostępu do Browser Fullscreen API albo natywnego ustawienia trybu ekranu.
- Sprawdzić, czy funkcje dostępne tylko po jailbreaku są osobnym, opcjonalnym mechanizmem, a nie częścią standardowego KWebBrew.
- Wynik dla każdego mechanizmu oznaczyć: potwierdzony, nieobsługiwany w dokumentacji albo niezweryfikowany.

### 2. Rozdzielić dwa znaczenia „pełnego ekranu”

- **Viewport strony:** zmierzyć `innerWidth`, `innerHeight`, `documentElement.clientWidth` i `clientHeight` na urządzeniu.
- **Interfejs przeglądarki:** sprawdzić, czy paski i przyciski Browser można ukryć z menu Kindle i czy zmienia to viewport aplikacji.
- Nie używać CSS do maskowania pasków ani do symulowania systemowego trybu fullscreen.

### 3. Sprawdzić orientację osobno

- W ustawieniach i menu Experimental Browser sprawdzić, czy dla KT4 istnieje ręczna zmiana orientacji.
- Jeżeli system nie oferuje takiej opcji, nie zakładać, że `screen.orientation`, meta tag lub API z nowszej przeglądarki Kindle są dostępne.
- Nie stosować `transform: rotate(90deg)` bez osobnego testu: obraca zawartość, nie ekran, może pogorszyć dopasowanie i mapowanie dotyku.

### 4. Kontrolowany test na urządzeniu — dopiero po osobnej zgodzie

- Otworzyć istniejącą aplikację, bez instalowania nowych komponentów.
- Zanotować widoczne paski Browser, dostępny obszar HTML, orientację i zachowanie dotyku.
- Jeśli zgoda obejmie diagnostykę strony, użyć wyłącznie lokalnej strony testowej bez zapisu danych, sieci ani dostępu do shella.
- Nie wykonywać SSH/USBNetwork, nie zmieniać MKK, firmware, systemowej partycji ani ustawień jailbreaka.

### 5. Decyzja architektoniczna

| Wynik | Kierunek |
| --- | --- |
| Browser ma natywny przełącznik fullscreen | Korzystać z niego ręcznie; dopasować CSS do faktycznego viewportu |
| Browser może obrócić ekran natywnie | Osobno sprawdzić układ i dotyk w obu orientacjach |
| Brak natywnego fullscreen, ale większy viewport jest możliwy | Zoptymalizować dashboard pod dostępny obszar strony |
| Brak natywnej orientacji poziomej | Pozostać przy pionowym układzie; nie symulować landscape transformacją |

## Kryteria zakończenia

- Wiadomo, czy paski przeglądarki można ukryć bez zmian systemowych.
- Wiadomo, czy KT4/5.16.2.1.1 oferuje natywną orientację poziomą.
- Zmierzono viewport rzeczywistej strony, a nie rozmiar okna desktopowego.
- Zweryfikowano dotyk, brak poziomego scrollbara i czytelność.
- Każdy wniosek o działaniu na urządzeniu ma bezpośredni wynik testu lub jest oznaczony jako niepotwierdzony.

## Źródła startowe

- [KWebBrew v1.2.1 README](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/README.md)
- [KWebBrew manifest aplikacji Sudoku](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/apps/dev.tesseractcat.sudoku/manifest.json)
- [KWebBrew HTML launchera](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/kwebbrew/index.html)
- [Dokumentacja i źródła kindle-weather-station](./README.md)
