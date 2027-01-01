# Audyt i walidacja pakietu KWebBrew

## Zakres

- Zmiany obejmują istniejące źródło aplikacji, pakiet KWebBrew oraz nowe rozszerzenie KUAL.
- Nie zmieniano `kindle-paperwhite-test-package/`.
- Nie wykonywano żadnych operacji na Kindle.

## Zgodność z formatem KWebBrew

Manifest stosuje format `manifestVersion: 2` z polami wymaganymi przez przykład aplikacji Sudoku w KWebBrew v1.2.1: `minVersion`, `appVersion`, `waf`, `id`, `name`, `author`, `icon` oraz `entrypoint`. Wejściem jest istniejący `index.html`.

Strona Sudoku ładuje własne pliki JavaScript i CSS względnymi ścieżkami z lokalnego katalogu aplikacji. Ten pakiet używa takiego samego wzorca. Nie ładuje wewnętrznego SDK KWebBrew: SDK obsługuje launcher, a istniejący kod aplikacji nie potrzebuje jego funkcji. Launcher ładuje swój polyfill w `kwebbrew/index.html`; strona Sudoku nie dziedziczy go przez tagi skryptów w swoim HTML.

README KWebBrew podaje firmware 5.15.1.1 jako ostatnio testowany i opisuje działanie na innych wersjach jako oczekiwane, nie gwarantowane. Zgodnie z informacją użytkownika KWebBrew v1.2.1 i Sudoku już działają na KT4 z firmware 5.16.2.1.1; nie jest to jednak test tej aplikacji.

## Przegląd kodu aplikacji

- `config.local.js` jest ładowany przed `js/config.js` i ustawia `KWS_LOCAL_CONFIG`; start pomija wówczas `fetch("config.json")` / XHR do lokalnego pliku.
- Pliki CSS i JavaScript są ładowane bezpośrednio przez względne odwołania w HTML; nie są odczytywane przez `fetch`.
- Moduły produkcyjne są klasycznymi skryptami. Nie używają modułów ES, klas, `async`/`await` ani funkcji strzałkowych.
- `fetch` i `Promise` są używane wyłącznie w gałęzi sieciowej, gdy przeglądarka udostępnia `fetch`; kod ma alternatywną ścieżkę XHR.
- Aplikacja używa `localStorage`, `setTimeout` i `setInterval`. Dostępność oraz trwałość pamięci dla strony uruchomionej przez KWebBrew pozostają do sprawdzenia na Kindle.
- Zapytania do Open-Meteo są zewnętrznymi żądaniami HTTPS. Ograniczenia KWebBrew dotyczące odczytu lokalnych plików nie potwierdzają ani nie wykluczają działania sieciowego API w docelowej przeglądarce.
- Zrzut z Kindle pokazał, że układy oparte na nowym `display:flex` są renderowane jako bloki, z przepełnieniem poziomym i prognozą godzinową ułożoną pionowo. Kopia KWebBrew używa tabel, inline-block i float, bez Flexbox/Grid; nie zmienia źródłowego CSS w repozytorium.
- Konfiguracja pakietu wybiera landscape. Dla pionowego viewportu dashboard jest obracany CSS-em o 90°; dla viewportu poziomego układ wypełnia ekran bez transformacji.
- KUAL Screen Guard zapisuje poprzednią wartość `powerd.preventScreenSaver`, weryfikuje włączenie i przywraca zapisaną wartość na żądanie. Nie zatrzymuje frameworka ani nie startuje automatycznie.

## Walidacja lokalna

Sprawdzenia zakończyły się powodzeniem:

- Manifest jest poprawnym JSON-em; jego `id`, wersja formatu i `entrypoint` odpowiadają pakietowi.
- Ikona jest poprawnym SVG-em, a manifest oraz wszystkie lokalne odwołania HTML wskazują istniejące pliki.
- 11 z 12 plików runtime ma identyczną zawartość jak bieżące pliki źródłowe; `css/style.css` jest celowo dostosowany tylko w kopii KWebBrew.
- ZIP zawiera 14 plików pod `apps/pl.kindle.weather/` i używa przenośnych separatorów `/`.
- Istniejący test runner projektu: **39/39 testów zaliczonych**.
- Przy viewportcie 800 × 600 nie ma poziomego ani pionowego przepełnienia; mieści się 6 kart godzinowych i 5 wierszy prognozy.
- Przy viewportcie 600 × 800 obrót CSS mieści się dokładnie w viewportcie 600 × 800; dashboard pozostaje obrócony, dopóki użytkownik fizycznie nie obróci Kindle'a.
- KUAL `config.xml` i `menu.json` parsują się, a akcje wskazują istniejące skrypty; oba skrypty przechodzą `bash -n`.
- Oba API pogodowe zwróciły dane w przeglądarce desktopowej.

Testy runnera i widoku wykonano w przeglądarce desktopowej. Nie dowodzą zgodności CSS z Experimental Browser ani działania `preventScreenSaver` na Kindle.

## Wymaga testu na Kindle

Niepotwierdzone pozostają: transformacja i dotyk w KWebBrew na KT4, zapis i odczyt `localStorage` między uruchomieniami, żądania HTTPS/CORS/TLS do Open-Meteo oraz działanie KUAL Screen Guard na urządzeniu. Zmiany nie zostały jeszcze zainstalowane ani sprawdzone na Kindle.

## Źródła KWebBrew

- [KWebBrew v1.2.1 README](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/README.md)
- [Manifest aplikacji Sudoku](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/apps/dev.tesseractcat.sudoku/manifest.json)
- [Strona Sudoku](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/apps/dev.tesseractcat.sudoku/sudoku.html)
- [HTML launchera](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/kwebbrew/index.html)
- [SDK launchera](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/kwebbrew/sdk.js)
