// Pořadí obrázků je součástí formátu záloh. Nové varianty přidávej na konec.
function artwork(){
  const worlds=['Kouzelný les','Oběžná dráha','Hrad v mracích','Pyramidy','Pravěk','Korálový útes','Továrna','Ledovce','Noční město','Cukrová země','Sopky']
  const catalog={
    A:['Robot','Liška','Ušák','Dinosaurus','Astronaut','Marťan','Kočka','Pes','Žába','Ponorka','Duch','Kouzelník','Rytíř','Drak','Ninja','Chobotnička'],
    P:['Zdejší půda','Dřevo','Oblak','Kov','Listí'],
    C:['Mince','Krystal','Hvězda','Vejce','Fosilie','Klíč','Jablko','Srdce','Kolečko','Baterie','Truhla','Hůlka','Diamant'],
    H:['Bodláky','Oheň','Blesk','Kyselina'],
    E:['Roháč','Netopýr','Sliz','Pavouk','Hlídač'],
    S:['Start','Šipka','Rampa'],
    F:['Vlajka','Portál','Dveře','Koruna','Raketa'],
    D:['Květina','Houba','Strom','Obláček','Bubliny','Krystalky']
  }
  const colors=['transparent','#201839','#ffffff','#ff506a','#ff953e','#ffda4e','#b5ff51','#20cd88','#64ffff','#3996ff','#6654d9','#bc83ff','#ff8ac6','#a86447','#754430','#9db4cd']
  const palettes=[
    ['#503593','#ff9991','#854b9c','#413775','#142850','#61efb3'],
    ['#090d40','#6949ac','#503e92','#302d69','#191b49','#83dbff'],
    ['#295ba0','#ffcf93','#9577ae','#574775','#292448','#fbc35b'],
    ['#db5268','#ffe591','#ef885c','#b34456','#562948','#ffd373'],
    ['#038598','#fded98','#6bb66d','#237963','#10484d','#d5f454'],
    ['#25dfd7','#0a326f','#136da0','#194477','#152955','#ff809d'],
    ['#25374e','#ffa35c','#745e68','#434557','#202837','#ffb81b'],
    ['#3b5aca','#8df6f6','#b1e6ff','#548cd0','#2c439b','#efffff'],
    ['#241357','#f469ad','#693e98','#412974','#151735','#ec77ed'],
    ['#9b69e6','#ffe5dc','#ff8eb2','#b458ad','#763482','#fff2c0'],
    ['#35183b','#ff6726','#bb3448','#782441','#341630','#ff7134']
  ]
  // Nová čísla až za původní světy kvůli uloženým hrám.
  const firstQuiet=worlds.length
  worlds.push('Mlžné štíty','Tichá zátoka','Levandulové kopce','Polární noc','Písečné vlny','Bambusový háj')
  palettes.push(
    ['#456381','#8297a2','#708fa1','#405c77','#273d58','#aff1da'],
    ['#285369','#5e9197','#517e8a','#305d72','#153c55','#a3e9ee'],
    ['#574e79','#9985a0','#866f99','#564978','#392d56','#f3c3ef'],
    ['#192846','#46577a','#465a79','#314466','#192a50','#98dbff'],
    ['#856073','#bd937b','#ac7f76','#82576a','#593f56','#ffda91'],
    ['#275357','#678e79','#4f7f72','#335c55','#203d47','#aee79c'])
  const paints=['#1d2945','#354e70','#5787a0','#8ab7ce','#346463','#70a58a','#b3cc96','#51416b','#9677a6','#c18ca0','#e2ac80','#f3dbac','#d5e0e7','#786058','#433d50','#25263a']
  const code=(r,i)=>i?r+i:r
  // Vlastní pixelové předlohy. Zápis po řádcích, tečka je průhledná.
  // U symetrických strojů je uložená jen levá polovina.
  const pixels=new Map(),groups={}
  function add(group,name,palette,pattern,kind='A',orientation=''){
    const id=code(kind,catalog[kind].length)
    catalog[kind].push(name)
    ;(groups[group]??=[]).push(id)
    let rows=pattern.split('/')
    const width=Math.max(...rows.map(s=>s.length))
    if(orientation==='mirror')rows=rows.map(s=>s.padEnd(width,'.')+[...s.padEnd(width,'.')].reverse().join(''))
    const w=orientation==='mirror'?width*2:width
    const dots=[]
    rows.forEach((s,y)=>[...s].forEach((v,x)=>{
      if(v!=='.')dots.push([16-w+x*2,16-rows.length+y*2,v])
    }))
    pixels.set(id,{dots,palette,orientation})
    return id
  }
  const space='Vesmír',air='Letadla',sea='Voda',road='Vozidla',tales='Zvířata a fantazie'
  const ship=(group,name,palette,pattern)=>add(group,name,palette,pattern,'A','mirror')
  const side=(group,name,palette,pattern)=>add(group,name,palette,pattern,'A','side')
  ship(space,'Hvězdný šíp','29a85','......1/.....11/.....14/....114/...3.13/..13.11/.111122/1111222/1133322/13.3555/...35/....5')
  ship(space,'Kosmická stíhačka','34285','......1/.....11/.....14/.4...14/.1..313/.11.311/.111122/1111222/1233322/33..315/....355/.....5')
  ship(space,'Raketa Kometa','23584','.....22/....222/...1111/...1144/...1433/...1433/...1144/..21111/..22111/.222222/.2..333/....355/.....35/......5')
  ship(space,'Průzkumník','8a295','..1/..1...3/.11..33/.12..34/.122234/.112222/.133333/..22222/...5.35/.....55')
  ship(space,'Měsíční kluzák','ab285','......3/.....33/....133/...1144/..11144/.111211/1111222/1333322/33..133/.....55')
  ship(space,'Sluneční plachta','54c82','1.....5/11...55/111..54/1111.54/1122233/1222233/1222.55/12...55/1....33/.....44')
  add(space,'UFO','a8b65','.....2222/....244442/...24454442/..1133333311/.113311113311/15511555511551/.333333333333/...22....22')
  add(space,'Mimozemská loď','768c5','1..........1/11..2222..11/.1122332211/.1223443221/112244442211/1.11222211.1/...111111/..22.55.22/.22..55..22')
  add(space,'Dron','fa852','2222......2222/.11........11/..1331111331/...11222211/....124421/....115511/...2......2/..22......22')
  add(space,'Mateřská loď','a9b85','.....3443/..1.334433.1/.113334433311/11112222221111/21242455424212/.222111111222/..3333333333/....115511/....4.55.4')
  ship(air,'Proudové letadlo','2f985','......1/......1/.....11/.....14/....214/...2111/..21111/1211111/1222221/....231/...2322/..222.5')
  ship(air,'Dopravní letadlo','29385','......1/.....11/.....14/.....11/..1..13/..1.111/.111111/1111111/22..111/.....11/....213/...2223/......3')
  ship(air,'Červený dvojplošník','32584','...2222/.....33/.111111/1111111/3323321/.....14/.....14/..22211/.111111/.....11/....222/....333')
  ship(air,'Větroň','82594','......1/.....11/....112/..11112/1111112/3333333/.....21/......1/....222')
  side(air,'Vrtulník','53281','..3333333333/.......2/......1111/2....111444/222211114444/....21111111/.....222222/......3..3/....33333333')
  side(air,'Vzducholoď','54283','..1111111/.133111111..2/1331111111222/1111111111122/.222222222..2/...2..2/...3443/...3333')
  add(air,'Létající robot','92845','.....1/....212/1..22222..1/11224442211/11.13331.11/.111222111/...21112/..22.5.22/..5.....5')
  add(air,'Horkovzdušný balón','35482','...1111/.11233211/.12233221/1122332211/1122332211/.12233221/..123321/...1111/...4..4/...5555/...2222')
  ship(sea,'Motorový člun','23985','......1/.....11/....211/...2111/...2144/...2133/...2111/...2222/....333/...4.4./.....4')
  side(sea,'Pirátská loď','d2531','......11/......144/..2...1/..22.155555/..22.152525/.222.155555/2222.12222/......1/311111111113/.1331331331/..11111111/444444444444')
  side(sea,'Parník','29384','...22.22/..33.33/..33.33/..1111111/.144144141/.1111111111/2222222222222/.23333333332/..222222222/4444444444444')
  side(sea,'Hlubinná ponorka','65a82','.....111/.....1/...11111/2.11111111/22134413441/221344134411/2.11111111/...222222')
  side(sea,'Žralok','f9281','.....1/.....11/1...11111/11.11111111/111111111511/.122211133333/11.333331313/1....11/......1')
  add(sea,'Mořská příšera','76c82','..2......2/..12222221/.1122112211/.1144114411/.1144114411/..11133111/.1115555111/11.131.131.1/1..13..13..1/..31....31')
  side(sea,'Plachetnice','28c54','.....3/....13/...1133/..111332/.11113322/1111133222/.....3/44444444444/.333333333/..2222222')
  add(sea,'Rejnok','9a825','......1/1....111....1/11..13131..11/1111144411111/.22211111222/...2211122/.....212/......2/......2')
  ship(road,'Závodní auto','32f85','..22222/....111/.33.111/.331114/.331144/....113/....111/.331111/.331222/..22222')
  ship(road,'Motorka','54821','......5/.....11/....311/...3311/.....44/....222/....211/.....11/......5/......5')
  ship(road,'Terénní auto','76f82','..33333/.322222/.321111/.321444/..21444/..21111/.321331/.321111/.321555/..33333')
  ship(road,'Pásový tank','76f85','......2/......2/......2/.311112/.231222/.331211/.231211/.331222/.231111/.333333')
  ship(road,'Nákladní auto','49285','..55555/.111111/.144444/.111111/..22222/.233333/.232222/.232222/.232222/.233333/..55555')
  ship(road,'Autobus','58239','..33333/..12222/..13333/..21111/..21111/..21333/..21111/..21111/..21333/..12222/..14444')
  side(road,'Traktor','47621','...11111/...14441/...14441./...14441.3/..2222221311/.333332211111/3355533211333/33525332133533/.35553...3333/..333')
  side(road,'Bugina','c5891','....3333/...3..3.3/..31113113/.11122111111/1555111115551/5525522255255/.555.....555')
  add(road,'Pásový robot','f5891','....3/...333/..11111/..14441/..11111/.2122212/2.12221.2/..11111/.5555555/515151515/.5555555')
  add(tales,'Tyranosaurus','76421','.....22222/....2115111/....2111111/....2114444/1..22111/112211144/1111111.4/.11111/..11.1/..14.14')
  add(tales,'Triceratops','4d258','........3..3/......11.33/.....111133/1..2211141133/112221111113/.2222211111/..22.22.11/..2..2..1')
  add(tales,'Stegosaurus','67425','..3..3..3/.333333333/..1111111..11/11122222211141/..12222221111/...22..22/...24..24')
  add(tales,'Brontosaurus','76b25','........111/........1411/........11/........11/....111.11/..11111111/111122221/..111111/...1..1/...1..1')
  add(tales,'Ledový drak','892a5','3...3...3..3/13..13..1133/113.113.11411/1111113111111/.22221111133/..2111111/..11.11.11/111..3..33')
  add(tales,'Ohnivý dráček','34526','..1....1/..12..21/.11111111/.14111141/..113311...3/..111111..32/.1112221132/11.1111111/...1...1')
  add(tales,'Kostlivec','2fb15','..11111/.1111111/.1441441/.1441441/..11411/...121/1.11111.1/111121111/..11111/..2...2/..1...1')
  add(tales,'Obr','76d45','..11111/.1211121/.1.111.1/.1112111/..14441/.3333333/133222331/113333311/..11.11/..33.33')
  add(tales,'Lesní čarodějka','ab653','....1/...111/..11111/111111111/..33333/..31313/..33333/..11111.4/.11222114/111111114')
  add(tales,'Duch lucerny','b2a58','...222/...2112/..221122/.22222222/.23222322/.22233222/.21111112/.21144112/.11244211/..2.22.2')
  add(tales,'Sova','d5421','1......1/11....11/11111111/14411441/15422451/11133111/11222211/.112211/..3..3')
  add(tales,'Panda','2f173','33....33/33311333/31111113/13311331/13111311/11133111/.111111/33111133/33111133/.33..33')
  add(tales,'Tygr','45231','2..5..5..2/1251551521/1111551111/5151111515/1141111411/5511441155/1444554441/.11111111')
  add(tales,'Lední medvěd','28f95','11....11/12111121/11111111/14111141/11122111/.123321/.112211/11111111/11.11.11')
  add(tales,'Rohatý sliz','6c485','.2.....2/.22...22/..11111/.1141141/111411411/111111111/.1222221/111111111')
  const things='Překážky',decor='Okolí',bonus='Bonusy'
  const object=(key,name,palette,rows)=>add(key==='H'||key==='P'?things:key==='C'?bonus:decor,name,palette,rows,key)
  object('H','Asteroid','fed25','...11111/.11441111/1144112221/1111122231/1122113311/.12211111/.11111131/..333333')
  object('H','Meteorit','345fd','.......1/.....111/...1121/..12221/.123321/1444421/144554/144444/.4444')
  object('H','Mina','f1345','....1/.1..1..1/..22222/..21312/112333211/..21312/..22222/.1..1..1/....1')
  object('H','Energetické pole','8a952','11111111111/1.22.44.221/1.2.44..2.1/1..44444..1/1....44...1/1...44....1/11111111111')
  object('H','Laser','f3c25','11..........11/12222222222221/14444444444441/12222222222221/11..........11')
  object('P','Skála','fd2e5','....333/..33111/.3111211/.11122111/1122111122/1111211222/1222122222/2222222222')
  object('P','Útes','ed658','33333333333/11333333111/11121121111/11121121211/21121121212/21111121212/22121121212/12121121211')
  object('P','Zeď','ea3b2','111111111111/122211444441/122211444441/111111111111/144444411221/144444411221/111111111111')
  object('D','Planeta','a8c54','....11111/...1113331/..33331111.44/..111111144/.411114441/..14441111/4441113331/....33333')
  object('D','Ostrov','76548','....11.11/...111111/..1..4..11/.....4/.....4/..3333333/33333333333/55555555555')
  object('D','Korál','c3428','...1...1../.1.1...112/.111...1.2/...11.1112/..1.111/..1111./....1/...11')
  object('D','Silnice','1f253','211111111112/211113311112/211113311112/211111111112/211111111112/211113311112/211113311112/211111111112')
  object('D','Dům','34528','....1/...111/..11111/.1111111/111111111/.3333333/.3553443/.3553443/.3333443')
  object('D','Vesmírná stanice','f9825','.....1/....111/222..1..222/232.111.232/22211511222/232.111.232/222..1..222/....111')
  object('D','Bouřkový mrak','fa285','...111/...11111/.111111111/11111111111/.222222222/...4..4/..4..4')
  object('D','Palma','76d45','111..1111/.1111122/..221111/.22.3..11/2...3/....3/....3/...33')
  object('F','Přistávací plocha','f8521','..111111/.11111111/1114114111/1114114111/1114444111/1114114111/1114114111/.11111111/..111111')
  object('F','Základna','f8934','....1/....1444/....144/..11111/.1122211/115555511/115335511/115335511')
  object('C','Palivo','34325','..4444/.411114/.141141/.114411/.111111/.114411/.141141/.111111')
  object('C','Energie','85462','..11111/.1522251/152225551/155222251/155552251/155522551/.1522551/..11111')
  object('C','Štít','89245','....3/..33133/331111133/311111113/311131113/.3113113/..31313/...333/....3')
  object('C','Zásoby','d4523','111111111/122444221/122444221/144444441/144444441/122444221/122444221/111111111')
  object('C','Magnet','32945','44....44/44....44/11....33/11....33/11....33/11....33/.112233/..2222')
  const comedy='Bláznivé převleky'
  const shopHeroes=[
    add(comedy,'Ponožkový ninja','1a825','..11111/.1111111/.1333331/.1321231/.1111111/...222/...222/..44444/.44.4.44/..5...5'),
    add(comedy,'Banánový rytíř','54d21','...22/...11/...111/...1111/..14111/.1111111/.1111111/51111111/.333333/..5...5'),
    add(comedy,'Kuře v helmě','f2534','..11111/.1122211/.1212121/.1222221/..22222/...555/..33333/.3333333/..4...4'),
    add(comedy,'Zubatý toast','d4521','..111111/.1222221/122222221/123222321/122555221/124444421/122222221/.1111111/..5...5'),
    add(comedy,'Kapitán Toaleťák','2f598','..11111/..12121/..11111/...111/..13331/.1333331/133333331/.1111111/..2...2'),
    add(comedy,'Robot v trenkách','f8934','..11111/.1222221/.1242421/.1222221/..11111/..14441/.1444441/.4545451/..1...1')
  ]
  const treasures=[
    object('C','Kosmická mince','5a821','..11111/.1222221/122333221/123434321/123434321/122333221/.1222221/..11111'),
    object('C','Robotí čip','fa862','.1111111/211111112/231444132/231454132/231444132/211111112/.1111111'),
    object('C','Mimozemské vejce','67a25','...111/...1211/..112111/.11211121/.11121121/.11111211/..111111/...1111'),
    object('C','Rubín','34c25','..111111/.12222221/1233333321/.12233321/..123321/...1221/....11'),
    object('C','Zlatá ponožka','54d21','...1111/...1221/...1221/...1221/..11221/.1222221/12222221/1111111'),
    object('C','Turbo baterka','68f25','..3333/.111111/.144441/.144541/.145441/.144441/.111111/..3333'),
    object('C','Tajemná bedna','d542a','111111111/122222221/123333321/123454321/123454321/122222221/111111111'),
    object('C','Zlatý záchod','54f28','..111111/..122221/..122221/..111111/111111111/122222221/.1222221/..11111/...111'),
    object('C','Diamantový šroubek','8f925','..111111/.12222221/.12333321/..111111/...2222/...2322/...2322/...1111'),
    object('C','Mistrovský pohár','53c24','11..11111..11/111.12221.111/.11.12221.11/..111222111/...1111111/.....11/.....11/...111111'),
    object('C','Megahvězda','5c824','.....1/....111/....111/11111111111/.112222211/..1122211/..1111111/.111...111/11.......11'),
    object('C','Královský megaklenot','5a8c2','..1111111/.122222221/12333333321/12344444321/.123444321/..1234321/...12321/....121/.....1')
  ]
  // Hravé zbraně a doplňky. Číselné kódy dosavadních grafik se nemění.
  const yarn=object('C','Klubíčko','c3b25','..11111/.1222221/123333321/132222231/123332321/.1222221/..11111')
  const drop=object('C','Kapka vody','982f5','....1/...121/..12221/.1222221/122232221/122222221/.1222221/..11111')
  const comet=object('C','Hvězdná jiskra','45c82','....1/....2/...222/112222211/.2223222/..22322/..21.12/.1.....1')
  const weapons={
    yarn:{name:'Klubíčkový vrhač',image:yarn,speed:240,interval:500,power:1,price:20},
    water:{name:'Vodní stříkačka',image:drop,speed:360,interval:250,power:1,price:55},
    comet:{name:'Hvězdný prak',image:comet,speed:360,interval:500,power:3,price:100}
  }
  const accessories={scarf:{name:'Červená šála',price:12},cap:{name:'Detektivní čepice',price:28},crown:{name:'Královská korunka',price:48}}
  // Předpona mění jen funkci konkrétního dílku, např. E:A13.
  const look=t=>t[1]===':'?t.slice(2):t
  const role=(t,g)=>t[0]==='U'?g.art[Number(t.slice(1))].role:t[0]
  const assign=(t,r,g)=>role(look(t),g)===r?look(t):r+':'+look(t)
  function label(t,g){
    t=look(t)
    return t[0]==='U'?g.art[Number(t.slice(1))].name:g.names[t]||catalog[t[0]][Number(t.slice(1))]
  }
  function paint(c){
    function box(color,x,y,w,h){
      c.fillStyle=color
      c.fillRect(Math.round(x),Math.round(y),w,h)
    }
    function disk(color,x,y,r){
      c.fillStyle=color
      c.beginPath()
      c.arc(x,y,r,0,Math.PI*2)
      c.fill()
    }
    function quiet(k){
      const [top,bottom,far,near]=palettes[k+firstQuiet]
      const grad=c.createLinearGradient(0,0,0,256)
      grad.addColorStop(0,top);grad.addColorStop(1,bottom);box(grad,0,0,448,256)
      if(k!==5)disk('#ffebd634',k%2?81:364,54,23)
      function ridge(col,y,amp,phase){
        c.beginPath();c.moveTo(0,256)
        for(let x=0;x<=448;x+=4)c.lineTo(x,y+amp*Math.sin(x/54+phase)+amp*.35*Math.sin(x/26))
        c.lineTo(448,256);c.fillStyle=col;c.fill()
      }
      if(k===0){
        poly(far,0,215,0,142,72,83,145,151,192,109,282,181,383,92,448,150,448,256,0,256)
        poly('#ffffff21',43,107,72,83,102,111,76,102,65,108,60,101)
        ridge(near+'90',211,23,1)
      }else if(k===1){
        ridge(far,158,17,4);box(near+'80',0,166,448,90)
        for(let i=0;i<8;i++)box('#c7e9f122',47+i*73%360,176+i*9,22+i%4*10,2)
      }else if(k===2||k===4){
        for(let i=0;i<3;i++)ridge(i?near+(i===1?'55':'88'):far,157+37*i,25-i*4,i*2+k)
        if(k===2)for(let x of [18,40,385,407,422])poly(near+'a0',x-11,239,x,150+x%38,x+10,239)
      }else if(k===3){
        for(let i=0;i<18;i++)box('#c7dcf349',i*89%441,i*i*47%114,2,2)
        for(let i=0;i<12;i++)ridge('#70d3cd08',60+i*5,25,i*.09)
        ridge(near,202,19,3)
      }else{
        for(let x of [8,36,64,351,403,437]){
          box(near+'86',x,0,7,256)
          for(let y=x%70;y<256;y+=77){
            box(far,x-1,y,9,3)
            const d=x<100?1:-1
            poly(near+'89',x,y,x+15*d,y-24,x+38*d,y-30,x+21*d,y-12)
          }
        }
        ridge(near+'70',227,16,2)
      }
    }
    function landscape(world,bg){
      const mode=bg?.mode||'world'
      if(mode==='world'){
        if(world>=firstQuiet)quiet(world-firstQuiet)
        else original(world)
      }else{
        box(bg.color,0,0,448,256)
        if(mode==='paint')for(let i=0;i<448;i++){
          const v=bg.pixels[i]
          if(v!=='.')box(paints[parseInt(v,16)],i%28*16,Math.floor(i/28)*16,16,16)
        }
      }
      const strength=bg?.strength??1
      if(strength!==2&&mode!=='color'){
        const veil=mode==='world'&&world<firstQuiet?'88':'40'
        box('#25334c'+(strength===0?'bd':veil),0,0,448,256)
      }
    }
    function original(world){
      const [top,bottom,far,near,dark]=palettes[world]
      const sky=c.createLinearGradient(0,0,0,220)
      sky.addColorStop(0,top)
      sky.addColorStop(1,bottom)
      box(sky,0,0,448,256)
      for(let i=0;i<78;i++){
        let x=i*157%448,y=i*i*17%143
        box('#fff9dcaa',x,y,1,1)
        if(i%9===0){box('white',x-2,y,5,1);box('white',x,y-2,1,5)}
      }
      for(let i=4;i>0;i--)disk('#ffdc9320',339,84,24+i*8)
      disk(world===1?'#bdfaff':'#fff3b1',339,84,26)
      if(world===1){c.strokeStyle='#ffbeed';c.lineWidth=4;c.beginPath();c.ellipse(339,84,44,7,-.32,0,7);c.stroke()}
      for(let j=0;j<3;j++){
        const color=[far,near,dark][j]
        for(let x=0;x<448;x+=2){
          let y=148+j*35+22*Math.sin(x/34+j*4)+13*Math.cos(x/57)
          box(color,x,y,2,256-y+1)
          if(world===0 && x%14===0){
            let h=14+x*7%25
            box(color,x,y-h,3,h+8)
            for(let k=0;k<3;k++)for(let n=0;n<10;n++)box(color,x-n,y-h+k*6+n,2*n+2,2)
          }
          if(world===2 && x%68===0){
            box(color,x,y-46,23,85)
            for(let k=0;k<4;k++)box(color,x+k*6,y-51,5,6)
            box('#ffdd81',x+9,y-36,4,10)
          }
          if(world===3 && x%94===0){box(color,x,y-37,6,47);box(color,x-7,y-23,19,5);box(color,x-7,y-30,4,10)}
        }
      }
      const mountain=(x,y,w,col)=>poly(col,x-w,235,x,y,x+w,235)
      if(world===3){mountain(94,84,108,near);mountain(170,134,85,dark);poly('#ffbf69',94,84,136,202,0,202)}
      if(world===4){
        for(const x of [32,249,406]){
          box(dark,x,65,8,168)
          for(let i=0;i<5;i++)disk(near,x-30+i*17,65+Math.cos(i*1.6)*11,23)
        }
        disk(dark,136,175,33);box(dark,151,108,14,68);disk(dark,164,108,13)
        box(dark,161,103,23,14);disk(bottom,169,106,2)
        poly(dark,126,155,60,172,140,183)
      }
      if(world===5){
        for(let i=0;i<23;i++){
          const x=i*131%448,y=30+i*i%152
          disk('#aaffff55',x,y,3+i%6);disk('#ffffffaa',x-1,y-2,1.5)
        }
        for(let x=5;x<450;x+=29){
          const y=170+x%40
          box(near,x,y,6,240-y)
          for(let j=0;j<3;j++)disk(j===1?'#e65388':'#ff9679',x+(j-1)*7,y+6*(j%2),5)
        }
        for(let i=0;i<7;i++){
          const x=40+i*22,y=62+i*i*7%43
          disk(near,x,y,5);poly(near,x-4,y,x-11,y-5,x-11,y+5)
        }
      }
      if(world===6||world===8)for(let x=0;x<448;x+=36){
        const y=65+x*7%102
        box(dark,x,y,32,230-y)
        if(world===6){
          box(near,x+6,y-32,12,32);box('#ffbc65',x+6,y-26,12,5)
          for(let j=0;j<4;j++)disk('#b8aec433',x+12+j*4,y-42-j*11,8+j)
        }else box(near,x+16,y-14,2,14)
        for(let j=0;j<3;j++)for(let k=0;k<6;k++)if((j+k+x)%3)box(k%2?'#ffcd79':'#80dfff',x+j*9+4,y+k*12+6,5,6)
      }
      if(world===7)for(let x=0;x<500;x+=88){
        const y=50+x%61
        mountain(x,y,102,near)
        poly('#defaff',x,y,x+29,y+42,x+5,y+29,x-9,y+49,x-34,y+44)
        poly(dark,x,y+46,x+80,230,x+18,230)
      }
      if(world===9)for(let x=30;x<470;x+=85){
        const y=84+x%88
        box('#fff1dd',x,y,6,226-y)
        for(let i=5;i;i--)disk(i%2?'#ff558e':'#ffedbe',x+3,y,i*5)
      }
      if(world===10){
        for(let i=0;i<5;i++)disk('#32122d77',123+i*13,74-i*14,17+i*3)
        poly(dark,0,215,95,89,143,89,258,215)
        poly('#ff5a13',95,89,143,89,198,150,129,111,102,153,106,106,58,136)
        for(let i=0;i<60;i++)box('#ffcf56',i*61%448,i*i%160,2,3)
      }
    }
    function poly(color,...xy){
      c.fillStyle=color;c.beginPath()
      for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
      c.closePath();c.fill()
    }
    const ink=colors[1],white=colors[2],red=colors[3],orange=colors[4],gold=colors[5],lime=colors[6],green=colors[7],ice=colors[8],blue=colors[9],purple=colors[10],pink=colors[12],metal=colors[15]
    function hero(i,g){
      const body=colors[g.tint||[8,4,6,7,2,6,12,13,7,5,2,11,15,3,10,12][i]]
      if(i===9){
        box(body,14,3,4,10);box(body,14,3,9,4);box(red,1,13,5,14)
        box(body,4,12,23,14);disk(body,23,19,7)
        for(const x of [12,22]){disk(ink,x,19,5);disk(ice,x,19,3)}
        return
      }
      if(i===3||i===13){
        if(i===13)poly(gold,12,20,1,6,3,18,0,17,9,25)
        else poly(body,16,24,1,14,4,25,15,29)
        for(let k=0;k<3;k++)box(orange,6+k*3,14-k*5,5,5)
        box(body,8,13,15,14);box(body,12,5,19,13);box(gold,16,19,7,7)
        box(ink,19,8,4,4);box(white,24,16,3,4)
        for(const x of [9,20])box(body,x,26,6,5)
        return
      }
      if(i===10||i===15){
        disk(body,16,15,12);box(body,4,15,24,11)
        for(let j=0;j<4;j++)box(body,3+j*7,22,5,6+3*(j%2))
        for(const x of [10,20])box(ink,x,13,3,6)
        disk(i===10?pink:ink,16,22,3);return
      }
      for(const x of [6,21])box(body,x,25,6,6)
      box(ink,3,9,26,18);box(body,5,10,22,15)
      if([1,2,6,7,8].includes(i)){
        for(const x of [5,21]){
          if(i===8){disk(body,x+3,10,7);disk(white,x+3,10,4);disk(ink,x+4,10,2)}
          else if(i===7)box(ink,x-3,6,11,14)
          else {poly(body,x-2,14,x,1,x+9,13);box(pink,x+1,7,3,4)}
          if(i!==8)box(ink,x+2,14,3,4)
        }
        if(i===2)for(const x of [5,21])box(body,x,0,6,11)
        box(white,10,19,12,6);box(ink,14,18,5,3)
        if(i===6)for(const x of [0,23])box(white,x,20,9,2)
        if(i===1)poly(white,5,16,13,23,5,24)
        if(i===7)box(red,15,23,4,5)
        return
      }
      if(i===0){box(body,15,2,2,10);disk(gold,16,4,4);box(body,1,13,30,9)}
      if(i===4){disk(body,16,14,14);disk(ink,16,13,10);box(ice,10,8,8,3)}
      if(i===5)for(const x of [6,22]){box(body,x,4,3,9);disk(purple,x+1,4,4)}
      if(i===11){poly(body,3,12,20,0,26,13);box(gold,1,10,30,4);poly(white,8,20,24,20,17,31)}
      if(i===12){box(metal,6,4,20,9);box(red,14,0,5,10);for(let x=10;x<24;x+=5)box(ink,x,20,2,6)}
      if(i===14){box(red,2,9,28,5);poly(red,8,12,0,3,0,17)}
      box(ink,7,14,18,7)
      for(const x of [10,19])box(white,x,15,i===5?5:3,i===14?2:4)
    }
    function item(i){
      switch(i){
        case 0:disk('#a94d25',16,17,11);disk(gold,16,15,10);disk(orange,16,15,7);box(white,14,10,4,10);break
        case 1:case 12:
          poly(i===1?purple:blue,2,12,9,4,23,4,30,12,16,30)
          poly(i===1?pink:ice,2,12,9,4,23,4,30,12)
          poly(white,9,12,15,4,21,12,16,26);break
        case 2:
          poly(gold,16,1,21,10,31,12,23,20,25,30,16,25,6,30,8,20,1,12,12,10)
          disk(white,14,13,3);break
        case 3:disk(white,16,19,11);disk(white,16,12,8);disk(green,12,12,4);disk(green,20,22,5);break
        case 4:
          disk(orange,16,16,13)
          for(let j=0;j<25;j++)disk('#6c342b',16+Math.cos(j*.4)*j*.44,16+Math.sin(j*.4)*j*.44,1.6)
          break
        case 5:disk(gold,10,11,9);disk(ink,10,11,4);poly(gold,12,16,16,12,30,25,25,30);box(gold,23,17,6,6);break
        case 6:disk(red,11,18,10);disk(red,21,18,10);box(green,15,2,4,10);box(lime,19,3,8,4);disk(white,9,15,3);break
        case 7:disk(red,10,12,8);disk(red,22,12,8);poly(red,2,13,30,13,16,30);disk(white,8,10,3);break
        case 8:for(let j=0;j<8;j++)box(metal,13+Math.cos(j*.785)*11,13+Math.sin(j*.785)*11,6,6)
          disk(metal,16,16,11);disk(ink,16,16,5);break
        case 9:box(metal,12,1,8,5);box(ink,6,5,20,26);for(let j=0;j<3;j++)box(lime,9,8+7*j,14,5);break
        case 10:box('#843728',2,9,28,20);box(gold,2,14,28,3);box(gold,12,12,8,10);box(ink,15,15,3,4);break
        case 11:poly(white,2,27,22,7,25,10,6,31);disk(pink,22,9,8);box(gold,21,2,3,15);box(gold,15,8,15,3)
      }
    }
    function tile(t,x,y,g){
      c.save();c.translate(Math.round(x),Math.round(y))
      const use=role(t,g)
      t=look(t)
      const pixel=pixels.get(t)
      if(pixel){
        let angle=0
        if(pixel.orientation==='mirror')angle=g.mode==='right'?Math.PI/2:0
        if(pixel.orientation==='side'&&g.mode==='up')angle=-Math.PI/2
        if(pixel.orientation&&use==='E'&&(g.mode==='right'||g.mode==='up'))angle+=Math.PI
        if(angle){c.translate(16,16);c.rotate(angle);c.translate(-16,-16)}
        for(const [x,y] of pixel.dots)box(ink,x-1,y-1,4,4)
        for(const [x,y,v] of pixel.dots){
          const tint=use==='A'&&v==='1'&&g.tint
          box(colors[tint||parseInt(pixel.palette[Number(v)-1],16)],x,y,2,2)
        }
        c.restore()
        return
      }
      const r=t[0],i=Number(t.slice(1)),[,,far,near,dark,top]=palettes[g.world]
      if(r==='U'){
        const data=g.art[i].pixels
        for(let j=0;j<256;j++)if(data[j]!=='0')box(colors[parseInt(data[j],16)],j%16*2,Math.floor(j/16)*2,2,2)
      }
      if(r==='A')hero(i,g)
      if(r==='C')item(i)
      if(r==='P'){
        const base=[dark,'#91452c','#8ab7fe','#474864','#166752'][i]
        const rim=[top,'#ffb068',white,metal,lime][i]
        box(ink,0,0,32,32);box(base,1,3,30,28);box(rim,0,0,32,7)
        if(i===0){
          box(near,2,15,28,2);box(near,12,17,2,13);box(near,23,7,2,8)
          if([0,4,5,7,9,10].includes(g.world))for(let k=1;k<31;k+=7)box(top,k,6,5,2+(k*g.world+2)%8)
          if([1,6,8].includes(g.world))for(let k=3;k<31;k+=8)box(top,k,20,3,4)
          if(g.world===3)poly(far,2,26,14,9,27,26)
        }
        if(i===1)for(let k=10;k<32;k+=8)box(ink,2,k,27,2)
        if(i===2||i===4)for(let k=6;k<32;k+=10)disk(rim,k,8,6)
        if(i===3)for(const k of [6,26])disk(metal,k,24,3)
        box('#ffffff88',0,0,32,2)
      }
      if(r==='S'){
        if(i===0)tile(g.hero,0,0,g)
        if(i===1)poly(lime,2,11,15,11,15,2,31,16,15,30,15,21,2,21)
        if(i===2){box(blue,1,24,30,7);for(let j=0;j<2;j++)poly(ice,4,11+j*9,16,2+j*9,28,11+j*9,16,7+j*9)}
      }
      if(r==='F'){
        if(!i){box(white,6,2,3,30);box(red,9,3,20,13);box(white,12,6,5,5);box(white,17,11,5,5)}
        if(i===1){disk(ice,16,16,15);disk(purple,16,16,11);disk(ink,16,16,7)}
        if(i===2){box(gold,4,1,24,31);box('#88412b',7,5,18,27);disk(gold,20,20,2)}
        if(i===3){poly(gold,2,5,10,15,16,2,22,15,30,5,27,28,5,28);disk(red,16,21,4)}
        if(i===4){poly(red,1,28,16,1,31,28);box(white,10,10,12,16);disk(blue,16,14,4);box(gold,13,26,6,6)}
      }
      if(r==='E'){
        if(i===0){box(red,4,9,24,18);for(const k of [5,22])box(red,k,3,5,28)}
        if(i===1){poly(ink,0,3,16,15,32,3,30,23,16,19,2,23);disk(purple,16,18,10)}
        if(i===2){disk(lime,16,18,12);box(lime,1,21,30,9)}
        if(i===3){for(let j=0;j<3;j++)box(ink,1,9+j*7,30,4);disk(ink,16,17,12)}
        if(i===4){box(metal,4,4,24,22);box(red,1,11,30,8);box(ink,8,25,17,6)}
        box(ink,6,13,20,8);for(const k of [9,19])box(i===3?red:white,k,15,4,4)
      }
      if(r==='H'){
        if(!i)for(let k=0;k<3;k++)poly(red,k*10,32,5+k*10,10,11+k*10,32)
        if(i===1){poly(red,3,31,2,12,9,17,17,0,22,16,29,10,27,31);poly(gold,9,31,16,14,23,31)}
        if(i===2)poly(gold,17,1,3,19,14,19,10,32,30,12,18,12,25,1)
        if(i===3){box(green,0,20,32,12);for(const k of [4,14,24])disk(lime,k,19,6);disk(lime,17,6,3)}
      }
      if(r==='D'){
        if(i<3)box(i===2?'#814127':green,14,13,5,19)
        if(!i){for(let k=0;k<6;k++)disk(pink,16+Math.cos(k*1.047)*8,14+Math.sin(k*1.047)*8,5);disk(gold,16,14,5)}
        if(i===1){disk(red,16,13,12);box(red,2,13,28,7);disk(white,10,12,3);disk(white,20,7,3)}
        if(i===2){disk(green,16,14,13);disk(lime,13,10,8)}
        if(i===3){disk(white,15,13,9);disk(white,8,18,7);disk(white,23,17,8)}
        if(i===4)for(const k of [7,15,24]){disk('#8fffee99',k,27-k,6);disk(white,k-1,25-k,2)}
        if(i===5)poly(ice,5,31,0,9,13,19,16,1,22,18,31,10,26,31)
      }
      if(t==='.') {box(pink,5,9,22,15);box(white,5,9,9,15)}
      c.restore()
    }
    // Doplňky se kreslí na stejnou postavu v její 32bodové ploše. Nemění kolize.
    function accessory(id,x,y,size=32){
      if(!id)return
      c.save();c.translate(Math.round(x),Math.round(y));c.scale(size/32,size/32)
      if(id==='scarf'){
        box(ink,4,23,24,5);box(red,5,23,22,3);box(ink,21,26,6,6);box(red,22,26,4,5);box(gold,7,24,3,2)
      }else if(id==='cap'){
        box(ink,9,2,14,9);box('#a86447',10,3,12,6);box(ink,6,9,22,4);box(gold,7,9,20,2);box('#754430',14,3,3,6)
      }else if(id==='crown'){
        poly(ink,8,2,12,6,16,0,20,6,24,2,23,12,9,12);poly(gold,9,3,12,8,16,2,20,8,23,3,22,11,10,11);box(red,15,7,3,3)
      }
      c.restore()
    }
    return {tile,landscape,accessory}
  }
  return {worlds,paints,firstQuiet,catalog,colors,code,role,look,assign,label,groups,paint,treasures,shopHeroes,weapons,accessories}
}
