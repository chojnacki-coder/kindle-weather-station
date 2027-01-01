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

## Nowe ustalenia: ekran stale widoczny i odświeżany

Użytkownik potwierdził urządzenie **Kindle Basic 10 (KT4), firmware 5.16.2.1.1** i wybrał do zbadania wariant systemowy. To zgoda na badanie, nie na jailbreak, instalację ani modyfikację urządzenia.

- Repozytorium KWebBrew zostało zarchiwizowane 2 stycznia 2025 r. Jego README opisuje aplikacje HTML i ograniczenia lokalnego dostępu do plików, ale nie opisuje API do blokowania uśpienia, fullscreen ani zmiany orientacji.
- Instrukcja KUAL wymienia KT4 i firmware 5.9+ jako wymagające wariantu Booklet; dla KT4 wskazuje patched Booklet. Najnowszy wpis w snapshots wymienia KUAL 2.7.37 i MRPI 1.7.N r19303. Użycie MRPI r19303 przy FW 5.16.2.1.1 opisano na PW3, ale nie znaleziono potwierdzenia na KT4.
- Istnieje niezależny, natywny precedens: [Paperwhite Weather](https://github.com/estcarisimo/paperwhite-weather) steruje Kindle z procesu shell, rysuje PNG przez `eips`, zmienia orientację i używa właściwości `powerd` `preventScreenSaver`. Autor dokumentuje test na **Paperwhite 3**, nie KT4, mimo tego samego numeru firmware. To dowód na wykonalność wzorca na innym modelu, a nie potwierdzenie zgodności z KT4.
- Nowszy wątek Home Assistant opisuje wariant KUAL/FBInk bez standardowego screensavera; projekt [Kindle-KUAL-Dashboard](https://github.com/HerrRiebmann/Kindle-Kual-Screensaver) jest opisany dla Paperwhite 7/FW 5.16, nie KT4. Autorzy zgłaszają działanie ciągłego dashboardu, ale też problemy z odzyskaniem stockowego UI (czasem wymagany restart). Warto użyć go jako architektonicznego przykładu, nie kopiować jego skryptów zamrażających procesy.
- Ten precedens odświeża obraz, usypia urządzenie między odświeżeniami przez RTC i utrzymuje ostatni narysowany obraz na ekranie. Jest to lepsza architektura dla „pogoda widoczna stale, odświeżana okresowo” niż pozostawianie przeglądarki i Wi-Fi aktywnych bez przerwy.
- Ten sam projekt raportuje około 1,3% baterii na godzinę przy aktywnym Wi-Fi i cyklu 15-minutowym. To wynik PW3, nie prognoza dla KT4. Usypianie pomiędzy aktualizacjami ma istotne znaczenie dla zużycia energii.
- Sterowanie `powerd`, framebufferem i `eips` wymaga natywnego, uprzywilejowanego procesu. Nie da się go dodać do zwykłego JavaScriptu KWebBrew. Zatrzymanie frameworka/systemowego GUI może być częścią takiego wariantu i zmienia zachowanie urządzenia.
- Orientację poziomą można uzyskać przez framebuffer lub przygotowanie obrazu w odpowiedniej rotacji; CSS `transform` nie przełącza orientacji systemu. Obsługa orientacji, dotyku i kolejności obrotu musi być sprawdzona na KT4.

**Wniosek roboczy:** pełny ekran, landscape, stała widoczność i automatyczne odświeżanie są prawdopodobnie osiągalne jako osobny, natywny dashboard dla jailbreakowanego Kindle, a nie jako sama aplikacja KWebBrew. Zgodność z KT4 pozostaje niepotwierdzona. Nie instalować portu screensavera ani skryptów przeznaczonych dla PW3/KT3 bez kontroli sprzętu.

### Wyniki odczytowej inwentaryzacji KT4

Raport z urządzenia z 31 grudnia 2026 potwierdza:

- Kindle 5.16.2.1.1, kernel Linux 4.1.15-lab126, ARMv7, uruchomiony jako root.
- Sterownik `mxc_epdc_fb`; `eips` i `lipc-get-prop`/`lipc-set-prop` są dostępne. FBInk i `rtcwake` nie są zainstalowane.
- Framebuffer ma 600×800 pikseli, 8 bpp i `rotate=3`. Atrybut sysfs `rotate` jest czytelny, ale nie zapisano do niego. Numer `3` sam w sobie nie potwierdza, że landscape można włączyć bezpiecznie.
- `powerd.state` ma wartość `active`, a `powerd.preventScreenSaver` ma wartość `0`. Właściwość `screenSaverTimeout` nie istnieje na tym urządzeniu.
- `/sys/power/state` i ścieżki RTC są czytelne i zgłaszane jako zapisywalne. To wyłącznie wynik kontroli uprawnień — żadna z tych ścieżek nie była zapisywana ani testowana.
- Urządzenie zgłasza kontroler dotyku `cyttsp5_mt`.

**Wniosek po inwentaryzacji:** KT4 ma natywny renderer `eips` i interfejsy potrzebne do dalszych badań, ale nie potwierdzono jeszcze ani landscape, ani utrzymywania ekranu aktywnego, ani cyklu sleep/wake. FBInk nie jest dostępny. Nie ustawiaj `preventScreenSaver`, nie zmieniaj rotacji i nie zapisuj do `/sys/power/state`/RTC w ramach samej inwentaryzacji.

## Proponowana kolejność

### 1. Read-only inwentaryzacja dokładnego KT4 — zakończona

- Odczyt potwierdził model/firmware, framebuffer, dostępność `eips`, właściwości `powerd` i uprawnienia wybranych ścieżek.
- Nie wykonywano zapisu, renderowania ani instalacji. Dalszy test wymaga osobnego, jawnego kroku.

### 2. Audyt dokumentacji i kodu publicznego

- Sprawdzić kod KWebBrew v1.2.1, manifest Sudoku oraz sposób, w jaki launcher otwiera aplikację.
- Poszukać udokumentowanego parametru fullscreen/orientation, dostępu do Browser Fullscreen API albo natywnego ustawienia trybu ekranu.
- Sprawdzić, czy funkcje dostępne tylko po jailbreaku są osobnym, opcjonalnym mechanizmem, a nie częścią standardowego KWebBrew.
- Wynik dla każdego mechanizmu oznaczyć: potwierdzony, nieobsługiwany w dokumentacji albo niezweryfikowany.

### 3. Rozdzielić dwa znaczenia „pełnego ekranu”

- **Viewport strony:** zmierzyć `innerWidth`, `innerHeight`, `documentElement.clientWidth` i `clientHeight` na urządzeniu.
- **Interfejs przeglądarki:** sprawdzić, czy paski i przyciski Browser można ukryć z menu Kindle i czy zmienia to viewport aplikacji.
- Nie używać CSS do maskowania pasków ani do symulowania systemowego trybu fullscreen.

### 4. Sprawdzić orientację osobno

- W ustawieniach i menu Experimental Browser sprawdzić, czy dla KT4 istnieje ręczna zmiana orientacji.
- Jeżeli system nie oferuje takiej opcji, nie zakładać, że `screen.orientation`, meta tag lub API z nowszej przeglądarki Kindle są dostępne.
- Nie stosować `transform: rotate(90deg)` bez osobnego testu: obraca zawartość, nie ekran, może pogorszyć dopasowanie i mapowanie dotyku.

### 5. Test systemowego renderera — dopiero po osobnej zgodzie

- Po osobnej zgodzie najpierw ręcznie wyświetlić jeden statyczny, testowy obraz i sprawdzić geometrię, kontrast oraz odświeżenie E-Ink. Nie zmieniać firmware ani partycji systemowej.
- Oddzielnie ustalić, czy rotację można zmienić przez `eips` lub sterownik, oraz jak przywrócić bieżące ustawienie `rotate=3`. Nie zakładać, że wartość `3` oznacza żądany landscape.
- Dopiero po potwierdzeniu zgodności osobno zaprojektować proces odświeżania: pobranie PNG, sprawdzenie błędu/cache, rysowanie pełne/częściowe i kontrolowany sen/wybudzenie.
- Zdefiniować jawne `start`/`stop` i awaryjne przywrócenie ekranu/UI; `preventScreenSaver` musi być przywracane przy zatrzymaniu.
- Zmierzyć baterię i sprawdzić działanie bez sieci. Nie zakładać, że przeglądarka albo JavaScript działa podczas uśpienia.

### 6. Decyzja architektoniczna

| Wynik | Kierunek |
| --- | --- |
| Browser ma natywny przełącznik fullscreen | Korzystać z niego ręcznie; dopasować CSS do faktycznego viewportu |
| Browser może obrócić ekran natywnie | Osobno sprawdzić układ i dotyk w obu orientacjach |
| Brak natywnego fullscreen, ale większy viewport jest możliwy | Zoptymalizować dashboard pod dostępny obszar strony |
| Brak natywnej orientacji poziomej | Pozostać przy pionowym układzie; nie symulować landscape transformacją |
| KWebBrew nie ma API systemowego, ale KT4 pozwala na bezpieczny test uprzywilejowanego renderera | Rozważyć osobny dashboard natywny; używać KWebBrew tylko jako konfiguracji/podglądu, nie jako komponentu keep-awake |
| KT4 nie potwierdza rotacji, odświeżenia lub odzyskiwania systemu | Nie wdrażać wariantu systemowego; pozostać przy KWebBrew i zaakceptować ograniczenia sleep |

## Kryteria zakończenia

- Wiadomo, czy paski przeglądarki można ukryć bez zmian systemowych.
- Wiadomo, czy KT4/5.16.2.1.1 oferuje natywną orientację poziomą.
- Zmierzono viewport rzeczywistej strony, a nie rozmiar okna desktopowego.
- Zweryfikowano dotyk, brak poziomego scrollbara i czytelność.
- Dla wariantu systemowego potwierdzono dokładny sprzęt KT4 i bezpieczną procedurę start/stop/odzyskiwania przed automatyzacją.
- Każdy wniosek o działaniu na urządzeniu ma bezpośredni wynik testu lub jest oznaczony jako niepotwierdzony.

## Źródła startowe

- [KWebBrew v1.2.1 README](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/README.md)
- [KWebBrew manifest aplikacji Sudoku](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/apps/dev.tesseractcat.sudoku/manifest.json)
- [KWebBrew HTML launchera](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/kwebbrew/index.html)
- [KUAL instructions and KT4 notes](https://www.mobileread.com/forums/showthread.php?t=203326) and [KUAL/MRPI package snapshots](https://www.mobileread.com/forums/showthread.php?t=225030)
- [Paperwhite Weather: klient urządzenia](https://github.com/estcarisimo/paperwhite-weather/blob/main/kindle/paperwhite.sh) i [weryfikacja urządzenia](https://github.com/estcarisimo/paperwhite-weather/blob/main/docs/DEVICE.md) — PW3/FW 5.16.2.1.1; nie KT4.
- [Wątek Home Assistant](https://community.home-assistant.io/t/kindle-e-ink-home-info-display/378002) i [Kindle-KUAL-Dashboard](https://github.com/HerrRiebmann/Kindle-Kual-Screensaver) — KUAL + FBInk, model inny niż KT4; znane ograniczenia powrotu do stockowego UI.
- [Dokumentacja i źródła kindle-weather-station](./README.md)
