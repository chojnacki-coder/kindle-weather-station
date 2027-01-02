# Kindle Weather Station - Rejestr stanu projektu

Data aktualizacji: 2027-01-01

## 1. Cel projektu

Uruchomić lokalną aplikację pogodową na Amazon Kindle Basic 10. generacji
(KT4) z firmware 5.16.2.1.1.

Założenia docelowe:

- aplikacja jest przechowywana i uruchamiana lokalnie na Kindle;
- implementacja wykorzystuje HTML, CSS i JavaScript;
- urządzenie pobiera dane bezpośrednio z Open-Meteo;
- bez komputera pełniącego rolę serwera;
- Wi-Fi jest potrzebne tylko do pobierania danych;
- konfiguracja i cache są lokalne;
- docelowy układ ma mieć orientację poziomą i dobry wygląd na ekranie E-Ink;
- wymagane są aktualna pogoda, 6 kolejnych godzin, 5 dni, European AQI,
  PM2.5, PM10, wschód i zachód słońca oraz odświeżanie co 30 minut;
- docelowo uruchomienie ma odbywać się przez KUAL.

Zastąpienie systemowego wygaszacza i działanie podczas uśpienia są osobnym,
późniejszym celem i nie są obecnie założeniem gwarantowanej funkcjonalności.

## 2. Model urządzenia i firmware

- Model: Kindle Basic 10. generacji, KT4
- Firmware: 5.16.2.1.1
- Platforma: Rex / Moonshine
- Framebuffer: 600 × 800, 8 bpp, sterownik `mxc_epdc_fb`
- Dostępne natywne narzędzia potwierdzono wcześniej: `eips`,
  `lipc-get-prop`, `lipc-set-prop`, `curl`, `wget`, `awk`, BusyBox
- `rtcwake` nie jest zainstalowane; FBInk działa z prywatnego binarium
  rozszerzenia KUAL, bez instalacji systemowej
- Rotacja framebuffera nie była zmieniana
- Użytkownik potwierdził zainstalowany jailbreak z pakietu
  `LanguageBreak-16.11.23` oraz KUAL i MKK/hotfix. Udostępniony README
  deklaruje obsługę firmware `5.16.2.1.1` lub niższego, co obejmuje wersję
  urządzenia. `16.11.23` jest nazwą folderu pakietu, nie potwierdzonym
  numerem wersji jailbreaka. Stan instalacji pochodzi z informacji
  użytkownika; wersji komponentów nie odczytano z Kindle'a.
- Jailbreak umożliwia badanie rozszerzeń KUAL i natywnych skryptów, ale nie
  oznacza zgody na dalsze instalacje ani zmiany systemowe. FBInk nie było
  obecne w wcześniejszym raporcie urządzenia. Dokumentacja upstream opisuje
  obsługę framebufferów Kindle oraz rysowanie/przeskalowanie obrazów, ale
  zasadniczo nie wykonuje rotacji programowej. Ostrzega też, że obracanie
  framebuffera spod działającego X na FW 5.x może zakłócić GUI.
- Dodatkowy precedens: [kindle4-weather-station](https://github.com/glmatt/kindle4-weather-station)
  używa FBInk do natywnego dashboardu 600 × 800 na Kindle 4 Non-Touch (D01100,
  FW 4.0.0–4.1.4), z buildem FBInk K3. To inny, znacznie starszy model i
  firmware; jego binarium, cron i ustawienia zasilania nie są potwierdzone dla
  KT4 i nie należy ich kopiować.
- Dokładniejszy dowód zgodności: [FBInk PR #93](https://github.com/NiLuJe/FBInk/pull/93)
  opisuje uruchomienie buildu glibc na Kindle Basic 3, 10. generacji (KT4):
  identyfikacja `Basic 3` / `Jaeger` / `Rex`, `lineLength=608`, `pixelFormat=Y8`.
  PR ostrzega, że wariant static armv7 musl miał błąd `--eval`; nie używać
  wariantu musl.
- Źródło FBInk v1.25.0 zawiera identyfikator KT4 `0x414`, a CLI obsługuje
  skalowanie obrazu przez `w`/`h`. Z oficjalnego pakietu Kindle użyto
  `PW2/bin/fbink`: ELF ARM EABI5 soft-float, `/lib/ld-linux.so.3`,
  `libc.so.6` i `libm.so.6` (wymagana wersja glibc od 2.4). To konkretne
  binarium uruchomiło się na KT4 i rozpoznało `deviceId=939 (0x3AB)`,
  `Basic 3` / `Jaeger` / `Rex`, widok 600 × 800, 8 bpp i `lineLength=608`.
  W logu widać udane rysowanie planszy 600 × 800 przez auto-fit (`-2x-2`).
  Użytkownik potwierdził, że obraz wyglądał idealnie i uznaje go za
  potwierdzenie landscape oraz efektywnego obrazu 800 × 600. Home wróciło po
  uśpieniu przyciskiem Power i ponownym wybudzeniu. Dla precyzji: log zapisuje
  wejściową planszę 600 × 800, logiczny widok 600 × 800 i `currentRota=3`.
  Użytkownik dodatkowo potwierdził prawidłowe działanie testu landscape
  800 × 600; dostępny log dotyczy planszy wejściowej 600 × 800 i nie wskazuje
  na osobne uruchomienie drugiej akcji.

## 3. Gałąź i commit bazowy rejestru

- Gałąź: `agents/git-sync-with-github-repo`
- Commit bazowy w chwili utworzenia rejestru: `fadbc28186f3`
- Worktree zawiera liczne wcześniejsze zmiany i pliki nieśledzone.
- Repozytorium nie jest w stanie czystego commita.

`PROJECT-STATE.md` nie jest commitem ani raportem o zmianach zrealizowanych po
audytach. Jest rejestrem, który ma ograniczyć powtarzanie tych samych analiz i
testów.

## 4. Źródło aplikacji KWebBrew

Katalog źródłowy pakietu przeznaczonego do uruchomienia przez KWebBrew:

- `kwebbrew-package/apps/pl.kindle.weather/`

Ten katalog zawiera manifest, `index.html`, lokalną konfigurację, CSS i
klasyczne skrypty JavaScript.

Główne źródła aplikacji pozostają także w katalogu głównym:

- `index.html`
- `css/style.css`
- `js/`
- `config.json`

Nie należy traktować `kindle-paperwhite-test-package/` jako głównego, aktywnie
utrzymywanego źródła wdrożenia.

## 5. Funkcje zaimplementowane

Potwierdzone z analizy kodu, bez deklarowania potwierdzenia działaniem na
Kindle:

- bieżące warunki pogodowe;
- prognoza godzinowa na 6 kolejnych godzin;
- prognoza dzienna na 5 dni;
- European AQI;
- PM2.5 i PM10 w kodzie danych;
- wschód i zachód słońca;
- geokodowanie i wybór lokalizacji;
- lokalny zapis lokalizacji i cache w `localStorage`;
- klasyczne skrypty JavaScript z `fetch` i fallbackiem XHR;
- parsowanie czasu i reguły czasu zimowego/letniego dla Warszawy;
- odświeżanie co 30 minut przez foregroundowy `setInterval`;
- przycisk ręcznego odświeżenia;
- rekomendacje ubioru, biegania i aktywności;
- monochromatyczny interfejs i osobna kopia CSS dla pakietu KWebBrew;
- pakiet statyczny z manifestem KWebBrew;
- rozszerzenia KUAL Screen Guard i Native Weather Probe;
- automatyczne odświeżanie w natywnym probe przez skrypty, nie JavaScript.

Nieuzyskane lub częściowo:

- PM2.5 i PM10 są pobierane, ale pola głównego ekranu znajdują się w ukrytym
  kontenerze;
- konfiguracja wymiarów 600 × 800 / 800 × 600 nie jest spójna;
- CSS nie zmienia systemowej orientacji ani systemowego fullscreen;
- trwałość `localStorage` na dokładnym KT4 nie została potwierdzona;
- działanie `fetch`, Promise i XHR w WebKit Kindle nie zostało potwierdzone
  dla tej wersji urządzenia;
- pełny ekran i landscape nie są potwierdzonymi funkcjami KWebBrew.
- Bieżący test fizyczny potwierdza, że dashboard KWebBrew nadal działa po
  wycofaniu Mesquite, ale pozostaje pionowy i nie wypełnia ekranu.

## 6. Funkcje potwierdzone na fizycznym Kindle

Potwierdzone przez użytkownika:

- aplikacja pogodowa została uruchomiona przez KWebBrew na fizycznym Kindle;
- pobieranie danych pogodowych działało;
- głównym nierozwiązanym problemem jest sposób wyświetlania dashboardu.

Potwierdzone wcześniejszymi wynikami urządzeniowymi opisanymi w repozytorium:

- KUAL Native Weather Probe pobiera dane Open-Meteo przez `curl`;
- probe rysuje tekstowe dane przez `eips`;
- w krótkim teście wykonano dwa udane cykle tekstowego odświeżania;
- stop próby przywracał `preventScreenSaver=0`;
- KUAL pozostaje widoczny;
- statyczny Native Preview potwierdził rysowanie obrazu, ale obraz był przycięty
  i nakładał się na interfejs; nie potwierdzono czystego fullscreen/landscape.

Niepotwierdzono:

- że JavaScript KWebBrew działał przez pełny, udokumentowany cykl 30 minut;
- trwałości cache i lokalizacji po restarcie;
- obsługi localStorage w originie KWebBrew;
- prawdziwego landscape framebuffera;
- czystego pełnego ekranu;
- pracy automatycznej podczas uśpienia;
- bezpiecznego powrotu natywnego renderowania do stockowego UI;
- działań użytkownika po wybudzeniu bez ponownego uruchomienia aplikacji.

## 7. Wyniki testów automatycznych

### Testy uruchomione 2027-01-01

- Desktopowy runner:
  `tests/test-runner.html`
- Wynik: **40/40 testów zaliczonych**
- Zakres: konfiguracja, współrzędne, geokodowanie, mapowanie pogodowe, AQI,
  błędy HTTP/sieci, timeouty, fallback XHR, cache, DST Warszawy,
  rekomendacje i obecność sekcji dashboardu.
- Ograniczenie: testy korzystają z mocków i przeglądarki desktopowej.
  Nie dowodzą działania WebKit Kindle, HTTPS/CORS, localStorage ani layoutu
  na urządzeniu.

- Test natywnego parsera:
  `tests/native-weather-probe-tests.sh`
- Wynik: zaliczony
- Zakres: parsowanie przykładowego CSV, długość linii i odrzucenie niepoprawnej
  odpowiedzi.
- Ograniczenie: test nie uruchamia parsera na fizycznym Kindle ani `eips`.

- Walidacja bezpieczeństwa Mesquite:
  `kwebbrew-package/kual-extensions/mesquite-display-test/tests/security-validation.sh`
- Wynik: zaliczony w środowisku hosta; symlinki nie były dostępne w tym
  środowisku i zostały pominięte przez test.
- Zakres: poprawny stan i backup, zmieniona ścieżka, zduplikowane pole,
  dowiązania symboliczne w środowisku je obsługującym oraz przerwanie odczytu
  rekordów po błędnym `integrity_check`.
- Ograniczenie: test używa atrap SQLite/stat i nie potwierdza rejestracji,
  renderowania ani wyjścia Mesquite na fizycznym KT4.

- Diagnostyczny start Mesquite:
  dodano wariant appmgrd oraz wariant bezpośredniego uruchomienia binarnego
  Mesquite z raportem w katalogu głównym pamięci USB.
- Status urządzenia: nie potwierdzono uruchomienia ani renderowania strony na
  fizycznym KT4; wcześniejsza próba nie zmieniła ekranu.
- Wynik kolejnego testu urządzeniowego:
  akcje **Register test application**, **Start display test** i
  **Write diagnostic report** zostały dostępne w menu KUAL, ale akcje
  rejestracji i startu nie tworzyły swoich plików ani nie zmieniały ekranu.
- Wynik diagnostycznego odczytu:
  Mesquite, lipc-set-prop, sqlite3 i wymagane pliki pakietu są dostępne;
  `/var/local/appreg.db` jest czytelny i zapisywalny;
  stan rejestracji i wpisy `com.kws.MesquiteDisplayTest` były całkowicie
  nieobecne.
- Wniosek: na KT4 nie potwierdzono wykonania handlerów shell KUAL dla tego
  PoC. Nie wdrażać kolejnych wariantów, dopóki znany jest powód, dla którego
  akcje KUAL nie tworzą markerów ani nie wprowadzają rejestracji.
- Szczegółowy wynik diagnostyczny 2027-01-01:
  trace z Kindle wskazał błąd składni w [common.sh](/d:/CodeRepo/kindle-weather-station/kwebbrew-package/kual-extensions/mesquite-display-test/bin/common.sh)
  w linii pętli bibliotek oraz błąd składni w [install.sh](/d:/CodeRepo/kindle-weather-station/kwebbrew-package/kual-extensions/mesquite-display-test/bin/install.sh)
  w bloku początkowego zapisu raportu. Nie potwierdzono działania kodu na
  Kindle, ale identyfikacja dotyczy bezpośrednio interpretacji skryptów.
- Korekta PoC:
  usunięto ryzykowną pętlę bibliotek z `common.sh`; kontrole zostały zapisane
  jako sześć jawnych testów `-r`.
  Początkowy blok grupujący w `install.sh` zastąpiono bezpośrednimi zapisami
  `printf` i `date`.
- Druga korekta PoC po trace urządzenia:
  interpretacja `/bin/sh` Kindle zgłaszała błąd dla `case "$... " in`
  w `common.sh` i `install.sh`, nawet gdy konstrukcja była zgodna z POSIX.
  Wszystkie krytyczne gałęzie statusów i typów backupu zastąpiono
  warunkami `if`/`elif`.
  Pętle diagnostyczne i kontrola listy bibliotek również zastąpiono
  funkcjami i bezpośrednimi wywołaniami.
- Użytkownik załączył `kws-mesquite-register-debug.txt`,
  `kws-mesquite-diagnostic.txt` oraz trace z wcześniejszego uruchomienia.
  Wyniki potwierdzają integralną bazę (`integrity_check: ok`), brak stanu i
  rekordów rejestracji, dostępność wymaganych binariów/bibliotek oraz błędy
  parsowania `case` w wersjach plików znajdujących się wtedy na Kindle.
  Te załączniki nie są wynikiem ponownego testu po ostatniej poprawce.
- Nowszy trace z Kindle potwierdził błędy parsera także po uproszczeniu
  konstrukcji shell. Przyczyną były zakończenia linii CRLF w
  `common.sh`, `install.sh`, `start.sh` i `uninstall.sh`.
  Wszystkie skrypty `.sh` rozszerzenia zostały znormalizowane do LF.
  To nadal wymaga ponownego sprawdzenia na urządzeniu; `bash -n` i testy
  hostowe nie potwierdzają parsera Kindle.
- Po normalizacji shell scripts do LF diagnostyka fizycznego KT4 potwierdziła
  `common.sh syntax status: 0` i `install.sh syntax status: 0`.
- Pierwsza próba rejestracji zatrzymała się przed backupem: `/var/local`
  należało do `framework:javausers` i wcześniejsza walidacja je odrzucała.
  Próba katalogu w `/` również została odrzucona, bo root filesystem jest RO.
- Read-only inwentaryzacja potwierdziła `/var/local` jako RW ext3,
  `framework:javausers` (UID 9000/GID 150), `drwxrwsr-x`;
  `appreg.db` ma `9000:150 -rw-rw-r--`. Grupa `javausers` ma zapis do
  katalogu nadrzędnego i bazy. Kod akceptuje wyłącznie te dokładne metadane,
  tworzy stan root-owned 0700 i kopie 0600. To nie izoluje przed grupą
  `javausers`, której system już daje zapis do `appreg.db`.
- Test hostowy potwierdził akceptację dokładnego układu KT4 i odrzucenie
  zmienionych metadanych. Read-only test na urządzeniu potwierdził allowlistę.
- Rejestracja Mesquite na fizycznym KT4 zakończyła się powodzeniem:
  kopia `appreg.db` w
  `/var/local/mesquite-display-test-state/appreg-install-20270101-190934-15558.db`
  przeszła integrity check, zarejestrowano dokładnie jeden handler i dwie
  właściwości, a stan `installed` zapisano jako root-owned 0600.
  Kopia sprzed instalacji nie zawierała wpisu testowego.
- Poprawne uruchomienie Mesquite, renderowanie strony i wyjście do KUAL nie są
  potwierdzone. Wyniki hostowe nie dowodzą tych zachowań na KT4.
- Pierwszy test **Start display test (appmgrd)** na KT4 zwrócił ekran
  `Application Error`, po czym użytkownik wrócił do KUAL. `lipc-set-prop`
  zakończył się statusem 0, co potwierdza tylko przyjęcie żądania przez
  appmgrd; nie potwierdza uruchomienia Mesquite. Przygotowano nową, wyłącznie
  read-only akcję KUAL do zebrania logów i manifestu. Nie uruchamiać ponownie
  Mesquite ani wariantu direct przed analizą tych danych.
- Pierwszy raport logów ograniczał skanowanie do ostatnich 250 linii, więc
  mógł nie obejmować czasu startu. Skrypt poprawiono, aby przeszukiwał całe
  dostępne logi pod kątem ID aplikacji, Mesquite, wyjątków i błędów; raport
  zawiera też `Xorg.0.log`. Przyczyna `Application Error` pozostaje ustalona
  jako nieznana.
- Pełny raport read-only nie zawierał logów z ID `com.kws.MesquiteDisplayTest`;
  wyjątki `ChromeBarController`/KWIS i proces Mesquite dla `com.lab126.stored`
  nie wskazują jednoznacznie na KWS. Konfigurację PoC rozszerzono o Mesquite
  `debug=yes` i messaging dla własnego ID oraz Pillow, zgodnie ze wzorcem
  upstream WebLaunch. To hipoteza diagnostyczna, nie potwierdzony fix;
  ponowny start nie został wykonany.
- Dostarczony pełny raport `kws-mesquite-error-diagnostics.txt` nie zawierał
  linii logów z ID aplikacji ani błędów Xorg; znalezione wyjątki systemowe
  nie wskazywały przyczyny KWS. W tamtym raporcie config nadal był starą
  wersją bez `debug=yes` i własnego ID w messaging.
- Kolejny test KT4 (raport z 2027-01-01 19:25 UTC) zawiera już poprawioną
  konfigurację z `debug=yes` i messaging dla własnego ID oraz Pillow.
  appmgrd znalazł zarejestrowany handler, Mesquite wystartował i obsłużył
  `load`, ale przejście `go` zakończyło się błędem:
  `Content uri did not resolve to a valid local path`. appmgrd zgłosił
  `appFailedInGo`, zakończył proces i wrócił do poprzedniego launchera.
  To wskazuje na rozwiązanie lokalnej zawartości (w configu
  `<content src="index.html"/>`), a nie na brak rejestracji. Read-only
  diagnostyka potwierdziła, że config i strona są czytelne dla KUAL jako root;
  nie potwierdza to dostępu użytkownika `framework` (UID 9000), pod którym
  Mesquite próbuje uruchomić stronę. Zapytania diagnostyczne do `appreg.db`
  zwróciły `database is locked`; raport nie dokonywał zmian. Zaktualizowano
  **Write diagnostic report**, aby zebrał metadane katalogów ścieżki
  `/mnt/us/.../app/bin` i plików. Najnowszy raport pokazuje wszystkie katalogi
  i oba pliki jako root-owned z trybem `777`, a także dokładnie jeden handler
  i dwie properties; wcześniejszy lock bazy był przejściowy. `config.xml`
  przetestowano na urządzeniu z absolutnym URI
  `file:///mnt/us/extensions/mesquite-display-test/app/bin/index.html`.
  Rezultat pozostał identyczny: `Content uri did not resolve to a valid local
  path`, następnie `appFailedInGo`; appmgrd wrócił do KUAL. Lokalny config
  przywrócono do względnego `index.html`, zgodnego ze wzorcem upstream
  WebLaunch. Obydwie postacie URI zawiodły na KT4; nie uruchamiać wariantu
  direct, bo jego bezpieczne zamknięcie nie jest potwierdzone.
- Przygotowano nową, odrębną stronę
  `kwebbrew-package/apps/pl.kindle.weather/mesquite-probe.html` do testu
  rozwiązywania content URI z katalogu, z którego działa KWebBrew. Nie zmienia
  ona istniejącego dashboardu ani manifestu i ma przycisk wyjścia do KUAL
  przez Pillow/appmgrd; działanie wyjścia nadal nie jest potwierdzone.
  Świeży raport potwierdza, że konfiguracja z URI
  `file:///mnt/us/apps/pl.kindle.weather/mesquite-probe.html` została
  wdrożona, a próba ponownie zakończyła się błędem
  `Content uri did not resolve to a valid local path`. Kolejny read-only
  raport potwierdził obecność i odczyt `mesquite-probe.html`; plik oraz
  katalogi `/mnt/us/apps/pl.kindle.weather` mają tryb `777`. Rejestracja
  nadal ma dokładnie jeden handler i dwie properties. Brak pliku i zwykłe
  uprawnienia ścieżki są wykluczone; przyczyna pozostaje w rozwiązywaniu
  lokalnego content URI Mesquite na KT4. Nie powtarzać startów ani nie
  uruchamiać wariantu direct bez nowej, uzasadnionej hipotezy.
- Ograniczenie: desktopowy parser składni i testy bezpieczeństwa nie dowodzą
  działania Mesquite ani powrotu do KUAL na urządzeniu.
- Potwierdzenie wycofania Mesquite na fizycznym KT4:
  dostarczony raport `kws-mesquite-register-debug.txt` pokazuje
  `status=uninstalled`, `integrity_check: ok`, `handlerId count: 0` i
  `property count: 0`. Kopia bazy sprzed wycofania istnieje w
  `/var/local/mesquite-display-test-state/appreg-install-20270101-190934-15558.db`,
  a kopia utworzona przy wycofaniu w
  `/var/local/mesquite-display-test-state/appreg-uninstall-20270101-194918-22370.db`.
  Nie usuwać kopii ani katalogu stanu na tym etapie.
- Po wycofaniu Mesquite użytkownik ponownie uruchomił dashboard KWebBrew:
  aplikacja nadal działa, ale widok pozostaje pionowy i bez pełnego ekranu.
- KUAL nie jest hostem HTML ani przeglądarką; jego menu uruchamia akcje i
  skrypty. Nie można osadzić dashboardu w `iframe` wewnątrz KUAL. `iframe`
  w stronie KWebBrew nie usunąłby interfejsu przeglądarki ani nie zmienił
  orientacji.

Poprzednie historyczne `40/40` nie należy traktować jako oddzielnego wyniku
urządzeniowego ani ponownie deklarować przed ponownym uruchomieniem runnera.

## 8. Znane problemy

- KWebBrew nie zapewnia potwierdzonych trybów pełnoekranowego i poziomego.
- CSS-owe obracanie treści nie jest systemową rotacją.
- Rozmiary 600 × 800 i 800 × 600 są rozbieżne między konfiguracjami.
- PM2.5 i PM10 nie są widoczne na głównym ekranie.
- `testDashboardMarkup` sprawdza obecność identyfikatorów, a nie rzeczywistą
  widoczność i layout.
- Native Preview może nakładać się na interfejs i przycinać obraz.
- Native Weather Probe pozostaje nad KUAL i nie jest kompletnym dashboardem.
- Brak potwierdzonego modelu działania aplikacji podczas sleep.
- Powrót natywnego obrazu do systemowego UI nie jest potwierdzony jako
  bezpieczny i przewidywalny.
- Istnieją duplikaty i rozbieżne kopie aplikacji:
  root, pakiet KWebBrew i `kindle-paperwhite-test-package/`.

## 9. Ograniczenia techniczne

- Bez serwera stale działającego po stronie komputera.
- Open-Meteo jest jedyną docelową usługą danych.
- KWebBrew nie udokumentowuje API pełnego ekranu ani orientacji.
- Stary WebKit może nie obsługiwać wszystkich API desktopowych.
- `localStorage` może być niedostępne lub nietrwałe dla originu/launchera.
- `setInterval` nie jest mechanizmem pracy podczas uśpienia.
- Natywne rysowanie przez `eips` nie zapewnia HTML/CSS ani interaktywnych
  elementów.
- `eips` ma ograniczenia czcionki i rysowania.
- Landscape wymaga osobnego potwierdzenia rotacji, klipu i dotyku.
- Framebuffer wymaga ostrożnego testu i procedury przywracania stanu.
- Wyniki modeli PW3, PW7, innych KT lub wcześniejszych KUAL nie dowodzą
  zgodności z tym KT4 i firmware.

## 10. Podjęte decyzje architektoniczne

- Zachować KWebBrew jako działający wariant rezerwowy i źródło obecnego
  dashboardu.
- Nie wdrażać obecnie custom screensavera pogodowego.
- Nie wykonywać ponownie jailbreaka ani nie instalować/aktualizować MKK lub
  hotfixów przez agenta bez odrębnej zgody; użytkownik zgłosił, że te składniki
  są już zainstalowane.
- Nie zatrzymywać Frameworka ani nie zmieniać sysfs jako części bieżącej pracy.
- Nie uruchamiać ponownie opartych na KWebBrew testów pobierania danych i
  HTTPS, jeśli ich wynik został już potwierdzony na urządzeniu.
- Głównym nierozwiązanym problemem nie jest pobieranie danych, lecz sposób
  wyświetlania dashboardu.
- Jako kolejny kierunek rozważyć osobny natywny dashboard KUAL/eips tylko po
  minimalnym, kontrolowanym PoC wyświetlania.
- Nie uznawać pokrycia 800 × 600 w CSS ani wyniku desktopowego za potwierdzony
  fullscreen.
- Nie uznawać utrzymywania ekranu awake za działanie aplikacji podczas sleep.
- Nie rozwijać wariantu „KUAL jako iframe host”: KUAL nie renderuje HTML.

## 11. Historia wykonanych prac

1. Zbudowano webowy dashboard KWS i moduły pogodowe/AQI/cache/geokodowania.
2. Dodano KWebBrew jako lokalny launcher statycznych plików.
3. Dodano pakiet `kwebbrew-package/apps/pl.kindle.weather/`.
4. Przygotowano i uruchomiono testy desktopowe oraz runner mocków.
5. Zrealizowano audyt repozytorium i utworzono `AUDIT_REPORT.md`.
6. Dodano ekran „Dzisiaj” z rekomendacjami i układem E-Ink.
7. Potwierdzono uruchomienie aplikacji i pobieranie danych przez KWebBrew na
   fizycznym Kindle.
8. Potwierdzono, że dotychczasowy KWebBrew nie zapewnia właściwego landscape
   ani pełnego ekranu.
9. Wystawiono rozszerzenia KUAL: Device Inventory, Screen Guard, Native Preview
   i Native Weather Probe.
10. Potwierdzono tekstowe pobieranie i rysowanie przez probe oraz odwracalny
    Screen Guard w krótkiej próbie.
11. Potwierdzono problemy Native Preview: przycięcie i nakładanie się na
    interfejs.
12. Przygotowano analizę wykonalności screensavera i odłożono ją bez wdrażania.
13. Uznano, że główny brak to finalny tryb wyświetlania, nie pobieranie danych.

## 12. Lista zadań odłożonych

- Potwierdzenie odczytem urządzenia dokładnych wersji LanguageBreak, MKK i
  hotfixa (użytkownik zgłosił, że są zainstalowane).
- Instalacja custom screensavera pogodowego.
- Zmiana systemowego wygaszacza jako część bieżącego etapu.
- Zmiana `fb0/rotate` lub innych ustawień framebuffera.
- Zatrzymywanie Frameworka.
- Zapis do `/sys/power/state` i ścieżek RTC.
- Instalacja hard-float binariów przeznaczonych dla nowszego firmware.
- Dodawanie serwera LAN albo backendu obsługującego dane.
- Uruchamianie ponownego pełnego audytu kodu.
- Ponowne uruchamianie podstawowego testu pobierania danych KWebBrew.
- Implementacja pełnego dashboardu natywnego przed potwierdzeniem bezpiecznego
  trybu wyświetlania.

## 13. Jeden rekomendowany następny krok

Mesquite został wycofany, a czysta rejestracja i dalsze działanie KWebBrew są
potwierdzone. Użytkownik sprawdził i nie znalazł w Kindle ani przeglądarce
opcji fullscreen lub orientacji poziomej. Nie powtarzać kalibracji `eips`:
obrazy 600 × 800 i 800 × 600 były przycięte. Nie testować jeszcze rotacji
framebuffera ani screensavera.

Osobne rozszerzenie KUAL
`kwebbrew-package/kual-extensions/kws-fbink-preview/` zostało uruchomione na
fizycznym KT4. Raport z 2027-01-01 potwierdził poprawną identyfikację urządzenia
i narysowanie planszy 600 × 800 przez auto-fit. Użytkownik potwierdził
pełną/czytelną planszę, uznaje wynik za potwierdzenie landscape i efektywnego
800 × 600 oraz potwierdził powrót do Home po Power sleep/wake. To pierwszy
potwierdzony natywny renderer planszy kalibracyjnej na fizycznym KT4; nie
potwierdza jeszcze pełnoekranowego widoku pogody. Log technicznie zapisuje
raster wejściowy i logiczny viewport 600 × 800 przy `currentRota=3`.
Użytkownik potwierdził również prawidłowe działanie testu landscape 800 × 600;
nie ma potrzeby ponawiać kalibracji.

Przygotowano w KWS FBInk Preview akcję **Show latest weather sample**. Odczytuje
ona raport trzywierszowy `/mnt/us/kws-native-weather-probe.txt` z istniejącego
KWS Native Weather Probe i rysuje go przez FBInk po sprawdzeniu identyfikacji
urządzenia. To ręczny snapshot bez nowego żądania sieciowego i bez
automatycznego odświeżania. Wymaga wcześniejszego uruchomienia **Fetch and show
weather sample**. Lokalizacja pochodzi z `kws-native-weather-probe/weather.conf`
i nie jest automatycznie współdzielona z konfiguracją/cache KWebBrew.

Pierwszy test snapshotu pogodowego na KT4 pokazał tylko ostatni wiersz prognozy,
a na zdjęciu był widoczny pasek statusu Kindle. Użytkownik potwierdził powrót
do Home po Power. Przyczyną brakujących wierszy było użycie `--clear` z wieloma
argumentami tekstowymi: FBInk czyści ekran przed każdym z nich. Poprawka w
wersji 0.3 przekazuje jeden tekst wielowierszowy. Test hostowy z atrapą FBInk
sprawdza jeden argument z czterema wierszami oraz odrzucanie niepoprawnego
raportu.

Ponowny test na fizycznym KT4: na pierwszym zdjęciu Native Weather Probe
wyświetla próbkę na tle KUAL, a na drugim FBInk pokazuje nagłówek i wszystkie
trzy wiersze z tymi samymi danymi. Na drugim zdjęciu nie widać paska ani
elementów KUAL. Wiersze są ciasno rozmieszczone, a tekst jest czytelny przy
pionowo trzymanym urządzeniu; osobnego układu tekstu dashboardu w landscape
zdjęcie nie potwierdza. Ponowny powrót do Home nie został zgłoszony; działał w
poprzednich testach po Power. Nie testowano automatycznego odświeżania.

Makieta 0.4 na fizycznym KT4 była przycięta z prawej strony (błąd generowania
obrazu), a pasek Kindle (zegar, Wi-Fi) przebijał się przez grafikę. Statyczną
makietę usunięto.

Wersja 0.5 ma akcje **Start/Stop live weather test**: renderer `awk` tworzy na
urządzeniu obrócony obraz PGM (ikony, wykres 12 h, 3 dni), a pętla odświeża dane
z Open-Meteo co 30 s, maksymalnie 20 razy. Za zgodą użytkownika na czas testu
wyłączany jest `pillow`, wstrzymywany `awesome` i ustawiany
`preventScreenSaver=1`; wszystko jest przywracane po Power, Stop lub limicie.
Framework nie jest zatrzymywany. Przeszły testy hostowe.

Potwierdzone na fizycznym KT4 (zdjęcie i zgłoszenie użytkownika): pełny obraz
landscape bez przycięcia, brak zegara i Wi-Fi na zdjęciu, odświeżanie działa.
Power przywraca Home, ale dopiero po około 30-60 s (zgłoszenie użytkownika).
Dodano wyjście dotykiem/przyciskiem z pasywnym odczytem `/dev/input`; na Kindle
jeszcze niesprawdzone. Samoczynne zakończenie po 20 cyklach nie zostało
zgłoszone.

Wersja 0.6 zawiera zaakceptowany przez użytkownika finalny układ: teraz, jakość
powietrza, „Co założyć?”, „Bieganie” (reguły z `recommendations.js`), 6 godzin i
5 dni, płaskie szare ikony (wariant B), Noto Sans z polskimi znakami
(`bin/font.dat`, generator `kwebbrew-package/tools/fbink-font/`), bateria.
Odświeżanie co 10 minut bez limitu cykli; wyjście dotykiem, Power lub Stop.
Przeszły testy hostowe; **na Kindle jeszcze niesprawdzona**. Następny krok:
skopiować rozszerzenie i sprawdzić obraz, czas rysowania w logu, odczyt baterii
i wyjście dotykiem.

Następny krok: finalna wizualizacja dashboardu. Zachować KWebBrew.
