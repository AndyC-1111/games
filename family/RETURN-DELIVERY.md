# Soukromé doručení hry do dílny

Rodič v `/rodic` nahraje jednu zálohu JSON a výslovně vybere dílnu. Operace `/deliver` vyžaduje stávající rodičovský klíč ADMIN. V D1 přibude pouze řádek ve stávající tabulce `games`, se stavem `delivered`. Nejde o zveřejnění a není nutné měnit schéma, šifrované párovací údaje, DB binding ani tajnou proměnnou ADMIN. Spárovaná dílna přijme kopii přes stávající `/mine` a `/restore`; po uložení potvrdí `/accept`. Stavy `delivered` a `received` se nezobrazují v `/public`, nejsou přístupné přes `/play` ani `/preview` a nelze je přímo publikovat přes `/decision`. Novou publikaci lze jako dříve poslat z dílny rodiči. Odebrání zásilky nemaže lokální kopii.

## Nasazení po schválení rodiče

Cloudflare Worker `rodinna-herna`: nahradit pouze zdroj `worker.mjs` v editoru existujícího Workeru. Zachovat stávající binding `DB` i tajnou proměnnou `ADMIN`. Nezakládat novou databázi. Po nasazení ověřit rodičovskou stránku a veřejný seznam. Po aktualizaci obou dílen ověřit přenos nepublikované malé hry do vybrané dílny. Nedoplňovat ani neodhalovat rodičovský klíč v kódu. Stávající scope spárování se nemění.

## Testy

- Node.js ≥22.13: `node family/test-worker.mjs` (lokální SQLite napodobuje D1; žádné skutečné přístupové údaje).
- Při dvou lokálních checkoutech aktualizovaných dílen a nainstalovaném Playwright/Chromiu: `FAMILY_GAMES_DIR=/cesta/games FAMILY_AGNES_DIR=/cesta/agnes-game-studio python family/test-browser.py`. Test spustí lokální HTTP server, ověří rodičovský upload, příjem oběma dílnami, odmítnutí při chybě zápisu, zachování původní hry, potvrzení a původní odesílání ke schválení. Volitelný argument je cesta k lokální záloze pro kontrolu skutečného přenosu. Test nikdy nezasahuje do produkčního Workeru.
