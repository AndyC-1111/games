# Herní dílna

- Zachovej portál index.html, katalog a odkazy. Dílna žije ve studio/. Odkazy musí fungovat relativně pod /games/ na GitHub Pages.
- Piš krátkou češtinou pro osmileté děti. Velké dotykové cíle, ikony s textem, Android Chrome, mobil, tablet i počítač. Zachovej klávesnici, přeskočitelný úvod a dobrovolné mise.
- Zachovej tvorbu více her a úrovní, kreslení a mazání, zpět, světy, postavy, fyziku, pravidla, test s návratem a oba exporty. Sdílej herní logiku testu a samostatného HTML. Bez sestavování, používej HTML5, CSS, JS a Canvas.
- Zachovej čitelnost starších záloh a místních dat herni-dilna-v1. Při změnách verzuj formát, migruj bez ztrát a ověř obnovu. Nikdy tiše nepřepisuj nečitelná data. Kontroluj import, nevkládej uživatelský text jako HTML či kód. Zachovej varování a snadné zálohy.
- Bez účtu, serveru, placených služeb, sledování, reklamy, chatu, sběru osobních údajů, tajných klíčů nebo publikace z aplikace. Publikaci i sloučení do main musí schválit rodič. Připrav pull request.
- Před předáním ověř původní portál, mobilní i tabletové rozložení, dotyk a klávesnici, mapu, pohyb, kolize, mince, úrovně, obnovu po načtení, zálohy a offline HTML. Oprav chyby, zopakuj testy, uveď omezení a aktualizuj RODICE.md.

## Tvůrčí dílna a uložená data

- Nevnucuj jediný příběh ani herní cíl. Zachovej přeskočitelnou tvorbu od nuly, ukázky, kombinování světů a hrdinů, vizuální knihovnu a dobrovolné mise. Používej vlastní původní grafiku. Rodič nemá kvůli obrázku nebo pravidlu upravovat kód.
- V `studio/art.js` jsou stabilní identifikátory obrázků. Světy, odstíny a varianty v katalogu pouze doplňuj na konec. A označuje hrdinu, P plošinu, C poklad, H nebezpečí, E nepřítele, S start, F cíl a D dekoraci. Kód U s indexem od nuly odkazuje na kresbu v projektu. Funkci určuj přes `art.role`. Neměň při úpravě kresby její funkci pro dříve umístěné objekty.
- `studio/model.js` převádí verzi 1 do verze 2 v paměti. Ponech klíč `herni-dilna-v1`, původní data nezapisuj při samotném otevření. Ověř celý projekt včetně odkazů na kresby, velikostí map, pravidel a palety. Do dat přijímej pouze známé položky. Zachovej ochranu proti přepisu jinou kartou, varování a možnost zálohy i při chybě zápisu.
- `studio/workshop.js` obsluhuje průvodce, knihovnu a kreslení. `studio/editor.js` spravuje mapy, úpravy, knihovnu projektů a soubory. Samostatný export obsahuje funkce `artwork` a `engine`. Musejí běžet bez editoru a bez sítě. Nikdy nespouštěj obsah zálohy jako kód. Události a akce přijímej jen z pevného výčtu. V HTML escapuj i znak menší než v serializovaných datech.
- Pro regresní test z kořene spusť `python tests/studio.py` v prostředí s Playwrightem pro Python a Chromiem. Závislosti testu nepatří do aplikace. Dále ověř přetrvání kresby po restartu, obě orientace tabletu, dvě karty a obnovu předchozích záloh.
