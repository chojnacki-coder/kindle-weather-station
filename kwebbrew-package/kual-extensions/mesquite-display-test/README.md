# Mesquite Display Test

Minimalny, ręcznie uruchamiany PoC aplikacji Mesquite dla Kindle KT4. Ładuje
osobną stronę `mesquite-probe.html` z katalogu istniejącej aplikacji KWebBrew;
strona pokazuje ścieżkę wejściową i przycisk żądający zamknięcia aplikacji
przez Pillow/appmgrd.

To nie jest test fullscreen ani landscape. Nie zawiera pogody, nie zmienia
orientacji, nie ukrywa status bara, nie ustawia `powerd` i nie modyfikuje
framebuffera. Skrypt nie tworzy ani nie usuwa reguł udev.

## Status dowodów

Potwierdzone z przekazanych informacji o KT4/FW 5.16.2.1.1:

- istnieją `/usr/bin/mesquite` i `/var/local/mesquite`;
- istnieją `Kindle.js`, `applicationManager.js` oraz wskazane przez użytkownika
  biblioteki urządzenia;
- zidentyfikowano `kindle.device.setOrientation(orientation)` i symbole
  orientacji, ale ich działanie nie zostało przetestowane.

Niepotwierdzone na fizycznym KT4:

- renderowanie strony. Rejestracja i `load` się powiodły, ale `go` zakończył
  się błędem `Content uri did not resolve to a valid local path`. Błąd
  wystąpił dla względnego `index.html`, absolutnego `file://` URI w katalogu
  rozszerzenia oraz osobnego probe w katalogu KWebBrew. Read-only raport
  potwierdził obecność plików i tryb `777`; brak pliku ani zwykłe uprawnienia
  nie wyjaśniają błędu resolvera.
- czy wiadomość Pillow i `nativeBridge.setLipcProperty()` z przycisku
  `Exit to KUAL` zatrzyma aplikację;
- czy zatrzymanie aplikacji przywróci KUAL, a nie ekran Home;
- działanie fullscreen, landscape i mapowanie dotyku.

**Bieżący status:** test jest zarejestrowany na urządzeniu, ale Mesquite nie
rozwiązuje lokalnego URI. Nie wybieraj ponownie **Start display test** ani
wariantu **direct**. Następny bezpieczny krok to **Unregister test
application** w KUAL; zachowaj katalog stanu i kopie baz. Poniższe kroki
instalacji i startu opisują pierwotną procedurę PoC, a nie zalecenie ponowienia
testu na tym KT4.

Instalator sprawdza wymagane pliki, uprawnienia, schemat i integralność
`appreg.db`. Jeśli wymagania się nie zgadzają, przerywa przed zmianą bazy.
Stan i kopia bazy są przechowywane w `/var/local/mesquite-display-test-state/`.
Na sprawdzonym KT4 `/var/local` jest zapisywalny, należy do systemowego
`framework:javausers` (UID 9000/GID 150), a `appreg.db` jest już zapisywalny
przez tę samą grupę. Skrypt akceptuje tylko dokładnie te metadane rodzica i
pliku `appreg.db`; stan jest root-owned z trybem 0700, kopie z trybem 0600.
Grupa `javausers` ma zapis do katalogu nadrzędnego i może podmienić wpis
katalogu stanu; to odpowiada istniejącej granicy zaufania `appreg.db`, która
jest również zapisywalna dla tej grupy. Nie używaj tego modelu na urządzeniu
wieloużytkownikowym ani gdy członkowie `javausers` nie są zaufani. Skrypty
odrzucają nieprawidłowe, niekompletne i powielone pola stanu oraz katalogi,
dowiązania symboliczne i pliki o nieoczekiwanym typie lub uprawnieniach.
Wycofanie usuwa tylko dwa rekordy properties i jeden handler zgodne z tym
zapisem. Nie przywraca całej kopii bazy i nie usuwa plików współdzielonych.
Kontrole nie chronią przed podmianą samych plików rozszerzenia na pamięci USB
przez osobę zdolną zmienić je przed uruchomieniem z KUAL.

## Wymagania

- Kindle KT4 z firmware 5.16.2.1.1 i działającym KUAL;
- skrypty `.sh` muszą zachować zakończenia linii LF (nie CRLF), aby
  interpreter `/bin/sh` Kindle mógł je poprawnie parsować;
- `/usr/bin/mesquite`, `/usr/bin/sqlite3` i `/usr/bin/lipc-set-prop`;
- zapisywalny `/var/local/appreg.db` i schemat z tabelami `handlerIds` oraz
  `properties(handlerId, name, value)`;
- dokładny, potwierdzony układ `/var/local` i `appreg.db` opisany powyżej
  oraz BusyBox `stat -c`;
- pliki Mesquite: `Kindle.js`, `logging.js`, `eventing.js`, `object.js`,
  `storage.js` i `applicationManager.js`;
- możliwość zapisu do katalogu pamięci USB `/mnt/us`.

Nie instaluj żadnego pakietu, jailbreaka, hotfixa ani MKK dla tego testu.
Instalator nie używa `mntroot`, nie zapisuje do `/etc`, `/lib`, sysfs ani
framebuffera i nie zmienia `powerd`.

## Instalacja ręczna

1. Skopiuj cały katalog `mesquite-display-test` do
   `/mnt/us/extensions/mesquite-display-test/`. Nie zmieniaj nazwy.
   Skopiuj też tylko nowy plik
   `kwebbrew-package/apps/pl.kindle.weather/mesquite-probe.html` do
   `/mnt/us/apps/pl.kindle.weather/mesquite-probe.html`. Nie zastępuj ani nie
   edytuj istniejącego `index.html`, manifestu ani zasobów KWebBrew. Plik
   probe nie jest używany przez zwykły start KWebBrew.
   Najpierw uruchom **Write diagnostic report**. To próba odczytu bez
   rejestracji i bez zmian systemowych; plik wynikowy
   `/mnt/us/kws-mesquite-diagnostic.txt` powinien pojawić się w katalogu
   głównym pamięci USB. Raport pokazuje metadane katalogów i plików aplikacji,
   w tym KWebBrew `mesquite-probe.html`, bo test `readable` wykonany jako root
   nie potwierdza dostępu użytkownika framework, pod którym startuje Mesquite.
   Następnie uruchom **Debug registration state**. Zapisuje tylko raporty
   `/mnt/us/kws-mesquite-register-debug.txt` i
   `/mnt/us/kws-mesquite-register-debug.trace`; nie zmienia `appreg.db`,
   nie tworzy stanu rejestracji i nie uruchamia Mesquite. Raport zawiera
   również odczyt metadanych wybranych katalogów systemowych, aby sprawdzić,
   czy istnieje bezpieczny katalog na stan i kopię bazy.
   Po błędzie uruchom **Collect startup error logs**. Zbiera wyłącznie
   odczytowe informacje i zapisuje je w
   `/mnt/us/kws-mesquite-error-diagnostics.txt`.
2. Bezpiecznie wysuń Kindle'a, odłącz USB i otwórz KUAL.
3. Wybierz **Mesquite Display Test → Register test application**. To jawna
   czynność użytkownika; nic nie instaluje się automatycznie.
4. Instalator akceptuje wyłącznie potwierdzony układ KT4. Tworzy prywatny
   katalog stanu i sprawdzoną kopię `appreg.db` w
   `/var/local/mesquite-display-test-state/`, a następnie dodaje tylko własne
   rekordy. Jeśli metadane różnią się od odczytanych, przerywa bez zmiany bazy.
5. Jeśli rejestracja zakończy się powodzeniem, wybierz
   **Mesquite Display Test → Start display test (appmgrd)**.
   Skrypt zapisuje `/mnt/us/kws-mesquite-display-test-start.txt` z wynikiem
   wywołania appmgrd; nie dodaje to kolejnych zmian systemowych.
   Nie uruchamiaj wariantu **direct**: jego bezpieczne zamknięcie nie zostało
   potwierdzone.
6. Strona powinna wyświetlić `MESQUITE PATH PROBE`. Przycisk **Exit to KUAL**
   używa wzorca wiadomości Pillow z WebLaunch do wywołania
   `nativeBridge.setLipcProperty()` dla `appmgrd stop`. Ta metoda i powrót
   do KUAL nie są potwierdzone na KT4. Nie używa `nativeBridge.hideMe()` ani
   `nativeBridge.showMe()`.
7. Potwierdź, czy po zamknięciu wrócił KUAL. To zachowanie jest hipotezą do
   sprawdzenia na urządzeniu, a nie deklarowaną funkcją.
8. Po zamknięciu wybierz **Mesquite Display Test → Unregister test
   application**. Zachowaj katalog stanu i kopie baz do czasu potwierdzenia,
   że KUAL i Kindle działają normalnie.

## Wycofanie i błędy

`Unregister test application` tworzy kopię bazy sprzed wycofania, sprawdza
zapis instalatora i bieżące wartości rekordów, a następnie usuwa wyłącznie
własny handler i własne wpisy `command` oraz `unloadPolicy`. Nie przywraca
całego `appreg.db`, bo mogłoby to skasować późniejsze zmiany innych
aplikacji.

Jeśli identyfikator był już użyty, stan rejestracji się nie zgadza, kopia jest
brakująca/uszkodzona lub znaleziono dodatkowe/zmienione rekordy, skrypt
przerywa bez ich usuwania. Zachowaj `/var/local/mesquite-display-test-state/`
i log KUAL do ręcznej analizy; nie uruchamiaj `uninstall.sh` WebLaunch ani
nie odtwarzaj całej kopii bazy. Dane stanu i backupy pozostawione przez
wcześniejszą wersję w `/mnt/us/mesquite-display-test-state/` nie są
migrowane ani zaufane; w takim przypadku wymagany jest ręczny przegląd.

Jeżeli strona się uruchomi, ale przycisk wyjścia nie zadziała, test nie
potwierdza bezpiecznego zamknięcia. Nie wykonuj kolejnych prób, nie zmieniaj
ustawień systemowych i nie zakładaj, że sleep/wake przywróci KUAL.

Po udanym wyrejestrowaniu można przez USB usunąć wyłącznie
`/mnt/us/extensions/mesquite-display-test/`. Kopie `appreg.db` i stan
pozostaw do czasu osobnej decyzji o ich usunięciu.

Po pierwszym błędzie `Application Error` konfiguracja włączyła Mesquite debug
oraz jawne messaging dla własnego ID i Pillow, zgodnie ze wzorcem WebLaunch.
Kolejne próby z URI względnym, absolutnym oraz probe w katalogu KWebBrew
zakończyły się tym samym błędem resolvera. Przycisk wyjścia pozostaje
nieprzetestowany; nie uruchamiaj go ani Mesquite ponownie bez nowej,
potwierdzonej hipotezy.

## Powtarzalne kontrole bezpieczeństwa

Uruchom `bash tests/security-validation.sh` w środowisku POSIX. Test sprawdza
poprawny stan i backup, zmienioną ścieżkę, zdublowane pole, dowiązania
symboliczne oraz przerwanie przed odczytem rekordów po błędnym
`integrity_check`. Używa atrap `stat` i SQLite; nie potwierdza zachowania
BusyBox ani SQLite na Kindle i nie wykonuje operacji na urządzeniu.

## Kryteria fizycznego testu

1. Pozycja **Mesquite Display Test** pojawia się w KUAL; pozostałe pozycje
   pozostają bez zmian.
2. Rejestrator kończy się powodzeniem tylko przy wolnym ID i zachowuje
   poprawną kopię bazy.
3. Mesquite uruchamia zarejestrowaną stronę, a napis jest czytelny.
4. Przycisk wyjścia zamyka app i przywraca KUAL bez restartu, zmian systemowych
   lub ręcznej ingerencji w ustawienia.
5. `Unregister test application` usuwa wyłącznie własne trzy rekordy; inne
   wpisy pozostają niezmienione.

Do czasu wykonania testu na fizycznym KT4 nie deklaruj działania Mesquite,
wyświetlenia HTML ani bezpiecznego powrotu do KUAL.
