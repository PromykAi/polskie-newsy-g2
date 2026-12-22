# Polskie newsy na Even G2

Nagłówki i zajawki z TVN24, GLOBEnergii i Gramwzielone na okularach Even Realities G2.

![Lista artykułów](docs/2-wszystkie.png)

## Obsługa

| Ekran | Przesunięcie | Dotknięcie | Podwójne dotknięcie |
| --- | --- | --- | --- |
| Menu | wybór serwisu | otwiera listę | zamyka aplikację |
| Lista | wybór artykułu | otwiera zajawkę | wraca do menu |
| Artykuł | przewija, potem następny lub poprzedni | wraca do listy | wraca do listy |

Listę można też przeglądać na telefonie. Dotknięty tam artykuł otwiera się na okularach.

## Widżet

Na pulpicie okularów pokazuje najnowszy nagłówek z każdego serwisu, a po rozwinięciu cztery nagłówki. Wymaga aplikacji Even Realities 2.5.0 lub nowszej.
Widżet wyświetla dane z `widget.json` według `public/widget/manifest.json` i `public/widget/layout.json`. Symulator nie pokazuje widżetów.

## Jak to działa

`.github/workflows/feed.yml` dwa razy na godzinę zbiera artykuły i zapisuje je w plikach `feed.json` i `widget.json` w gałęzi `feed`.
Aplikacja pobiera ten plik po otwarciu i potem co 15 minut. Repozytorium musi być publiczne, bo aplikacja czyta plik bez logowania.
TVN24 i GLOBEnergia są czytane z RSS, a Gramwzielone ze strony głównej, bo jego RSS jest pusty. Artykuły sponsorowane oznaczone na Gramwzielone są pomijane.
Gdy jeden serwis nie odpowiada, zostają jego poprzednie artykuły.

## Rozwój

```
npm install
npm run feed       # pobiera artykuły do feed.json i widget.json
npm run dev        # aplikacja lokalnie
npm run simulate   # symulator okularów
npm test
npm run pack       # polskie-newsy-g2.ehpk; najpierw podnieś version w app.json
```
