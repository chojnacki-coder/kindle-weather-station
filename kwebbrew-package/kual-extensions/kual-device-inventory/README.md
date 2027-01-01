# Inwentaryzacja Kindle przez KUAL

Rozszerzenie KUAL zbiera informacje o ekranie i zasilaniu. Nie instaluje demona ani nie
zmienia ustawień Kindle.

## Zgodność i wymagania

- Cel: Kindle Basic 10 (KT4), firmware 5.16.2.1.1.
- Wymagane: działający jailbreak z aktualnym hotfixem, KUAL Booklet i MRPI.
- KUAL wskazuje, że KT4 z firmware 5.9+ wymaga Bookletu; dla KT4 zaleca poprawioną
  wersję `coplate`. Zwykły Booklet może otworzyć pusty ekran.
- Lista pakietów MobileRead podaje MRPI `1.7.N-r19303` i KUAL (coplate)
  `KUAL-c6ac782-20250419.tar.xz`. MRPI w wersji `1.7.N-r19303` opisano jako działający
  na FW 5.16.2.1.1 na PW3, ale nie znaleziono testu na KT4.
- Instalatory KUAL/MRPI nie są częścią tego katalogu.

## Instalacja KUAL krok po kroku

To zmienia oprogramowanie jailbreakowanego urządzenia. Najpierw zrób kopię ważnych
dokumentów. Nie wykonuj ponownie jailbreaka ani aktualizacji firmware w ramach tych
kroków.

1. **Potwierdź urządzenie i firmware.** Upewnij się, że to KT4 z FW 5.16.2.1.1.
   Zachowaj istniejący jailbreak. KUAL wymaga aktualnego hotfixa; według opiekuna KUAL
   KT4 powinien mieć go zainstalowanego w ramach jailbreaka. Jeśli nie wiesz, czy hotfix
   jest aktualny, zatrzymaj się i sprawdź to przed instalacją.
2. **Pobierz paczki z oficjalnego wątku snapshots.** Otwórz
   [listę KUAL/MRPI](https://www.mobileread.com/forums/showthread.php?t=225030) i pobierz
   `kual-mrinstaller-1.7.N-r19303.tar.xz` oraz KUAL (coplate)
   `KUAL-c6ac782-20250419.tar.xz`. Nie używaj lustra zewnętrznego ani zwykłego KUAL
   Kindlet/`.azw2` dla tego urządzenia.
3. **Skopiuj MRPI.** Rozpakuj archiwum MRPI na komputerze. Podłącz Kindle przez USB i
   skopiuj z archiwum foldery `extensions` oraz `mrpackages` do głównego katalogu
   Kindle'a. Łącz foldery, jeśli już istnieją; nie zastępuj ich w całości. Powinny
   powstać m.in. `/mnt/us/extensions/MRInstaller/` i `/mnt/us/mrpackages/`.
4. **Przygotuj poprawiony KUAL.** Rozpakuj archiwum KUAL (coplate) na komputerze.
   Skopiuj znajdujący się w nim plik `Update_KUALBooklet_..._install.bin` do
   `/mnt/us/mrpackages/`. Użyj pliku z archiwum `coplate`.
5. **Uruchom MRPI.** Bezpiecznie wysuń Kindle'a i odłącz USB. Na ekranie głównym
   Kindle'a (nie w Experimental Browser) wpisz `;log mrpi` w pasku wyszukiwania i
   zatwierdź. Poczekaj na zakończenie MRPI i powrót interfejsu. Nie przerywaj instalacji.
6. **Sprawdź KUAL.** Otwórz lokalną bibliotekę Kindle'a (w razie potrzeby filtruj po
   Active Content) i uruchom KUAL. Jeśli pojawi się błąd albo pusty ekran, zatrzymaj się:
   nie instaluj jeszcze rozszerzenia diagnostycznego ani innych paczek. Skorzystaj z
   [instrukcji KUAL dla KT4](https://www.mobileread.com/forums/showthread.php?t=203326)
   dotyczących poprawionego Bookletu i odzyskiwania.

## Uruchomienie diagnostyki

7. Podłącz Kindle ponownie przez USB. Skopiuj cały folder
   `kual-device-inventory` z repozytorium do `/mnt/us/extensions/`. Na Kindle powinny
   znaleźć się:
   - `/mnt/us/extensions/kual-device-inventory/config.xml`
   - `/mnt/us/extensions/kual-device-inventory/menu.json`
   - `/mnt/us/extensions/kual-device-inventory/bin/collect.sh`
   Skopiuj `collect.sh` bez otwierania i ponownego zapisywania go w edytorze tekstu;
   skrypt musi zachować zakończenia wierszy LF.
8. Bezpiecznie wysuń Kindle'a, otwórz KUAL i wybierz **KWS Device Inventory → Collect
   read-only inventory**.
9. Po zakończeniu ponownie podłącz USB i skopiuj z głównego katalogu plik
   `/mnt/us/kws-device-inventory.txt`. Prześlij jego treść do analizy. Na tym etapie nie
   instaluj FBInk, screensavera ani dashboardu pogodowego.

Jeśli MRPI zgłosi, że paczka nie pasuje do modelu/firmware albo interfejs nie wróci
normalnie, zatrzymaj się i zachowaj log MRPI. Nie próbuj innych paczek na chybił-trafił.

## Co zbiera skrypt

Skrypt zapisuje lub zastępuje jeden raport: `/mnt/us/kws-device-inventory.txt`. Nie
odczytuje haseł Wi-Fi, danych konta ani numeru seryjnego; nie łączy się z siecią i nie
zapisuje niczego w ścieżkach systemowych.

Raport zawiera firmware/kernel, informacje o framebufferze, możliwe atrybuty rotacji,
dostępne narzędzia, odczyt właściwości `powerd` oraz dostęp do wybranych ścieżek
zasilania/RTC. W sekcji `on-device-dashboard-tools` sprawdza obecność narzędzi, które mogą
być potrzebne do pobierania danych, parsowania JSON i renderowania na samym Kindle'u, a
`touch-event-handlers` podaje mapowanie kontrolera dotyku. To tylko odczyt nazw i ścieżek;
skrypt nie nasłuchuje dotyku, nie wywołuje setterów, nie obraca ekranu, nie rysuje po
framebufferze, nie zatrzymuje usług i nie usypia urządzenia.

## Usunięcie rozszerzenia

Przez USB usuń wyłącznie `/mnt/us/extensions/kual-device-inventory` i opcjonalnie
`/mnt/us/kws-device-inventory.txt`. To rozszerzenie nie tworzy plików systemowych.

## Źródła

- [Instrukcje KUAL i uwagi dla KT4](https://www.mobileread.com/forums/showthread.php?t=203326)
- [Lista paczek KUAL/MRPI](https://www.mobileread.com/forums/showthread.php?t=225030)
- [Paperwhite Weather: notatki o urządzeniu](https://github.com/estcarisimo/paperwhite-weather/blob/main/docs/DEVICE.md) — ten sam firmware, inny model Kindle'a
