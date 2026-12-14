# Herní dílna pro rodiče

Otevřete na portálu **Herní dílna**. Nahoře přepište jméno hry. V nabídce **Moje hry** lze založit další hru nebo přepnout na starší. Projekty patří konkrétnímu prohlížeči a adrese webu. Smazání dat, soukromé okno nebo ztráta zařízení mohou znamenat ztrátu her.

- U každé hry zvolte **Moje hry → Stáhnout zálohu**. Soubor JSON uschovejte mimo zařízení. **Načíst zálohu** vytvoří další kopii. Při hlášení „Neuloženo“ zálohujte před zavřením stránky.
- Úpravy dělejte v jedné kartě. Před zavřením počkejte na „Uloženo“. Při změnách v jiné kartě nejdřív stáhněte zálohy všech rozpracovaných her v kartě s varováním. Potom ji obnovte a načtěte potřebné zálohy jako kopie. Při poškození knihovny dílna chrání původní data před zápisem. Zálohujte čitelné hry a ověřte kopie v jiném prohlížeči.
- Ve Stavění vyberte dílek a klepněte do mapy. Na klávesnici přejděte tabulátorem na mapu, šipkami vyberte místo a Enterem položte dílek. Guma maže, Zpět vrací i přidání úrovně. Každá úroveň má 14 × 8 polí, hra nejvýše 30 úrovní.
- **Vyzkoušet hru** začíná ve vybrané úrovni. Pro celou zkoušku vyberte první. Pohyb ovládají šipky, skok šipka nahoru nebo mezerník. Na dotykové obrazovce podržte směr a druhým prstem skočte. Nepřátelé stojí na místě. Ověřte, že ze startu lze dojít k vlajce a případně sebrat všechny mince.
- **Moje hry → Stáhnout hru (HTML)** uloží samostatnou hru od první úrovně. Otevřete ji v prohlížeči. K dalším úpravám potřebujete JSON.

## Veřejný katalog spravuje rodič

1. Vyzkoušejte všechny úrovně, zkontrolujte název bez osobních údajů. Publikujte pouze vlastní HTML přímo z dílny. Cizí HTML může na stejné doméně číst i přepsat místní hry. Zálohy JSON nezveřejňujte. Veřejná stránka běží u GitHubu, který při návštěvě zpracovává IP adresu. Dílna sama neposílá projekty na server. GitHub používejte jen na zařízení pod kontrolou rodiče.
2. Přejmenujte soubor třeba na les.html. V AndyC-1111/games vytvořte z main větev hra-les. Na této větvi v kořeni zvolte **Add file → Upload files**, nahrajte les.html a potvrďte **Commit changes**.
3. Ve stejné větvi otevřete index.html a klikněte na tužku. Hned za značku `<div class="grid">` vložte kartu a změnu uložte do hra-les.

```html
<article class="slot"><span>🌲</span><h3><a style="color:white" href="./les.html">Lesní výprava</a></h3><p>Doskoč k vlajce!</p></article>
```

4. **Compare & pull request → Create pull request** do main. Zkontrolujte oba soubory v **Files changed**. Po schválení rodičem použijte **Merge pull request → Confirm merge**.
5. Pokud Pages ještě neběží, v **Settings → Pages → Deploy from a branch** nastavte main a /(root), potom **Save**. Po dokončení nasazení v **Actions** ověřte odkaz na https://andyc-1111.github.io/games/. Veřejná hra bude dostupná každému s odkazem.
