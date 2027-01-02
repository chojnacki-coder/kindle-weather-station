# Kindle Weather Station - stan projektu

Data aktualizacji: 2027-01-02

## Stan

Wersja 1.0: natywna stacja pogodowa
`kual-extensions/kws-fbink-preview/` (KUAL + FBInk). Użytkownik
potwierdził, że układ 0.6, na którym opiera się 1.0, działa poprawnie na
fizycznym KT4. Po tym teście zmieniły się tylko numer wersji, nazwa pozycji w
KUAL i usunięte akcje kalibracji oraz próbki.

Wcześniej na KT4 potwierdzone: pełny obraz landscape bez przycięcia, brak zegara
i ikony Wi-Fi, odświeżanie. Wyjście samym odczytem stanu `powerd` trwało 30-60 s,
dlatego dodano odczyt dotyku i Power z `/dev/input`.

Wariant rezerwowy: aplikacja KWebBrew
(`kwebbrew-package/apps/pl.kindle.weather/`) działa i pobiera dane, ale nie daje
pełnego ekranu ani orientacji poziomej.

## Urządzenie

- Kindle Basic 10. generacji (KT4), FW 5.16.2.1.1, Linux 4.1.15, ARMv7l.
- Framebuffer 600 × 800, 8 bpp, `lineLength=608`, `currentRota=3`.
- FBInk identyfikuje `Basic 3` / `Jaeger` / `Rex`, ID `0x3AB`.
- Dostępne: `eips`, `lipc-*`, `curl`, `wget`, `awk`, BusyBox. Brak `jq`, Pythona
  i `rtcwake`.
- Jailbreak LanguageBreak, KUAL, MKK/hotfix (wg użytkownika).

## Architektura

`bin/live-loop.sh` pobiera CSV z Open-Meteo, `bin/render-dashboard.awk` tworzy
obraz PGM 600 × 800 obrócony o 90° (landscape bez rotacji framebuffera), a FBInk
go wyświetla. Źródło aplikacji webowej: katalog główny (`index.html`, `js/`,
`css/`, `config.json`). Pakiet KWebBrew i ZIP generuje
`tools/build-kwebbrew.ps1` (styl pakietu: `css/style.kwebbrew.css`). Po
refaktoringu: testy na komputerze 41/41, pakiet sprawdzony na Kindle przez
użytkownika (2027-01-02). Punkt powrotu: lokalny tag `v0.1.0`.

## Odrzucone rozwiązania (nie powtarzać)

- KWebBrew / przeglądarka: brak fullscreen i orientacji, także w ustawieniach.
- `eips`: obrazy 600 × 800 i 800 × 600 przycięte.
- Mesquite / WebLaunch: PoC wycofany, rejestracja w `appreg.db` przywrócona.
- Rotacja framebuffera: nie testowana; ryzyko zakłócenia GUI na FW 5.x.

Usunięty kod i pełne analizy są w historii git (ostatni commit z nimi:
`072399f`).

## Zasady

Bez wyraźnej zgody: jailbreak, hotfixy, zmiana systemowego wygaszacza,
zatrzymywanie Frameworka, zmiany w `powerd`, zapis do framebuffera przez sysfs.
Stacja, za zgodą użytkownika, na czas działania wyłącza `pillow`, wstrzymuje
`awesome` i ustawia `preventScreenSaver=1`; przywraca to przy wyjściu.

## Możliwe dalsze kroki

- Tryb wygaszacza lub działanie z usypianiem (oszczędzanie baterii); teraz
  stacja powinna pracować na zasilaniu.

## Planowane funkcjonalności 2.0

Poniższe funkcje są planem, a nie potwierdzonym działaniem na Kindle. Wersja
1.0 pozostaje punktem powrotu do czasu przetestowania zmian na fizycznym KT4.

- **Nawigacja dotykowa:** przyciski przełączające ekran główny, szczegółową
  prognozę i dojazd. FBInk rysuje widoki; osobny mechanizm musi odczytać
  współrzędne dotyku i zmapować je na obraz landscape. Obecnie dowolny dotyk
  kończy działanie stacji. Należy zachować bezpieczne wyjście przyciskiem Power,
  również podczas pobierania danych.
- **Szczegółowa prognoza:** widok godzinowy i wielodniowy, temperatura i
  odczuwalna, opady i ich prawdopodobieństwo, wiatr i porywy, jakość powietrza
  oraz wykresy czytelne na ekranie E-Ink.
- **Dojazd samochodem do pracy:** szacowany czas przejazdu, aktualne
  utrudnienia i mapa sugerowanej najszybszej trasy, z czasem aktualizacji.
  Szybkość trasy jest szacunkiem dostawcy danych, a nie gwarancją.
- **Osobny panel konfiguracji:** ustawienie adresu początkowego i docelowego
  oraz parametrów usługi tras. Panel nie ma być uruchamiany z głównego widoku;
  osobna pozycja w KUAL jest propozycją, a sposób edycji pozostaje do ustalenia.

### Etapy i kwestie do rozstrzygnięcia

1. Najpierw przygotować mały test dwóch ekranów i przycisków: zweryfikować
   odczyt i mapowanie dotyku na KT4 oraz wyjście Power bez zmian obecnego
   dashboardu.
2. Dodać szczegółową prognozę i sprawdzić czytelność wykresów oraz
   odświeżanie E-Ink.
3. Wybrać dostawcę tras po sprawdzeniu ruchu na żywo, geometrii trasy, map,
   obsługi na Kindle, kosztów, limitów, licencji i możliwości przechowywania
   danych. Nie zakładać, że istniejący Open-Meteo dostarcza dane o ruchu.
4. Zaprojektować ochronę adresów i klucza API oraz poinformować, jakie dane
   trafiają do usługi zewnętrznej. Przy braku sieci pokazać wiek ostatnich
   danych, jeśli licencja dostawcy dopuszcza ich przechowywanie.
5. Dodać widok dojazdu i osobny panel, a następnie przetestować dotyk, mapę,
   brak sieci, wyjście oraz powrót do standardowego interfejsu na fizycznym KT4.

Źródło map musi dopuszczać planowany sposób użycia i cache. Publiczne kafelki
OpenStreetMap mają ograniczenia dotyczące użycia offline:
https://operations.osmfoundation.org/policies/tiles/.
