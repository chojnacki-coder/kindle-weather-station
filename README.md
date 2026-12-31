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
js/weather.js          Żądanie API pogody i mapowanie odpowiedzi
js/air-quality.js      Żądanie API jakości powietrza i kategorie AQI
js/cache.js            Niezależny mechanizm localStorage
js/app.js              Inicjalizacja, odświeżanie i renderowanie
tests/test-runner.html Prosty uruchamialny runner testów
tests/tests.js         Testy bez zewnętrznych bibliotek
```

Wszystkie moduły są klasycznymi skryptami JavaScript (bez kompilacji). Jeśli `fetch` nie istnieje, żądania API i konfiguracji przechodzą na `XMLHttpRequest`.

## Źródła danych i API

- Prognoza: `https://api.open-meteo.com/v1/forecast` — current, hourly i daily, °C, km/h, hPa oraz skonfigurowana strefa czasowa.
- Jakość powietrza: `https://air-quality-api.open-meteo.com/v1/air-quality` — European AQI, PM2.5 i PM10.

Odpowiedzi są niezależne: błąd jednego API nie blokuje drugiego. Każde żądanie ma limit czasu 15 sekund i kontrolę statusu HTTP.

## Konfiguracja lokalizacji

Edytuj `location.name`, `latitude`, `longitude` i `timezone` w `config.json`. Współrzędne muszą mieścić się w zakresach szerokości −90…90 i długości −180…180. Ustawienia temperatury, wiatru i ciśnienia obsługują Celsius, km/h i hPa. Opcjonalne ustawienia otrzymują wartości domyślne podczas walidacji.

Interfejs i komunikaty nie pokazują ani nie logują adresu. Współrzędne są przekazywane bezpośrednio do publicznego API, bez klucza.

## Uruchomienie lokalne

Nie otwieraj pliku przez `file://`, ponieważ przeglądarka może zablokować odczyt `config.json`. W katalogu projektu uruchom prosty serwer HTTP, np.:

```powershell
python -m http.server 8000
```

Otwórz `http://localhost:8000/`. Wymagane jest połączenie internetowe do pobrania nowych danych. Aplikacja zachowuje ostatni poprawny zestaw w pamięci przeglądarki do użycia offline.

## Testowanie

Uruchom serwer HTTP jak wyżej i otwórz `http://localhost:8000/tests/test-runner.html`. Testy używają lokalnych fixture/mock API; wyjątkiem jest odczyt samego `index.html` do kontroli sekcji. Nie są wymagane pakiety ani framework testowy.

## Wdrożenie i test na Kindle

Umieść pliki statyczne na serwerze HTTPS, który udostępnia `index.html`, `config.json`, `css/` i `js/` z tej samej lokalizacji. Otwórz adres strony w przeglądarce Kindle i sprawdź połączenie, zapis cache oraz aktualizację po ponownym wejściu. Cache `localStorage` jest przypisany do originu i może zostać usunięty przez ustawienia przeglądarki.

Projekt jest przygotowany pod ekran 800 × 600, ale nie deklaruje testów na fizycznym Kindle. Stare przeglądarki mogą różnić się obsługą TLS, CORS, `localStorage` i JavaScript; gdy `fetch` nie jest dostępny, używany jest XHR. Wymagany jest dostęp do HTTPS API Open-Meteo.

## Rozwiązywanie problemów

- **Brak konfiguracji:** uruchom stronę przez HTTP(S), a nie `file://`; sprawdź dostępność `config.json`.
- **Brak świeżych danych:** sprawdź połączenie, CORS/TLS przeglądarki i status Open-Meteo; poprzednie dane pokażą swój wiek.
- **Cache niedostępny:** sprawdź, czy przeglądarka zezwala na `localStorage` dla strony.
- **Prognoza pusta:** sprawdź współrzędne i strefę czasową w konfiguracji.
- **Zmiana lokalizacji:** zmodyfikuj nazwę, współrzędne i strefę w `config.json`, a następnie odśwież stronę.