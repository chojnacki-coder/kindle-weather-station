# Wykonalność pogodowego ekranu uśpienia

## Wniosek

**Rekomendacja dla KT4 z firmware 5.16.2.1.1: NIE wdrażać obecnie screensavera pogodowego.** Nie ma potwierdzonego, zgodnego z tym konkretnym modelem i firmware rozwiązania, które spełniałoby warunek bezpiecznego, odwracalnego uruchomienia. Działający dashboard KWebBrew pozostaje rekomendowanym wariantem.

To nie jest stwierdzenie, że taki efekt jest technicznie niemożliwy. Oznacza, że publiczne informacje nie potwierdzają zgodności runtime screensavera z KT4/5.16.2.1.1; współczesny projekt hard-float deklaruje minimum firmware 5.16.3.

## Urządzenie i ABI

KindleModding identyfikuje Kindle 10. generacji jako KT4, platformę Rex, płytę Moonshine. Dla ABI istotne jest rozróżnienie targetów w źródłach KindleModding/KOReader: `kindlehf` jest opisany jako kompatybilny z Kindle na firmware `>= 5.16.3`; starsze urządzenia obsługuje target `kindlepw2`. Firmware urządzenia 5.16.2.1.1 jest poniżej progu `kindlehf`, dlatego dla niego należy używać klasyfikacji starej, soft-float gałęzi, a nie binariów `kindlehf`.

| Twierdzenie | Ocena | Podstawa |
| --- | --- | --- |
| KT4 to Kindle Basic 10. generacji na platformie Rex / płycie Moonshine | Potwierdzone w katalogu urządzeń KindleModding | katalog `kindles.json` |
| `kindlehf` jest targetem dla firmware od 5.16.3 | Potwierdzone w dokumentacji buildu KindleModding/KOReader | `kodev` |
| KT4 z 5.16.2.1.1 należy do starszej, soft-float gałęzi kompatybilności | Prawdopodobne na podstawie progu targetów społecznościowych; nie jest to pomiar binarium z urządzenia ani jawne potwierdzenie dla tej pary model/firmware | `kodev` + dokumentacja targetów |
| Konkretny zestaw loaderów/bibliotek w zainstalowanym systemie KT4 | Niezweryfikowane bez odczytu urządzenia; w tej pracy nie wykonano takiego odczytu | wymaga osobnego, zaakceptowanego testu |

Soft-float i hard-float są różnymi ARM ABI dla przekazywania wartości zmiennoprzecinkowych oraz zgodności z loaderem/bibliotekami. Zgodność procesora ARM sama w sobie nie wystarcza: binarium zbudowane dla `kindlehf` nie powinno być uruchamiane na firmware spoza zadeklarowanego targetu bez potwierdzonej warstwy zgodności. Nie należy dodawać symlinków do systemowego loadera ani modyfikować partycji systemowej jako obejścia.

## Rozwiązania

### 1. NiLuJe FW 5.x ScreenSavers Hack

- Wątek autora wymienia port dla KT, PW, PW2, KT2, Voyage, PW3, Oasis/Oasis 2, PW4 i KT3. Nie wymienia KT4.
- Główny post ma aktualizację z 2019 r.; obecność nowszych wpisów forum o innych modelach nie stanowi dowodu dla KT4.
- Rozwiązanie wymaga jailbreaka i plików instalacyjnych. Główny post ma sekcję instalacji ukrytą w spoilerze, więc dokładne wymagania instalatora nie są potwierdzone w dostępnej treści. We współczesnych wątkach KUAL i MRPI są wymieniane dla urządzeń testowanych przez autorów tych wpisów; nie potwierdzono, że te składniki są już zainstalowane ani że ich wersja działa na tym KT4.
- Wpis z 2025 r. opisuje próbę na Oasis 3/PW6 z FW 5.17+ i potrzebę `kindlehf`/loadera. To dowód na problemy ABI w nowszej gałęzi, nie instrukcja dla KT4.
- Zgodność modelu, ABI i firmware: **niepotwierdzona**. Nie rekomenduję instalacji ani przenoszenia binariów z PW4/KT3.
- Potencjalny konflikt: ingerencja w mechanizm systemowego screensavera; współistnienie z KWebBrew nie zostało zbadane.
- Wycofanie może wymagać oficjalnego uninstallera/odtworzenia stanu hacka; nie uznaję go za bezpiecznie odwracalny dla tego urządzenia bez testu zgodności.

### 2. Kindle Custom Screensaver (chengandre)

- Projekt deklaruje firmware `>= 5.16.3`, jailbroken Kindle i urządzenie zgodne z `kindlehf`. KT4 z 5.16.2.1.1 nie spełnia wymogu firmware.
- Opublikowana tabela testów nie wymienia KT4. Testy na nowszych Kindle nie potwierdzają zgodności tego urządzenia.
- Używa trzech ARM hard-float binariów (`screensaver_shield`, `screensaver_draw`, `fbink_hf`) i runtime’u reagującego na zdarzenia sleep/wake. Mechanizm rysuje wybrany plik PNG/JPEG w momencie uśpienia, a po wybudzeniu przywraca ekran.
- Instalacja ZIP wymaga jailbroken Kindle, skopiowania plików do `/documents`, `/extensions` i `/screensavers` przez USB oraz ręcznego otwarcia Scriptletu. Nie wymaga KUAL ani SSH według README. Alternatywna instalacja KPM wymaga KPM.
- Projekt deklaruje brak zmian boot/system, brak autostartu po restarcie i reset runtime’u po restarcie. To zalety projektu, ale nie rozwiązują niezgodności deklarowanego ABI.
- Ryzyko konfliktu z KWebBrew jest nieznane. Daemon tymczasowo manipuluje rendererami Blanket; nie ma testu ich współistnienia na KT4.

### 3. KWebBrew

KWebBrew uruchamia lokalne aplikacje HTML i opisuje API do odczytu plików. Nie dokumentuje API zapisu pliku PNG ani hooka zdarzeń sleep/wake. Dashboard może wyświetlać dane, ale jego JavaScript nie działa w czasie uśpienia. Sama aplikacja KWebBrew nie może więc być uznana za generator i przekazujący plik screensavera.

## Możliwość generowania obrazu pogodowego

1. **Przed uśpieniem:** obraz musi już istnieć w katalogu oczekiwanym przez zgodny screensaver. Obraz można byłoby przygotować na komputerze i skopiować ręcznie, albo użyć osobnego, zgodnego komponentu, który potrafi zapisać go na Kindle. Obecna aplikacja KWebBrew nie dostarcza udokumentowanego mechanizmu zapisu PNG do tego katalogu.
2. **Podczas pracy Kindle:** aplikacja mogłaby odświeżać dane w foregroundzie, ale wygenerowanie PNG i zapis do katalogu screensavera wymaga osobnego, zweryfikowanego API/programu. Aktualne zmiany tego nie implementują.
3. **Podczas uśpienia:** nie ma podstaw, aby zakładać działanie JavaScriptu KWebBrew albo odświeżanie sieci w tle. Projekt custom screensaver wyświetla istniejący obraz przy sleep; nie jest źródłem danych pogodowych i nie aktualizuje ich w stanie uśpienia.

## Porównanie architektur

| Wariant | Trudność | Ryzyko i ograniczenia | Ocena |
| --- | --- | --- | --- |
| 1. Dashboard jako aktywna aplikacja KWebBrew | Niska; działa już na urządzeniu według informacji użytkownika | Pogoda aktualizuje się tylko gdy aplikacja działa/urządzenie jest aktywne; UI nadal wymaga testu po poprawkach | **Rekomendowany** |
| 2. Statyczny ekran uśpienia, obraz aktualizowany przed sleep | Średnia | Wymaga zgodnego screensavera; nie ma potwierdzonego dla KT4 5.16.2.1.1. Aktualizacja obrazu musiałaby być ręczna lub używać dodatkowego komponentu | **Nie wdrażać obecnie** |
| 3. Dashboard aktywny + obraz pogodowy podczas sleep | Wysoka | Wymaga zgodnego screensavera oraz pewnego mechanizmu zapisu obrazu; działałby na ostatnich danych sprzed sleep, bez odświeżania w czasie sleep | **Nie wdrażać obecnie** |

## Najmniejszy sensowny kolejny krok

Nie instalować żadnego screensavera. Jeżeli użytkownik chce kontynuować badanie, najpierw należy uzyskać niezależne, wiarygodne potwierdzenie wsparcia KT4/5.16.2.1.1 przez konkretny soft-float screensaver i jego instalator. Dopiero po takim potwierdzeniu można przygotować osobny, odwracalny test manualnego, statycznego obrazu; wymagałby on osobnej zgody i nie powinien obejmować modyfikacji partycji systemowej.

## Źródła

- NiLuJe, [FW 5.x ScreenSavers Hack – główny post i lista modeli](https://www.mobileread.com/forums/showthread.php?t=195474).
- MobileRead, [wpisy 2025 o ABI i instalacji screensavera dla FW 5.17+](https://www.mobileread.com/forums/showthread.php?p=4488247#post4488247) — odnoszą się do innych urządzeń i nie potwierdzają KT4.
- KindleModding, [katalog urządzeń](https://github.com/KindleModding/kindlemodding.github.io/blob/main/static/kindles.json) — KT4 / platforma Rex / Moonshine.
- KindleModding/KOReader, [definicje targetów `kindlehf` i `kindlepw2`](https://github.com/KindleModding/koreader/blob/master/kodev) — próg `kindlehf` od FW 5.16.3.
- Cheng, [Kindle Custom Screensaver README](https://github.com/chengandre/kindle-custom-screensaver/blob/main/README.md) — firmware, urządzenia testowe, instalacja, działanie i binaria hard-float.
- Cheng, [runtime i skrypty screensavera](https://github.com/chengandre/kindle-custom-screensaver/tree/main/src/scripts) — mechanizm daemon/Blanket opisany jako niezweryfikowany pod kątem współpracy z KWebBrew na KT4.
- KindleModding, [KWebBrew README](https://github.com/KindleModding/KWebBrew/blob/d63656856fe11caf0f1b92ed7e703452cd841ec6/README.md) — lokalne aplikacje HTML i możliwości/ograniczenia API.
