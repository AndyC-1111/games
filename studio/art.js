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
  const code=(r,i)=>i?r+i:r
  const role=(t,g)=>t[0]==='U'?g.art[Number(t.slice(1))].role:t[0]
  const label=(t,g)=>t[0]==='U'?g.art[Number(t.slice(1))].name:
    g.names[t]||catalog[t[0]][Number(t.slice(1))]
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
    function landscape(world){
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
    return {tile,landscape}
  }
  return {worlds,catalog,colors,code,role,label,paint}
}
