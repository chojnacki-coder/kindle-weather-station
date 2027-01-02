# Start nowego projektu na Kindle

Przewodnik oparty na sprawdzonym projekcie stacji pogodowej. Potwierdzone
informacje dotyczą tylko **Kindle Basic 10 (KT4), FW 5.16.2.1.1** z
LanguageBreak, KUAL i MKK/hotfixem. Na innym modelu lub firmware sprawdź
wszystko od nowa. Instrukcja nie obejmuje jailbreaka.

Wdrażanie tej aplikacji opisuje [DEPLOYMENT.md](DEPLOYMENT.md).

## 1. Zasady bezpieczeństwa

- Zaczynaj od odczytu; potem małe, odwracalne eksperymenty.
- Bez świadomej decyzji nie rób: jailbreaka i hotfixów, zmian wygaszacza
  systemowego, zatrzymywania Frameworka, zmian w `powerd`, zapisu do
  framebuffera lub sysfs, edycji plików systemowych.
- Każdy eksperyment ma własny folder w `extensions/`, wyjście i sposób
  usunięcia. Nic nie startuje automatycznie.
- Testy na komputerze nie potwierdzają działania na Kindle.

## 2. Co sprawdzono na KT4

| Temat | Wynik |
| --- | --- |
| Architektura | ARMv7l, Linux 4.1.15, BusyBox |
| Ekran | 600 × 800, 8 bpp, `lineLength=608`, `currentRota=3` |
| Narzędzia | są: `sh`, `awk`, `curl`, `wget`, `eips`, `lipc-*`; brak: `jq`, Pythona, `rtcwake` |
| Grafika | FBInk (wariant `PW2`) działa; statycznego `musl` nie używaj |
| `eips` | obrazy 600 × 800 i 800 × 600 były przycięte |
| Orientacja pozioma | obróć obraz o 90° przed wyświetleniem; rotacji framebuffera nie testowano |
| KWebBrew | uruchamia HTML/JS i pobiera dane; brak pełnego ekranu i orientacji |
| Mesquite / WebLaunch | próba wycofana, nie dała rozwiązania |

## 3. Wybór technologii

- **Pełny ekran, dashboard, zegar, panel:** KUAL + skrypt `sh` + FBInk.
  Sprawdzone w tym projekcie.
- **Szybki prototyp w HTML:** KWebBrew, jeśli paski przeglądarki nie
  przeszkadzają. Tylko stary JavaScript (ES5), układ bez flex i grid.
- **Nowe mechanizmy** (`eips`, Pillow, WebLaunch): traktuj jako eksperyment.

## 4. Szkielet rozszerzenia KUAL

```text
kual-extensions/moja-aplikacja/
  config.xml
  menu.json
  .gitattributes
  bin/start.sh
  README.md
```

`config.xml`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<extension>
    <information>
        <name>Moja aplikacja</name>
        <version>0.1</version>
        <author>Autor</author>
        <id>MOJA-APLIKACJA</id>
    </information>
    <menus>
        <menu type="json">menu.json</menu>
    </menus>
</extension>
```

`menu.json`:

```json
{
  "items": [
    {
      "name": "Moja aplikacja",
      "priority": 1,
      "items": [
        {
          "name": "Start",
          "priority": 1,
          "action": "/bin/sh",
          "params": "/mnt/us/extensions/moja-aplikacja/bin/start.sh",
          "exitmenu": true
        }
      ]
    }
  ]
}
```

`.gitattributes` (CRLF z Windows psuje skrypty na Kindle):

```text
*.sh text eol=lf
*.awk text eol=lf
*.conf text eol=lf
```

`bin/start.sh` — pierwszy test, tylko odczyt i zapis raportu na dysk USB:

```sh
#!/bin/sh
OUT=/mnt/us/moja-aplikacja.txt
{
    date
    uname -a
    cat /etc/prettyversion.txt
    for t in awk curl wget eips lipc-get-prop lipc-set-prop; do
        command -v "$t" || echo "missing: $t"
    done
    lipc-get-prop com.lab126.powerd state
} > "$OUT" 2>&1
```

Skopiuj folder do `extensions/`, wysuń Kindle, uruchom z KUAL, podłącz USB i
przeczytaj raport.

## 5. Kolejność prac

1. Raport z urządzenia (punkt 4).
2. Statyczny obraz testowy: ramka przy krawędziach i znaczniki rogów, żeby
   wykryć przycięcie i obrót.
3. Wyjście z aplikacji i przywracanie interfejsu — zanim powstanie pętla.
4. Pobieranie danych i zachowanie bez sieci.
5. Właściwy interfejs.
6. Dłuższy test na ładowarce.

Po każdym kroku zapisz wynik z Kindle w `PROJECT-STATE.md`, także nieudany.

## 6. Wzorce ze stacji pogodowej

Pełny kod: [live-loop.sh](../kual-extensions/kws-fbink-preview/bin/live-loop.sh),
[start-live.sh](../kual-extensions/kws-fbink-preview/bin/start-live.sh),
[restore-ui.sh](../kual-extensions/kws-fbink-preview/bin/restore-ui.sh).

- **Start:** sprawdź narzędzia i model urządzenia, nie pozwól na drugą kopię
  (plik PID), uruchom pętlę w tle przez `nohup` i poczekaj, aż KUAL się zamknie.
- **Pełny ekran:** wyłącz `pillow` i wstrzymaj `awesome`
  (`killall -STOP`), bo inaczej przebijają zegar i Wi-Fi.
- **Przywracanie:** jedna funkcja w `trap` dla każdego zakończenia; zachowaj
  poprzednią wartość `preventScreenSaver`, zanim ją zmienisz.
- **Wyjście:** czytaj dotyk i Power z `/dev/input/event*`. Samo sprawdzanie
  stanu `powerd` reagowało po 30–60 s.
- **Sieć:** limit czasu, pobieranie do pliku tymczasowego, zachowanie ostatnich
  poprawnych danych.
- **Dane:** bez `jq` wygodniejszy jest CSV przetwarzany przez `awk`.
- **E-Ink:** przy rzadkim odświeżaniu użyj pełnego błysku (`fbink -f`), żeby
  usunąć powidoki.
- **Testy:** atrapy narzędzi Kindle na komputerze, jak w
  [live-test.sh](../kual-extensions/kws-fbink-preview/tests/live-test.sh).

Powyższe kroki z `pillow`, `awesome` i `preventScreenSaver` to tymczasowe
ingerencje w interfejs — stosuj je świadomie i zawsze z przywracaniem. Jeśli
ekran przestanie reagować, przytrzymaj Power około 40 sekund.

## 7. Licencje

FBInk jest na licencji GPLv3+. Dołączając go, dodaj plik licencji, link do
źródeł i zapisz wersję oraz SHA-256. Tak samo sprawdź licencje czcionek i ikon.

## 8. Prompt startowy dla asystenta

```text
Projekt na Kindle Basic 10 (KT4), FW 5.16.2.1.1, z KUAL.
Cel: <opis>.
Przeczytaj docs/KINDLE-PROJECT-START.md i PROJECT-STATE.md.
Zacznij od raportu tylko do odczytu, potem małe, odwracalne PoC z wyjściem
i usunięciem. Bez mojej zgody nie zmieniaj systemu, nie commituj i nie
wypychaj. Nie uznawaj testów na komputerze za potwierdzenie działania na
Kindle.
```
