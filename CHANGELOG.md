# Changelog

## 1.0.0 — 2026-12-31

- Dodano polski dashboard pogodowy przystosowany do monochromatycznego ekranu 800 × 600.
- Dodano walidację konfiguracji lokalizacji i jednostek.
- Dodano aktualne warunki, prognozę godzinową i pięciodniową z Open-Meteo.
- Dodano European AQI, PM2.5 i PM10 z niezależnym stanem błędów.
- Dodano rozdzielny cache pogody i jakości powietrza w `localStorage`.
- Dodano odświeżanie ręczne i okresowe, zegar oraz obsługę cache offline.
- Dodano testy w przeglądarce i instrukcję uruchomienia.

## Przegląd techniczny — 2026-12-31

- Usunięto pole adresu z konfiguracji bez zmiany nazwy lokalizacji i współrzędnych.
- Dodano wspólny parser lokalnego czasu API z regułami DST Europe/Warsaw i deterministycznym rozróżnianiem powtórzonej godziny.
- Odrzucono niekompletne prognozy i uszkodzone wpisy cache bez nadpisywania poprzednich poprawnych danych.
- Rozszerzono testy o błędy sieciowe, timeouty, mock fallbacku XMLHttpRequest, brakujące pomiary i przejścia DST.
- Dodano lokalny serwer testowy PowerShell dla Windows bez Pythona.

## Ikony pogody

- Dodano monochromatyczne symbole aktualnych warunków oraz prognozy godzinowej i pięciodniowej.
- Rozróżniono słońce i księżyc dla pogodnej pogody w prognozie godzinowej na podstawie flagi dnia/nocy z API.
- Dodano test mapowania kodów pogodowych na symbole.

## Konfiguracja lokalizacji

- Zmieniono lokalizację domyślną na przybliżony punkt Pragi-Południe w Warszawie.
- Dodano wyszukiwanie lokalizacji przez Open-Meteo oraz lokalny zapis samych współrzędnych, bezpiecznej nazwy i źródła.
- Dodano reset lokalizacji i cache pogody/jakości powietrza rozdzielony współrzędnymi.
- Dodano mock testy geokodowania, prywatności, timeoutu, fallbacku XHR oraz odświeżenia po zmianie lokalizacji.
