# WebLaunch na Kindle KT4 — zgodność i projekt minimalnego PoC

## Streszczenie

WebLaunch zawiera mechanizmy, których brakuje obecnemu launcherowi KWebBrew:
otwiera zawartość w oknie Mesquite bez typowej ramki przeglądarki, może
poprosić Kindle o ukrycie status bara i ustawić orientację przez API urządzenia.
Ustawienie `url` mogłoby wskazywać istniejący lokalny plik aplikacji KWS, więc
nie trzeba byłoby kopiować jej HTML, CSS ani JavaScriptu.

**Nie ma jednak dowodu, że wymagane Mesquite, Pillow i API są dostępne lub
działają na KT4 z firmware 5.16.2.1.1.** README WebLaunch wymienia Kindle Touch
i Kindle PaperWhite, nie KT4. Kod pochodzi z przypiętego commitu upstream
`4f6013b5bb7debf0dea7af38fb04c7f93a716dd2` z 2019 r. W jego oficjalnym KUAL
launcherze `start.sh` mogą być zapisywane `/var/local/appreg.db`, reguła udev
i notifier przycisku zasilania; skrypt remountuje też systemowy root jako
zapisywalny.

**Rekomendacja: INVESTIGATE FURTHER.** Nie instalować WebLaunch ani nie
uruchamiać jego skryptów na obecnym etapie. Najpierw, po osobnej zgodzie,
wykonać wyłącznie odczytową inwentaryzację wymaganych plików i narzędzi na
dokładnym KT4. Jeśli warunkiem jest brak jakichkolwiek zmian w app registry
i udev, świeża instalacja upstreamowego WebLaunch nie spełnia tego warunku.

## Zakres i statusy

Analiza źródeł nie obejmowała żadnych operacji na Kindle'u. Nie instalowano
pakietów, nie uruchamiano `start.sh` ani `uninstall.sh`, nie zmieniano
framebuffera, systemu ani aplikacji KWS. Wyników KWebBrew i testów pogodowych
nie powtarzano.

Statusy odnoszą się do dowodów dla **Kindle Basic 10. generacji (KT4),
firmware 5.16.2.1.1**, a nie do tego, czy dana technika istnieje w kodzie
WebLaunch:

- **POTWIERDZONE** — bezpośredni dowód dla dokładnego modelu i firmware.
- **CZĘŚCIOWO POTWIERDZONE** — mechanizm jest widoczny w kodzie lub działa
  w innym środowisku, ale brak testu zgodności z KT4.
- **NIEPOTWIERDZONE** — nie ma wystarczającego dowodu ani na działanie, ani
  na brak funkcji na KT4.
- **NIEZGODNE** — istnieje konkretny dowód sprzeczności z wymaganiem,
  ograniczony do opisanego wariantu.

## Architektura WebLaunch

1. Rozszerzenie KUAL uruchamia `bin/start.sh`.
2. Skrypt rejestruje aplikację Mesquite `com.PaulFreund.WebLaunch` w
   `/var/local/appreg.db` i uruchamia ją przez `appmgrd`.
3. Mesquite ładuje `bin/index.html`. Strona dołącza systemowe pliki JavaScript
   z `/var/local/mesquite/shared/javascripts/`, m.in. `Kindle.js`,
   `applicationManager.js`, `enums.js` i `device.js`. Nie są dołączone
   w repozytorium WebLaunch.
4. Przy zdarzeniu `go` WebLaunch wywołuje
   `kindle.chrome.createContentWindow(settings.url)`. Opcjonalnie ustawia
   tytuł, zleca aplikacji Pillow ukrycie status bara i przypisuje
   `b.device.orientation = b.enums.orientations.landscape`.
5. `pillowHelper.js` wysyła żądania do aplikacji `com.lab126.pillow`;
   kod uruchamiany w kontekście `default_status_bar` korzysta z `nativeBridge`.
6. Przy `unload` i `pause` kod ma wyrejestrować callback i wywołać
   `nativeBridge.showMe()`. Przycisk zamknięcia opiera się na zdarzeniu
   `yoshibutton` i dodatkowej obsłudze udev.

To aplikacja Mesquite korzystająca z API Kindle, a nie samodzielny wrapper HTML.
WebLaunch nie dostarcza własnej implementacji Mesquite, Pillow ani sterownika
orientacji.

## Wymagania systemowe widoczne w źródłach

Upstreamowy pakiet zakłada co najmniej:

- jailbreak i KUAL — jawny wymóg README WebLaunch;
- `/usr/bin/mesquite` i wskazane systemowe biblioteki Mesquite;
- aplikację `com.lab126.pillow`, jej `nativeBridge` i komunikację Kindle;
- `sqlite3`, `lipc-set-prop`, `mntroot`, `udevadm` oraz uprawnienia roota;
- możliwość zapisu do `/var/local/appreg.db`, `/etc/udev/rules.d/` i
  `/lib/udev/bin/`.

Kod KWS potwierdza lokalny entrypoint `index.html` i względne pliki CSS/JS.
Nie potwierdza, że `createContentWindow()` na KT4 może otworzyć plik
`file://` z katalogu aplikacji KWebBrew ani że zachowa jego dostęp do
`localStorage`, HTTPS i API Open-Meteo.

## Odpowiedzi na pytania zgodności

| # | Pytanie | Wynik | Ustalenie i granice dowodu |
|---|---|---|---|
| 1 | Czy KT4/FW 5.16.2.1.1 ma wymagane biblioteki Mesquite? | **NIEPOTWIERDZONE** | WebLaunch ładuje pliki z `/var/local/mesquite/shared/javascripts/` i uruchamia `/usr/bin/mesquite`, ale wcześniejsza inwentaryzacja KT4 w `PROJECT-STATE.md` nie sprawdzała tych ścieżek ani plików. Obecność w WebLaunch nie jest dowodem obecności na KT4. |
| 2 | Czy dostępne są `kindle.chrome`, `nativeBridge` i `b.device.orientation`? | **CZĘŚCIOWO POTWIERDZONE** | WebLaunch używa `kindle.chrome` i `b.device.orientation`; Pillow helper dokumentuje metody `nativeBridge`, w tym `hideMe()`/`showMe()`. To dowodzi, że projekt zakłada te API w swoim środowisku Mesquite/Pillow, nie że istnieją na KT4/FW 5.16.2.1.1. |
| 3 | Czy WebLaunch korzysta z funkcji zależnych od konkretnych modeli? | **CZĘŚCIOWO POTWIERDZONE** | README deklaruje Kindle Touch i Kindle PaperWhite. Launcher opiera wyjście na zdarzeniu `yoshibutton`. Nie znaleziono deklaracji KT4; brak deklaracji nie dowodzi niekompatybilności. Zgłoszenia upstream z 2025 r. opisują też problemy uruchamiania na PW2 i PW5, więc nawet zakres deklarowanych urządzeń nie jest gwarancją. |
| 4 | Czy `createContentWindow()` otworzy lokalny HTML z katalogu KWebBrew? | **NIEPOTWIERDZONE** | Funkcja otrzymuje `settings.url`, ale brak testu `file://` i dostępu do `/mnt/us/apps/pl.kindle.weather/` w Mesquite na KT4. Otwieranie URL sieciowego nie dowodzi dostępu do lokalnego pliku. |
| 5 | Czy można wskazać istniejący entrypoint bez kopiowania kodu KWS? | **CZĘŚCIOWO POTWIERDZONE** | Konfiguracja ma pole `url`, a istniejący entrypoint KWS znajduje się pod `apps/pl.kindle.weather/index.html`; koncepcyjnie można ustawić lokalny URL. Działanie tego URL, względne ładowanie plików, `localStorage` i sieć muszą zostać potwierdzone na KT4. |
| 6 | Czy można ukryć status bar bez zmian app registry i udev? | **NIEZGODNE dla świeżej instalacji standardowym launcherem upstream** | Samo ukrywanie używa `nativeBridge.hideMe()`, ale KUAL `menu.json` uruchamia `start.sh`, który w razie braku wpisów tworzy wpisy app registry i pliki/regułę udev. Nie wykazano alternatywnego, bezmodyfikacyjnego sposobu rejestracji i uruchomienia WebLaunch. Jeżeli odpowiednie wpisy już istnieją, skrypt może je ominąć; tego stanu nie potwierdzono. |
| 7 | Czy landscape wymaga dodatkowego mechanizmu systemowego? | **CZĘŚCIOWO POTWIERDZONE** | WebLaunch próbuje ustawić landscape przez `b.device.orientation`, czyli API urządzenia Mesquite, a nie CSS. Nie ma dowodu, czy API zmienia orientację na KT4, czy sterownik poprawnie obraca framebuffer ani czy system mapuje dotyk. |
| 8 | Czy WebLaunch zależy od komponentów, których nie ma na KT4? | **NIEPOTWIERDZONE** | Zależności WebLaunch są jawne (Mesquite, Pillow, biblioteki, LIPC, narzędzia instalatora), ale ich obecności lub braku na tym KT4 nie zbadano. Nie wolno wnioskować o braku tylko na podstawie braku w repozytorium. |
| 9 | Czy zamknięcie bezpiecznie przywróci standardowy UI? | **CZĘŚCIOWO POTWIERDZONE** | Kod ma ścieżki `pause`/`unload`, przywraca widoczność status bara i rejestruje przycisk zamykania. Skutek zależy od działających API, callbacku Pillow i zdarzenia `yoshibutton`. Brak testu KT4 oraz gwarancji sprzątania po awarii lub wymuszonym zakończeniu. |
| 10 | Jakie są ryzyka dotyku, clippingu, Wi-Fi i odświeżania? | **CZĘŚCIOWO POTWIERDZONE** | Źródła pokazują opcje sieci i orientacji, ale nie wyniki KWS w WebLaunch na KT4. Ryzyka i wymagane testy opisano poniżej. |

## A. Ocena fullscreen

**Czy jest możliwe?** WebLaunch ma mechanizm, który może otworzyć zawartość
bez standardowej ramki przeglądarki; ukrycie systemowego status bara jest
osobnym, opcjonalnym mechanizmem. **Na KT4/FW 5.16.2.1.1 oba efekty są
niepotwierdzone.**

`createContentWindow()` otwiera okno zawartości zamiast uruchamiać standardowy
Experimental Browser. Konfiguracja `configureSearchBar=none`, pusty pasek
tytułu i opcjonalne `nativeBridge.hideMe()` sugerują możliwość usunięcia
typowej ramki i status bara.

Są to osobne warstwy: okno treści bez ramki przeglądarki nie dowodzi, że
status bar Kindle zniknie. Ukrycie status bara zależy od dostępności Pillow
i jego `nativeBridge`. Nie ma testu na KT4, który potwierdzałby wykorzystanie
całego widocznego ekranu albo poprawne przywrócenie UI.

## B. Ocena landscape

**Czy jest możliwe?** WebLaunch próbuje uzyskać landscape przez API urządzenia
Mesquite. **Dla KT4 nie potwierdzono**, że API istnieje, zmienia orientację
systemową ani że zapewnia poprawny obraz i dotyk.

WebLaunch nie używa CSS `transform: rotate()` jako mechanizmu orientacji;
ustawia `b.device.orientation` na enum `landscape`. Jest to właściwszy trop
niż obracanie treści, ale API samo w sobie nie potwierdza zachowania KT4.
Nie znaleziono dowodu dla dokładnego modelu na:

- obsługę żądania orientacji przez Mesquite i firmware 5.16.2.1.1;
- obrót framebuffera bez clippingu na panelu 600 × 800;
- prawidłowe mapowanie dotyku po zmianie orientacji;
- spójność viewportu oraz wymiarów oczekiwanych przez CSS KWS.

Zatem WebLaunch może rozwiązywać landscape bez ręcznej zmiany sysfs/framebuffera,
jeśli API systemowe na tym modelu obsługuje tę operację. Nie jest to jednak
potwierdzone. Nie należy włączać landscape w pierwszym teście fullscreen.

## Macierz wariantów

| Wariant | Wykonalność | Pewność dla KT4 | Wymagane zmiany | Ryzyko | Źródło |
|---|---|---|---|---|---|
| **1. Konfiguracja KWebBrew** | Nie wykazano opcji fullscreen ani orientacji w manifeście KWS; dotychczasowe uruchomienie i pobieranie pogody działają. | Wysoka dla stanu opisanego w repozytorium; nie wyklucza ukrytej funkcji systemu. | Brak znanej opcji do ustawienia. | Dalsze dopisywanie nieudokumentowanych pól nie rozwiąże warstwy systemowej. | [`README.md`](README.md), [`manifest.json`](apps/pl.kindle.weather/manifest.json), [`FULLSCREEN-LANDSCAPE-FEASIBILITY.md`](FULLSCREEN-LANDSCAPE-FEASIBILITY.md). |
| **2. Możliwości WebKit** | WebLaunch używa natywnego okna Mesquite; nie jest to dowód możliwości WebKit KWebBrew. | Niska; brak testu API na KT4. | Zależności Mesquite/Pillow i weryfikacja rzeczywistego runtime. | Wersja silnika, uprawnienia i sieć mogą różnić się od KWebBrew; status bar może pozostać. | Upstream [`bin/index.html`](https://github.com/PaulFreund/WebLaunch/blob/4f6013b5bb7debf0dea7af38fb04c7f93a716dd2/bin/index.html), [`bin/config.xml`](https://github.com/PaulFreund/WebLaunch/blob/4f6013b5bb7debf0dea7af38fb04c7f93a716dd2/bin/config.xml); brak źródła KT4. |
| **3. CSS i JavaScript KWS** | Można zachować aplikację bez zmian, jeżeli lokalny entrypoint zostanie obsłużony przez content window. CSS nie ukryje systemowego chrome ani nie zmieni orientacji systemu. | Niska dla lokalnego URL i orientacji w WebLaunch; fizyczne KWebBrew uruchomienie nie jest dowodem dla Mesquite. | Potencjalnie tylko osobne `settings.js`; połączenie z KWS pozostaje testem. | `file://`, `localStorage`, względne ścieżki, viewport, touch i HTTPS mogą zachowywać się inaczej. | [`index.html`](apps/pl.kindle.weather/index.html), [`manifest.json`](apps/pl.kindle.weather/manifest.json), upstream [`settings.example.js`](https://github.com/PaulFreund/WebLaunch/blob/4f6013b5bb7debf0dea7af38fb04c7f93a716dd2/settings.example.js). |
| **4. Udokumentowane mechanizmy Kindle OS** | Kod WebLaunch wskazuje Mesquite `device.orientation` i Pillow `hideMe`/`showMe`; dostępność na KT4 nieznana. | Niska dla dokładnej kombinacji model/firmware. | Obecność systemowych bibliotek, aplikacji Pillow i wymaganych uprawnień. | Błędna orientacja, clipping, dotyk poza elementami i brak odtworzenia status bara. | Upstream [`bin/index.html`](https://github.com/PaulFreund/WebLaunch/blob/4f6013b5bb7debf0dea7af38fb04c7f93a716dd2/bin/index.html), [`bin/pillowHelper.js`](https://github.com/PaulFreund/WebLaunch/blob/4f6013b5bb7debf0dea7af38fb04c7f93a716dd2/bin/pillowHelper.js). |
| **5. Natywne rozwiązanie KUAL/eips** | `eips` na KT4 potrafi narysować obraz, lecz wcześniejsze próby miały clipping i nie były dashboardem HTML. | Średnia dla rysowania; niska dla pełnego ekranu, landscape i dotyku. | Natywny renderer/rastry zamiast istniejącej interaktywnej strony KWS. | Utrata funkcjonalności HTML/JS i niepewny powrót UI; nie rozwiązuje bezpośrednio celu ponownego użycia aplikacji. | [`kws-native-preview/README.md`](kual-extensions/kws-native-preview/README.md), [`PROJECT-STATE.md`](../PROJECT-STATE.md). |

## Ryzyka i odzyskiwanie UI

- **Model i wiek kodu:** README WebLaunch deklaruje Kindle Touch/PaperWhite,
  a aktualny `master` wskazuje commit z 2019 r. Otwarte zgłoszenia upstream
  opisują nieudane uruchomienie na PW2 i PW5; nie stanowią dowodu dla KT4,
  ale ostrzegają przed założeniem niezawodności.
- **Instalator:** upstream `start.sh` może zmieniać app registry oraz
  systemowe pliki udev i wymagać remountowania root. Nie uruchomiono go.
  `uninstall.sh` również wykonuje operacje usuwające w systemie; nie należy
  traktować go jako bezpiecznej procedury odzyskiwania bez wcześniejszego
  audytu stanu i zakresu zmian.
- **Status bar:** `closeApp()` wywołuje `showMe()` przy `pause`/`unload`.
  Awaria procesu, brak callbacku albo niedostępny Pillow może ominąć tę
  ścieżkę. Nie ma potwierdzonej procedury awaryjnej dla KT4.
- **Przycisk zasilania:** zamknięcie zależy od zdarzenia `yoshibutton`,
  handlera udev i komunikacji LIPC. Nie wiadomo, czy dokładny KT4 emituje
  oczekiwane zdarzenie i czy można wrócić do KUAL bez uśpienia/utknięcia.
- **Dotyk i clipping:** landscape jest wyłącznie deklaracją w API; brak
  dowodu, że viewport, raster, dotyk i układ KWS pozostaną zsynchronizowane.
- **Wi-Fi/HTTPS:** `enableWireless` może włączyć łączność; konfiguracja
  WebLaunch deklaruje sieć i WRS proxy. Nie wiadomo, czy żądania KWS do
  Open-Meteo, CORS i lokalne cache zachowają się jak w KWebBrew. `setInterval`
  działa tylko gdy strona jest aktywna; nie dowodzi odświeżania podczas
  uśpienia.
- **Wygaszacz:** konfiguracja ma `enablePreventScreenSaver`, domyślnie
  wyłączoną. PoC powinien pozostawić ją wyłączoną; utrzymanie ekranu aktywnego
  jest odrębnym, niezatwierdzonym celem.

Nie można obecnie zagwarantować bezpiecznego zamknięcia ani odzyskania UI na
KT4. Minimalny PoC musi przerwać działanie przy pierwszym przypadku, w którym
KUAL/stock UI nie wraca normalną, sprawdzoną ścieżką. Nie należy zakładać, że
sleep/wake lub wymuszony restart są akceptowalną procedurą recovery.

## Projekt minimalnego PoC — koncepcja, nie wykonano

PoC jest wart rozważenia dopiero po odczytowym potwierdzeniu zależności i
osobnej decyzji, czy akceptowalne są zmiany app registry/udev. Nie kopiować
pliku aplikacji pogodowej ani nie modyfikować produkcyjnego pakietu KWebBrew.

### Izolacja i konfiguracja

- Umieścić wrapper w osobnym katalogu KUAL, np.
  `extensions/WebLaunch-KWS-PoC/`, z osobnym `settings.js`.
- W kopii wrappera użyć odrębnego identyfikatora aplikacji i ścieżki katalogu;
  upstream `start.sh` ma na stałe wpisaną ścieżkę `WebLaunch`, a manifest,
  skrypt i JavaScript współdzielą identyfikator. Nie uruchamiać niezmienionego
  skryptu pod zmienioną nazwą katalogu.
- Ustawić `url` na lokalny entrypoint KWS, np.
  `file:///mnt/us/apps/pl.kindle.weather/index.html`. To hipoteza do testu,
  nie potwierdzona ścieżka działająca na KT4.
- Ustawić `hideStatusbar: true`, `landscape: false`,
  `enableWireless: false` (włączyć Wi-Fi standardowym UI przed testem, jeśli
  będzie potrzebne) i `enablePreventScreenSaver: false`.
- Nie zmieniać żadnego pliku w `apps/pl.kindle.weather/`, nie uruchamiać
  serwera LAN, nie zmieniać framebuffera ani ustawień zasilania.

### Etapy testu

1. **Bramka tylko odczytowa:** osobno potwierdzić na KT4 obecność plików
   Mesquite, `/usr/bin/mesquite`, Pillow/LIPC i wymaganych narzędzi. Nie
   uruchamiać WebLaunch. Brak lub błąd odczytu któregokolwiek krytycznego
   składnika oznacza wstrzymanie PoC.
2. **Fullscreen w orientacji bazowej:** wyłącznie po osobnej zgodzie na
   instalację izolowanego wrappera i wymagane przez niego zmiany systemowe,
   uruchomić KWS przez KUAL przy `landscape:false`. Sprawdzić, czy lokalny
   HTML wraz z plikami względnymi wczytał się, status bar zniknął i Open-Meteo
   działa. Nie zmieniać orientacji.
3. **Zamknięcie i recovery:** sprawdzić dostępny, jawny sposób wyjścia,
   wywołanie `showMe()`, powrót do KUAL/Home i możliwość ponownego uruchomienia.
   Jeżeli status bar lub standardowy UI nie wraca zwykłą akcją, przerwać
   testy; nie przechodzić do landscape.
4. **Landscape jako odrębny test:** dopiero po osobnej zgodzie na użycie API
   orientacji ustawić `landscape:true`. Sprawdzić cały obraz, brak clippingu
   i dotyk na znanym elemencie (np. przycisk odświeżenia). Żaden zapis do
   sysfs/framebuffera nie należy do tego PoC.
5. **Powrót:** zamknąć aplikację przez sprawdzoną ścieżkę, potwierdzić
   widoczny status bar i działający standardowy interfejs. Przywrócić
   poprzedni plik konfiguracyjny z przygotowanej kopii. Nie uruchamiać
   `uninstall.sh` bez osobnego audytu jego efektów.

### Kryteria akceptacji

- WebLaunch uruchamia tę samą, niezmienioną aplikację z lokalnego katalogu KWS;
  nie ma kopii jej HTML/CSS/JS.
- W fullscreen nie ma ramki przeglądarki ani status bara i żaden element
  dashboardu nie jest przycięty.
- Dotyk trafia w oczekiwane elementy; wynik w landscape ocenia się osobno
  względem wyniku fullscreen.
- KWS zachowuje wymagane HTTPS do Open-Meteo i lokalne ustawienia/cache
  w runtime Mesquite; nie zakłada się, że cache KWebBrew będzie współdzielony.
- `enablePreventScreenSaver` pozostaje wyłączone, a PoC nie uruchamia się
  automatycznie po restarcie.
- Istnieje sprawdzona, zwykła ścieżka zamknięcia i powrotu do stock UI.
  Brak takiej ścieżki oznacza **nieakceptację**, nie „częściowy sukces”.
- Nie zmieniono produkcyjnego KWebBrew, logiki KWS, framebuffer/sysfs ani
  systemowej orientacji bez odrębnej zgody.

## Porównanie alternatyw

- **Pozostać przy KWebBrew:** najniższe ryzyko i działające potwierdzone
  uruchamianie/pobieranie pogody na KT4. Nie rozwiązuje udokumentowanymi
  ustawieniami KWebBrew ukrycia browser chrome ani systemowego landscape.
  Zachować jako wariant rezerwowy.
- **WebLaunch/Mesquite:** najbardziej obiecujący sposób na ponowne użycie
  istniejącej strony i ograniczenie chrome; ma jawne haki dla status bara
  i orientacji. Wymaga niepotwierdzonego runtime KT4 i, przy standardowym
  świeżym uruchomieniu, modyfikuje systemowy app registry/udev. Kontynuować
  wyłącznie przez bramkę odczytową i decyzję o tych zmianach.
- **Natywne KUAL/`eips`:** ma dowód rysowania na tym KT4, ale wcześniejsze
  wyniki pokazują clipping i brak pełnego dashboardu HTML. To inna
  architektura, nie sposób uruchomienia istniejącej aplikacji bez zmian.
- **Inny Mesquite launcher:** w sprawdzonych źródłach i ukierunkowanym
  wyszukiwaniu repozytoriów nie znaleziono niezależnego przykładu
  fullscreen/landscape potwierdzonego na KT4. Nie traktować tego jako dowodu,
  że taki projekt nie istnieje. KOReader nie jest tu proponowany jako
  zamiennik aplikacji pogodowej.

## Rekomendacja i jeden następny krok

**INVESTIGATE FURTHER — nie instalować jeszcze.** WebLaunch odpowiada
architektonicznie na dwa problemy lepiej niż KWebBrew, ale najważniejsze
założenia (Mesquite na KT4, lokalny `file://`, Pillow, landscape, touch i
recovery) pozostają niezweryfikowane. Dodatkowo standardowy launcher
wprowadza zmiany w app registry i udev, więc jeśli te zmiany są
nieakceptowalne, należy przerwać ten kierunek.

**Jeden następny krok:** po odrębnej zgodzie wykonać wyłącznie odczytową
inwentaryzację na fizycznym KT4: sprawdzić obecność wymaganych ścieżek
Mesquite/Pillow i narzędzi wskazanych w tym raporcie. Nie uruchamiać
instalatora ani nie zmieniać urządzenia. Dopiero wynik i decyzja o
akceptowalności app registry/udev rozstrzygną, czy projektować PoC.

## Źródła

### Repozytorium KWS

- [`PROJECT-STATE.md`](../PROJECT-STATE.md) — model, firmware, dotychczasowe
  potwierdzenia KT4 i niezweryfikowane elementy.
- [`README.md`](README.md) — wdrożenie KWebBrew, ograniczenia i katalog
  aplikacji.
- [`manifest.json`](apps/pl.kindle.weather/manifest.json) oraz
  [`index.html`](apps/pl.kindle.weather/index.html) — lokalny entrypoint i
  względne zasoby.
- [`FULLSCREEN-LANDSCAPE-FEASIBILITY.md`](FULLSCREEN-LANDSCAPE-FEASIBILITY.md)
  — wcześniejsza analiza KWebBrew, orientacji, clippingu i testów na KT4.
- [`FULLSCREEN-INVESTIGATION-PLAN.md`](FULLSCREEN-INVESTIGATION-PLAN.md)
  — odczytowa inwentaryzacja i ograniczenia urządzenia.
- [`kws-native-preview/README.md`](kual-extensions/kws-native-preview/README.md)
  — wyniki natywnego rysowania i powrotu UI.

### WebLaunch upstream — przypięty commit

- [README](https://github.com/PaulFreund/WebLaunch/blob/4f6013b5bb7debf0dea7af38fb04c7f93a716dd2/Readme.md)
  — deklarowane modele, jailbreak/KUAL i Mesquite.
- [`settings.example.js`](https://github.com/PaulFreund/WebLaunch/blob/4f6013b5bb7debf0dea7af38fb04c7f93a716dd2/settings.example.js)
  — URL, status bar, Wi-Fi, wygaszacz i landscape.
- [`bin/index.html`](https://github.com/PaulFreund/WebLaunch/blob/4f6013b5bb7debf0dea7af38fb04c7f93a716dd2/bin/index.html)
  — systemowe biblioteki, content window, orientacja i cykl życia.
- [`bin/start.sh`](https://github.com/PaulFreund/WebLaunch/blob/4f6013b5bb7debf0dea7af38fb04c7f93a716dd2/bin/start.sh)
  — rejestr aplikacji oraz reguły/notifier udev.
- [`bin/config.xml`](https://github.com/PaulFreund/WebLaunch/blob/4f6013b5bb7debf0dea7af38fb04c7f93a716dd2/bin/config.xml)
  — uprawnienia Mesquite, sieć, gesty i komunikacja.
- [`bin/pillowHelper.js`](https://github.com/PaulFreund/WebLaunch/blob/4f6013b5bb7debf0dea7af38fb04c7f93a716dd2/bin/pillowHelper.js)
  — wywołania Pillow/nativeBridge i cykl callbacków.
- [Issue #12](https://github.com/PaulFreund/WebLaunch/issues/12) i
  [Issue #13](https://github.com/PaulFreund/WebLaunch/issues/13) — raporty
  problemów z uruchamianiem na innych modelach Kindle; nie są dowodem dla KT4.
- [Commit upstream](https://github.com/PaulFreund/WebLaunch/commit/4f6013b5bb7debf0dea7af38fb04c7f93a716dd2)
  — wersja źródeł wykorzystana w analizie (2019-10-03).
