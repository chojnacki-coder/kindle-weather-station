# Ekran „Dzisiaj” — Kindle Weather Station

## Cel i zakres

Pakiet `apps/pl.kindle.weather/` udostępnia jednookienkowy, monochromatyczny dashboard z bieżącą pogodą i lokalnymi rekomendacjami. Zawiera też szczegółowe prognozy w rozwijanej sekcji. Źródła aplikacji i kopia KWebBrew są utrzymywane równolegle.

## Zawartość ekranu

- Dwie kolumny: bieżące warunki po lewej; opis dnia, ubiór, bieganie i aktywność na zewnątrz po prawej.
- Temperatura, odczuwalna temperatura, wilgotność, wiatr, porywy, opady, minimum i maksimum dnia.
- Rekomendacje ubioru oraz ocena biegania w skali 0–100; brakujące dane nie są traktowane jak wynik zerowy.
- Pory dnia są porównywane tylko wtedy, gdy prognoza godzinowa zawiera zarówno godziny poranne (06–11), jak i popołudniowe (12–17), a średnia różnica wynosi co najmniej 3°C.
- Brak AQI, UV lub innych czynników bezpieczeństwa wyświetla „Ocenę ograniczoną” albo „Brak pełnej oceny”; nie jest pokazywany komunikat sugerujący kompletną ocenę aktywności.
- Szczegółowa prognoza pozostaje dostępna w zwijanej sekcji, bez zajmowania głównego ekranu.
- Na wąskim viewportcie układ przechodzi do jednej kolumny. Gdy przeglądarka pozostaje w pionowym viewportcie, klasa landscape obraca dashboard o 90°; orientacja i czytelność muszą być jeszcze sprawdzone na urządzeniu.

## Wstępne reguły rekomendacji

Reguły działają lokalnie, bez AI ani dodatkowego serwera. To heurystyki do testów, nie certyfikowana porada zdrowotna.

### Wynik biegania

Wagi czynników: temperatura 25, wiatr 20, opady 20, europejski AQI 20, UV 15. Brakujący czynnik jest pomijany. Wynik jest ukrywany, gdy znane czynniki mają łącznie mniej niż 60 punktów wagi.

| Wynik | Kategoria |
|---:|---|
| 85–100 | Bardzo dobre |
| 70–84 | Dobre |
| 50–69 | Umiarkowane |
| 30–49 | Trudne |
| 0–29 | Niekorzystne |

Blokady bezpieczeństwa mają pierwszeństwo i ustawiają wynik na 0: burza WMO 95–99, AQI ≥ 80, porywy ≥ 60 km/h, temperatura ≤ −10°C lub ≥ 35°C, UV ≥ 8. Progi i wagi wymagają dalszego sprawdzenia w rzeczywistych warunkach.

### Ubiór i aktywność na zewnątrz

Ubiór wynika głównie z temperatury odczuwalnej i wiatru; wskazówka przeciwdeszczowa używa dostępnego prawdopodobieństwa opadu. Aktywność na zewnątrz uwzględnia ostrzeżenia o burzy, jakości powietrza, porywach, temperaturze i UV. Gdy wymagane dane są nieobecne, UI informuje o ograniczeniu oceny.

## Walidacja

- Testy JavaScript uruchamia się przez `tests/test-runner.html`; sprawdzają m.in. mapowanie danych, rekomendacje, brakujące dane oraz blokady bezpieczeństwa.
- Desktopowy viewport 800 × 600 potwierdza dopasowanie dashboardu do wymiarów strony, ale nie zastępuje testu na Kindle.
- Widok w viewportcie 600 × 800 pokazuje treść obróconą o 90°; fizyczne obrócenie urządzenia i zachowanie orientacji na KT4 nie są jeszcze zweryfikowane.
- Pakiet nie został potwierdzony na urządzeniu. Po skopiowaniu na Kindle należy sprawdzić pełny ekran, orientację, czytelność, przewijanie, dotyk, odświeżanie i możliwość powrotu do interfejsu.
- Test desktopowy nie dowodzi zgodności z historycznym WebKit Kindle ani działania żądań sieciowych z originu `file://`.
