# Kindle Weather Station dla KWebBrew

Pakiet aplikacji v0.2.0 dla KWebBrew v1.2.1. Zawiera lokalne pliki dashboardu i przybliżony publiczny punkt dla Pragi-Południe; do pobierania nowych danych nadal potrzebuje połączenia Kindle z Internetem.

## Instalacja

1. Rozpakuj `kwebbrew-weather-app.zip` na komputerze.
2. Skopiuj katalog `apps/pl.kindle.weather` do katalogu `apps` w pamięci Kindle przez USB.
3. Sprawdź, czy aplikacja znajduje się obok pozostałych aplikacji KWebBrew.
4. Otwórz lub ponownie otwórz KWebBrew i wybierz **Kindle Weather Station**.

Nie uruchamiaj aplikacji przez przeglądarkę komputera ani przez lokalny serwer. Pakiet nie wymaga zmian w MKK ani dodatkowego serwera.

## Dane i konfiguracja

`config.local.js` zawiera lokalną konfigurację startową. Jest ładowany przed `js/config.js`, dlatego aplikacja nie musi pobierać lokalnego `config.json` przez `fetch` ani XHR. Plik `config.json` pozostawiono jako konfigurację zgodną ze źródłowym projektem; nie jest potrzebny podczas normalnego startu z obecnym `config.local.js`.

Pogoda, jakość powietrza i wyszukiwanie lokalizacji korzystają z HTTPS API Open-Meteo. Wybrana lokalizacja oraz cache są zapisywane przez `localStorage` przeglądarki. Ich trwałość dla originu `file://` i dostęp sieciowy do API trzeba potwierdzić na urządzeniu.

Widok docelowy jest ustawiony na landscape. Przy pionowym viewportcie dashboard jest obracany CSS-em i należy fizycznie obrócić Kindle'a; CSS nie zmienia rotacji systemowego framebuffera. Rozszerzenie [KWS Screen Guard](kual-extensions/kws-screen-guard/README.md) może tymczasowo ustawić `powerd.preventScreenSaver`, po czym użytkownik uruchamia aplikację ręcznie z KWebBrew. Ustawienie jest odwracane z KUAL i nie jest włączane automatycznie.

KWebBrew nie zapewnia natywnego fullscreen ani poziomej rotacji na KT4. Do sprawdzenia
renderowania bezpośrednio przez `eips` przygotowano osobne, statyczne
[KWS Native Preview](kual-extensions/kws-native-preview/README.md). To tylko wzorzec testowy, nie
pogodynka i nie zmienia ustawień urządzenia.

## Zawartość

```text
apps/pl.kindle.weather/
  manifest.json
  index.html
  config.local.js
  config.json
  icon.svg
  css/style.css
  js/*.js
```

Wdrożenie jest odwracalne przez późniejsze usunięcie wyłącznie katalogu `apps/pl.kindle.weather` z Kindle. Nie zmienia to plików KWebBrew ani MKK.

## Raporty

- [Poprawa interfejsu i walidacja](KINDLE-UI-IMPROVEMENTS.md)
- [Wykonalność ekranu uśpienia](SCREENSAVER-FEASIBILITY.md)
- [Plan badań pełnego ekranu i orientacji](FULLSCREEN-INVESTIGATION-PLAN.md)
- [Rozszerzenia KUAL](kual-extensions/README.md)
