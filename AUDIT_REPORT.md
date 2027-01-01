mozes# Audyt techniczny — Kindle Weather Station

## Zakres i sposób oceny

Audyt obejmuje aktualny lokalny stan repozytorium: źródłową aplikację, pakiet
KWebBrew, rozszerzenia KUAL, testy i dokumentację. Worktree zawiera już zmiany
oraz pliki nieśledzone z wcześniejszych prac, dlatego wnioski opisują ten stan,
a nie czystą kopię gałęzi zdalnej. W ramach audytu nie zmieniono plików
produkcyjnych ani ustawień Kindle'a.

Rozróżniam:

- **potwierdzone w kodzie** — wynika z implementacji;
- **potwierdzone testem desktopowym** — wynik aktualnie uruchomionego testu;
- **udokumentowane wcześniej na Kindle'u** — wynik opisany w istniejących
  raportach lub instrukcjach repozytorium;
- **niepotwierdzone na KT4** — wymaga sprawdzenia na urządzeniu z firmware
  5.16.2.1.1.

## 1. Executive Summary

Większość warstwy pogodowej istnieje: pobieranie bieżących warunków, prognoz
godzinowych i dziennych, European AQI, geokodowanie, lokalna konfiguracja,
cache, obsługa lokalizacji oraz odświeżanie co 30 minut. Testy jednostkowe
uruchomione podczas audytu przeszły w całości.

Nie można jednak uznać wszystkich wymagań urządzenia za spełnione:

1. **PM2.5 i PM10 nie są widoczne na głównym ekranie.** Elementy istnieją w
   HTML, lecz są w ukrytym kontenerze `aria-hidden`.
2. **Konfiguracje wymiarów są niespójne.** `config.json` podaje 600 × 800,
   lokalny ignorowany przez Git `config.local.js` podaje 800 × 600, a kopia
   `config.local.js` w pakiecie KWebBrew podaje 600 × 800. Walidator domyślnie
   zwraca jeszcze 800 × 600 i orientację portrait. Wartości szerokości
   i wysokości nie sterują układem — aplikacja sprawdza orientację na podstawie
   `innerWidth` i `innerHeight`.
3. **KWebBrew nie gwarantuje systemowego fullscreen ani poziomej rotacji.**
   Klasa CSS i transformacja mogą zmienić układ lub obrócić treść, lecz nie
   zmieniają orientacji framebuffera ani interfejsu przeglądarki.
4. **Praca JavaScriptu, sieci API i `localStorage` na dokładnym WebKit KT4 nie
   jest potwierdzona.** Natomiast wcześniejszy raport z urządzenia potwierdza
   natywne pobieranie Open-Meteo przez `curl` oraz krótką próbę dwóch cykli
   tekstowego odświeżania przez KUAL.
5. **Natywne rozszerzenie KUAL nie jest jeszcze dashboardem.** Obecny probe
   pokazuje kilka wierszy tekstu, nie pełny zestaw pogody, AQI i prognoz ani
   atrakcyjną wizualizację.

**Ocena wykonalności:** lokalna aplikacja pogodowa i okresowe pobieranie danych
na Kindle'u są wykonalne. Wymaganie „ładny dashboard 800 × 600, poziomo,
pełnoekranowo i przez KUAL” nie jest jeszcze wykazane. Najpierw należy
rozstrzygnąć, czy akceptowany jest viewport KWebBrew z jego ograniczeniami,
czy wymagany jest osobny natywny renderer. Nie należy utożsamiać utrzymywania
ekranu aktywnego z działaniem aplikacji podczas uśpienia.

## 2. Inwentaryzacja kodu

| Obszar | Co zawiera i jaki jest stan |
|---|---|
| [`index.html`](./index.html) | Główny polski dashboard. Zawiera aktualną pogodę, rekomendacje, najbliższe godziny, prognozę dzienną, AQI, wschód i zachód słońca oraz ustawienia lokalizacji. PM2.5/PM10 mają identyfikatory i są aktualizowane, ale pozostają w ukrytym kontenerze. |
| [`config.json`](./config.json) | Konfiguracja domyślna: lokalizacja, jednostki, 30 minut, 6 godzin, 5 dni i AQI. Wymiary są zapisane jako 600 × 800 przy `landscape`. |
| [`config.local.js`](./config.local.js) | Lokalny override ładowany przed `js/config.js`; jest wykluczony przez `.gitignore`, zgodnie z przeznaczeniem dla ustawień per-device. W bieżącym worktree różni się od `config.json`, m.in. wymiarami i lokalizacją. Nie należy publikować go bez sprawdzenia danych prywatnych. |
| [`css/style.css`](./css/style.css) | Źródłowy layout używa m.in. Flexbox i reguł zależnych od viewportu. CSS landscape może obracać treść w pionowym viewportcie, lecz nie obraca systemowego ekranu. |
| [`js/config.js`](./js/config.js) | Waliduje i normalizuje konfigurację. Gdy nie ma `KWS_LOCAL_CONFIG`, próbuje `fetch("config.json")`, a przy braku `fetch` używa XHR. Wartości szerokości i wysokości są walidowane, ale nie są podstawą renderowania. |
| [`js/weather.js`](./js/weather.js) | Bezpośrednie HTTPS zapytanie do Open-Meteo Forecast, mapowanie bieżącej pogody, do 6 kolejnych godzin i do 5 dni. Stosuje `fetch` z `Promise` albo XHR oraz timeout. |
| [`js/air-quality.js`](./js/air-quality.js) | Bezpośrednie HTTPS zapytanie do Open-Meteo Air Quality; mapuje European AQI i zanieczyszczenia, w tym PM2.5/PM10. |
| [`js/geocoding.js`](./js/geocoding.js) | Wyszukiwanie lokalizacji przez Open-Meteo Geocoding; obsługuje wyniki, błędy i blokadę równoległych zapytań. |
| [`js/location.js`](./js/location.js) | Zapis/odczyt wybranej lokalizacji i rozdzielenie danych według lokalizacji. |
| [`js/cache.js`](./js/cache.js) | Osobny zapis cache pogody i powietrza przez `localStorage`; odrzuca błędne wpisy. Przy niedostępnym storage zwraca brak danych/niepowodzenie zapisu. |
| [`js/time.js`](./js/time.js) | Parsowanie czasu API niezależnie od strefy hosta; kod i testy obejmują zmianę czasu w Warszawie. |
| [`js/recommendations.js`](./js/recommendations.js) | Lokalne heurystyki ubioru, biegania i aktywności, z blokadami bezpieczeństwa i obsługą niepełnych danych. Jest ładowany przez główny ekran i kopię KWebBrew. |
| [`js/app.js`](./js/app.js) | Inicjalizacja, renderowanie, obsługa lokalizacji/cache i cykl odświeżania. Odświeżanie odbywa się przez foregroundowy `setInterval`; osobny timer aktualizuje zegar i wiek danych. |
| [`tests/tests.js`](./tests/tests.js), [`tests/test-runner.html`](./tests/test-runner.html) | Testy mockowane bez frameworka. Obejmują walidację, mapowanie, błędy, timeouty, cache, lokalizację, DST i część zachowania dashboardu. |
| [`tests/native-weather-probe-tests.sh`](./tests/native-weather-probe-tests.sh) | Testy parsera CSV dla natywnego probe. Nie są testem przeglądarki Kindle ani pełnej aplikacji. |
| [`kwebbrew-package/apps/pl.kindle.weather/`](./kwebbrew-package/apps/pl.kindle.weather/) | Lokacyjny pakiet HTML dla launchera KWebBrew z manifestem, `config.local.js` i skryptami. Główne HTML/JS są zgodne z odpowiednikami źródłowymi; CSS jest osobną, celowo dostosowaną kopią. |
| [`kwebbrew-package/kual-extensions/`](./kwebbrew-package/kual-extensions/) | Rozszerzenia do natywnych skryptów KUAL, w tym Screen Guard, Native Weather Probe i Native Preview. Są odrębnymi komponentami, nie są częścią JavaScriptowej aplikacji KWebBrew. |
| [`kindle-paperwhite-test-package/`](./kindle-paperwhite-test-package/) | Druga, rozbieżna kopia aplikacji/testowa bez własnego README. Nie jest aktywnym manifestem KWebBrew ani źródłem użytym przez główny test runner; może wprowadzać w błąd przy ręcznym wdrażaniu. |
| [`README.md`](./README.md), [`kwebbrew-package/README.md`](./kwebbrew-package/README.md), [`kwebbrew-package/VALIDATION.md`](./kwebbrew-package/VALIDATION.md) | Opisują architekturę webową, instalację i wcześniejsze próby na urządzeniu. Deklaracje walidacji desktopowej trzeba odróżniać od walidacji na KT4. |

### Integracja i nieużywane lub zdublowane elementy

- Moduły wymagane przez główną aplikację są ładowane z `index.html`; `recommendations.js`
  jest również dołączony do pakietu KWebBrew. Moduły pogodowe, AQI, geokodowania,
  czasu, konfiguracji i cache mają testy w runnerze.
- Oprócz głównego źródła istnieją kopie aplikacji w pakiecie KWebBrew oraz w
  `kindle-paperwhite-test-package`. Ta ostatnia kopia różni się od aktualnego
  ekranu i części modułów, więc nie powinna być traktowana jako aktualna
  dystrybucja.
- `config.local.js` w root i w pakiecie KWebBrew ma różne wartości. Rootowy plik
  jest lokalny i ignorowany przez Git; plik w pakiecie jest częścią wdrożenia.
- `display.width` i `display.height` nie są martwą konfiguracją w sensie
  walidacji, ale nie są używane do ustawienia rozmiaru ekranu. Nie znaleziono
  dowodu, że `orientation` zmienia systemową orientację.
- Nie wykazano nieużywanego głównego modułu JS, ale kopie HTML/CSS/konfiguracji
  i archiwalny test package tworzą ryzyko rozjazdu przy kolejnych zmianach.

## 3. Macierz wymagań i aktualnego stanu

| Wymaganie | Stan | Uzasadnienie / luka |
|---|---|---|
| Aplikacja HTML/CSS/JS przechowywana i uruchamiana lokalnie na Kindle'u | **Częściowo potwierdzone** | KWebBrew ładuje lokalne pliki aplikacji; dokumentacja opisuje instalację pakietu na urządzeniu. Nie oznacza to, że dowolny plik `file://` uruchomi się poprawnie. |
| Brak komputera/serwera jako stałej zależności | **Zgodne z architekturą** | Pakiet jest statyczny; urządzenie odpytuje Open-Meteo bezpośrednio. Do pobierania nowych danych potrzebny jest internet. |
| Wi-Fi wyłącznie do Open-Meteo | **Częściowo** | Pogoda, AQI i geokodowanie korzystają z Open-Meteo. Nie ma backendu aplikacji; nie zweryfikowano jednak ruchu sieciowego na urządzeniowym WebKit. |
| Lokalna konfiguracja | **Częściowo** | Istnieją `config.json` i override `config.local.js`; ich wymiary i wartości domyślne nie są spójne. Wariant KWebBrew pomija pobieranie `config.json`, jeśli załadowano override. |
| Lokalny cache | **Zaimplementowane w kodzie; urządzenie niepotwierdzone** | `localStorage` przechowuje pogodę, AQI i lokalizację. Trwałość między uruchomieniami KWebBrew na KT4 nie została potwierdzona. |
| Ekran poziomy 800 × 600 | **Niespełnione / niepotwierdzone** | Konfiguracje są niespójne; aplikacja nie ustawia wymiarów systemowych. Pionowy viewport jest obracany CSS-em, co nie jest natywną rotacją. |
| Język polski | **Zaimplementowane** | Etykiety i komunikaty UI są po polsku; API może zwracać opis mapowany lokalnie. |
| Aktualna pogoda | **Zaimplementowane w kodzie** | Pobieranie i renderowanie current conditions. |
| Prognoza godzinowa na 6 godzin | **Zaimplementowane w kodzie** | `hourly_hours: 6` i mapowanie w module pogody; rzeczywisty render na urządzeniu pozostaje do sprawdzenia. |
| Prognoza na 5 dni | **Zaimplementowane w kodzie** | `days: 5` oraz mapowanie daily. |
| European AQI | **Zaimplementowane w kodzie** | Obsługa AQI jest włączona w konfiguracji i odświeżana niezależnie od pogody. |
| PM2.5 i PM10 | **Dane częściowo; widoczność niespełniona** | Są pobierane/mapowane, ale pola głównego HTML są ukryte. |
| Wschód i zachód słońca | **Zaimplementowane w kodzie** | Pola są renderowane w dashboardzie. |
| Konfigurowalna lokalizacja | **Zaimplementowane w kodzie** | Geokodowanie, wybór i reset; wynik jest przybliżony. Ustawienie z KWebBrew nie jest współdzielone z rozszerzeniem KUAL. |
| Odświeżanie co 30 minut | **Zaimplementowane dla foreground** | Domyślny timer to 30 minut. Nie działa w czasie uśpienia strony/urządzenia. |
| Uruchamianie przez KUAL | **Częściowo** | KUAL uruchamia skrypty natywne probe/Screen Guard. Aplikację HTML uruchamia KWebBrew; KUAL nie jest jej hostem. |
| Brak wygaszacza / działanie „cały czas” | **Nie jest domyślnym zachowaniem** | Screen Guard jest opcjonalny i ręcznie uruchamiany; utrzymanie awake ma koszt baterii. Zastąpienie screensavera jest osobnym celem i nie jest tu zakładane. |

## 4. Problemy krytyczne

1. **PM2.5/PM10 są niewidoczne.** W [`index.html`](./index.html) pola mają
   identyfikatory, ale znajdują się w `.visually-hidden` i nadrzędnym
   `aria-hidden="true"`. Sam test obecności identyfikatorów nie wykrywa problemu.
2. **Pojęcie „landscape” miesza trzy różne rzeczy:** konfigurację, CSS-owy układ
   i rotację urządzenia. Kod ustawia klasę na podstawie rozmiaru viewportu;
   nie korzysta z API orientacji ekranu. Transformacja treści nie gwarantuje
   mapowania dotyku ani poprawnego wykorzystania panelu.
3. **Wymiary są sprzeczne i w części ignorowane.** `config.json`,
   walidator, lokalny override oraz pakiet nie wskazują jednego kontraktu
   800 × 600. Zmiana liczb w konfiguracji sama nie naprawi layoutu.
4. **Zgodność ze starym WebKit nie jest udowodniona.** Aplikacja ma klasyczne
   skrypty i XHR fallback, ale ścieżka sieciowa używa `fetch`/`Promise` gdy
   `fetch` istnieje. Nie wykonano testów funkcji przeglądarki w dokładnym
   WebKit KT4. Pakietowy CSS jest osobną kopią dostosowaną do starszego
   renderera, lecz wymaga walidacji urządzeniowej.
5. **Brak dowodu dla HTTPS/CORS w JavaScript na Kindle'u.** Wcześniejszy
   raport potwierdza `curl` do Open-Meteo na KT4, co nie potwierdza TLS, CORS
   ani API przeglądarki w KWebBrew.
6. **Offline i sleep są różnymi stanami.** Cache może pokazać ostatnie dane,
   jeśli `localStorage` działa i wpis istnieje. Timer JavaScript nie jest
   mechanizmem odświeżania podczas uśpienia.
7. **KUAL probe jest ograniczonym prototypem.** Dokumentacja opisuje tekstowe
   rysowanie przez `eips` i widoczny KUAL; probe nie implementuje wszystkich
   pól produktu. Native Preview w dokumentacji opisuje przycinanie testowych
   rastrów; nie stanowi gotowego dashboardu.
8. **Test UI jest testem struktury, nie obrazu.** `testDashboardMarkup`
   sprawdza obecność ID w tekście HTML, a nie widoczność, rozmiar, kontrast,
   clipping, dotyk ani prawdziwe zachowanie na E-Ink.

## 5. Analiza kompatybilności Kindle KT4

| Punkt | Ocena | Mechanizm / ograniczenia | Jak zweryfikować i pozostałe ryzyko |
|---|---|---|---|
| **A. Lokalne HTML** | **Tak przez KWebBrew; surowe `file://` niepotwierdzone** | Launcher uruchamia pliki lokalne. Pakiet ładuje `config.local.js` przed modułem konfiguracji, co pozwala pominąć lokalny `fetch("config.json")`. Gdy override nie ma, konfiguracja próbuje pobrać JSON; przeglądarki mogą blokować lokalny fetch/XHR. | Uruchomić zainstalowany pakiet z KWebBrew bez komputera i bez lokalnego serwera; sprawdzić, czy wszystkie CSS/JS/konfiguracje są lokalne. Ryzyko: różnice zachowania launchera/originu i brak danych lokalnych. |
| **B. HTTPS do Open-Meteo** | **Natywnie potwierdzone w udokumentowanej próbie; WebKit niepotwierdzony** | JavaScript używa `fetch`/`Promise` lub XHR. Alternatywnie KUAL probe używa lokalnego `curl`. API jest zewnętrzne, więc Wi-Fi i dostęp do internetu są potrzebne do świeżych danych. | Na KT4 wykonać osobno testy pogody, AQI i geokodowania w KWebBrew, obejmując statusy HTTP, TLS/CORS i timeout. Porównać z `curl`. Ryzyko: przeglądarka może nie obsługiwać TLS/API mimo działania `curl`. |
| **C. Cache bez serwera** | **Kod jest; trwałość urządzeniowa niepotwierdzona** | `localStorage` jest jedynym trwałym magazynem dashboardu. Kod obsługuje wyjątek przy pobraniu storage i cache, ale wtedy nie zapewnia trwałego zapisu. `config.local.js` jest statycznym plikiem konfiguracji, nie magazynem aktualnych danych. | Zapisać lokalizację i cache, zamknąć/ponownie uruchomić aplikację i porównać; powtórzyć po restarcie urządzenia oraz bez Wi-Fi. Ryzyko: polityka originu lub czyszczenie storage może usuwać wpisy. |
| **D. Automatyczne odświeżanie** | **Tak w foreground; nie w sleep** | `setInterval` działa, gdy strona i środowisko wykonawcze są aktywne. Screen Guard może utrzymywać Kindle awake, ale zwiększa pobór energii. Wcześniejsza próba probe opisana w repozytorium wykonała dwa krótkie cykle 30-sekundowe; nie dowodzi 30-minutowego cyklu ani pracy podczas sleep. | Testować interwał 30 minut, błędy API, powrót Wi-Fi i dokładny wiek danych. Osobno zmierzyć baterię przy awake. Ryzyko: timer może być wstrzymany przez system lub przeglądarkę. |
| **E. Uruchomienie przez KUAL** | **Tak dla natywnych skryptów; nie dla hostowania web dashboardu** | KUAL wywołuje rozszerzenia, np. probe i Screen Guard. Aplikację HTML otwiera KWebBrew. Sam manifest KWebBrew nie definiuje fullscreen ani rotacji. | Sprawdzić instalację, Start/Stop, przywracanie poprzedniej wartości Screen Guard, wyjście do Home i brak autostartu. Ryzyko: błąd skryptu lub nierozstrzygnięte odzyskiwanie może utrudnić powrót do UI. |
| **F. E-Ink dashboard** | **Renderuje się webowo; docelowy pełny ekran/landscape niepotwierdzony** | HTML może renderować przez KWebBrew, ale obszar strony nie jest równoznaczny z ekranem bez chrome. CSS nie zmienia rotacji framebuffera. `eips` umożliwia natywne rysowanie użyte w probe; aktualny probe jest tekstowy. | Sprawdzić rzeczywiste wymiary viewportu, widoczność pasków, clipping, landscape, touch mapping, czytelność i częstotliwość odświeżeń na KT4. Ryzyko: desktopowy viewport i statyczny raster nie przewidują działania dotyku ani panelu urządzenia. |
| **G. Wi-Fi off / ponowne wybudzenie** | **Niepotwierdzone end-to-end** | Przy braku sieci dashboard może wyświetlić wcześniejszy cache, o ile storage działa. JavaScript nie odświeża się podczas sleep; po wybudzeniu trzeba potwierdzić wznowienie strony, timera i Wi-Fi. Natywny probe utrzymuje urządzenie awake, nie testuje sleep/wake. | Zapisz świeże dane, wyłącz Wi-Fi, uśpij/wybudź, sprawdź cache, reconnect i następne odświeżenie. Ryzyko: aplikacja może wymagać ponownego uruchomienia; sleep może wyczyścić/odtworzyć kontekst WebView. |

### API przeglądarki i zgodność JavaScript

Kod korzysta z `fetch`, `Promise`, XHR, `localStorage`, timerów,
`innerWidth`/`innerHeight` i standardowych API DOM. Ma XHR fallback dla
konfiguracji, pogody, AQI i geokodowania. Nie używa API `screen.orientation`
do rotacji systemowej. Moduły są klasycznymi skryptami, bez `async`/`await`,
modułów ES, klas i funkcji strzałkowych; to ogranicza wymagania składniowe,
ale nie dowodzi obsługi wszystkich API ani CSS w konkretnym firmware.

## 6. Docelowa architektura

### Rekomendacja

1. Zachować obecne moduły JavaScript, konfigurację pogodową, lokalizację,
   cache i testy jako źródło prawdy dla wersji HTML/KWebBrew. Uruchamiać
   aplikację z lokalnego pakietu, bez lokalnego serwera.
2. Nie traktować `config.width`/`height` ani CSS rotate jako dowodu
   poziomego trybu systemowego. Najpierw mierzyć realny viewport KT4 i ustalić,
   czy KWebBrew wystarcza do zaakceptowanego celu.
3. Jeżeli wymagane jest pełne wykorzystanie panelu poza możliwościami
   przeglądarki, traktować natywny renderer KUAL jako **osobny wariant
   architektoniczny i PoC**, a nie jako gotowe rozszerzenie istniejącej
   aplikacji. Obecny probe pokazuje bezpośrednie pobieranie CSV przez Kindle
   i tekstowe rysowanie; nie realizuje pełnego dashboardu ani nie współdzieli
   cache/localizacji z KWebBrew.
4. Przed inwestycją w natywną grafikę potwierdzić, czy dostępne na KT4
   narzędzia potrafią narysować wystarczająco bogaty, czytelny ekran oraz
   bezpiecznie wrócić do systemu. Nie zatrzymywać Frameworka, nie zmieniać
   rotacji i nie instalować screensavera jako części tego audytu.
5. Utrzymać dwa wyraźne tryby, jeśli oba będą potrzebne: webowy dashboard
   wizualny oraz natywne, proste wyświetlanie/odświeżanie. Współdzielić
   konfigurację przez jawny format pliku, ale nie zakładać, że JavaScriptowe
   moduły są bezpośrednio wywoływalne z shell/awk.

### Ocena A–G w kontekście architektury

- **Najmniej ryzykowny wariant:** lokalny KWebBrew + istniejące moduły JS +
  jawny cache i ręczny/automatyczny foreground refresh. Nie obiecuje pełnego
  systemowego fullscreen ani pracy w sleep.
- **Wariant zgodny z pełnym ekranem, jeśli WebKit nie wystarcza:** KUAL i
  natywny renderer uruchamiany na Kindle'u. Pozostaje do wykazania
  kompatybilność rotacji/rysowania, atrakcyjność UI, bezpieczeństwo
  zatrzymania oraz komplet danych. Rozszerzenie nie powinno być nazywane
  pełną aplikacją, dopóki tych kryteriów nie przejdzie.
- **Niedopuszczalna zależność:** komputer lub serwer LAN jako renderer,
  wymagany do codziennego działania.

## 7. Plan realizacji

| Etap | Zadanie i rezultat | Pliki do zmiany | Kryterium akceptacji | Zależności |
|---|---|---|---|---|
| **1. Konieczne poprawki kodu** | Ujednolicić kontrakt konfiguracji dla źródła i pakietu; oddzielić wymiary logiczne od faktycznego viewportu; wyeksponować PM2.5/PM10 lub jawnie uzgodnić ich pominięcie. Rozszerzyć test UI tak, by wykrywał ukryte pola i brak wymaganych sekcji. | `config.json`, lokalny `config.local.js` (bez publikowania danych prywatnych), `kwebbrew-package/apps/pl.kindle.weather/config.local.js`, `index.html`, `css/style.css`, `tests/tests.js`, `kwebbrew-package/apps/pl.kindle.weather/index.html`, pakietowy CSS. | Konfiguracja ma jeden udokumentowany kontrakt; PM2.5/PM10 są widoczne w dashboardzie; testy regresji zawodzą przed poprawką i przechodzą po niej. Brak deklaracji systemowej rotacji bez testu KT4. | Brak; zakres zmian produkcyjnych wymaga osobnej zgody po zakończeniu audytu. |
| **2. Minimalny PoC na Kindle'u** | Zmierzyć rzeczywisty KWebBrew viewport/origin; sprawdzić HTTPS API z JavaScriptu, localStorage, offline cache, po wznowieniu i 30-minutowy timer. Osobno określić, czy widoczny viewport daje wymaganą orientację/fullscreen. | `kwebbrew-package/apps/pl.kindle.weather/`, `kwebbrew-package/VALIDATION.md`, testowy checklist/raport urządzeniowy; testy webowe w `tests/`. | Na KT4 zapisany dowód dla dokładnego firmware: API pogody i AQI, lokalizacja/cache po ponownym uruchomieniu, wyniki bez Wi-Fi oraz zmierzone viewport, dotyk i clipping. Każdy brak jest oznaczony jako nieobsługiwany lub nierozstrzygnięty. | Etap 1; fizyczny KT4 i dostęp do KWebBrew/Wi-Fi. |
| **3. Integracja z KUAL** | Jeśli PoC webowy nie spełnia wymagań ekranu, rozwinąć probe w odrębny natywny ekran z kontrolowanym Start/Stop, logiem błędów i przywracaniem stanu. Nie usuwać KWebBrew jako wariantu awaryjnego. | `kwebbrew-package/kual-extensions/kws-native-weather-probe/`, `kwebbrew-package/kual-extensions/kws-screen-guard/`, `kwebbrew-package/kual-extensions/README.md`, `README.md`. | KUAL pokazuje wymagane dane w docelowym układzie; Stop i ścieżka błędu przywracają stan, powrót do Home jest przewidywalny, brak autostartu, test nie wymaga komputera/serwera. Jeśli nie da się uzyskać akceptowalnej grafiki/rotacji, etap kończy się no-go zamiast deklaracji sukcesu. | Etap 2 i jawny wybór natywnego wariantu; zgodność KT4 musi być sprawdzana przed zmianą systemową. |
| **4. Finalizacja dashboardu** | Dopasować hierarchię i gęstość UI do potwierdzonego viewportu/rendereru; pokazać wymagane dane i stany cache/błędu. Zachować istniejące moduły i heurystyki tam, gdzie renderer na to pozwala. | `index.html`, `css/style.css`, `js/app.js`, `js/recommendations.js`, `js/weather.js`, `js/air-quality.js`, pakiet KWebBrew lub renderer KUAL — zależnie od decyzji. | Wszystkie wymagane informacje są czytelne i nieobcięte; layout działa w dokładnym trybie urządzenia, bez poziomego scrolla; „fullscreen/landscape” opisuje zmierzony rezultat, nie tylko klasę CSS. | Etap 2; etap 3, jeśli wybrano renderer natywny. |
| **5. Testy urządzenia i optymalizacja** | Zweryfikować pełny cykl działania, awarie, baterię, przywrócenie UI i stabilność przez dłuższy okres. | `tests/tests.js`, `tests/native-weather-probe-tests.sh`, `kwebbrew-package/VALIDATION.md`, właściwe README i raporty KUAL. | Checklist testów fizycznych zakończony na KT4/FW 5.16.2.1.1; osobno zapisane wyniki: online/offline, cold start, sleep/wake, ponowne uruchomienie, dotyk, orientacja, odświeżanie i bateria. Nie wnioskować o czasie pracy ani kompatybilności na podstawie innych modeli. | Etapy 2–4; nie wolno uznać samego testu desktopowego za akceptację urządzeniową. |

## 8. Analiza testów

### Uruchomione podczas audytu

- `tests/test-runner.html` przez lokalny serwer: **40/40 testów zaliczonych**.
  Runner korzysta z mocków i fixture; wynik potwierdza logikę testowaną przez
  te mocki, nie zachowanie WebKit Kindle'a ani rzeczywiste żądania API.
- `tests/native-weather-probe-tests.sh` przez Git Bash: **zaliczone**.
  Testuje format i walidację wyjścia parsera CSV, nie uruchamia KUAL ani
  `eips` na urządzeniu.
- Nie uruchamiano na Kindle'u testów w ramach bieżącego audytu i nie zmieniano
  konfiguracji urządzenia.

### Testy istniejące, które nie dowodzą zachowania urządzenia

- `testDashboardMarkup` sprawdza obecność wymaganych ciągów `id` w HTML.
  Nie sprawdza, czy element jest widoczny, czy nie ma `aria-hidden`, czy mieści
  się na panelu ani czy wyrenderowała go przeglądarka.
- Test „automatyczne odświeżanie co 30 minut” sprawdza harmonogram/timer
  w środowisku testowym; nie pozostawia Kindle'a aktywnego na 30 minut i nie
  testuje sleep/wake.
- Testy `fetch`, XHR, timeoutów i błędów używają kontrolowanych mocków.
  Nie testują certyfikatów TLS, CORS, DNS, Wi-Fi ani dokładnej wersji WebKit.
- Test cache używa storage testowego; nie dowodzi trwałości `localStorage`
  między zamknięciem KWebBrew, restartem ani wyczyszczeniem danych.
- Walidacja wymiarów dopuszcza dodatnie liczby, ale nie sprawdza, czy ustawienie
  odpowiada fizycznemu panelowi ani czy CSS zachowuje poziomy ekran.

### Brakujące testy

- Widoczność PM2.5/PM10; kompletność wszystkich wymaganych pól w faktycznym UI.
- Renderowanie przy 600 × 800 i 800 × 600, clipping, paski interfejsu,
  dotyk po CSS-owej rotacji i rzeczywista orientacja.
- Testy `fetch` i XHR na urządzeniu dla forecast, AQI i geokodowania.
- Trwałość lokalizacji/cache, brak Wi-Fi, powrót sieci i cold start.
- 30-minutowy timer urządzenia, wznowienie po sleep oraz porównanie czasu
  ostatniej aktualizacji.
- Testy Start/Stop KUAL, błędu podczas pracy, odzyskania UI, przywrócenia
  ustawienia Screen Guard i braku autostartu po restarcie.
- Długotrwała stabilność oraz zużycie baterii przy ciągłym awake; brak
  wiarygodnego pomiaru dla KT4 w obecnych testach.

### Testy konieczne na fizycznym Kindle'u

1. Zainstalować wyłącznie lokalny pakiet i uruchomić go z KWebBrew przy
   wyłączonym komputerze/serwerze.
2. Zanotować `innerWidth`, `innerHeight`, rzeczywiste pole strony i widoczność
   chrome; potwierdzić dotyk, orientację i brak clippingu.
3. Z osobna sprawdzić HTTPS pogody, AQI i geokodowania w WebKit oraz porównać
   z bezpośrednim `curl`.
4. Zapisać lokalizację i cache; zamknąć/ponownie uruchomić aplikację, wyłączyć
   Wi-Fi, wybudzić urządzenie i zweryfikować stale dane oraz reconnect.
5. Pozostawić aplikację aktywną przez co najmniej pełny interwał 30 minut;
   potwierdzić nowy timestamp oraz zachowanie po błędzie API.
6. Dla KUAL sprawdzić jednorazowe pobranie, kilka cykli, Stop, przywrócenie
   poprzedniej wartości, powrót do Home i procedurę recovery. Nie uznawać
   utrzymywania awake za test pracy podczas sleep.
7. Dopiero po stabilnym PoC mierzyć baterię przez uzgodniony, reprezentatywny
   okres; oddzielić test Wi-Fi aktywnego od wariantu z sleep.

## 9. Ocena wykonalności całego projektu

| Cel | Ocena |
|---|---|
| Lokalna aplikacja bez serwera LAN | **Wykonalne** przez lokalny pakiet KWebBrew; świeże dane wymagają internetu. |
| JavaScriptowe API Open-Meteo | **Prawdopodobne, niepotwierdzone na KT4**; istnieje natywny dowód `curl`, ale to inna ścieżka. |
| Cache i lokalizacja | **Zaimplementowane, zależne od potwierdzenia storage na urządzeniu.** |
| 30-minutowe odświeżanie w foregroundzie | **Zaimplementowane**; istnieje też krótka wcześniejsza próba natywnej pętli. |
| 6 godzin / 5 dni / AQI / słońce | **W większości zaimplementowane w webowym kodzie**; pola i układ wymagają walidacji na urządzeniu. |
| Widoczne PM2.5 i PM10 | **Nie** — wymagają korekty HTML/CSS. |
| KUAL jako uruchomienie natywnego skryptu | **Potwierdzony kierunek** dla probe; nie jest to jeszcze kompletny dashboard. |
| Poziomy 800 × 600 i prawdziwy fullscreen | **Niepotwierdzone / obecnie niespełnione jako gwarancja.** Konfiguracja i CSS nie wykonują systemowej rotacji ani nie ukrywają chrome. |
| Odświeżanie przy wyłączonym Wi-Fi lub podczas sleep | **Cache może zachować ostatnią próbkę; nowe dane podczas braku sieci/sleep nie są możliwe w bieżącym timerze.** |

Cały projekt jest wykonalny jako **lokalny, sieciowy dashboard z cache i
okresowym odświeżaniem**, pod warunkiem sprawdzenia WebKit i storage na
urządzeniu. Założenie, że ta sama webowa aplikacja zapewni również
systemowy fullscreen, landscape i pracę podczas uśpienia, nie ma podstaw
w aktualnym kodzie. Natywny wariant KUAL pozostaje realnym kierunkiem
do PoC, ale jego obecna funkcjonalność jest tekstowa i nie dowodzi jeszcze
realizacji docelowej wizualizacji.

## 10. Pięć decyzji technicznych przed dalszym programowaniem

1. **Renderer:** czy priorytetem jest zachowanie KWebBrew i zaakceptowanie
   ograniczeń jego viewportu, czy przejście do osobnego, natywnego renderera
   KUAL, jeśli test wykaże brak fullscreen/landscape?
2. **Orientacja:** czy 800 × 600 oznacza fizyczny poziomy frame-buffer, czy
   dopuszczamy obróconą treść w pionowym ekranie? To różne wymagania.
3. **Zasilanie:** czy urządzenie ma pozostawać awake, z Wi-Fi aktywnym, żeby
   timer co 30 minut wykonał się w foregroundzie, czy wymagany jest osobny
   model sleep/wake? Pierwszy wariant może zwiększyć zużycie baterii.
4. **Priorytety ekranu:** które informacje muszą być zawsze widoczne na
   głównym ekranie — w szczególności PM2.5/PM10, sześć godzin oraz pięć dni —
   jeżeli KT4 wymusza kompromis między gęstością a czytelnością?
5. **Konfiguracja i źródło prawdy:** gdzie utrzymywać lokalizację per-device
   i jak współdzielić ją między KWebBrew a KUAL, nie zapisując prywatnych
   współrzędnych do śledzonego pliku ani dublując ustawień?

## Źródła techniczne

- Kod i testy w tym repozytorium: [`README.md`](./README.md),
  [`tests/tests.js`](./tests/tests.js),
  [`kwebbrew-package/README.md`](./kwebbrew-package/README.md),
  [`kwebbrew-package/VALIDATION.md`](./kwebbrew-package/VALIDATION.md),
  [`kwebbrew-package/kual-extensions/kws-native-weather-probe/README.md`](./kwebbrew-package/kual-extensions/kws-native-weather-probe/README.md),
  [`kwebbrew-package/kual-extensions/kws-screen-guard/README.md`](./kwebbrew-package/kual-extensions/kws-screen-guard/README.md),
  [`kwebbrew-package/FULLSCREEN-INVESTIGATION-PLAN.md`](./kwebbrew-package/FULLSCREEN-INVESTIGATION-PLAN.md).
- Open-Meteo: [Forecast API](https://open-meteo.com/en/docs),
  [Air Quality API](https://open-meteo.com/en/docs/air-quality-api),
  [Geocoding API](https://open-meteo.com/en/docs/geocoding-api).
- KWebBrew v1.2.1: [README i ograniczenia launchera](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/README.md).
- KUAL: [instrukcje i obsługiwane urządzenia](https://www.mobileread.com/forums/showthread.php?t=203326).
