# Poprawa interfejsu Kindle Weather Station

## Zakres

Poprawki dotyczą wyłącznie kopii w `apps/pl.kindle.weather/`. Nie zmieniają logiki pobierania danych, Open-Meteo, cache, zapisu lokalizacji ani plików źródłowych aplikacji.

## Zmiany układu

- Widok korzysta z pełnej szerokości dostępnego viewportu; na ekranach węższych niż 680 px bieżąca pogoda i jakość powietrza są układane pionowo, zamiast ścieśniać tekst w dwóch kolumnach.
- Typografia bazowa i etykiety są większe, kontrast tekstu drugorzędnego został zwiększony, a temperatura i AQI są mocniej wyróżnione.
- Przyciski oraz pole lokalizacji mają co najmniej 42 px wysokości.
- Parametry bieżącej pogody pozostają zwarte w siatce; na bardzo wąskim ekranie przechodzą do dwóch kolumn.
- Sześć najbliższych godzin pozostaje w jednej tabeli na ekranie około 600 px szerokości. Na ekranach do 420 px karty układają się po trzy w rzędzie, bez poziomego przewijania.
- Prognoza pięciodniowa zachowuje tabelę z ustalonymi szerokościami kolumn. Sekcje mają czytelne obramowania i separatory, bez animacji i gradientów.
- CSS używa tabel, float i inline-block, zgodnie z ostrożnym podejściem do starszego WebKit używanego przez Kindle; nie wprowadzono Flexbox ani Grid.

## Testowanie

### Test lokalny w przeglądarce

1. Uruchom aplikację pakietową w przeglądarce z realistycznymi danymi bieżącymi, godzinowymi, pięciodniowymi i jakości powietrza.
2. Sprawdź viewporty `600 × 800`, `550 × 650` oraz wąski wariant `390 × 700`.
3. Zweryfikuj, że `document.documentElement.scrollWidth` nie przekracza `clientWidth`, 6 godzin jest widocznych w poziomym rzędzie przy szerokości 600 px, a przyciski pozostają wygodne do dotyku.
4. Sprawdź pionowe przewijanie, otwieranie panelu lokalizacji i brak nakładania się tekstu przy dłuższych nazwach warunków.
5. Uruchom istniejący runner testów aplikacji. Testy JS chronią logikę, ale nie są testem renderowania urządzenia.

### Test na Kindle

Zmiana CSS nie była w tej pracy instalowana na urządzeniu. Jedynym miarodajnym testem zgodności renderera jest późniejsze ręczne skopiowanie zaktualizowanej kopii aplikacji KWebBrew i sprawdzenie jej na KT4. Należy potwierdzić brak poziomego scrollbara, czytelność tekstu i działanie dotyku. Test desktopowy nie dowodzi zgodności z silnikiem WebKit Kindle ani zachowania originu `file://`.

### Wynik bieżącej walidacji desktopowej

- Istniejący runner: **39/39 testów zaliczonych**.
- Przy 600 × 800: brak poziomego przepełnienia; 6 kart godzinowych w jednym rzędzie; przyciski nagłówka 42 px.
- Przy 550 × 650: brak poziomego przepełnienia; 6 kart godzinowych w jednym rzędzie.
- Przy 390 × 700: brak poziomego przepełnienia; karty godzinowe układają się po 3.
- Przy 600 × 800 pełna strona ma około 954 px wysokości, więc dolna część prognozy wymaga przewinięcia pionowego.
- Aplikacja w przeglądarce desktopowej pobrała dane pogody i jakości powietrza. Nie jest to dowód, że KWebBrew/Kindle obsłuży te żądania identycznie.

## Ograniczenia

Zachowanie symboli pogody zależy od czcionek dostępnych w firmware. Ograniczenia szerokości mogą powodować zawijanie opisów, szczególnie przy nietypowych lub długich tłumaczeniach. Dashboard pozostaje przewijalny w pionie, gdy panel lokalizacji jest otwarty albo ekran ma małą wysokość.
