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
- FBInk i `rtcwake` nie są zainstalowane
- Rotacja framebuffera nie była zmieniana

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
- Nie wykonywać jailbreaka ani nie instalować MKK.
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

- Jailbreak Kindle.
- Instalacja lub portowanie MKK.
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

Nie zaczynać od kolejnego audytu ani od implementacji aplikacji. Wykonać jeden
minimalny, kontrolowany PoC natywnego ekranu przez istniejący KUAL/eips:

1. narysować prosty, testowy dashboard bez pogody lub z jednym wierszem danych;
2. nie zmieniać rotacji, frameworka ani sysfs;
3. sprawdzić, czy obraz mieści się bez przycinania i czy da się łatwo wrócić do
   interfejsu;
4. dopiero po tym rozważać test orientacji poziomej i rozbudowę wizualizacji.

Jeżeli ten PoC nie da czystego ekranu i przewidywalnego wyjścia, nie kontynuować
kolejnych wariantów screensavera ani natywnego renderera aż do uzyskania nowego
wyniku technicznego na KT4.
