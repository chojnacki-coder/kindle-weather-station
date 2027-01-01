# Kindle Weather Station

Lekki dashboard pogodowy w języku polskim, zaprojektowany dla monochromatycznego ekranu E-Ink Kindle Basic 10. generacji (800 × 600). Aplikacja nie wymaga backendu, frameworka ani klucza API.

## Funkcje

- bieżące warunki, sześć kolejnych godzin i prognoza do pięciu dni;
- European AQI oraz PM2.5 i PM10;
- odświeżanie co 30 minut i przycisk ręcznego odświeżenia;
- niezależne zapisy pogody i jakości powietrza w `localStorage`;
- pokazanie danych z cache z informacją o ich wieku, gdy API jest niedostępne;
- interfejs monochromatyczny z układem responsywnym i bez animacji.

## Architektura i katalogi

```text
index.html             Dashboard i kolejność ładowania skryptów
config.json            Lokalizacja, jednostki i ustawienia odświeżania
css/style.css          Układ E-Ink, priorytet 800 × 600
js/config.js           Wczytanie i walidacja konfiguracji
js/time.js             Parsowanie lokalnych timestampów API i reguły DST Warszawy
js/location.js         Wspólny odczyt lokalizacji i jej lokalny zapis
js/weather.js          Żądanie API pogody i mapowanie odpowiedzi
js/air-quality.js      Żądanie API jakości powietrza i kategorie AQI
js/geocoding.js        Wyszukiwanie przybliżonych lokalizacji w Open-Meteo
js/cache.js            Niezależny mechanizm localStorage
js/app.js              Inicjalizacja, odświeżanie i renderowanie
tests/test-runner.html Prosty uruchamialny runner testów
tests/tests.js         Testy bez zewnętrznych bibliotek
```

Wszystkie moduły produkcyjne są klasycznymi skryptami JavaScript (bez kompilacji). Nie używają składni modułów, klas, async/await ani funkcji strzałkowych. `fetch` jest wykrywany w czasie działania; bez niego moduły konfiguracji, pogody i jakości powietrza korzystają z `XMLHttpRequest`.

Timestampy API są parsowane jako lokalny czas przekazanej strefy, niezależnie od strefy komputera. Dla `Europe/Warsaw` moduł czasu uwzględnia zmianę CET/CEST oraz powtórzoną godzinę jesienną, rozstrzyganą przy użyciu offsetu API i kolejności próbek.

## Źródła danych i API

- Prognoza: `https://api.open-meteo.com/v1/forecast` — current, hourly i daily, °C, km/h, hPa oraz skonfigurowana strefa czasowa.
- Jakość powietrza: `https://air-quality-api.open-meteo.com/v1/air-quality` — European AQI, PM2.5 i PM10.
- Geokodowanie: `https://geocoding-api.open-meteo.com/v1/search` — wyniki oparte na GeoNames.

Odpowiedzi są niezależne: błąd jednego API nie blokuje drugiego. Każde żądanie ma limit czasu 15 sekund i kontrolę statusu HTTP.

## Lokalizacja i prywatność

Domyślną lokalizacją jest **Praga-Południe, Warszawa**. Współrzędne wskazują przybliżony punkt w centralnej części dzielnicy, w okolicy publicznego punktu orientacyjnego Rondo Wiatraczna; nie reprezentują adresu ani konkretnego budynku. Strefa czasowa to `Europe/Warsaw`. Współrzędne punktu orientacyjnego pochodzą z OpenStreetMap (© OpenStreetMap contributors, ODbL).

Aby ustawić lokalizację na urządzeniu:

1. Otwórz **Lokalizacja** w nagłówku.
2. Wpisz nazwę miejscowości lub adres w Polsce i wybierz **Wyszukaj**.
3. Wybierz pasujący wynik. Pogoda i jakość powietrza zostaną odświeżone dla tych samych współrzędnych.
4. Aby wrócić do ustawienia początkowego, wybierz **Przywróć Pragę-Południe**.

Wpisany tekst jest wysyłany do Open-Meteo Geocoding API. Aplikacja nie zapisuje go w plikach projektu, `localStorage` ani komunikatach diagnostycznych; usługa zewnętrzna może przetwarzać zapytanie zgodnie z własnymi zasadami. Open-Meteo Geocoding opiera się na nazwach miejsc i kodach pocztowych, więc wynik może nie rozpoznawać numeru budynku ani dokładnego punktu adresowego. Interfejs oznacza wyniki jako przybliżone i nie deklaruje dokładności, której API nie gwarantuje.

Po zatwierdzeniu aplikacja zapisuje lokalnie wyłącznie szerokość i długość geograficzną, bezpieczną nazwę administracyjną oraz źródło konfiguracji. Wyszukiwanie jest ograniczone do Polski; aplikacja używa strefy `Europe/Warsaw`. Cache pogody i jakości powietrza jest rozdzielony według współrzędnych, więc dane z poprzedniej lokalizacji nie są pokazywane jako bieżące dla nowej.

## Uruchomienie lokalne

Nie otwieraj pliku przez `file://`, ponieważ przeglądarka może zablokować odczyt `config.json`. W katalogu projektu uruchom prosty serwer HTTP, np.:

```powershell
python -m http.server 8000
```

Jeśli Python nie jest zainstalowany w Windows, uruchom w katalogu repozytorium:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tests\serve.ps1
```

Wariant PowerShell nasłuchuje tylko na `127.0.0.1:8765`; zakończ go przez Ctrl+C. Otwórz `http://localhost:8000/` dla serwera Python albo `http://127.0.0.1:8765/` dla PowerShell. Wymagane jest połączenie internetowe do pobrania nowych danych. Aplikacja zachowuje ostatni poprawny zestaw w pamięci przeglądarki do użycia offline.

## Testowanie

Uruchom serwer HTTP jak wyżej i otwórz `/tests/test-runner.html` na jego originie. Testy używają lokalnych fixture/mock API; wyjątkiem są odczyty `config.json` i `index.html` z lokalnego serwera. Testy sprawdzają walidację, mapowanie 6 godzin/5 dni, granice AQI, brakujące wartości, błędy HTTP/sieci, timeout, fallback XHR, reguły DST, cache i zawartość dashboardu. Nie są wymagane pakiety ani framework testowy.

## Przegląd techniczny

- `config.json` zawiera przybliżoną lokalizację Pragi-Południe, bez pola adresu.
- Ujednolicono parsowanie czasu API w `js/time.js`, bez użycia lokalnej strefy komputera. Testy obejmują początek i koniec DST w Warszawie, w tym dwie różne próbki lokalnej godziny 02:00.
- Cache pogody i powietrza jest niezależny. Nieudana lub niekompletna odpowiedź nie zapisuje się nad poprawnym cache; uszkodzone wpisy są odrzucane.
- Zmiana lokalizacji unieważnia widok poprzedniej lokalizacji, izoluje cache współrzędnymi i odrzuca spóźnione odpowiedzi poprzednich żądań.
- Testy fallbacku XHR i geokodowania są mockowane w przeglądarce. Nie stanowią testu na przeglądarce Kindle ani na fizycznym urządzeniu.

## Wdrożenie i test na Kindle

Umieść pliki statyczne na serwerze HTTPS, który udostępnia `index.html`, `config.json`, `css/` i `js/` z tej samej lokalizacji. Otwórz adres strony w przeglądarce Kindle i sprawdź połączenie, zapis cache oraz aktualizację po ponownym wejściu. Cache `localStorage` jest przypisany do originu i może zostać usunięty przez ustawienia przeglądarki.

Projekt jest przygotowany pod ekran 800 × 600, ale nie deklaruje testów na fizycznym Kindle. Stare przeglądarki mogą różnić się obsługą TLS, CORS, `localStorage` i JavaScript; gdy `fetch` nie jest dostępny, używany jest XHR. Wymagany jest dostęp do HTTPS API Open-Meteo.

## Natywny wariant KUAL

Architektura docelowa pozostaje w całości na Kindle'u: urządzenie pobiera pogodę z API i
samo rysuje ekran przez dostępne narzędzia natywne. Nie jest wymagany komputer ani serwer
w sieci lokalnej. Inwentaryzacja KT4 potwierdziła `curl`/`wget`, `awk`/BusyBox i `eips`,
ale nie `jq`, Pythona ani narzędzi do tworzenia obrazów. Rozszerzenie
[KWS Native Weather Probe](kwebbrew-package/kual-extensions/kws-native-weather-probe/README.md)
potwierdziło pobranie CSV, tekstowe rysowanie i dwa udane cykle automatycznego odświeżania
na Kindle'u. Domyślny interwał to 30 minut; odwracalny KWS Screen Guard obsługuje
utrzymanie ekranu aktywnego. KUAL pozostaje widoczny; landscape i czysty fullscreen nadal
wymagają osobnego rozwiązania. Pozostałe rozszerzenia opisano w
[indeksie KUAL](kwebbrew-package/kual-extensions/README.md).

## Rozwiązywanie problemów

- **Brak konfiguracji:** uruchom stronę przez HTTP(S), a nie `file://`; sprawdź dostępność `config.json`.
- **Brak świeżych danych:** sprawdź połączenie, CORS/TLS przeglądarki i status Open-Meteo; poprzednie dane pokażą swój wiek.
- **Cache niedostępny:** sprawdź, czy przeglądarka zezwala na `localStorage` dla strony.
- **Prognoza pusta:** sprawdź połączenie lub wybierz ponownie lokalizację w panelu.
- **Wynik lokalizacji jest zbyt ogólny:** Open-Meteo może dopasować miejscowość zamiast adresu; aplikacja pokazuje wyniki jako przybliżone.