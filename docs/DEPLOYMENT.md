# Wdrożenie na Kindle — instrukcja

Dla Kindle Basic 10. generacji (KT4), firmware 5.16.2.1.1, z już działającymi
jailbreakiem, KUAL i MKK/hotfixem. Instrukcja nie obejmuje jailbreaka. Na innym
modelu lub firmware nie zakładaj zgodności.

## Który wariant

| Zmieniasz | Wariant na Kindle | Kopiujesz |
| --- | --- | --- |
| `kual-extensions/kws-fbink-preview/` | Stacja pogodowa (główny) | cały ten folder |
| `index.html`, `js/`, `css/`, `config.json` | KWebBrew (rezerwowy) | `apps/pl.kindle.weather` z ZIP |

Warianty są niezależne: stacja ma własny kod i ustawienia, więc zmiany w
aplikacji webowej (np. w rekomendacjach) jej nie zmieniają.

## Zasady przed każdym wdrożeniem

1. Przejdź testy na komputerze (niżej). Nie zastępują testu na Kindle.
2. Zatrzymaj wdrażaną aplikację na Kindle, zanim podłączysz USB.
3. Skopiuj obecnie zainstalowany folder z Kindle na komputer — to Twoja kopia
   zapasowa.
4. Kopiuj tylko folder danej aplikacji. Nie ruszaj MKK, KWebBrew ani innych
   rozszerzeń.
5. Po skopiowaniu bezpiecznie wysuń Kindle.

## Stacja pogodowa (KUAL + FBInk)

### Testy

W katalogu głównym repozytorium, w Git Bash:

```sh
sh kual-extensions/kws-fbink-preview/tests/live-test.sh
```

Oczekiwany wynik: `Live dashboard tests passed.`

### Ustawienia

W `live.conf`: nazwa i współrzędne lokalizacji, strefa czasowa, częstotliwość
odświeżania (`REFRESH_SECONDS`) i limit cykli (`MAX_CYCLES=0` — bez limitu).
Pliki `.sh`, `.awk` i `.conf` muszą mieć końce linii LF; przy edycji nie
zmieniaj ich na CRLF. Jeśli na Kindle masz własny `live.conf`, kopiowanie
folderu go nadpisze.

### Instalacja i aktualizacja

1. Podłącz Kindle przez USB.
2. Skopiuj folder `kual-extensions/kws-fbink-preview` do `extensions/`, przy
   aktualizacji na istniejący. Nie zmieniaj nazwy folderu.
3. Wysuń Kindle, włącz Wi-Fi i podłącz ładowarkę.
4. KUAL → **Kindle Weather Station → Start weather station**.

### Sprawdzenie na urządzeniu

- [ ] Obraz jest poziomy, pełny, bez przyciętych krawędzi.
- [ ] Nie przebijają zegar ani ikona Wi-Fi.
- [ ] Dane są aktualne i odświeżają się (domyślnie co 10 minut).
- [ ] Dotyk zamyka stację i wraca interfejs Kindle.
- [ ] Po ponownym uruchomieniu działają też Power i **Stop weather station**.

### Gdy coś nie działa

- Log: `/mnt/us/kws-fbink-live.log` (widoczny w głównym katalogu przez USB).
- „brak sieci” na ekranie: sprawdź Wi-Fi; ponowienie następuje po minucie.
- Ekran nie reaguje: przytrzymaj Power około 40 sekund (restart).
- Cofnięcie: skopiuj na Kindle kopię zapasową folderu.
- Usunięcie: usuń `extensions/kws-fbink-preview` i log.

## KWebBrew (wariant rezerwowy)

Brak pełnego ekranu i systemowej orientacji poziomej na KT4 to znane
ograniczenie, nie błąd wdrożenia.

### Budowanie i testy

Edytuj tylko źródła w katalogu głównym (styl pakietu:
`css/style.kwebbrew.css`). Pakietu i ZIP nie edytuj ręcznie. Kod musi być w
składni ES5 (bez `=>`, `let`, `const`, modułów). Nowy plik JS dodaj do
`index.html` i `tests/test-runner.html`.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\build-kwebbrew.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\build-kwebbrew.ps1 -Check
```

Testy w przeglądarce: uruchom serwer i otwórz
`http://127.0.0.1:8766/tests/test-runner.html`. Wszystkie testy muszą przejść.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tests\serve.ps1
```

### Instalacja i aktualizacja

1. Rozpakuj `kwebbrew-package/kwebbrew-weather-app.zip` na komputerze.
2. Podłącz Kindle i odszukaj katalog `apps` KWebBrew.
3. Zrób kopię obecnego `pl.kindle.weather`, a potem zastąp go folderem z ZIP.
4. Wysuń Kindle i otwórz w KWebBrew **Kindle Weather Station**.

Aby ekran nie gasł, użyj
[KWS Screen Guard](../kual-extensions/kws-screen-guard/README.md) i po
zakończeniu przywróć poprzednie ustawienie.

### Sprawdzenie na urządzeniu

- [ ] Widać temperaturę, 6 godzin, 5 dni i jakość powietrza.
- [ ] Stan połączenia pokazuje „online”.
- [ ] Działa przycisk odświeżania.

Pusty ekran lub trwałe „Pobieranie”: przywróć kopię. Lokalizacja wybrana na
urządzeniu ma pierwszeństwo przed `config.json`; użyj **Przywróć
Pragę-Południe**, żeby wrócić do domyślnej.

## Po udanym wdrożeniu

1. Zaktualizuj [PROJECT-STATE.md](../PROJECT-STATE.md) (co sprawdzono na Kindle)
   i [CHANGELOG.md](../CHANGELOG.md).
2. Przy nowej wersji zmień numer: dla stacji w
   `kual-extensions/kws-fbink-preview/config.xml`, dla aplikacji webowej w
   `config.json` i `manifest.json` (potem przebuduj pakiet).
3. Zrób commit i oznacz wydanie tagiem, np. `git tag v1.1.0`.
