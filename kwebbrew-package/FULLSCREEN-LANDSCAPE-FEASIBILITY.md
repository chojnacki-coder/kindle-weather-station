# Kindle Weather Station — wykonalność fullscreen i landscape

Data analizy: 2027-01-01
Urządzenie docelowe: Kindle Basic 10. generacji (KT4), firmware 5.16.2.1.1

## Zakres i sposób oceny

Analiza rozdziela dwa niezależne cele:

- **fullscreen** — usunięcie interfejsu przeglądarki i wykorzystanie widocznego
  obszaru ekranu;
- **landscape** — ułożenie obrazu w poziomie oraz prawidłowe mapowanie dotyku.

Nie uruchamiano poleceń na Kindle'u, nie zmieniano systemu ani plików
produkcyjnych i nie powtarzano testów pogodowych. Wnioski o fizycznym KT4
pochodzą z potwierdzeń użytkownika i zapisanych wcześniej wyników w repozytorium.
Użytkownik potwierdził, że aplikacja uruchamia się przez KWebBrew, pobiera
pogodę i renderuje dwukolumnowy dashboard; nierozwiązane pozostają orientacja
ekranu i widoczny interfejs przeglądarki.
Dokumentacja KWebBrew i jego kod źródłowy zostały sprawdzone pod przypiętą
wersją v1.2.1. Brak dokumentacji nie jest dowodem, że ukryta funkcja systemowa
nie istnieje; oznacza, że nie ma podstaw, by na niej oprzeć wdrożenie.

## A. Ocena fullscreen

### Czy jest możliwe?

**Przez samą konfigurację aplikacji KWebBrew — nie znaleziono udokumentowanego
mechanizmu.** Manifest aplikacji zawiera m.in. `id`, `icon` i `entrypoint`;
nie zawiera ustawienia fullscreen, kiosk ani ukrywania pasków. Kod launchera
tworzy zwykły odnośnik `file:///mnt/us/apps/<id>/<entrypoint>`. Launcher nie
tworzy dla aplikacji osobnego natywnego okna ani nie przekazuje jej parametrów
okna przeglądarki.

**Poza przeglądarką — rysowanie bezpośrednio przez natywny renderer jest
technicznie możliwe, ale pełne i niezawodne wykorzystanie ekranu nie jest
potwierdzone.** Na tym KT4 KUAL został zamknięty, a `eips` narysował testowy
obraz. To omija webową stronę i jej paski, ale wcześniejsze obrazy były
przycięte. Samo powodzenie komendy rysowania nie dowodzi, że wszystkie piksele
są poprawnie wykorzystane.

### Mechanizmy i ograniczenia

- `100vh`, viewport meta tagi i CSS mogą dopasować stronę do **viewportu
  przeglądarki**, nie ukrywają interfejsu Kindle/Browser.
- W przejrzanym manifeście KWebBrew, jego launcherze i SDK nie znaleziono
  parametru fullscreen/kiosk ani API do ukrywania browser chrome.
- Standardowe API przeglądarkowe, takie jak Fullscreen API, nie są dowodem
  obsługi przez WebKit w KT4/5.16.2.1.1. KWebBrew nie wywołuje takiego API
  i nie dokumentuje, że browser zezwala aplikacjom na przejęcie ekranu.
- Natywne rysowanie przez `eips` może ominąć przeglądarkę, lecz wcześniejszy
  test KT4 wykazał clipping dla rasterów 600 × 800 i 800 × 600. Powrót do
  interfejsu po ostatnim teście uzyskano dotknięciem ekranu; krótki
  sleep/wake sam nie odtworzył Home.

**Ocena:** fullscreen jako wyjście bez browser chrome jest osiągalny
prototypowo przez natywne rysowanie; fullscreen gotowego, poprawnie
odwzorowanego dashboardu pozostaje **niepotwierdzony**. Konfiguracja KWebBrew
nie ma udokumentowanego sposobu, by go zapewnić.

## B. Ocena landscape

### Czy jest możliwe?

**W zasadzie tak, ale nie przez pole `orientation` manifestu KWebBrew ani
przez samo CSS.** Istnieją dwie różne techniki:

1. **Landscape systemowe/framebufferowe:** system lub sterownik zmienia
   orientację ekranu i odpowiednio mapuje wejście dotykowe. Wymaga
   potwierdzonego mechanizmu Kindle OS/sterownika dla dokładnego KT4.
   Zapisów do framebuffer/sysfs nie wykonywano; nie ma dowodu, że bezpieczna
   zmiana jest dostępna na tej kombinacji modelu i firmware.
2. **Obrócona treść/raster:** aplikacja obraca zawartość w CSS albo renderer
   rysuje przygotowany raster, a użytkownik fizycznie obraca Kindle.
   To nie zmienia systemowej orientacji ani rozmiaru viewportu. Może być
   przycięte; dotyk w starej przeglądarce trzeba sprawdzić osobno. Statyczny
   obraz nie potrzebuje mapowania dotyku, ale interaktywny dashboard już tak.

### Dotyk i clipping

CSS `transform: rotate()` przekształca pozycję treści, nie obraca systemowego
framebuffera. To, czy historyczny WebKit prawidłowo przeliczy współrzędne
dotyku na obracane elementy i jak Kindle rozdziela dotyk względem urządzenia,
nie jest potwierdzone dla KT4/5.16.2.1.1. Widoczny obraz może wyglądać poziomo,
podczas gdy system i obszar interakcji pozostają pionowe lub przesunięte.

W odczytowym raporcie KT4 framebuffer ma rozmiar 600 × 800, 8 bpp i wartość
`rotate=3`. Odczyt tej wartości nie dowodzi, jaki tryb oznacza dla dashboardu
ani czy można ją zmienić bezpiecznie. Wcześniejsze obrazy testowe rysowane
przez `eips` były częściowo ucięte; test nie potwierdził landscape ani
mapowania interaktywnego dotyku.

**Ocena:** systemowe landscape jest **technicznie prawdopodobne, ale
niepotwierdzone**. Prawidłowe mapowanie dotyku na dokładnym urządzeniu jest
**niepotwierdzone**. Nie należy traktować fizycznego obrócenia urządzenia lub
CSS-owej transformacji jako dowodu systemowego landscape.

## C. Macierz wariantów

Poziomy pewności opisują pewność oceny na podstawie dostępnych źródeł, nie
gwarancję działania.

| Wariant | Wykonalność fullscreen / landscape | Pewność | Wymagane zmiany | Ryzyko | Źródło potwierdzające |
|---|---|---|---|---|---|
| **1. Konfiguracja KWebBrew** | **Fullscreen: brak udokumentowanej opcji. Landscape: brak opcji orientacji w manifeście.** | **Wysoka** co do braku takich pól w sprawdzonym schemacie i kodzie launchera; nie jest to dowód, że Kindle OS nie ma własnej opcji. | Brak znanej konfiguracji do dodania. Nie dopisywać wymyślonych pól do manifestu. | Niskie ryzyko zmiany, ale próby nieznanych pól nie mają podstaw i nie rozwiązują warstwy systemowej. | Manifest KWS i Sudoku; `kwebbrew/main.js` budujący odnośnik do lokalnego entrypointu; KWebBrew README. |
| **2. Możliwości WebKit** | API mogłyby zależeć od silnika i uprawnień przeglądarki, ale obsługa fullscreen/orientation lock w tej wersji nie jest wykazana. | **Niska** dla KT4/FW 5.16.2.1.1. README KWebBrew podaje ostatni test na 5.15.1.1; dokładnej wersji WebKit nie ustalono. | Potrzebny byłby test rzeczywistej przeglądarki, jeśli odkryje się właściwe UI/API. Nie wprowadzono API. | API może nie istnieć, być zablokowane lub wymagać warunków, których WebView Kindle nie spełnia. | KWebBrew README i launcher; nie znaleziono źródła potwierdzającego te API na dokładnym KT4. |
| **3. CSS i JavaScript** | Mogą zmienić layout wewnątrz viewportu i obrócić treść. Nie ukrywają natywnie pasków ani nie zmieniają framebuffera. | **Wysoka** dla granicy CSS vs system; **niska** dla dotyku po rotacji w starym WebKit. | Zmiany tylko w dashboardzie zmieniają układ; do faktycznego systemowego landscape potrzebny byłby osobny mechanizm OS/sterownika. | Clipping, błędna skala i nieprawidłowe współrzędne dotyku. | `KINDLE-UI-IMPROVEMENTS.md`; testy wcześniejszych viewportów opisane w dokumentacji; standardowy podział viewport/transformacji, nie wynik KT4. |
| **4. Udokumentowane mechanizmy Kindle OS** | W przejrzanych źródłach brak potwierdzonego, wspieranego ustawienia Browser fullscreen lub orientacji dla KT4/FW 5.16.2.1.1. Odczyt `rotate=3` nie dowodzi bezpiecznej zmiany. | **Niska** dla twierdzeń o dostępności; **wysoka**, że brak potwierdzenia w zebranym materiale. | Natywna opcja UI, jeśli istnieje; w przeciwnym razie potencjalnie zmiana ustawień systemowych/framebuffera, której nie planowano ani nie testowano. | Możliwość utraty obrazu, clipping, błędne wejście dotykowe i utrudniony powrót do Home. | `FULLSCREEN-INVESTIGATION-PLAN.md` zawierający odczyt urządzenia i plan rozróżnienia viewportu od chrome; analizowane źródła repozytorium nie podają wspieranej metody dla tej konfiguracji. |
| **5. Natywne rozwiązanie KUAL** | `eips` potrafi narysować obraz po zamknięciu KUAL, więc może ominąć browser chrome. Poprawne pełne pokrycie i landscape nie są potwierdzone. | **Średnia** dla samego natywnego rysowania na tym KT4; **niska** dla pełnego ekranu, rotacji i interakcji. | Rozwój natywnego renderera. Prawdziwe landscape mogłoby wymagać kontrolowanej zmiany orientacji framebuffer/systemu; wymaga osobnej analizy i zgody. | Istniejący test wykazał clipping; brak aplikacyjnego touch mapping po wyjściu KUAL; procedura powrotu nie jest w pełni niezawodna. | `kws-native-preview/README.md` (wyniki 600 × 800 i 800 × 600 na KT4); `FULLSCREEN-INVESTIGATION-PLAN.md`; `SCREENSAVER-FEASIBILITY.md`. |

### Co dokładnie potwierdzono na KT4

- Użytkownik potwierdził działanie aplikacji KWebBrew i pobieranie pogody.
- Dokumentacja wyników Native Preview opisuje zamknięcie KUAL i udane wywołanie
  `eips`, ale widoczne obrazy miały uciętą geometrię. Nie uznano żadnego
  rozmiaru rastra za poprawne mapowanie pełnego ekranu.
- Touch po natywnym obrazie przywrócił elementy interfejsu Kindle; nie jest to
  dowód, że dotyk dashboardu był mapowany do jego zawartości.
- Brak potwierdzenia, że WebKit KT4 obsługuje Fullscreen API,
  Screen Orientation API lub orient lock.
- Brak potwierdzonego, wspieranego ustawienia Kindle OS do uzyskania
  fullscreen/landscape w tej kombinacji modelu i firmware.

## D. Rekomendacja

**Najbardziej obiecujący wariant bez ingerencji w system to natywna opcja
przeglądarki/Kindle UI, jeśli taka istnieje na dokładnym KT4.** Nie została
jeszcze potwierdzona; dlatego rekomendowanym następnym krokiem jest wyłącznie
sprawdzenie jej obecności.

Uzasadnienie:

- jawna opcja systemowa mogłaby potencjalnie ukryć browser chrome lub zmienić
  orientację bez własnego procesu przejmującego framebuffer;
- obecny KWebBrew nie ma takich opcji, a wcześniejszy natywny test `eips`
  pokazał przycinanie i niepotwierdzony powrót do Home;
- sprawdzenie menu nie wymaga jailbreaka, instalacji, zapisu do sysfs ani
  ingerencji w działające pobieranie pogody.

Jeśli systemowy interfejs nie oferuje tych funkcji, w dostępnych dowodach
**nie ma obecnie potwierdzonego, bezpiecznego rozwiązania** dla obu wymagań.
Natywny renderer KUAL pozostaje jedynym wiarygodnym kierunkiem technicznym do
dalszego badania, ponieważ omija przeglądarkę, lecz nie należy go wdrażać jako
dashboardu przed rozwiązaniem clippingu, orientacji i odzyskiwania UI.
Nie rekomenduję kolejnych eksperymentów przez dopisywanie parametrów
KWebBrew, CSS rotation, zatrzymywanie Frameworka ani zmianę framebuffera.

## E. Minimalny, bezpieczny plan testu na Kindle

**Jeden cel:** sprawdzić, czy stockowy interfejs Kindle/Experimental Browser
na KT4 oferuje natywną, odwracalną opcję ukrycia chrome i/lub przejścia do
landscape, która zachowuje działanie istniejących elementów dotykowych.

**Testu nie wykonano w ramach tej analizy.**

### Kroki

1. Pozostawić aplikację i ustawienia Kindle bez zmian; uruchomić już
   zainstalowany dashboard przez KWebBrew i odnotować widoczny stan bazowy.
2. Otworzyć standardowe menu Browser/Kindle. Wyłącznie sprawdzić, czy istnieje
   jawna opcja o nazwie odpowiadającej fullscreen/hide toolbar oraz osobna
   opcja rotate/landscape. Nie otwierać terminala, nie uruchamiać skryptów
   ani nie zmieniać ustawień plików/systemowych.
3. Jeśli jawna opcja istnieje, przetestować ją osobno: najpierw ukrycie chrome,
   potem przywrócenie stanu bazowego, następnie ewentualną rotację. Nie
   zakładać, że jedna zmiana zapewnia drugą.
4. W trybie zmienionym sprawdzić, czy ekran jest rzeczywiście wypełniony,
   dashboard nie jest przycięty, tekst jest skierowany prawidłowo i dotknięcie
   istniejącego bezpiecznego elementu interfejsu trafia w oczekiwany element.
   Test nie wymaga ponownego odświeżania pogody.
5. Przywrócić opcję tym samym menu i sprawdzić powrót do stanu początkowego.
   Jeśli nie ma jawnej opcji albo nie da się wrócić zwykłym menu/Home, przerwać
   test bez kolejnych prób.

### Oczekiwany wynik i kryteria akceptacji

- Jest albo nie ma wyraźnej, natywnej opcji — wynik zapisać osobno dla
  fullscreen i landscape.
- Za fullscreen uznać wyłącznie zniknięcie browser chrome, nie zasłonięcie go
  elementem strony.
- Za landscape uznać wyłącznie czytelny, poziomy układ bez clippingu; sama
  klasa CSS lub fizyczne obrócenie urządzenia nie wystarcza do potwierdzenia
  systemowej orientacji.
- Dotyk istniejącego kontrolnego elementu działa zgodnie z położeniem.
- Zwykła akcja menu/Home przywraca poprzedni ekran bez restartu i zmian
  systemowych.

**Procedura powrotu:** użyć tej samej opcji menu, jeśli została zmieniona;
w przeciwnym razie wyjść do Home standardową nawigacją Kindle. Nie wykonywać
sleep/wake jako metody naprawczej ani nie wymuszać restartu w ramach tego
testu.

**Interpretacja:** jeśli opcji brak, KWebBrew nie ma udokumentowanego
konfiguracyjnego obejścia. Wtedy przed natywnym KUAL należy osobno zaprojektować
PoC orientacji i procedurę recovery; niniejsza analiza nie upoważnia do
zmiany framebuffera.

## Źródła

### Repozytorium projektu

- [`PROJECT-STATE.md`](../PROJECT-STATE.md) — urządzenie, potwierdzone
  działanie, ograniczenia i decyzje.
- [`README.md`](./README.md) — pakiet KWebBrew, manifest, sposób uruchomienia
  oraz brak obietnicy fullscreen/rotacji.
- [`KINDLE-UI-IMPROVEMENTS.md`](./KINDLE-UI-IMPROVEMENTS.md) — zachowanie
  layoutu i status wcześniejszych testów.
- [`FULLSCREEN-INVESTIGATION-PLAN.md`](./FULLSCREEN-INVESTIGATION-PLAN.md) —
  odczyt framebufferu i wyniki wcześniejszych prób.
- [`SCREENSAVER-FEASIBILITY.md`](./SCREENSAVER-FEASIBILITY.md) — rozdzielenie
  webowego UI od natywnych mechanizmów Kindle.
- [`kws-native-preview/README.md`](./kual-extensions/kws-native-preview/README.md) —
  wynik testów rastrów i odzyskiwania UI na KT4.

### KWebBrew v1.2.1 — źródła publiczne

- [README v1.2.1](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/README.md)
  — lokalne aplikacje HTML, launcher i firmware ostatniego deklarowanego testu.
- [Kod launchera `main.js`](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/kwebbrew/main.js)
  — manifest jest używany do zbudowania odnośnika `file://` do entrypointu.
- [Kod `sdk.js`](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/kwebbrew/sdk.js)
  — API do lokalnych plików/katalogów; nie zawiera API fullscreen ani orientacji.
- [Manifest przykładowej aplikacji Sudoku](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/apps/dev.tesseractcat.sudoku/manifest.json)
  — przykład pól manifestu aplikacji.

Nie znaleziono w przejrzanych dokumentach publicznych potwierdzenia
fullscreen/orientation API dla dokładnego Kindle KT4 z firmware 5.16.2.1.1.
To oznacza **brak potwierdzonego dowodu**, a nie dowód absolutnej niemożliwości.
