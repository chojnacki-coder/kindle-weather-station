# KWS Native Weather Probe

Instrukcja uruchomienia lokalnego pobierania pogody na Kindle'u i automatycznego
odświeżania co 30 minut. Dane są pobierane z Open-Meteo bezpośrednio przez Kindle'a,
parsowane lokalnie i rysowane tekstowo przez `eips`.

To nadal nie jest pełnoekranowy ekran landscape. KUAL pozostaje widoczny pod tekstem
pogody. Pętla odświeżania blokuje wygaszacz przez KWS Screen Guard, ale utrzymuje Kindle'a
wybudzonego między żądaniami i może zwiększać zużycie baterii. Nie zatrzymuje Frameworka,
nie zmienia rotacji i nie usypia urządzenia.

Domyślny interwał to 30 minut. Używaj 30 sekund tylko podczas krótkiego testu
(około dwa żądania API na minutę): tymczasowo ustaw `REFRESH_SECONDS="30"` w
`weather.conf`, a po teście przywróć `REFRESH_SECONDS="1800"`.

## Instalacja przez USB

1. Podłącz Kindle'a do komputera. Otwórz jego pamięć USB w Eksploratorze plików
   (w tym przypadku może to być `F:\`; litera dysku może być inna).
2. Otwórz w repozytorium folder `kwebbrew-package\kual-extensions\`.
3. Skopiuj **oba** foldery `kws-native-weather-probe` i `kws-screen-guard` do folderu
   `extensions` w głównym katalogu Kindle'a. Nie zmieniaj nazw ani nie kopiuj nadrzędnego
   folderu `kual-extensions`. Oczekiwane ścieżki:
   - `/mnt/us/extensions/kws-native-weather-probe/config.xml`
   - `/mnt/us/extensions/kws-native-weather-probe/menu.json`
   - `/mnt/us/extensions/kws-native-weather-probe/bin/show-weather.sh`
   - `/mnt/us/extensions/kws-native-weather-probe/bin/start-auto-refresh.sh`
   - `/mnt/us/extensions/kws-native-weather-probe/bin/stop-auto-refresh.sh`
   - `/mnt/us/extensions/kws-screen-guard/bin/start.sh`
   - `/mnt/us/extensions/kws-screen-guard/bin/stop.sh`
4. Skopiuj foldery w całości. Pliki `.sh`, `.awk` i `weather.conf` muszą zachować
   zakończenia wierszy LF. Nie zapisuj ich ponownie w edytorze, który zmienia LF na CRLF.
5. Domyślna lokalizacja testu to przybliżony punkt Praga-Południe, Warszawa
   (`52.237, 21.071`, `Europe/Warsaw`). Jeśli chcesz inną lokalizację, edytuj
   `weather.conf` przed skopiowaniem i zachowaj LF. Lokalizacja zapisana przez aplikację
   KWebBrew nie jest automatycznie współdzielona z tym rozszerzeniem.
6. Bezpiecznie wysuń Kindle'a z komputera, odłącz USB i ponownie otwórz KUAL. Powinna być
   pozycja **KWS Native Weather Probe**.

## Jednorazowy test

1. W KUAL otwórz **KWS Native Weather Probe**.
2. Wybierz **Fetch and show weather sample**.
3. Poczekaj na pobranie danych. Pogoda powinna pojawić się na ekranie razem z widocznym
   interfejsem KUAL. Test rysuje trzy zwarte wiersze.
   Wilgotność i prawdopodobieństwo opadów są liczbami procentowymi, lecz bez znaku `%`,
   którego brakuje w czcionce Kindle `eips`.
4. Raport `kws-native-weather-probe.txt` jest zapisywany w głównym katalogu Kindle'a.

## Test pętli odświeżania

1. Jeśli wcześniej osobno włączono **KWS Screen Guard → Keep screen awake**, najpierw
   wybierz **Restore previous screen setting**.
2. W KUAL wybierz **KWS Native Weather Probe → Start automatic refresh**.
   Pętla sama włącza KWS Screen Guard i natychmiast wykonuje pierwsze pobranie.
3. **Nie klikaj podczas działania pętli** opcji **Fetch and show weather sample**.
   Start już pobiera dane; osobne pobranie w tym samym czasie może mieszać rysowanie.
4. Zostaw pętlę włączoną na co najmniej dwa interwały, aby sprawdzić kolejne
   odświeżenia. KUAL pozostanie widoczny, a urządzenie będzie utrzymywane wybudzone.
5. Zatrzymaj pętlę przez **KWS Native Weather Probe → Stop refresh and restore screen**.
   Poczekaj na potwierdzenie; poprzednie ustawienie wygaszacza zostanie przywrócone.
6. Po krótkim teście przywróć `REFRESH_SECONDS="1800"` w `weather.conf`.

Nie uruchamiaj osobnych akcji KWS Screen Guard podczas działania pętli. Nie ma autostartu
po restarcie Kindle'a.

## Gdy coś pójdzie nie tak

- Jeśli Start zgłosi brak KWS Screen Guard, sprawdź, czy skopiowano cały folder
  `kws-screen-guard` do `extensions`.
- Jeśli raport zawiera błąd `eips could not draw text`, skopiuj ponownie pliki
  `bin\show-weather.sh` i `bin\parse-open-meteo-csv.awk`; bieżąca wersja ogranicza
  każdy z trzech wierszy do 30 znaków, aby tekst mieścił się na ekranie.
- Jeśli Stop zgłosi, że pętla nie została zatrzymana, nie uruchamiaj jej ponownie.
  Jeśli pętla już się zatrzymała, ale ustawienie nie zostało przywrócone, użyj
  **KWS Screen Guard → Restore previous screen setting**.
- Raport `kws-native-weather-probe.txt` i log `kws-native-weather-probe.log` są w głównym
  katalogu Kindle'a i można skopiować je przez USB.

## Usunięcie

Najpierw zatrzymaj pętlę. Przez USB usuń wyłącznie foldery
`extensions\kws-native-weather-probe` i `extensions\kws-screen-guard` oraz, opcjonalnie,
pliki `kws-native-weather-probe.txt`, `kws-native-weather-probe.log` i
`kws-native-weather-probe.pid` z głównego katalogu Kindle'a.
