# PDF-edit

Edytor i zestaw narzędzi PDF po polsku, działający w przeglądarce. Pliki są
przetwarzane na urządzeniu użytkownika.

Projekt jest zmodyfikowaną wersją [BentoPDF](https://github.com/alam00000/bentopdf)
2.8.12 (commit `e31d002`), zaimportowaną 29.12.2026.

## Uruchomienie

Potrzebny jest [Node.js](https://nodejs.org/) 22 lub nowszy.

```bash
npm ci
```

```bash
npm run serve
```

Aplikacja będzie dostępna pod adresem <http://localhost:3000/pl/>.

## Zmiany względem BentoPDF

- polski jako język domyślny, gdy przeglądarka nie wskazuje innego obsługiwanego,
- domyślnie włączony tryb prosty (`SIMPLE_MODE`), bez części marketingowej,
- silniki WASM (Ghostscript, PyMuPDF, CoherentPDF) i czcionka Noto Sans dołączone do
  aplikacji zamiast pobierania z CDN,
- link do kodu źródłowego w stopce,
- usunięte automatyzacje GitHub autora; publikacja na GitHub Pages tylko ręcznie,
- brak reklam w trybie deweloperskim.

Oryginalna dokumentacja: [README.bentopdf.md](README.bentopdf.md).

## Licencja

[AGPL-3.0](LICENSE), tak jak BentoPDF. Kto udostępnia zmienioną wersję przez sieć,
musi udostępnić jej użytkownikom kod źródłowy.
