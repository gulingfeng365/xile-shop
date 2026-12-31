(() => {
  'use strict';
  const canvas = document.querySelector('#exp-canvas');
  const map = document.querySelector('#exp-map');
  const ctx = canvas?.getContext('2d', {alpha:false});
  const mini = map?.getContext('2d');
  if (!ctx) return;
  const controls = document.querySelector('#exp-controls');
  const entry = document.querySelector('#exp-enter');
  const announce = document.querySelector('#exp-place');
  const NEAR = .09, EYE = 1.64, ENTER = 3.1, SPEED = 3.55;
  const district=window.XileLegacyDistrict;
  const world = {left:-33,right:33,south:district?-75:-15,north:45,arenaEdge:15};
  const southRoads=district?district.rows.map((_,i)=>-17.04-i*9.7):[];
  const crossStreets=[-9,11.4,21.5,31,41];
  const avenues=[-19,19];
  const locator=document.querySelector('.exp-locator');
  const locatorTitle=locator?.querySelector('b');
  const locatorSubtitle=locator?.querySelector('span');
  const places = [
    {name:'喜乐超市', tag:'XILE MART', url:'/shop#shop', x:-7.7,z:7.2,w:5.9,d:4.9,h:4.5, wall:'#e4ead3', side:'#a5b8a1', roof:'#356958', color:'#196654', light:'#f2cf71', kind:'market'},
    {name:'原耽银行', tag:'YOUDAN BANK', url:'/bank', x:7.7,z:7.4,w:5.9,d:5.1,h:5.25, wall:'#e1eaf0', side:'#9aafc4', roof:'#324c64', color:'#2c537e', light:'#b7d6e1', kind:'bank'},
    {name:'文学档案馆', tag:'LITERARY ARCHIVE', url:'/archive#archive', x:-7.8,z:16.7,w:6.15,d:5.8,h:5.95, wall:'#e8ccb1', side:'#bd907c', roof:'#885146', color:'#843e31', light:'#f3ce9e', kind:'archive'},
    {name:'市民服务处', tag:'CIVIC CENTRE', url:'/city-hall', x:7.7,z:16.9,w:6.3,d:5.8,h:6.05, wall:'#ded7ed', side:'#a495b8', roof:'#4f497b', color:'#604a8c', light:'#e5cef0', kind:'civic'},
    {name:'街区邮局', tag:'POST OFFICE', url:'/mailbox', x:-7.7,z:-1.1,w:5.4,d:4.35,h:3.95, wall:'#f2dcaf', side:'#c8a579', roof:'#995a44', color:'#9a4e23', light:'#f5d27b', kind:'post'},
    {name:'电信营业厅', tag:'TELECOM', url:'/telecom', x:7.7,z:-1.05,w:5.45,d:4.4,h:4.4, wall:'#cfe6e9', side:'#83a8b0', roof:'#2c6577', color:'#196b81', light:'#bfe9ec', kind:'telecom'},
    {name:'街坊广场', tag:'NEIGHBOUR SQUARE', url:'/neighbors', x:0,z:26.85,w:6.75,d:2.5,h:3.95, wall:'#e5d8a9', side:'#b5a77d', roof:'#486b58', color:'#465f43', light:'#efd691', kind:'plaza'},
    {name:'我的家', tag:'MY HOME', url:'/home', x:-26.1,z:-1.4,w:6.40,d:5.10,h:4.30, wall:'#e3c3a9',side:'#b59684',roof:'#7c4940',color:'#825047',light:'#ffd9ad',kind:'home'},
    {name:'联邦市场', tag:'FEDERAL MARKET', url:'/bank', x:-26,z:16.2,w:7.15,d:5.95,h:4.43, wall:'#ead9a9',side:'#bbaa82',roof:'#754c37',color:'#925437',light:'#f7d69b',kind:'market'},
    {name:'对练区超市分店',tag:'NORTH MARKET',url:'/shop?zone=arena#shop',x:-26.1,z:25.9,w:6.6,d:4.9,h:4.6,wall:'#e4d9b4',side:'#b19e7d',roof:'#6c683f',color:'#756532',light:'#ffe1a0',kind:'market'},
    {name:'星光靶场', tag:'STARLIGHT / INDOOR GAME', url:'/range', x:-26,z:36.35,w:8.10,d:6.40,h:4.87, wall:'#bfcbdc',side:'#8598b2',roof:'#404c69',color:'#3b5578',light:'#d7edfc',kind:'telecom'},
    {name:'店长阅读室', tag:'READING ROOM', url:'/reading#reading', x:-12.5,z:36.2,w:5.85,d:5.5,h:4.75, wall:'#e9c7ac',side:'#b69082',roof:'#7a5050',color:'#87494c',light:'#fff1be',kind:'archive'},
    {name:'联邦议会', tag:'FEDERAL ASSEMBLY', url:'/assembly', x:0,z:37.1,w:10.15,d:7.05,h:6.75, wall:'#e5d7b3',side:'#b6a98f',roof:'#746c54',color:'#615a3e',light:'#f2e1a4',kind:'civic'},
    {name:'街区值班台', tag:'HELP DESK', url:'/npc', x:12.6,z:16.15,w:4.9,d:5.12,h:4.20, wall:'#d7dfb1',side:'#a4b08b',roof:'#4e614b',color:'#526748',light:'#f2edbd',kind:'post'},
    {name:'联邦公共服务站', tag:'FEDERAL SERVICES', url:'/services', x:26.15,z:-1.75,w:7.25,d:5.66,h:5.25, wall:'#d0dfdc',side:'#91aca9',roof:'#3b686c',color:'#2e6871',light:'#caf0e1',kind:'civic'},
    {name:'街坊友谊赛场', tag:'OUTDOOR GAME / OPT-IN', url:'/duel?venue=street', x:26,z:35.5,w:8.65,d:5.90,h:3.2, wall:'#caccb4',side:'#919e76',roof:'#435a43',color:'#456547',light:'#e2dfa2',kind:'court'},
    {name:'市民社区大厅', tag:'COMMUNITY DESK', url:'/account#desk', x:13.15,z:36.2,w:5.95,d:5.60,h:5.0, wall:'#dce5dd',side:'#9ea99a',roof:'#55736f',color:'#3d6b64',light:'#e1eee3',kind:'bank'},
  ];
  const home = {x:0,z:1.3,a:0,pitch:0};
  const camera = {...home};
  const keys = new Set(), holds = new Map();
  const actions = new Map([['w','forward'],['arrowup','forward'],['s','back'],['arrowdown','back'],['a','left'],['d','right'],['arrowleft','turnLeft'],['arrowright','turnRight'],['q','turnLeft']]);
  const mesh = [], ground = [], colliders = [], pavementDetails = [], groundShade = [];
  const p = (x,y,z) => ({x,y,z});
  const add = (target, vertices, fill, extra={}) => { target.push({vertices, fill, ...extra}); };
  const rect = (x0,z0,x1,z1,color,y=0,target=ground) => add(target,[p(x0,y,z0),p(x0,y,z1),p(x1,y,z1),p(x1,y,z0)],color,{x:(x0+x1)/2,z:(z0+z1)/2});
  const noise=(key)=>{const k=Math.sin(key*127.1+7913.27)*43758.5453123;return k-Math.floor(k);};
  const tint = (hex,m) => {
    const n = parseInt(hex.slice(1),16);
    return '#' + [n>>16,(n>>8)&255,n&255].map(x=>Math.round(Math.max(0,Math.min(255,x*m))).toString(16).padStart(2,'0')).join('');
  };
  function box(x,z,w,d,y,h,front,side,top, back = tint(side,.84)) {
    const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2,b=y+h;
    add(mesh,[p(x0,y,z0),p(x1,y,z0),p(x1,b,z0),p(x0,b,z0)],front,{normal:[0,0,-1]});
    add(mesh,[p(x1,y,z1),p(x0,y,z1),p(x0,b,z1),p(x1,b,z1)],back,{normal:[0,0,1]});
    add(mesh,[p(x0,y,z1),p(x0,y,z0),p(x0,b,z0),p(x0,b,z1)],side,{normal:[-1,0,0]});
    add(mesh,[p(x1,y,z0),p(x1,y,z1),p(x1,b,z1),p(x1,b,z0)],tint(side,.9),{normal:[1,0,0]});
    add(mesh,[p(x0,b,z0),p(x1,b,z0),p(x1,b,z1),p(x0,b,z1)],top,{normal:[0,1,0]});
  }
  function buildOffice(b) {
    const x0=b.x-b.w/2,x1=b.x+b.w/2,z0=b.z-b.d/2,z1=b.z+b.d/2;
    const doorX=b.x, doorHalf=b.kind==='plaza'? .91:.72;
    b.front=z0;b.doorX=doorX;b.doorHalf=doorHalf;b.signY=b.kind==='bank'?3.45:3.14;
    b.door=[p(doorX-doorHalf,.08,z0),p(doorX+doorHalf,.08,z0),p(doorX+doorHalf,2.44,z0),p(doorX-doorHalf,2.44,z0)];
    colliders.push({x0,x1,z0,z1});
    const panels=[], sidePanels=[[],[]],facadeKind=b.kind==='archive'||b.kind==='post'?'brick':'limestone';
    add(mesh,[p(x0,0,z0),p(x1,0,z0),p(x1,b.h,z0),p(x0,b.h,z0)],b.wall,{normal:[0,0,-1],panels,sign:b,material:'facade',facadeKind});
    add(mesh,[p(x1,0,z1),p(x0,0,z1),p(x0,b.h,z1),p(x1,b.h,z1)],tint(b.side,.83),{normal:[0,0,1],material:'facade',sideOf:b,facadeKind});
    add(mesh,[p(x0,0,z1),p(x0,0,z0),p(x0,b.h,z0),p(x0,b.h,z1)],tint(b.side,.84),{normal:[-1,0,0],material:'facade',panels:sidePanels[0],facadeKind});
    add(mesh,[p(x1,0,z0),p(x1,0,z1),p(x1,b.h,z1),p(x1,b.h,z0)],tint(b.side,1.04),{normal:[1,0,0],material:'facade',panels:sidePanels[1],facadeKind});
    const panel = (a,bottom,c,top,col,material) => {
      panels.push({vertices:[p(a,bottom,z0),p(c,bottom,z0),p(c,top,z0),p(a,top,z0)],fill:col,material});
    };
    const masonry=b.kind==='archive'||b.kind==='post';
    if(masonry) for(let y=.18,i=0;y<b.h;y+=.19,i++){
      panel(x0,y,x1,y+.014,'#b2867277');
      for(let x=x0+(i%2?.24:.49);x<x1-.025;x+=.48)panel(x,y-.17,x+.014,y,'#aa826976','fine');
    }
    panel(x0,0,x1,.22,b.roof);
    panel(x0,0,x1,.06,'#272b2760');
    panel(x0,b.h-.27,x1,b.h,b.roof);
    panel(x0,b.h-.28,x1,b.h-.245,'#33383185');
    panel(x0,b.h-.068,x1,b.h-.025,tint(b.roof,1.28));
    panel(x0+.06,b.signY-.43,x1-.06,b.signY+.41,b.color);
    panel(x0+.06,b.signY-.44,x1-.06,b.signY-.37,b.light);
    panel(x0+.07,b.signY+.35,x1-.07,b.signY+.39,'#f3e8ce67');
    panel(doorX-doorHalf-.08,.19,doorX+doorHalf+.08,2.53,b.roof);
    panel(doorX-doorHalf,.33,doorX+doorHalf,2.43,tint(b.roof,.65));
    panel(doorX-doorHalf+.10,.49,doorX-.035,2.19,'#557870','glass');
    panel(doorX+.035,.49,doorX+doorHalf-.10,2.19,'#6c948a','glass');
    panel(doorX-doorHalf+.14,1.85,doorX+doorHalf-.14,1.93,'#f4e3b782');
    panel(doorX+.08,1.04,doorX+.24,1.11,'#f6dc9c');
    panel(doorX-.24,1.04,doorX-.08,1.11,'#f6dc9c');
    panel(doorX-doorHalf-.13,.02,doorX+doorHalf+.13,.11,'#d8b782');
    for (const c of [b.x-b.w*.315,b.x+b.w*.315]) {
      const bw=b.w*.29;
      const l=c-bw*.43,r=c+bw*.43;
      panel(c-bw*.52,.56,c+bw*.52,2.48,tint(b.roof,.61));
      panel(c-bw*.49,.63,c+bw*.49,2.41,tint(b.roof,.94));
      panel(l,.71,r,2.33,b.kind==='archive'?'#716655':'#638484','glass');
      panel(l,2.09,r,2.19,'#253a359a');
      panel(l+(r-l)*.14,2.08,r-(r-l)*.14,2.12,'#fff2c789');
      panel(l,.73,r,.91,'#262b2a72');
      if (b.kind==='archive'||b.kind==='market'||b.kind==='post') {
        const palette=b.kind==='archive'?['#825333','#ac7b50','#7e7c52','#ba9d70','#73524a']:['#c58d5a','#a96046','#8a9270','#d5b970','#fff0b0'];
        for (let shelf=0;shelf<3;shelf++) {
          const y=.86+shelf*.34;
          panel(l+.045,y,r-.045,y+.042,'#a290777f');
          for(let n=0;n<8;n++){
            const k=shelf*31+n*7+c*91, x=l+.06+(r-l-.12)*n/8, w=(r-l-.12)/8;
            const lower=y+.045, upper=lower+.086+noise(k)*.186;
            panel(x,lower,x+w*(.45+.51*noise(k+1)),upper,palette[(n+shelf*3)%5]+'bf','fine');
          }
        }
      } else {
        panel(l+.05,.93,r-.05,1.12,'#c6b093b0');
        panel(c-.29,1.11,c+.25,1.49,'#344957ce');
        panel(c-.265,1.15,c+.229,1.44,b.kind==='telecom'?'#85c9f1bb':'#bfd5c1a8');
        panel(c-.09,1.10,c+.09,1.15,'#b6b8b2cc');
        panel(c-.023,.66,c+.023,2.38,b.roof);
      }
      panel(l,.71,r,2.33,'#a6c3c0','reflection');
      panel(c-bw*.53,.55,c+bw*.53,.62,'#adb6a1');
    }
    if (b.kind==='bank'||b.kind==='civic') {
      for (const x of [x0+.33,x1-.33,b.x-1.1,b.x+1.1]) {
        panel(x-.09,.18,x+.09,b.signY-.46,'#eef3e9');
        panel(x-.14,.23,x+.14,.34,'#f3f8e9');
      }
    }
    // Shopfront paint stays on the existing wall, not on the door hit area.
    if(Math.abs(b.x)>5&&Math.abs(b.x)<9&&b.z<19){
      panel(x0+.08,.30,x1-.08,.46,tint(b.roof,.89));
      for(const c of [b.x-b.w*.315,b.x+b.w*.315]){
        const r=b.w*.152;
        panel(c-r,.505,c+r,.573,tint(b.roof,1.24));
        panel(c-r,.558,c+r,.594,'#eee0c099');
        panel(c-r,2.451,c+r,2.501,tint(b.roof,.83));
      }
      const badge=doorX+doorHalf+.142;
      panel(badge,1.38,badge+.216,1.68,tint(b.color,.89));
      panel(badge+.036,1.583,badge+.177,1.631,b.light);
      panel(badge+.036,1.470,badge+.162,1.497,'#f1ebd1');
      panel(doorX-doorHalf-.13,2.485,doorX+doorHalf+.13,2.567,tint(b.roof,1.21));
    }
    if (b.h>=5) {
      const y=b.signY+.66;
      for (const c of [b.x-b.w*.315,b.x,b.x+b.w*.315]) {
        panel(c-.46,y,c+.46,Math.min(y+.85,b.h-.33),b.roof);
        panel(c-.36,y+.12,c+.36,Math.min(y+.74,b.h-.42),'#85a8ae','glass');
        panel(c-.025,y+.10,c+.025,Math.min(y+.74,b.h-.42),b.wall);
      }
    }
    // Subtle architectural contact (wall plus threshold), and visual-only trim on the side walls.
    shadow(b.x,z0-.04,b.w*.53,.64,.18);
    for(const z of [z0+.78,z0+1.65,z1-.8]) {
      for(const [x,ps] of [[x0,sidePanels[0]],[x1,sidePanels[1]]]){
        const sidePanel=(zlo,zhi,yl,yh,fill,material)=>add(ps,[p(x,yl,zlo),p(x,yl,zhi),p(x,yh,zhi),p(x,yh,zlo)],fill,{material});
        const y=b.h>4.5?b.h-1.28:2.17;
        sidePanel(z-.29,z+.29,y,y+.73,'#324644');
        sidePanel(z-.235,z+.235,y+.06,y+.67,'#789299','glass');
        sidePanel(z-.018,z+.018,y+.055,y+.68,'#cdd1bd93');
      }
    }
    const awning=b.kind==='market'||b.kind==='post'||b.kind==='telecom';
    if (awning) for (let i=0;i<11;i++) {
      const a=x0+.11+(b.w-.22)*i/11,c=x0+.11+(b.w-.22)*(i+1)/11;
      add(mesh,[p(a,2.69,z0-.72),p(c,2.69,z0-.72),p(c,2.9,z0),p(a,2.9,z0)],i%2?b.light:b.color);
      add(mesh,[p(a,2.57,z0-.72),p(c,2.57,z0-.72),p(c,2.69,z0-.72),p(a,2.69,z0-.72)],i%2?b.light:b.color,{normal:[0,0,-1]});
    }
    if (b.kind==='plaza'||b.kind==='home'||b.url==='/assembly') {
      add(mesh,[p(x0-.16,b.h-.20,z0-.25),p(x1+.16,b.h-.20,z0-.25),p(b.x,b.h+.73,z0-.25)],b.roof,{normal:[0,0,-1]});
    }
    // Place a short tiled apron at the entrance.
    rect(x0,z0-1.15,x1,z0,'#bfb8a3',.016);
    rect(b.x-.54,z0-.56,b.x+.54,z0-.16,'#504b3e99',.031,pavementDetails);
    for(let x=x0+.39;x<x1;x+=.54)rect(x,z0-1.15,x+.015,z0,'#8e8a7968',.031,pavementDetails);
  }
  function ellipsePlane(cx,cz,rx,rz,y,color,rotation,target) {
    const cr=Math.cos(rotation),sr=Math.sin(rotation),points=[];
    for(let i=0;i<12;i++){const a=i*Math.PI/6,x=rx*Math.cos(a),z=rz*Math.sin(a);points.push(p(cx+x*cr-z*sr,y,cz+x*sr+z*cr));}
    add(target,points,color,{x:cx,z:cz});
  }
  function shadow(x,z,rx,rz,alpha,angle=0){
    for(let i=0;i<3;i++){
      const t=1-i*.22;
      ellipsePlane(x,z,rx*t,rz*t,.037,'rgba(39,49,43,'+(alpha*(.27+i*.13)).toFixed(3)+')',angle,groundShade);
    }
  }
  function tree(x,z,h,seed) {
    const r=h*(.27+noise(seed)*.06), shades=['#61794d','#74834d','#577a5c','#758a55'];
    const paletteIndex=((seed%shades.length)+shades.length)%shades.length;
    box(x,z,.15,.18,0,h*.75,'#85705a','#5f5646','#b29674');
    shadow(x,z,.21,.27,.32);
    shadow(x+.59*h,z+.49*h,h*.71,h*.31,.20,.68);
    mesh.push({sprite:'tree',x,y:h*.77,z,r,fill:shades[paletteIndex],side:shades[(paletteIndex+1)%shades.length],seed});
  }
  function lamp(x,z) {
    box(x,z,.08,.08,0,2.92,'#4e6252','#385247','#62875d');
    box(x,z,.28,.29,2.53,.40,'#d8d3b6','#bbc2ac','#335b4b');
    box(x,z,.34,.35,2.89,.06,'#365447','#263d34','#64826d');
    box(x,z,.15,.14,0,.26,'#536055','#3c4e42','#748879');
    shadow(x+.35,z+.33,.63,.095,.31,.74);
    mesh.push({sprite:'lamplight',x,y:2.73,z});
  }
  function bench(x,z) {
    box(x,z,1.28,.37,.36,.13,'#ad7758','#7e6047','#c99b6b');
    box(x,z,1.28,.065,.43,.35,'#98634c','#775641','#d4a372');
    for (const dx of [-.46,.46]) box(x+dx,z,.09,.21,0,.37,'#556557','#3b5146','#709079');
    shadow(x+.1,z+.17,.75,.32,.28);
  }
  function blockedBox(x,z,w,d) {
    colliders.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});
  }
  function buildCourt(b){
    const x0=b.x-b.w/2,x1=b.x+b.w/2,z0=b.z-b.d/2,z1=b.z+b.d/2;
    b.front=z0;b.doorX=b.x;b.doorHalf=1.15;b.signY=2.92;b.signW=3;
    b.door=[p(b.x-1.15,.06,z0),p(b.x+1.15,.06,z0),p(b.x+1.15,2.64,z0),p(b.x-1.15,2.64,z0)];
    rect(x0,z0,x1,z1,'#9ba789',.026);
    rect(x0+.28,z0+.34,x1-.28,z1-.34,'#617e72',.029);
    for(const z of [z0+.58,z1-.58,(z0+z1)/2])rect(x0+.50,z-.018,x1-.50,z+.018,'#e2e0c3',.034);
    for(const x of [x0+.52,x1-.52])rect(x-.018,z0+.60,x+.018,z1-.60,'#e2e0c3',.034);
    const fence=(x,z,w,d)=>box(x,z,w,d,.075,.74,'#75846a','#576854','#a9ab82');
    fence(x0+.13,b.z,.21,b.d);
    fence(x1-.13,b.z,.21,b.d);
    fence(b.x,z1-.12,b.w,.24);
    for(const s of [-1,1]){
      const a=b.x+s*2.82;
      fence(a,z0+.13,2.82,.27);
      box(b.x+s*1.26,z0,.22,.35,0,3.23,'#75896d','#536e5e','#a9b599');
      box(b.x+s*2.64,z1-.60,.06,.07,.11,1.26,'#e4deac','#a0a07e','#faf3c3');
    }
    const plaque=[p(b.x-1.47,2.65,z0-.08),p(b.x+1.47,2.65,z0-.08),p(b.x+1.47,3.21,z0-.08),p(b.x-1.47,3.21,z0-.08)];
    const pivot=[p(x0,0,z0-.08),p(x1,0,z0-.08),p(x1,b.h+.16,z0-.08),p(x0,b.h+.16,z0-.08)];
    add(mesh,pivot,'rgba(0,0,0,0)',{normal:[0,0,-1],panels:[{vertices:plaque,fill:b.color}],sign:b});
    blockedBox(b.x,b.z,b.w,b.d);
    rect(b.x-1.37,z0-1.05,b.x+1.37,z0,'#d7d0ac',.033);
  }
  function districtStreet(x0,z0,x1,z1,vertical){
    rect(x0,z0,x1,z1,'#d2c9b4',.011);
    if(vertical){
      rect(x0+.72,z0,x1-.72,z1,'#818987',.017);
      for(let z=z0+.40;z<z1-.21;z+=1.60)rect((x0+x1)/2-.026,z,(x0+x1)/2+.026,z+.61,'#d4dbbf',.024);
      for(let z=z0+.33;z<z1;z+=.79){
        rect(x0,z,x0+.70,z+.014,'#927e674b',.027,pavementDetails);
        rect(x1-.70,z,x1,z+.014,'#927e674b',.027,pavementDetails);
      }
    } else {
      rect(x0,z0+.55,x1,z1-.55,'#92978d',.023);
      for(let x=x0+.5;x<x1-.5;x+=1.63)rect(x,(z0+z1)/2-.021,x+.73,(z0+z1)/2+.021,'#e5ddbd',.028);
    }
  }
  function pedestrianWay(x0,z0,x1,z1){
    rect(x0-.055,z0-.055,x1+.055,z1+.055,'#b1a98d',.031);
    rect(x0,z0,x1,z1,'#d9ccad',.036);
  }
  function arenaMarker(x, overRoad=false){
    const z=world.arenaEdge;
    const label={x,front:z-.075,w:3.2,name:'北区 · 越线即入场',tag:'CROSS TO JOIN',signY:2.39,light:'#e8cc91'};
    const board=[p(x-1.52,2.04,z-.075),p(x+1.52,2.04,z-.075),p(x+1.52,2.73,z-.075),p(x-1.52,2.73,z-.075)];
    add(mesh,board,'#73582e',{normal:[0,0,-1],regionSign:label});
    add(mesh,[p(x+1.52,2.04,z+.07),p(x-1.52,2.04,z+.07),p(x-1.52,2.73,z+.07),p(x+1.52,2.73,z+.07)],'#4f6f60',{normal:[0,0,1],regionSign:{...label,front:z+.07,name:'南区 · 公共街道',tag:'PUBLIC STREET',light:'#dbe9c8'}});
    if(overRoad)box(x,z,4.92,.13,2.72,.09,'#776950','#6e5a39','#a68f66');
    for(const s of [-1,1])box(x+s*(overRoad?2.45:1.23),z,.10,.12,0,2.78,'#776950','#6e5a39','#a68f66');
  }
  function shopCanopy(x,z,w,y,dark,light){
    for(let i=0;i<9;i++){
      const a=x-w/2+i*w/9,b=a+w/9,c=i%2?light:dark;
      add(mesh,[p(a,y,z-.68),p(b,y,z-.68),p(b,y+.24,z),p(a,y+.24,z)],c);
      add(mesh,[p(a,y-.11,z-.68),p(b,y-.11,z-.68),p(b,y,z-.68),p(a,y,z-.68)],c,{normal:[0,0,-1]});
    }
  }
  function buildTownBlock(row, i){
    const [x,z,w,d,h]=row,l=x-w/2,r=x+w/2,front=z-d/2,back=z+d/2;
    const retails=['巷口茶铺','纸舟文具',null,null,'慢行咖啡','松街唱片',null,null,'北巷花店',null,null,null];
    const tag=['TEA HOUSE','PAPER BOAT','','','SLOW CAFE','PINE RECORDS','','','NORTH FLORIST'];
    const scheme=i%4, retail=retails[i];
    const walls=['#ccb496','#d0c2ad','#bca48e','#b4b9a8'], ups=['#e8d6bc','#e5ddd0','#ded0bc','#d8dbcb'];
    const shade=['#9d826b','#9b9687','#987b6d','#87948b'], trim=['#655d51','#526168','#685449','#536b64'];
    const fabric=['#7d4148','#395864','#956246','#4a625c'];
    const facadeKind=i===2||i===6?'brick':'limestone';
    const panels=[],sidePanels=[[],[]],wall=walls[scheme], cap=trim[scheme], pale=ups[scheme];
    const fp=(a,y,b,hi,fill,material)=>add(panels,[p(a,y,front),p(b,y,front),p(b,hi,front),p(a,hi,front)],fill,{material});
    add(mesh,[p(l,0,front),p(r,0,front),p(r,h,front),p(l,h,front)],wall,{normal:[0,0,-1],panels,material:'facade',facadeKind,
      smallSign:retail?{x,front,w,name:retail,tag:tag[i],signY:2.43,light:'#edd9b7'}:null});
    add(mesh,[p(r,0,back),p(l,0,back),p(l,h,back),p(r,h,back)],tint(shade[scheme],.83),{normal:[0,0,1],material:'facade',facadeKind});
    add(mesh,[p(l,0,back),p(l,0,front),p(l,h,front),p(l,h,back)],shade[scheme],{normal:[-1,0,0],panels:sidePanels[0],material:'facade',facadeKind});
    add(mesh,[p(r,0,front),p(r,0,back),p(r,h,back),p(r,h,front)],tint(shade[scheme],1.07),{normal:[1,0,0],panels:sidePanels[1],material:'facade',facadeKind});
    add(mesh,[p(l,h,front),p(r,h,front),p(r,h,back),p(l,h,back)],cap,{normal:[0,1,0]});
    fp(l,0,r,.32,cap);fp(l,h-.20,r,h,pale);fp(l,h-.32,r,h-.27,cap);
    for(const xx of [l+.15,r-.24])fp(xx,.32,xx+.09,h-.32,pale);
    for(let y=.44,j=0;y<h-.34;y+=.24,j++){
      fp(l,y,r,y+.017,'#584e3c36','fine');
      if(!retail&&j%2===0)for(let a=l+.47+(j%4)*.15;a<r-.12;a+=.74)fp(a,y-.21,a+.015,y,'#51412f37','fine');
    }
    if(retail){
      fp(l+.13,2.09,r-.13,2.76,cap);
      fp(l+.15,2.13,r-.15,2.17,pale);
      fp(l+.23,.45,r-.23,1.96,cap);
      for(let k=0;k<3;k++){
        const a=l+.29+k*(w-.58)/3,b=a+(w-.58)/3-.045;
        fp(a,.51,b,1.88,'#667d74','glass');
        fp(a,.60,b,.64,'#f2dbab9c');
        for(let shelf=0;shelf<2;shelf++){
          const y=.70+shelf*.43;fp(a+.05,y,b-.04,y+.038,'#d2b47da5');
          for(let n=0;n<5;n++){
            const dx=a+.055+n*(b-a-.076)/5, variance=noise(n+13*i+shelf*27);
            fp(dx,y+.038,dx+.07+variance*.055,y+.15+.18*variance,['#c7885c','#c9cea2','#9c7768','#d4a86f','#bec693'][n]+'bd','fine');
          }
        }
        fp(a,.51,b,1.88,'#adc7bc','reflection');
      }
      shopCanopy(x,front,w-.15,2.91,fabric[scheme],pale);
    }else{
      fp(x-.50,.10,x+.50,1.97,cap);fp(x-.40,.19,x+.40,1.88,shade[scheme]);
      fp(x-.32,1.16,x+.32,1.76,'#6c8178','glass');
      fp(x+.19,.91,x+.33,.96,pale);fp(x-.52,1.98,x+.52,2.10,pale);
      fp(x-.43,2.19,x+.43,2.38,cap);
      for(const ix of [x-w*.31,x+w*.31]){
        fp(ix-.40,.67,ix+.40,1.69,pale);
        fp(ix-.32,.74,ix+.32,1.62,'#6f8687','glass');
        fp(ix-.39,.65,ix+.39,.74,cap);
      }
    }
    const floors=h>5.2?2:1;
    for(let row=0;row<floors;row++){
      const y=2.86+row*1.28,high=Math.min(h-.40,y+.86);
      if(high-y<.36)continue;
      fp(l+.12,y-.19,r-.12,y-.125,pale);
      for(const ix of [x-w*.29,x,x+w*.29]){
        fp(ix-.37,y,ix+.37,high,pale);fp(ix-.29,y+.07,ix+.29,high-.07,'#819c98','glass');
        fp(ix-.022,y+.05,ix+.022,high-.06,cap);
        if(!retail)fp(ix-.44,y-.04,ix+.44,y+.10,cap);
      }
    }
    for(const [xx,ps] of [[l,sidePanels[0]],[r,sidePanels[1]]]){
      const sp=(a,y,b,hi,fill,material)=>add(ps,[p(xx,y,a),p(xx,y,b),p(xx,hi,b),p(xx,hi,a)],fill,{material});
      sp(front,0,back,.28,cap);sp(front,h-.20,back,h,pale);
      for(const zz of [z-d*.28,z+d*.28]){
        for(const y of [1.06,2.90]){
          sp(zz-.34,y,zz+.34,y+.81,pale);
          sp(zz-.265,y+.07,zz+.265,y+.73,'#69867e','glass');
          sp(zz-.37,y-.06,zz+.37,y+.02,cap);
        }
      }
    }
    blockedBox(x,z,w,d);
    shadow(x+.25,front,w*.55,.42,.15);
    rect(l,front-.64,r,front,'#c9bfaa',.030);
  }
  function dressStreetCorners(){
    // Paint and ornamental mesh only. Door triggers and traversable surfaces
    // retain their original coordinates; each kerb is just a low visual lip.
    const openings=[[10.74,12.05],[20.88,22.10]],buildings=places.filter(b=>Math.abs(b.x)>5&&Math.abs(b.x)<9&&b.z<19);
    const sorted=(a,b)=>a<b?[a,b]:[b,a];
    const slab=(side,a,b,z0,z1,color,y=.034,target=ground)=>{
      const [x0,x1]=sorted(a*side,b*side);rect(x0,z0,x1,z1,color,y,target);
    };
    const dots=(x,z)=>{
      rect(x-.14,z-.36,x+.14,z+.36,'#c69d61',.047);
      for(let row=0;row<2;row++)for(let col=0;col<4;col++){
        const a=x-.075+row*.14,b=z-.26+col*.165;
        rect(a,b,a+.058,b+.053,'#f3d9a0',.048,pavementDetails);
      }
    };
    for(const side of [-1,1]){
      for(const [start,stop] of [[-10.8,openings[0][0]],[openings[0][1],openings[1][0]],[openings[1][1],28.35]]){
        slab(side,2.43,2.60,start,stop,'#a5a497',.067);
        slab(side,2.60,2.99,start,stop,'#b7b09e',.037);
        slab(side,2.99,3.12,start,stop,'#ece1c7',.038);
        slab(side,3.12,4.03,start,stop,'#d8cdb5',.036);
        slab(side,4.03,4.15,start,stop,'#9e9e86',.036);
        const edge=side*2.43;
        add(mesh,[p(edge,.021,start),p(edge,.021,stop),p(edge,.067,stop),p(edge,.067,start)],'#787f74',{normal:[-side,0,0]});
        for(let z=start+.36;z<stop-.15;z+=1.14){
          slab(side,2.46,2.986,z,z+.017,'#756d5b55',.070,pavementDetails);
          if(z+.60<stop)slab(side,3.13,4.01,z+.58,z+.599,'#a0927838',.042,pavementDetails);
        }
      }
      for(const [z0,z1] of openings){
        const mid=(z0+z1)/2, approach=side>0?-1:1, stop=approach>0?z1+.26:z0-.26;
        slab(side,2.42,3.58,z0+.04,z1-.04,'#c7b89a',.043);
        slab(side,2.55,3.59,z0+.16,z1-.16,'#e5cda4',.044);
        slab(side,2.54,3.58,z0+.13,z0+.19,'#f5e5c3',.045);
        slab(side,2.54,3.58,z1-.19,z1-.13,'#f5e5c3',.045);
        dots(side*2.70,mid);
        slab(side,.19,2.25,stop-.053,stop+.058,'#dddfc6',.055);
      }
      for(const z of [4.38,14.2]){
        const x=side*3.74, inset=side*3.76;
        slab(side,3.42,4.06,z-.44,z+.44,'#92957c',.057);
        slab(side,3.47,4.01,z-.37,z+.37,'#adac88',.059);
        for(const [i,dz] of [-.28,-.16,.18,.27].entries()){
          const xx=inset+side*(i%2?.142:-.155),r=i%2?.045:.069;
          ellipsePlane(xx,z+dz,r,r*.69,.061,i%2?'#b67c68':'#dcc08a',.35,pavementDetails);
        }
      }
    }
    for(const b of buildings){
      const side=Math.sign(b.x),near=4.11,door=Math.abs(b.x),z=b.front;
      slab(side,near,door+.67,z-1.12,z-.31,'#b6ae93',.030);
      slab(side,near+.05,door+.57,z-1.07,z-.35,'#d4c5a8',.034);
      slab(side,near+.05,door+.53,z-1.048,z-1.007,tint(b.color,1.38),.036);
      slab(side,door-.62,door+.62,z-.95,z-.025,'#b7b19b',.036);
      slab(side,door-.55,door+.55,z-.86,z-.08,'#d8cdb6',.038);
      slab(side,door-.24,door+.24,z-.75,z-.64,tint(b.roof,1.30),.040);
      for(let x=near+.56;x<door-.55;x+=.58)slab(side,x,x+.022,z-1.002,z-.369,'#aa9b7c',.039,pavementDetails);
      for(const nz of [z-.51,z-.33,z-.18])slab(side,door-.55,door+.55,nz,nz+.021,'#9f9982',.039,pavementDetails);
    }
    for(const avenue of avenues)for(const corner of [11.4,21.5,31]){
      for(const side of [-1,1]){
        const [x0,x1]=sorted(avenue+side*1.52,avenue+side*2.16);
        rect(x0,corner-.54,x1,corner+.54,'#c6b79c',.040);
        rect(x0+.067,corner-.48,x1-.067,corner+.48,'#e1cfa8',.044);
        dots(avenue+side*1.72,corner);
      }
    }
  }
  function streetBlade(x,z,name,tag,color='#31584c'){
    box(x,z,.074,.078,0,2.83,'#4e6252','#385247','#62875d');
    const front=z-.07,w=2.68,y=2.86;
    const label={x,front,w,name,tag,signY:y,light:'#e1e7cc'};
    const reverse=name.replace(/[←→↑↓]/g,a=>({'←':'→','→':'←','↑':'↓','↓':'↑'})[a]);
    add(mesh,[p(x-w/2,y-.30,front),p(x+w/2,y-.30,front),p(x+w/2,y+.28,front),p(x-w/2,y+.28,front)],color,{normal:[0,0,-1],regionSign:label});
    add(mesh,[p(x+w/2,y-.30,z+.07),p(x-w/2,y-.30,z+.07),p(x-w/2,y+.28,z+.07),p(x+w/2,y+.28,z+.07)],color,{normal:[0,0,1],regionSign:{...label,front:z+.07,name:reverse}});
  }
  const towerLooks={
    stone:{body:'#b5aca0',glass:'#576d72',ribbon:'#8f877c',trim:'#d0c5b2',lit:'#edc692',style:'pier',level:1.48},
    blue:{body:'#66828c',glass:'#3f6072',ribbon:'#a1b4b7',trim:'#c0c7be',lit:'#e2ce9c',style:'glass',level:1.38},
    brick:{body:'#a17969',glass:'#536a70',ribbon:'#8e6659',trim:'#bea28e',lit:'#f0c796',style:'balcony',level:1.37},
    sage:{body:'#a0a89b',glass:'#587473',ribbon:'#7c9186',trim:'#c0c4ac',lit:'#e2cc96',style:'pier',level:1.52},
    slate:{body:'#727986',glass:'#495b74',ribbon:'#98a3ab',trim:'#b9c0c1',lit:'#c9d6d3',style:'glass',level:1.44},
  };
  function towerStage(x,z,w,d,y,h,look,seed){
    const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2,y1=y+h;
    const face=(vertices,width,normal,strength)=>{
      add(mesh,vertices,tint(look.body,strength),{normal,material:'tower',
        tower:{look,floors:Math.max(1,Math.round(h/look.level)),bays:Math.max(1,Math.round(width/1.27)),seed}});
    };
    face([p(x0,y,z0),p(x1,y,z0),p(x1,y1,z0),p(x0,y1,z0)],w,[0,0,-1],1.09);
    face([p(x1,y,z1),p(x0,y,z1),p(x0,y1,z1),p(x1,y1,z1)],w,[0,0,1],.87);
    face([p(x0,y,z1),p(x0,y,z0),p(x0,y1,z0),p(x0,y1,z1)],d,[-1,0,0],.91);
    face([p(x1,y,z0),p(x1,y,z1),p(x1,y1,z1),p(x1,y1,z0)],d,[1,0,0],.73);
    add(mesh,[p(x0,y1,z0),p(x1,y1,z0),p(x1,y1,z1),p(x0,y1,z1)],tint(look.body,.76),{normal:[0,1,0]});
  }
  function towerOver(x,z,w,d,base,key,levels,crown,seed){
    const look=towerLooks[key];let y=base,fw=w,fd=d,fx=x,fz=z;
    for(let i=0;i<levels.length;i++){
      const [height,wScale,dScale,shift=0]=levels[i];
      fw=w*wScale;fd=d*dScale;fx=x+w*shift;fz=z;
      towerStage(fx,fz,fw,fd,y,height,look,seed+i*11);
      if(i>0)box(fx,fz,fw+.13,fd+.12,y-.055,.14,look.trim,tint(look.trim,.80),look.body);
      y+=height;
    }
    if(crown==='plant'){
      box(fx, fz+.10,fw*.54,fd*.66,y,.92,look.ribbon,tint(look.ribbon,.68),look.trim);
      box(fx-fw*.11,fz+.11,fw*.20,fd*.38,y+.92,.23,look.body,tint(look.body,.74),look.trim);
    }else if(crown==='mast'){
      box(fx,fz,fw*.47,fd*.52,y,.71,look.trim,tint(look.trim,.82),look.glass);
      box(fx+.16,fz-.09,.074,.074,y+.70,1.76,'#7e8c89','#576b67','#b2b8a9');
      box(fx+.16,fz-.09,.16,.16,y+2.27,.14,'#d38a70','#a86c62','#e2b29a');
    }else{
      box(fx,fz,fw*.92,fd*.88,y,.24,look.trim,tint(look.trim,.78),look.body);
      box(fx+fw*.16,fz+.11,fw*.35,fd*.55,y+.24,.50,look.body,look.ribbon,look.trim);
    }
  }
  const parks=[
    {x0:-32,z0:23,x1:-21.7,z1:29.8,fill:'#98ad79'},
    {x0:21.7,z0:23,x1:32,z1:29.8,fill:'#a0b27e'},
    {x0:-15.9,z0:-14.8,x1:-3.75,z1:-10.85,fill:'#9aab77'},
    {x0:3.75,z0:-14.8,x1:16,z1:-10.85,fill:'#a5b283'},
  ];
  rect(-72,-99,72,80,'#9bab86');
  rect(world.left,world.arenaEdge,world.right,world.north,'#a7ae77',.004);
  rect(-15,-6,15,31,'#a5b492',.004);
  rect(-15,world.arenaEdge,15,31,'#a5ae7a',.005);
  rect(-4.55,-11,4.55,29,'#c1bda9',.008);
  rect(-4.14,-10.8,4.14,28.4,'#d3cdbc',.012);
  rect(-2.42,-11,2.42,29,'#788382',.017);
  rect(-2.50,-11,-2.41,29,'#a39f8e',.018);
  rect(2.41,-11,2.50,29,'#a6a391',.018);
  rect(-11.25,10.79,11.25,12.02,'#d9d7b8',.020);
  rect(-11.25,20.92,11.25,22.05,'#d9d7b8',.020);
  rect(-4.6,23.72,4.6,25.5,'#e0d8b3',.025);
  for(const q of parks)rect(q.x0,q.z0,q.x1,q.z1,q.fill,.008);
  for(const x of avenues)districtStreet(x-2.25,-14,x+2.25,43,true);
  for(const z of crossStreets){
    if(z===11.4||z===21.5){
      districtStreet(-31,z-1.65,-11.13,z+1.65,false);
      districtStreet(11.13,z-1.65,31,z+1.65,false);
    }else districtStreet(-31,z-1.63,31,z+1.63,false);
  }
  // Connect the new grid around both ends of the original square, leaving old storefronts in place.
  pedestrianWay(-4.57,24.2,-3.71,31.45);
  pedestrianWay(3.71,24.2,4.57,31.45);
  districtStreet(-2.17,-14.8,2.17,-10.8,true);
  districtStreet(-2.17,31.1,2.17,33.0,true);
  for(const side of [-1,1]){
    const a=side*31.4;
    pedestrianWay(a-.48,-13.8,a+.48,42.4);
    pedestrianWay(Math.min(a,side*22.18),24.78,Math.max(a,side*22.18),25.92);
    pedestrianWay(Math.min(a,side*22.18),28.77,Math.max(a,side*22.18),29.78);
    for(const z of [-9,11.4,21.5,31,41]){
      for(let i=0;i<7;i++){
        const x=side*19-1.39+i*.414;
        rect(x,z-.75,x+.26,z+.75,'#eae1c3',.036);
      }
    }
  }
  // The original arena edge stays at z=15. The extension is residential.
  for(let x=world.left;x<world.right;x+=.78){
    rect(x,world.arenaEdge-.055,Math.min(world.right,x+.48),world.arenaEdge+.055,'#e7c174',.054);
  }
  for(const x of [-19,0,19])arenaMarker(x,true);
  for(const x of [-31.4,-10.4,10.45,31.4]){
    box(x,world.arenaEdge,.11,.11,0,1.04,'#806f52','#665a45','#baa87b');
    box(x,world.arenaEdge,.28,.24,.95,.15,'#eda757','#b7874d','#fae3ad');
  }
  // Small, bounded park pond, garden kiosks, playable footpaths and seating.
  for(const [x,z] of [[-26.0,26.94],[26.2,26.95]]){
    const water=x<0;
    ellipsePlane(x,z,3.30,1.66,.038,'#c1bca3',0,ground);
    ellipsePlane(x,z,3.05,1.44,.041,water?'#6c9699':'#b9c98d',0,ground);
    if(water){
      blockedBox(x,z,5.65,2.33);
      ellipsePlane(x,z,2.73,1.10,.042,'#547d81',.016,ground);
      ellipsePlane(x+.64,z+.38,1.94,.74,.043,'#668f91',-.035,ground);
      pedestrianWay(x-3.55,z-2.04,x+3.55,z-1.68);
      for(const s of [-1,1]){
        const xx=x+s*2.37;
        for(const dx of [-.60,0,.60])box(xx+dx,z-1.53,.075,.08,0,.77,'#788b78','#536b62','#b5bf98');
        box(xx,z-1.54,1.24,.077,.70,.068,'#96a38e','#6e8371','#c2bca2');
      }
      for(let i=0;i<19;i++){const k=i*119,zr=z-.97+noise(k)*1.98,xr=x-2.01+noise(k+1)*4.03;rect(xr,zr,xr+.18+noise(k+3)*.38,zr+.014,'#c2e2cd8c',.044,pavementDetails);}
    }else{
      for(let i=0;i<10;i++){const a=i*Math.PI/5;ellipsePlane(x+Math.cos(a)*1.54,z+Math.sin(a)*.76,.38,.22,.047,i%2?'#b57072':'#e0bc6f',0,ground);}
      box(x,z,.93,.83,0,.54,'#d2c4a1','#afa285','#b9ac86');
      blockedBox(x,z,.93,.83);
    }
  }
  for(const [x,z,h] of [[-13,-12.55,3.55],[-8.7,-13.4,4.04],[-5.4,-12.4,3.17],[5.4,-12.4,3.55],[8.8,-13.4,4.03],[13.2,-12.4,3.76],[-29,24.4,3.2],[-22.45,28.8,3.76],[29.1,24.3,3.32],[22.5,28.8,4.05],[32.4,8.2,3.96],[-32.4,8.7,3.88]]){
    tree(x,z,h,Math.round(x*79+z*11));blockedBox(x,z,.24,.27);
  }
  for(const [x,z] of [[-27.65,24.35],[-24.4,29.22],[27.65,24.38],[24.4,29.23],[-7.5,-11.56],[7.5,-11.56],[13.2,29.7],[-13.2,29.7]]){
    bench(x,z);blockedBox(x,z,1.28,.32);
  }
  for(const x of [-20.94,-17.06,17.06,20.94]){
    for(const z of [-12,-5.3,2.5,8,15,23.2,30,38.5])lamp(x,z);
  }
  const townBlocks=[[-12.7,3.5,4.30,3.55,5.25],[12.7,3.5,4.16,3.5,5.0],[-13.4,-4.75,5.6,4.0,4.62],[13.6,-4.85,5.55,4.0,4.8],[-24.2,5.0,5.54,3.95,4.35],[24.4,6.35,5.72,4.3,4.55],[-12.3,25.6,4.5,4.82,6.1],[12.7,24.9,4.6,4.55,5.75],[-9.35,40.0,4.13,2.1,4.7],[9.3,40.0,4.20,2.15,4.37],[-25.3,43.52,7,1.65,4.9],[25.3,43.52,7,1.65,5.24]];
  townBlocks.forEach(buildTownBlock);
  // These towers extend vertically from existing occupied blocks, never into walkable lanes.
  const skylineLandmarks=[
    [3,'stone',[[8.4,.83,.79],[3.6,.64,.61,.02]],'terrace'],
    [6,'brick',[[9.4,.84,.82],[2.75,.70,.66,-.065]],'plant'],
    [7,'blue',[[11.35,.88,.86],[3.47,.66,.71,.05]],'mast'],
    [8,'slate',[[13.75,.94,.87],[5.34,.67,.66,.06]],'mast'],
    [9,'sage',[[10.6,.88,.89],[5.14,.72,.70,-.025],[2.10,.52,.46,-.04]],'terrace'],
  ];
  for(const [i,key,levels,crown] of skylineLandmarks){
    const [x,z,w,d,h]=townBlocks[i];towerOver(x,z,w,d,h,key,levels,crown,i*37+81);
  }
  streetBlade(-3.34,10.32,'← 晴水街','QINGSHUI ST');
  streetBlade(3.34,10.32,'→ 松影街','SONGYING ST','#435e57');
  streetBlade(-20.79,23.22,'← 晴水公园','QINGSHUI PARK','#356260');
  streetBlade(20.78,29.25,'市民大道 ↑','CIVIC AVE','#625649');
  streetBlade(-3.24,21.63,'街坊广场 ↑','NEIGHBOUR SQ','#4d5e4c');
  for(let z=-9;z<27;z+=1.8) rect(-.031,z,.031,z+.65,'#dbe0c3',.028);
  for(let x=-2.2;x<2;x+=.57) {
    rect(x,10.89,x+.31,11.68,'#f4ecd3',.027);
    rect(x,21.08,x+.31,21.87,'#f4ecd3',.027);
  }
  for(let z=-6;z<27;z+=1.1) {rect(-4.14,z,-2.51,z+.026,'#c7c2a6',.026);rect(2.51,z,4.14,z+.026,'#c7c2a6',.026);}
  // The grain and seams are tied to actual street coordinates, not a screen overlay.
  for(let z=-10;z<29;z+=.36)for(let x=-2.36;x<2.35;x+=.31){
    const k=z*91+x*113, xx=x+noise(k)*.25,zz=z+noise(k+2)*.28;
    const v=noise(k+1), hue=v>.63?'#414b4959':v>.23?'#b4b8ae47':'#d4cdbc65';
    rect(xx,zz,xx+.021+v*.068,zz+.013+noise(k+3)*.035,hue,.033,pavementDetails);
    if(v>.68)rect(xx-.025,zz+.072,xx+.075,zz+.089,'#303d3d27',.033,pavementDetails);
  }
  for(let z=-9;z<28;z+=.61){
    for(let n=0;n<4;n++)for(let side of [-1,1]){
      const x=side*(2.55+n*.38), zz=z+((n%2)*.30), v=noise(zz*29+n+side);
      rect(x-.172,zz,x+.172,zz+.576,v>.55?'#f7eada2f':'#877d6041',.035,pavementDetails);
      if(v<.3)rect(x-.077,zz+.12,x+.09,zz+.14,'#a3a29466',.035,pavementDetails);
    }
  }
  for(const x of [-2.27,2.28])for(const z of [-2.7,4.2,17.4,24.6]){
    rect(x-.105,z-.27,x+.105,z+.27,'#545b54',.046,pavementDetails);
    rect(x-.08,z-.248,x+.08,z+.248,'#333e3b',.047,pavementDetails);
    for(let j=-.20;j<.25;j+=.068)rect(x-.072,z+j,x+.072,z+j+.019,'#9a9781',.049,pavementDetails);
  }
  for(const [x,z] of [[-.97,3.8],[1.12,17.85],[-.4,24.1]]){
    ellipsePlane(x,z,.33,.33,.048,'#3c4845',0,pavementDetails);
    ellipsePlane(x,z,.265,.265,.049,'#77807a',0,pavementDetails);
    ellipsePlane(x,z,.228,.228,.050,'#4d5955',0,pavementDetails);
    for(let i=-.16;i<=.16;i+=.08)rect(x-.154,z+i,x+.154,z+i+.015,'#a0a299a0',.052,pavementDetails);
  }
  // Secondary city skyline lies outside the playable block. Use full mesh silhouettes,
  // rather than billboards that rotate with the player.
  const exteriorSkyline=[
    [-17.8,49.2,7.1,5.4,'sage',[[10.1,1,1],[3.1,.71,.73]],'plant'],
    [-12.1,56,6.1,6.2,'stone',[[16.8,1,1],[3.1,.73,.79]],'terrace'],
    [-4.1,54,5.3,5.8,'blue',[[18.7,1,1],[5.3,.69,.72,.07]],'mast'],
    [3.7,58,5.8,6.9,'brick',[[15.6,1,1],[4.17,.69,.73]],'plant'],
    [12,52.5,6.5,6.1,'slate',[[16.1,1,1],[4.8,.72,.75,-.05]],'terrace'],
    [20.4,50.5,6.25,6.15,'stone',[[13.4,1,1],[4.6,.72,.74]],'plant'],
    [-38,20,5.4,7.9,'brick',[[12.7,1,1],[3.2,.68,.72]],'plant'],
    [-42,33.7,6.8,8.6,'sage',[[18,1,1],[3.2,.73,.75,.04]],'terrace'],
    [38.8,16.5,6.1,7.1,'slate',[[16.5,1,1],[4.0,.75,.68]],'mast'],
    [43,29.2,7.5,8.2,'blue',[[19.7,1,1],[4.5,.71,.72]],'terrace'],
    [-12.6,-22.6,6.7,6.1,'sage',[[13,1,1],[3.6,.73,.75]],'plant'],
    [-4.9,-27.2,6.5,7.4,'brick',[[16.7,1,1],[3.8,.73,.71]],'terrace'],
    [5.1,-24.6,6.2,6.0,'blue',[[15.6,1,1],[4.2,.63,.66]],'mast'],
    [14.1,-24.0,6.9,6.5,'stone',[[12.5,1,1],[3.1,.74,.71]],'terrace'],
  ];
  exteriorSkyline.forEach(([x,z,w,d,key,levels,crown],i)=>{
    const shift=world.south+15;
    towerOver(x,z< -15?z+shift:z,w,d,0,key,levels,crown,i*19+390);
  });
  for (const b of places) b.kind==='court'?buildCourt(b):buildOffice(b);
  dressStreetCorners();
  const trees=[[-4.18,-4,3.7],[4.25,-4.5,4.55],[-4.27,1.66,3.25],[4.21,1.62,3.1],[-4.32,9.25,3.7],[4.38,9.30,4.1],[-4.25,15.25,3.2],[4.30,14.9,3.55],[-4.28,20.7,4.1],[4.34,20.2,3.7],[-4.45,26.8,4.7],[4.42,26.72,4.2],[-9,25.9,4.78],[8.7,25.2,3.9],[-11,21,5.8],[11.3,12,5.6],[-11.5,5.2,4.9],[11.2,9.6,4.1]];
  trees.forEach(([x,z,h],i)=>tree(x,z,h,i));
  for(const z of [-2.65,3.02,8.62,13.3,19.7,24]){lamp(-3.8,z);lamp(3.81,z+1);}
  bench(-3.57,9.8);bench(3.53,13.22);bench(-3.55,19.9);bench(3.57,23.02);
  for (const x of [-3.74,3.74]) for (const z of [4.38,14.2]) {
    box(x,z,.34,.34,0,.55,'#b97863','#966c54','#ad9162');
    mesh.push({sprite:'tree',x,y:.74,z,r:.23,fill:'#627e56',side:'#839858',seed:Math.round(z*13+x*9)});
    shadow(x+.14,z+.11,.30,.22,.35);
  }

  // Shared footprints, north-facing thresholds and floor counts. Draw the
  // residential block with the 2D renderer so this route does not need WebGL.
  const southernBlocks=[];
  if(district){
    colliders.push(...district.obstacles);
    rect(world.left,world.south,world.right,-14.8,'#a5b492',.005);
    districtStreet(-3.14,world.south,3.14,-14.8,true);
    for(const x of avenues)districtStreet(x-2.32,world.south,x+2.32,-14,true);
    for(const [i,z] of southRoads.entries()){
      if(i%2===0)districtStreet(-32,z-1.53,32,z+1.53,false);
      else pedestrianWay(-32,z-.76,32,z+.76);
    }
    function block(x,z,r,draw,height=5){
      const start=mesh.length;
      draw();
      southernBlocks.push({x,z,r,height,faces:mesh.splice(start)});
    }
    for(const [i,lot] of district.lots.entries()){
      const {x,z,w,d,front,floors,kind}=lot;
      const tower=kind==='tower';
      const look={...towerLooks[(tower?['slate','blue','sage']:['brick','stone','sage'])[i%3]],level:3};
      const accent=tower?'#214c56':['#864d3c','#475858','#625449'][i%3];
      const building={
        ...lot,residential:true,url:'/explore?visit='+encodeURIComponent(lot.id),
        tag:tower?floors+' F   /   RESIDENCE':'TOWNHOUSE',color:accent,
        light:tower?'#a7d7e7':'#f6d4a2',signY:2.56,signW:3.4,
        door:[p(x-.64,.05,front),p(x+.64,.05,front),p(x+.64,2.15,front),p(x-.64,2.15,front)]
      };
      places.push(building);
      block(x,z,Math.hypot(w,d)/2+.6,()=>{
        const l=x-w/2,r=x+w/2,back=z-d/2;
        const panels=[];
        const panel=(a,y,b,t,c,material)=>add(panels,[p(a,y,front),p(b,y,front),p(b,t,front),p(a,t,front)],c,{material});
        add(mesh,[p(r,0,front),p(l,0,front),p(l,3,front),p(r,3,front)],tint(look.body,1.17),
          {panels,normal:[0,0,1],sign:building,material:'facade',facadeKind:tower?'limestone':'brick'});
        for(const [a,b,normal] of [[l,r,[0,0,-1]],[l,l,[-1,0,0]],[r,r,[1,0,0]]]){
          const end=a===b?front:back;
          add(mesh,[p(a,0,back),p(b,0,end),p(b,3,end),p(a,3,back)],look.body,{normal,material:'facade',facadeKind:'limestone'});
        }
        panel(l,0,r,.24,look.ribbon); panel(l,2.87,r,3,look.trim);
        panel(x-1.45,2.21,x+1.45,2.87,accent);
        panel(x-1.45,2.18,x+1.45,2.23,'#ecc182');
        panel(x-.76,0,x+.76,2.21,look.trim);
        panel(x-.64,.05,x+.64,2.15,accent);
        for(const side of [-1,1]){
          const a=x+side*.3,c=x+side*w*.308,span=w*.09;
          panel(a-.26,.38,a+.26,2.01,look.glass,'glass');
          panel(a-.26,1.84,a+.26,1.90,'#e8d4b0');
          panel(x+side*.115-.04,.94,x+side*.115+.04,1.24,'#efcd83');
          panel(c-span-.09,.53,c+span+.09,2.08,look.trim);
          panel(c-span,.62,c+span,2,look.glass,'glass');
          panel(c-.028,.62,c+.028,2,'#ded5c3');
          panel(c-span-.12,.5,c+span+.12,.61,accent);
        }
        towerStage(x,z,w,d,3,3*(floors-1),look,731+i);
        const top=floors*3;
        if(tower)box(x,z,w*.46,d*.5,top,1.45,look.body,look.ribbon,look.trim);
        else{
          for(const [at,n] of [[front,1],[back,-1]])
            add(mesh,[p(l,top,at),p(r,top,at),p(x,top+1.25,at)],look.trim,{normal:[0,0,n]});
          for(const edge of [l,r])
            add(mesh,[p(edge,top,front),p(edge,top,back),p(x,top+1.25,back),p(x,top+1.25,front)],edge===l?accent:tint(accent,.76));
        }
        rect(l,front,r,front+1.28,'#cdc5ae',.023);
        rect(x-.81,front,x+.81,front+.45,'#665447',.041,pavementDetails);
      },floors*3+1.5);
    }
    for(const [i,o] of district.furniture.entries()){
      const {x,z,w,d}=o;
      block(x,z,2.6,()=>{
        if(o.kind==='lamp')return lamp(x,z);
        if(o.kind==='tree')return tree(x,z,3.5+noise(i),971+i);
        if(o.kind==='pot'){
          box(x,z,w,d,0,.42,'#bc875c','#836052','#6b4839');
          box(x,z,w*.95,d*.93,.42,.35,'#5f7b58','#41594a','#8d9e6a');
        }
        if(o.kind==='bench'){
          box(x,z,w,d,.36,.12,'#ad7758','#7e6047','#c99b6b');
          box(x+Math.sign(x)*.23,z,.07,d,.46,.39,'#98634c','#775641','#d4a372');
          for(const dz of [-.55,.55])box(x,z+dz,.35,.09,0,.37,'#556557','#3b5146','#709079');
        }
        if(o.kind==='bike'){
          for(const dz of [-.72,0,.72]){
            for(const dx of [-.29,.29])box(x+dx,z+dz,.065,.06,0,.74,'#537576','#3b5155','#c3cbd1');
            box(x,z+dz,.65,.06,.74,.07,'#799491','#4f615f','#e4dbbc');
          }
        }
        if(o.kind==='bins'){
          ['#296476','#5c755b','#945541'].forEach((paint,j)=>{
            const dz=(j-1)*.63;
            box(x,z+dz,.59,.56,.01,.82,paint,tint(paint,.88),'#334748');
            box(x,z+dz,.67,.59,.83,.11,paint,paint,tint(paint,1.22));
            box(x-Math.sign(x)*.30,z+dz,.012,.28,.53,.13,'#d2cbae','#e4dec6','#f6eee0');
          });
        }
        if(o.kind==='notice'){
          for(const dz of [-.87,.87])box(x,z+dz,.09,.09,0,2.19,'#51736b','#2c4a45','#749082');
          box(x,z,.13,1.86,.86,1.29,'#46645c','#265452','#d2bd96');
          box(x,z,.54,d,2.15,.10,'#47665e','#3a5952','#73937c');
          for(const dz of [-.52,0,.52]){
            const a=x-Math.sign(x)*.077;
            const note=dz<0?'#e7cb98':'#f3ede2';
            const l=z+dz-.22,r=z+dz+.22;
            add(mesh,[p(a,1.05,l),p(a,1.05,r),p(a,1.94,r),p(a,1.94,l)],note,{normal:[-Math.sign(x),0,0]});
          }
        }
      });
    }
  }

  let W=0,H=0,F=0,S=0,C=1,PS=0,PC=1,horizon=0,active=null, clickDoors=[], msg='', msgUntil=0;
  let visualDirty=true, previous=performance.now(), drag=null;
  let lastDescription='';
  const districtWeather=window.XileExploreWeather;
  let frameWeather=null;
  window.addEventListener('xile:weather',()=>{visualDirty=true;});
  const cityMaterials=window.XileCityMaterials;
  cityMaterials?.load('/city-materials.webp',()=>{visualDirty=true;});
  const lessMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const cityHours=[
    [0,'#293a5a','#677079','#8c8b92','#8d7c80',.90,.08],
    [5.2,'#384b6a','#718696','#a99ca0','#c29b86',.72,.26],
    [7.4,'#799db6','#abbbc7','#e0d9d1','#f4dfb9',.12,.52],
    [10,'#72a3bc','#abc7d1','#dce4d9','#f0e8d2',0,.44],
    [16.3,'#719caf','#a4c4cf','#dbe1d2','#efe5c7',0,.55],
    [18.8,'#5d698b','#9b859b','#d7a99b','#edba8a',.55,.76],
    [20.5,'#263958','#5a6279','#888990','#96909a',.87,.16],
    [24,'#293a5a','#677079','#8c8b92','#8d7c80',.90,.08]
  ];
  const mixRGB=(a,b,t)=>{
    const u=parseInt(a.slice(1),16),v=parseInt(b.slice(1),16);
    return '#'+[16,8,0].map(s=>Math.round(((u>>s)&255)*(1-t)+((v>>s)&255)*t).toString(16).padStart(2,'0')).join('');
  };
  let moodCache=null,moodMinute=-1,lastScenery=0,lastLightingWall=0;
  function moodAt(now){
    const minute=Math.floor(now/60000);
    if(moodCache&&moodMinute===minute)return moodCache;
    const h=((minute/60+8)%24+24)%24;
    let i=1;while(i<cityHours.length-1&&h>=cityHours[i][0])i++;
    const a=cityHours[i-1],b=cityHours[i],t=(h-a[0])/(b[0]-a[0]);
    moodMinute=minute;
    return moodCache={hour:h,colors:a.slice(1,5).map((color,j)=>mixRGB(color,b[j+1],t)),
      dark:a[5]*(1-t)+b[5]*t,sunset:a[6]*(1-t)+b[6]*t,period:h<6||h>=20?'night':h<8?'dawn':h>=17?'evening':'day'};
  }
  const traffic=window.XileTraffic,drive=window.XileDrive?.create();
  const arcadeAPI=window.XileArcadeTraffic,arcade=arcadeAPI?.create({world,walkable:allowed});
  let arcadeStop=null,arcadeMessage='';
  const driveButton=document.querySelector('#exp-drive-toggle'),driveReadout=document.querySelector('#exp-drive-speed');
  const driveHint=document.querySelector('#exp-drive-note'),driveBrake=document.querySelector('#exp-drive-brake');
  const driveView=document.querySelector('#exp-view');
  let brakingPointer=null,brakeUntil=0;
  function driveUI(){
    if(!driveButton||!drive)return;
    const on=drive.isDriving(),near=drive.near(camera),label=on?'下车':'上车';
    driveButton.hidden=!on&&!near;
    if(driveButton.firstChild?.textContent.trim()!==label)driveButton.firstChild.textContent=label+' ';
    if(driveView.dataset.driving!==String(on))driveView.dataset.driving=String(on);
    for(const [k,num] of [['carX',drive.car.x],['carZ',drive.car.z]]){
      const value=num.toFixed(1);if(canvas.dataset[k]!==value)canvas.dataset[k]=value;
    }
    const speed=Math.round(Math.abs(drive.car.speed)*3.6)+' km/h';
    if(driveReadout.textContent!==speed)driveReadout.textContent=speed;
    const note=drive.blocked()?'前方有障碍 · 已停车':drive.car.speed<-.1?'倒车':window.matchMedia('(pointer: coarse)').matches?'摇杆驾驶':'驾驶 · 空格刹车';
    if(driveHint.textContent!==note)driveHint.textContent=note;
  }
  function toggleDrive(){
    if(!drive)return;
    const outcome=drive.toggle(camera,(x,z)=>allowed(x,z)&&!traffic?.overlaps(x,z)&&!streetActors.some(p=>Math.hypot(p.x-x,p.z-z)<.46));
    const words={in:'已上车。摇杆或方向键驾驶。',out:'已停车下车。',moving:'请先把车停稳。','no-room':'车门旁没有空位，换个位置再停车。',far:'靠近街口那辆绿色小车即可上车。'};
    msg=words[outcome];msgUntil=performance.now()+2450;
    if(outcome==='in'||outcome==='out')clearInput();
    driveUI();visualDirty=true;
  }
  driveButton?.addEventListener('click',toggleDrive);
  driveBrake?.addEventListener('pointerdown',e=>{
    if(brakingPointer!==null)return;
    try{driveBrake.setPointerCapture(e.pointerId);brakingPointer=e.pointerId}
    catch{brakeUntil=performance.now()+490}
  });
  for(const kind of ['pointerup','pointercancel','lostpointercapture'])driveBrake?.addEventListener(kind,e=>{
    if(e.pointerId===brakingPointer)brakingPointer=null
  });
  driveBrake?.addEventListener('click',()=>{brakeUntil=performance.now()+490;});
  let streetActors=[],lastPopulation=0;
  const trafficAt=()=>[...(traffic?.list()||[]),...(drive&&!drive.isDriving()?[{...drive.car,sprite:'traffic'}]:[])];
  // Model overdraw is bounded: geometry is cached by body/paint, with one
  // modular shell and a cheap distance cutoff for the extra close-up faces.
  const trafficModels=new Map();
  function trafficModel(car){
    const key=car.body+'|'+car.fill;
    if(trafficModels.has(key))return trafficModels.get(key);
    const van=car.body==='van',color=car.fill,L=van?1.07:.93,W=van?.51:.48;
    const paint=(n)=>tint(color,n), faces=[];
    const add=(vs,c,out,near=false)=>{
      const [a,b,d]=vs, u=b.map((x,i)=>x-a[i]),v=d.map((x,i)=>x-a[i]);
      let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      if(n[0]*out[0]+n[1]*out[1]+n[2]*out[2]<0)n=n.map(x=>-x);
      const center=vs.reduce((sum,pt)=>sum.map((x,i)=>x+pt[i]/vs.length),[0,0,0]);
      faces.push({vs,c,n,center,near});
    };
    const ring=(width,len,rear,side,front)=>[
      [-width*.78,rear,-len],[width*.78,rear,-len],[width,side,-len+.15],
      [width,side,len-.17],[width*.73,front,len],[-width*.73,front,len],
      [-width,side,len-.17],[-width,side,-len+.15]
    ];
    const lower=ring(W*.90,L-.031,.17,.15,.17),side=ring(W,L,.32,.32,.29);
    const upper=ring(W*.91,L-.026,van?.59:.49,van?.57:.51,van?.51:.44);
    for(let i=0;i<8;i++){
      const j=(i+1)%8,out=[side[i][0]+side[j][0],0,side[i][2]+side[j][2]];
      const horizontal=i===0||i===4;
      const sideFactor=i>=5?1.03:.93;
      add([lower[i],lower[j],side[j],side[i]],paint(horizontal?.69:.77),out);
      add([side[i],side[j],upper[j],upper[i]],paint(horizontal?1.03:sideFactor),out);
    }
    const baseRear=van?-.85:-.56,baseFront=van?.51:.36;
    const topRear=van?-.76:-.36,topFront=van?.24:.06;
    const bw=W*(van?.88:.81),rw=W*(van?.80:.72);
    const br=van?.58:.506,bf=van?.56:.505,tr=van?1.15:.853,tf=van?1.12:.839;
    const vb=(k,front)=>[bw*k,front?bf:br,front?baseFront:baseRear];
    const vt=(k,front)=>[rw*k,front?tf:tr,front?topFront:topRear];
    add([upper[0],upper[1],upper[2],vb(1,0),vb(-1,0),upper[7]],paint(1.13),[0,1,0]);
    add([vb(-1,1),vb(1,1),upper[3],upper[4],upper[5],upper[6]],paint(1.24),[0,1,0]);
    add([vb(-1,0),vb(1,0),vt(1,0),vt(-1,0)],van?'#344851':'#394e5a',[0,0,-1]);
    add([vb(1,1),vb(-1,1),vt(-1,1),vt(1,1)],'#536d79',[0,0,1]);
    add([vt(-1,0),vt(1,0),vt(1,1),vt(-1,1)],paint(1.25),[0,1,0]);
    for(const k of [-1,1]){
      const out=[k,0,0], rs=k<0?7:2,fs=k<0?6:3;
      add([upper[rs],upper[fs],vb(k,1),vb(k,0)],paint(1.13),[0,1,0]);
      const edge=(u,t,gap=0)=>{
        const b=vb(k,0).map((p,i)=>p+u*(vb(k,1)[i]-p));
        const a=vt(k,0).map((p,i)=>p+u*(vt(k,1)[i]-p));
        return b.map((p,i)=>p+t*(a[i]-p)+(i===0?gap*k:0));
      };
      add([edge(0,0),edge(1,0),edge(1,1),edge(0,1)],paint(.88),out);
      const glass=(u,v,c)=>add([edge(u,.115,.004),edge(v,.115,.004),edge(v,.846,.004),edge(u,.846,.004)],c,out);
      glass(van?.055:.075,van?.57:.46,van?'#2a4049':'#304d5b');
      glass(van?.63:.525,.935,'#4c6774');
      add([edge(.55,.73,.005),edge(.91,.73,.005),edge(.88,.85,.005),edge(.60,.85,.005)],'#687f88',out,true);
      const axle=van?[-.65,.66]:[-.58,.60];
      for(const z of axle){
        const disc=(r,offset,c,near)=>add(Array.from({length:8},(_,i)=>{
          const a=Math.PI*.25*(i+.5);
          return [k*(W+offset),.169+Math.sin(a)*r,z+Math.cos(a)*r];
        }),c,out,near);
        disc(.166,.013,'#273037',false);
        disc(.093,.016,'#92a0a0',false);
        disc(.037,.018,'#555e60',true);
      }
      for(const end of [-1,1]){
        const out=[0,0,end],x0=k*W*(end>0?.43:.50),x1=k*W*(end>0?.735:.787),
          zAt=(x)=>end*(L-.006-Math.max(0,Math.abs(x)-W*.73)*.65),
          a=end>0?.363:.384,b=end>0?.435:.465;
        add([[x0,a,zAt(x0)],[x1,a+.008,zAt(x1)],[x1,b-.009,zAt(x1)-end*.005],[x0,b,zAt(x0)-end*.005]],
          end>0?['#e4dec6','#ffefb2']:['#c2514f','#fb7562'],out);
      }
      // Side-door sculpt line, close enough to see, never a separate sprite or texture lookup.
      const z0=van?-.29:-.39,z1=van?.32:.29;
      add([[k*(W+.002),.337,z0],[k*(W+.002),.337,z1],
        [k*(W-.006),.354,z1],[k*(W-.006),.354,z0]],paint(.78),out,true);
    }
    add([[-W*.31,.327,L+.001],[W*.31,.327,L+.001],[W*.27,.402,L-.010],[-W*.27,.402,L-.010]],'#2c373d',[0,0,1]);
    add([[-W*.20,.246,-L-.002],[W*.20,.246,-L-.002],[W*.20,.290,-L-.002],[-W*.20,.290,-L-.002]],'#a6a79a',[0,0,-1],true);
    const model={faces,L,W};trafficModels.set(key,model);return model;
  }
  function renderTraffic(car,light){
    const origin=cam(car),depth=origin.z;
    if(depth<.20||depth>38||Math.abs(origin.x)>depth*.78+1.35)return;
    const {x,z,heading}=car,{faces,L,W}=trafficModel(car),detail=F/depth>28;
    const yaw=car.a??(heading<0?Math.PI:0),s=Math.sin(yaw),c=Math.cos(yaw),dx=camera.x-x,dz=camera.z-z;
    const sx=1.30,sy=1.49,sz=1.34;
    const v=(lx,y,lz)=>p(x+c*lx*sx+s*lz*sz,y*sy,z-s*lx*sx+c*lz*sz),view=[(dx*c-dz*s)/sx,eyeHeight()/sy,(dx*s+dz*c)/sz];
    const inView=[];
    for(const f of faces){
      if(f.near&&!detail)continue;
      const [a,b,c]=f.center,[nx,ny,nz]=f.n;
      if(nx*(view[0]-a)+ny*(view[1]-b)+nz*(view[2]-c)<=0)continue;
      const dz=cam(v(a,b,c)).z;
      inView.push([dz,f]);
    }
    inView.sort((a,b)=>b[0]-a[0]);
    ctx.save();ctx.globalAlpha=car.fade;
    trace([v(-W-.16,.039,-L-.13),v(W+.16,.039,-L-.13),v(W+.16,.039,L+.15),v(-W-.16,.039,L+.15)],'#35413955');
    for(const [dz,{vs,c}] of inView){
      const color=Array.isArray(c)?c[Number(light.dark>.35)]:c;
      trace(vs.map(([a,b,k])=>v(a,b,k)),haze(color,dz));
    }
    ctx.restore();
  }
  function lampGlow(o,light){
    if(light.dark<.14)return;
    const a=cam(o);if(a.z<.26||a.z>28)return;
    const [x,y]=project(a),r=Math.max(3,Math.min(H*.25,.67*F/a.z));
    if(x+r<0||x-r>W||y+r<0||y-r>H)return;
    const glow=ctx.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,'#fff5ceef');glow.addColorStop(.22,'#ffce947c');glow.addColorStop(1,'#ffd08900');
    ctx.save();ctx.globalAlpha=Math.min(.78,light.dark*.74);ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();
  }
  function pondLight(seconds,light){
    const x=-26,z=26.94;
    const ahead=cam(p(x,0,z));
    if(ahead.z<.35||ahead.z>25||Math.abs(ahead.x)>ahead.z*.85+3.2)return;
    ctx.save();ctx.globalAlpha=.70-light.dark*.38;
    for(let i=0;i<12;i++){
      const phase=seconds*(.31+noise(i+124)*.12)+i*1.31;
      const dx=(noise(i*27+711)-.5)*4.44+.15*Math.sin(phase),dz=(noise(i*57+747)-.5)*1.40;
      const length=.16+.33*(Math.sin(phase)+1)*.5;
      rectWave(x+dx-length,z+dz,x+dx+length,z+dz+.023,i%3===0?'#aec6a8':'#b7d4c682');
    }
    ctx.restore();
  }
  function rectWave(x0,z0,x1,z1,color){trace([p(x0,.052,z0),p(x0,.052,z1),p(x1,.052,z1),p(x1,.052,z0)],color);}
  const WW=()=>canvas.getBoundingClientRect();
  function resize() {
    const {width,height}=WW(), ratio=Math.min(1.5,window.devicePixelRatio||1);
    if(!width||!height) return;
    W=Math.max(1,Math.round(width*ratio)); H=Math.max(1,Math.round(height*ratio));
    canvas.width=W;canvas.height=H;
    visualDirty=true;
  }
  let pad=null;
  const eyeHeight=()=>drive?.isDriving()?1.23:EYE+(pad?.height??0);
  function cam(v){const x=v.x-camera.x,z=v.z-camera.z,y=v.y-eyeHeight(),forward=x*S+z*C;return {x:x*C-z*S,y:y*PC-forward*PS,z:y*PS+forward*PC};}
  function project(v){return [W*.5+v.x*F/v.z,horizon-v.y*F/v.z];}
  function clipNear(vs) {
    const keep=[];
    let last=vs[vs.length-1], prev=last.z>=NEAR;
    for (const cur of vs) {
      const visible=cur.z>=NEAR;
      if(visible!==prev) {
        const t=(NEAR-last.z)/(cur.z-last.z);
        keep.push({x:last.x+(cur.x-last.x)*t,y:last.y+(cur.y-last.y)*t,z:NEAR});
      }
      if(visible) keep.push(cur);
      last=cur;prev=visible;
    }
    return keep;
  }
  function fillPolygon(ps,fill){
    ctx.beginPath();ctx.moveTo(...ps[0]);for(const v of ps.slice(1))ctx.lineTo(...v);
    ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill();}
  }
  function trace(vs,fill){
    const close=clipNear(vs.map(cam));
    if(close.length<3) return null;
    const ps=close.map(project);
    if(ps.every(q=>q[0]<0)||ps.every(q=>q[0]>W)||ps.every(q=>q[1]<0)||ps.every(q=>q[1]>H)) return null;
    if(fill) fillPolygon(ps,fill);
    return ps;
  }
  const blended=new Map();
  function haze(fill,depth) {
    const start=frameWeather?.fogStart??13;
    if(!/^#[\da-f]{6}$/i.test(fill)||depth<start) return fill;
    const bin=Math.min(frameWeather?.fogLimit??10,Math.floor((depth-start+1)/3)), key=fill+':'+bin;
    if(blended.has(key))return blended.get(key);
    const n=parseInt(fill.slice(1),16),a=bin*(frameWeather?.fogScale??.049),fog=frameWeather?.fog??[210,218,204];
    const c='rgb('+[n>>16,(n>>8)&255,n&255].map((v,i)=>Math.round(v+(fog[i]-v)*a)).join(',')+')';
    blended.set(key,c);return c;
  }
  function paintTowerFace(face,depth){
    const ps=trace(face.vertices);
    if(!ps)return null;
    const {tower:{floors,bays,look,seed}}=face;
    const minY=Math.min(...ps.map(q=>q[1])),maxY=Math.max(...ps.map(q=>q[1]));
    const screenH=Math.max(1,Math.min(H*1.6,maxY-minY)),floorPx=screenH/floors;
    const screenW=Math.min(W*1.4,Math.max(...ps.map(q=>q[0]))-Math.min(...ps.map(q=>q[0])));
    const day=moodAt(window.XileWorldTime?.state?.()?.worldMs??Date.now()),ambient=(1-day.dark*.17)*(frameWeather?.ambient??1);
    const body=haze(tint(face.fill,ambient),depth);
    if(depth>70||floorPx<2.3||screenW<3.5){fillPolygon(ps,body);return ps;}
    const gradient=ctx.createLinearGradient(0,minY,0,Math.max(minY+1,maxY));
    gradient.addColorStop(0,haze(tint(face.fill,1.08*ambient),depth));
    gradient.addColorStop(.72,body);
    gradient.addColorStop(1,haze(tint(face.fill,.84*ambient),depth));
    fillPolygon(ps,gradient);
    const [a,b,,d]=face.vertices.map(cam);
    const bx=b.x-a.x,by=b.y-a.y,bz=b.z-a.z,dx=d.x-a.x,dy=d.y-a.y,dz=d.z-a.z;
    const cameraUV=(u,v)=>({x:a.x+bx*u+dx*v,y:a.y+by*u+dy*v,z:a.z+bz*u+dz*v});
    const patch=(u,v,r,t,col)=>{
      let q=[cameraUV(u,v),cameraUV(r,v),cameraUV(r,t),cameraUV(u,t)];
      if(q.every(x=>x.z<NEAR))return;
      if(q.some(x=>x.z<NEAR))q=clipNear(q);
      if(q.length<3)return;
      const pp=q.map(project);
      if(pp.every(q=>q[0]<0)||pp.every(q=>q[0]>W)||pp.every(q=>q[1]<0)||pp.every(q=>q[1]>H))return;
      fillPolygon(pp,col);
    };
    const glass=haze(tint(look.glass,1-day.dark*.16),depth),
      lightGlass=haze(tint(look.glass,1.24-day.dark*.22),depth),
      band=haze(tint(look.ribbon,ambient),depth),trim=haze(tint(look.trim,ambient),depth),
      lit=haze(look.lit,depth),litDim=haze(tint(look.lit,.72),depth);
    const wide=look.style==='glass',balcony=look.style==='balcony';
    if(depth>41||floorPx<5.5||screenW/bays<3.7){
      const step=floorPx<4.4?2:1;
      for(let row=0;row<floors;row+=step)
        patch(.09,(row+.18)/floors,.91,(row+(step===2?.83:.67))/floors,row%3===1?lightGlass:glass);
      if(screenW>14)patch(.487,0,.513,1,band);
    }else{
      const pad=wide?.055:balcony?.10:.122;
      for(let row=0;row<floors;row++){
        const y1=(row+(wide?.11:.22))/floors,y2=(row+(wide?.79:.75))/floors;
        if(wide)patch(.03,(row+.04)/floors,.97,(row+.11)/floors,band);
        for(let col=0;col<bays;col++){
          const left=(col+pad)/bays,right=(col+1-pad)/bays,mid=(left+right)*.5;
          const n=noise(seed+row*29+col*37),glow=day.dark>.27&&n<day.dark*.31;
          patch(left,y1,right,y2,glow?(n>.14?lit:litDim):(n>.60?lightGlass:glass));
          if(floorPx>10.5&&screenW/bays>8.5){
            const frameThin=(right-left)*(wide?.048:.054);
            patch(mid-frameThin,y1,mid+frameThin,y2,band);
            if(wide)patch(left,y2-.075/floors,right,y2,lightGlass);
            else patch(left-.012,y1-.047/floors,right+.012,y1,trim);
          }
        }
        if(balcony&&(row%2!==1||floorPx>13))patch(.09,(row+.07)/floors,.91,(row+.17)/floors,band);
      }
      if(!wide){
        patch(.015,0,.048,1,trim);patch(.952,0,.985,1,trim);
        if(bays>3)patch(.475,0,.525,1,band);
      }
    }
    patch(.005,.968,.995,1,trim);
    return ps;
  }
  function paintFace(face,depth){
    if(face.material==='tower')return paintTowerFace(face,depth);
    if(face.material==='fine'&&depth>15)return null;
    if(!face.material||face.material==='fine')return trace(face.vertices,haze(face.fill,depth));
    const ps=trace(face.vertices);
    if(!ps)return null;
    const y0=Math.min(...ps.map(v=>v[1])),y1=Math.max(...ps.map(v=>v[1]));
    const height=Math.max(1,y1-y0);
    if(face.material==='reflection'){
      if(depth>17||height<8)return ps;
      const x0=Math.min(...ps.map(v=>v[0])),x1=Math.max(...ps.map(v=>v[0])),width=x1-x0;
      ctx.save();fillPolygon(ps);ctx.clip();
      ctx.fillStyle='#a9caca3d';
      ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y0);ctx.lineTo(x1,y0+height*.39);ctx.lineTo(x0,y0+height*.57);ctx.closePath();ctx.fill();
      ctx.fillStyle='#e7eedb5b';
      ctx.beginPath();ctx.moveTo(x0-width*.10,y0+height*.56);ctx.lineTo(x0+width*.73,y0);ctx.lineTo(x0+width*.87,y0);ctx.lineTo(x0,y0+height*.83);ctx.closePath();ctx.fill();
      ctx.fillStyle='#35494743';ctx.fillRect(x0,y1-height*.13,width,height*.17);
      ctx.restore();
      return ps;
    }
    const grad=ctx.createLinearGradient(0,y0,0,y0+height);
    if(face.material==='glass'){
      grad.addColorStop(0,'#344b4d');grad.addColorStop(.32,haze(face.fill,depth));grad.addColorStop(.67,'#888c73');grad.addColorStop(1,'#45463c');
    } else {
      grad.addColorStop(0,haze(tint(face.fill,1.05),depth));grad.addColorStop(.65,haze(face.fill,depth));grad.addColorStop(1,haze(tint(face.fill,.85),depth));
    }
    fillPolygon(ps,grad);
    if(face.material==='facade'&&face.facadeKind)cityMaterials?.paint(ctx,face.facadeKind,face.vertices);
    return ps;
  }
  function visible(face){
    if(!face.normal)return true;
    const a=face.vertices[0],n=face.normal;
    return (camera.x-a.x)*n[0]+(EYE-a.y)*n[1]+(camera.z-a.z)*n[2]>.001;
  }
  function worldRect(s,palette) {
    ctx.beginPath();ctx.arc(s[0],s[1],s[2],0,Math.PI*2);ctx.fillStyle=palette;ctx.fill();
  }
  const canopies=new Map();
  function treeArt(o){
    const key=o.seed??0;
    if(canopies.has(key))return canopies.get(key);
    let surface=null;
    if(typeof OffscreenCanvas!=='undefined')surface=new OffscreenCanvas(186,177);
    else if(document.createElement){surface=document.createElement('canvas');surface.width=186;surface.height=177;}
    const g=surface?.getContext('2d');
    if(!g)return null;
    const dots=(x,y,r,col)=>{
      g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    };
    const shapes=[];
    for(let i=0;i<21;i++){
      const a=noise(74*i+key)*Math.PI*2,d=Math.sqrt(noise(57*i+2+key));
      const x=91+Math.cos(a)*d*(55+noise(key+91)*12),y=83+Math.sin(a)*d*57;
      shapes.push({x,y,r:12+noise(i*17+key)*17});
    }
    g.lineCap='round';
    for(const s of shapes){
      g.strokeStyle='#514c39';g.lineWidth=1.7+noise(s.x)*2;
      g.beginPath();g.moveTo(91,175);g.quadraticCurveTo(87,128,s.x,s.y+11);g.stroke();
    }
    const crown=g.createLinearGradient(36,14,144,161);
    crown.addColorStop(0,tint(o.fill,1.35));crown.addColorStop(.55,o.fill);crown.addColorStop(1,tint(o.fill,.60));
    for(const s of shapes) dots(s.x,s.y,s.r,crown);
    for(let i=0;i<520;i++){
      const q=shapes[i%shapes.length], a=noise(i*71+key)*Math.PI*2,d=Math.sqrt(noise(i*111+key))*q.r;
      const x=q.x+Math.cos(a)*d,y=q.y+Math.sin(a)*d, h=noise(i*101+key);
      const scale=1.26-.35*(x+y)/280;
      dots(x,y,1.25+h*3.6,tint(h>.44?o.fill:o.side,(h*.45+.80)*scale)+(h>.5?'cb':'91'));
    }
    canopies.set(key,surface);return surface;
  }
  function renderTree(o){
    const projected=cam(p(o.x,o.y,o.z));
    if(projected.z<.3)return;
    const [x,y]=project(projected), r=Math.min(6*H,o.r*F/projected.z);
    if(x+r*1.7<0||x-r*1.7>W||r<.5)return;
    const art=treeArt(o);
    if(art) {ctx.drawImage(art,x-1.20*r,y-1.32*r,2.4*r,2.4*r);return;}
    for(let i=0;i<28;i++){
      const k=(o.seed??0)*7+i*17, a=noise(k)*Math.PI*2,d=noise(k+1)*r*.8;
      worldRect([x+Math.cos(a)*d,y+Math.sin(a)*d,.28*r+noise(k+2)*r*.25],tint(i%3===0?o.side:o.fill,.75+noise(k+4)*.47));
    }
  }
  function sign(b) {
    const half=(b.signW||b.w)*.43;
    const base=cam(p(b.x,b.signY,b.front)), pa=cam(p(b.x-half,b.signY,b.front)), pb=cam(p(b.x+half,b.signY,b.front));
    if(base.z<.15||pa.z<NEAR||pb.z<NEAR)return;
    const centre=project(base), lx=project(pa),rx=project(pb), width=Math.abs(rx[0]-lx[0]);
    const px=Math.min(65,F/base.z*.51,width/(b.name.length+.35));
    if(px<6.2||centre[0]<-width||centre[0]>W+width) return;
    const angle=rx[0]>=lx[0]?Math.atan2(rx[1]-lx[1],rx[0]-lx[0]):Math.atan2(lx[1]-rx[1],lx[0]-rx[0]);
    ctx.save();ctx.translate(...centre);ctx.rotate(angle);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff9de';
    ctx.font='700 '+px+'px "Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif';
    ctx.shadowColor='#171f1cd9';ctx.shadowBlur=Math.max(1,px*.09);
    ctx.fillText(b.name,0,-px*.12,Math.max(1,width*.92));
    if(px>=10){ctx.fillStyle=b.light;ctx.font='700 '+Math.max(5,px*.28)+'px sans-serif';ctx.fillText(b.tag,0,px*.60);}
    ctx.restore();
  }
  function unobstructed(x,z) {
    const d=Math.hypot(camera.x-x,camera.z-z);
    const count=Math.max(2,Math.ceil(d/.24));
    for(let i=1;i<count;i++){
      const t=i/count, a=camera.x+(x-camera.x)*t, b=camera.z+(z-camera.z)*t;
      if(colliders.some(o=>a>o.x0+.02&&a<o.x1-.02&&b>o.z0+.02&&b<o.z1-.02))return false;
    }
    return true;
  }
  function distance(b){return Math.hypot(b.doorX-camera.x,b.front-camera.z);}
  const outsideDoor=(b,z)=>(b.residential?z-b.front:b.front-z)>.045;
  function choosePortal() {
    let best=null, bestPriority=Infinity;
    for(const b of places) {
      const d=distance(b), goal=cam(p(b.x,1.2,b.front));
      if(d>ENTER||goal.z<.22||!outsideDoor(b,camera.z)||Math.abs(goal.x)>Math.max(.95,goal.z*.90)||!unobstructed(b.x,b.front))continue;
      const priority=d+.7*Math.abs(goal.x);
      if(priority<bestPriority){best=b;bestPriority=priority;}
    }
    return best;
  }
  function status(name){
    if(msg&&performance.now()>msgUntil) msg='';
    const route=window.XileWaypoints?.goal()&&document.getElementById('exp-waypoint-label')?.textContent?.replace(/^[↰↱↓↑]/,symbol=>({'↰':'左转','↱':'右转','↓':'回头','↑':'直行'})[symbol]);
    const prompt=name?name+(active?.residential?' · 切换三维版参观室内':' · 现在可以进门'):route;
    const copy=msg||prompt||(district?'沿街步行，点小地图选择目的地。':'住宅区暂不可用，仍可在原街区漫游。');
    if(copy!==lastDescription){announce.textContent=copy;lastDescription=copy;}
  }
  function drawMini(){
    if(!mini)return;
    const mw=map.width,mh=map.height;
    const scale=Math.min((mw-(district?56:12))/(world.right-world.left),(mh-19)/(world.north-world.south));
    const mx=x=>mw*.5+x*scale,mz=z=>mh-10-(z-world.south)*scale;
    const fillBox=(a,s,b,n,color)=>{mini.fillStyle=color;mini.fillRect(mx(a),mz(n),(b-a)*scale,(n-s)*scale);};
    mini.clearRect(0,0,mw,mh);mini.fillStyle='#1d4136';mini.fillRect(0,0,mw,mh);
    fillBox(world.left,world.arenaEdge,world.right,world.north,'#666b3f');
    for(const q of parks)fillBox(q.x0,q.z0,q.x1,q.z1,'#72906c');
    for(const x of avenues)fillBox(x-2.1,-14,x+2.1,43,'#9ca48a');
    for(const z of crossStreets)fillBox(-30.8,z-1.22,30.8,z+1.22,'#9ca48a');
    fillBox(-2.42,world.south,2.42,31.6,'#a5af94');
    if(district){
      for(const x of avenues)fillBox(x-1.6,world.south,x+1.6,-14,'#9ca48a');
      for(const [i,z] of southRoads.entries())fillBox(-32,z-1,32,z+1,i%2?'#bdb692':'#9ca48a');
    }
    fillBox(-4.24,24.4,-3.25,31.45,'#a5af94');
    fillBox(3.25,24.4,4.24,31.45,'#a5af94');
    for(const b of places){
      fillBox(b.x-b.w/2,b.z-b.d/2,b.x+b.w/2,b.z+b.d/2,b.light);
      mini.fillStyle=b.color;mini.fillRect(mx(b.x)-1.3,mz(b.front)-1.25,2.6,2);
    }
    for(let a=world.left;a<world.right;a+=2)fillBox(a,world.arenaEdge-.19,Math.min(world.right,a+1.22),world.arenaEdge+.19,'#ffe49e');
    const marked=window.XileWaypoints?.route()||[];
    if(marked.length>1){
      mini.save();mini.beginPath();mini.moveTo(mx(marked[0].x),mz(marked[0].z));for(const v of marked.slice(1))mini.lineTo(mx(v.x),mz(v.z));
      mini.strokeStyle='#e5bdff';mini.lineWidth=2.05;mini.lineJoin='round';mini.stroke();mini.restore();
    }
    if(drive&&!drive.isDriving()){
      mini.save();mini.translate(mx(drive.car.x),mz(drive.car.z));mini.rotate(drive.car.a);
      mini.fillStyle='#bfff83';mini.strokeStyle='#294123';mini.lineWidth=1;
      mini.fillRect(-2.3,-3.8,4.6,7.6);mini.strokeRect(-2.3,-3.8,4.6,7.6);mini.restore();
    }
    const x=mx(camera.x),z=mz(camera.z);
    mini.save();mini.translate(x,z);mini.rotate(camera.a);mini.beginPath();mini.moveTo(0,-6);mini.lineTo(4,4);mini.lineTo(0,2.5);mini.lineTo(-4,4);mini.closePath();mini.fillStyle='#fff2a2';mini.fill();mini.strokeStyle='#122a21';mini.lineWidth=1.4;mini.stroke();mini.restore();
    mini.fillStyle='#fff3d7';mini.font='bold 9px "Noto Sans CJK SC",system-ui,sans-serif';mini.fillText('N ↑',7,10);
    if(!district)return;
    mini.fillStyle='#ffe49e';mini.fillText('赛场',mw-26,16);
    mini.fillStyle='#cee5d4';mini.fillText('生活',mw-26,50);
    mini.fillText('住宅',mw-26,94);
  }
  // Painted rain sheen on the asphalt, no extra meshes or collision surfaces.
  function wetStreet(light){
    for(const road of [0,...avenues]){
      if(Math.abs(road-camera.x)>25)continue;
      const left=road-2.09,right=road+2.09,n=road===0?28.8:43;
      trace([p(left,.045,-10.5),p(left,.045,n),p(right,.045,n),p(right,.045,-10.5)],'#293d4960');
      for(const side of [-1,1])for(let i=0;i<15;i++){
        const z=-8+i*3.28+noise(i+road+78)*1.3;
        if(z>n-.1||Math.hypot(road-camera.x,z-camera.z)>25)continue;
        const x=road+side*(1.62+noise(i+151)*.32);
        const length=.42+noise(i+31)*.68;
        trace([p(x-.12,.048,z),p(x-.04,.048,z+length),p(x+.09,.048,z+length),p(x+.14,.048,z)],light.dark>.35?'#c9b4834f':'#9cbacc58');
        trace([p(x-.145,.049,z+.07),p(x-.125,.049,z+length*.8),p(x-.03,.049,z+length*.58),p(x-.025,.049,z+.12)],'#c3dbe593');
      }
    }
  }
  function backdrop(light) {
    const skyline=Math.max(0,Math.min(H,horizon+Math.tan(camera.pitch)*F));
    const sky=ctx.createLinearGradient(0,0,0,Math.max(1,skyline));
    [0,.38,.78,1].forEach((pos,i)=>sky.addColorStop(pos,light.colors[i]));
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    const offset=Math.sin(camera.a)*W*.78, sx=-W*.14+offset,sy=H*(.075+light.sunset*.22);
    const sun=ctx.createRadialGradient(sx,sy,1,sx,sy,H*.49);
    sun.addColorStop(0,'#fff2c8bd');sun.addColorStop(1,'#ffe1a100');
    ctx.save();ctx.globalAlpha=Math.max(.12,1-light.dark*.92)*(frameWeather?.sun??1);ctx.fillStyle=sun;ctx.fillRect(0,0,W,skyline);
    ctx.globalAlpha=Math.max(.12,1-light.dark*.92)*(frameWeather?.cloud??1);
    const cloudTint=frameWeather?.id==='rain'?'#b4c4dd55':frameWeather?.id==='cloud'?'#e5ebf37d':null;
    for(let i=0;i<12;i++){
      const cx=((.17*i+noise(i)*.23)*W-offset*.30+W*2)%(W*1.8)-.35*W;
      const cy=H*(.035+noise(2+i)*.19), rx=W*(.06+noise(i*9)*.17),ry=H*(.013+noise(i*15)*.023);
      const mist=ctx.createRadialGradient(cx,cy,0,cx,cy,Math.max(rx,1));
      mist.addColorStop(0,cloudTint??(i%3===0?'#fdf3de67':'#fff3db54'));mist.addColorStop(1,'#fff7e600');
      ctx.save();ctx.translate(cx,cy);ctx.scale(1,ry/rx);ctx.translate(-cx,-cy);ctx.fillStyle=mist;ctx.fillRect(cx-rx,cy-rx,rx*2,rx*2);ctx.restore();
    }
    ctx.restore();
    for(let strip=0;strip<3;strip++){
      ctx.fillStyle=mixRGB(['#bcc9bb','#9dad9e','#819b8a'][strip],['#686f7c','#566671','#4d625f'][strip],light.dark);ctx.beginPath();ctx.moveTo(0,skyline);
      for(let i=0;i<=40;i++){const x=W*i/40,p= i*.21+camera.a*1.18+strip*1.27;
        ctx.lineTo(x,skyline-H*(.012+(1+Math.sin(p))*.016+(1+Math.sin(p*2.73+.6))*.009+(2-strip)*.009));}
      ctx.lineTo(W,skyline);ctx.closePath();ctx.fill();
    }
    ctx.fillStyle=frameWeather?.ground??'#9bab86';ctx.fillRect(0,skyline,W,H-skyline);
  }
  const zoneName=document.querySelector('#exp-zone-name'),zoneInfo=document.querySelector('#exp-district-info'),zoneJoin=document.querySelector('#exp-zone-entry'),ownModel=document.querySelector('#exp-own-model');
  let lastStreetActors=0,clickActors=[],nearModelActors=new Set();
  const arcadeHud=arcade&&zoneInfo?document.createElement('small'):null;
  if(arcadeHud){
    arcadeHud.id='exp-arcade-shield';
    arcadeHud.hidden=true;
    arcadeHud.title='仅北区。空手也会扣对练护盾，不影响生命值、物品或余额。离开北区即退出。';
    zoneName?.after(arcadeHud);
  }
  function reflectArcade(){
    if(!arcadeHud)return;
    const on=arcade.active();
    arcadeHud.hidden=!on;
    const label=on?'街区护盾 '+arcade.playerShield()+'/3':'';
    if(arcadeHud.textContent!==label)arcadeHud.textContent=label;
  }
  function showWorldActors(){
    if(!zoneInfo||!window.XileStreetActors)return;
    const outdoors=camera.z>=world.arenaEdge;
    window.XileHands?.inZone(outdoors);
    zoneInfo.dataset.zone=outdoors?'court':'life';
    const zoneLabel=outdoors?'北侧对练区 · 已加入':camera.z< -15?'南侧住宅区':'南侧生活区';
    if(zoneName.textContent!==zoneLabel)zoneName.textContent=zoneLabel;
    if(zoneJoin)zoneJoin.hidden=!outdoors;
    window.XileStreetActors.ownBadge(ownModel);
  }
  function drawResident(actor){
    const behind=cam(p(actor.x,0,actor.z));
    const head=cam(p(actor.x,actor.appearance.height,actor.z));
    if(behind.z<.9||head.z<.45)return;
    const base=project(behind),top=project(head),h=base[1]-top[1];
    if(base[0]<-50||base[0]>W+50||base[1]<-70||top[1]>H+40||h<8)return;
    const dx=camera.x-actor.x,dz=camera.z-actor.z,rad=Math.hypot(dx,dz)||1;
    const vx=actor.appearance.dirX??0,vz=actor.appearance.dirZ??actor.appearance.heading??1;
    const facing={back:dx*vx+dz*vz<0,side:Math.max(-1,Math.min(1,(dz*vx-dx*vz)/rad))};
    const tilt=!lessMotion?.matches?(arcade?.actorTilt(actor)||0):0;
    if(tilt){ctx.save();ctx.translate(...base);ctx.rotate(tilt);ctx.translate(-base[0],-base[1]);}
    const form=nearModelActors.has(actor.uid)&&window.XileVolumeActor?.draw(ctx,actor,camera,cam,project);
    if(!form)window.XileStreetActors?.render(ctx,base,top,actor,facing);
    if(tilt)ctx.restore();
    if(actor.distance<7&&h>25){
      const size=Math.max(9,Math.min(15,h*.12));
      ctx.save();ctx.font='700 '+size+'px system-ui';ctx.textAlign='center';const text=actor.detail.name;
      const arc=arcade?.actorShield(actor)??3;
      const state=(actor.detail.statusLabel||'街区活动')+(arc<3?' · 街区护盾 '+arc+'/3':'');
      const item=actor.detail.heldLabel;
      const note=item?state+' · '+item:state;
      const width=Math.max(ctx.measureText(text).width,ctx.measureText(note).width);ctx.fillStyle='#182f28ec';ctx.fillRect(top[0]-width/2-7,top[1]-2*size-12,width+14,2*size+7);
      ctx.fillStyle='#fff9dd';ctx.fillText(text,top[0],top[1]-size-9);ctx.font='500 '+(size-1)+'px system-ui';ctx.fillStyle='#bfe9d0';ctx.fillText(note,top[0],top[1]-8);ctx.restore();
    }
    if(actor.distance<3.0)clickActors.push({uid:actor.uid,x:base[0],top:top[1],height:h});
  }
  function render(){
    if(!W||!H)return;
    S=Math.sin(camera.a);C=Math.cos(camera.a);PS=Math.sin(camera.pitch);PC=Math.cos(camera.pitch);
    F=Math.min(W*.87,H*1.32)*(pad?.zoom??1);horizon=H*.48;
    active=drive?.isDriving()?null:choosePortal();
    if(arenaShopHelp&&!arenaShopHelp.hidden&&active?.url!=='/shop?zone=arena#shop')arenaShopHelp.hidden=true;
    showWorldActors();reflectArcade();driveUI();clickActors=[];
    window.XileWaypoints?.travel({x:camera.x,z:camera.z},camera.a,performance.now());
    const north=camera.z>=world.arenaEdge;
    if(locatorTitle&&locatorSubtitle){
      const street=district&&camera.z< -15?district.rows[Math.min(district.rows.length-1,Math.floor((-camera.z-15)/9.7))]:'';
      const title=street?'住宅区 · '+street:north?'北区 · 自愿赛场':Math.abs(camera.x)>11?(camera.x<0?'西区 · 晴水街':'东区 · 松影街'):'银杏路';
      const subtitle=street?'SOUTH RESIDENCES':north?'CROSSING JOINS THE ARENA':Math.abs(camera.x)>11?'PUBLIC STREETS':'YINXING STREET';
      if(locatorTitle.textContent!==title)locatorTitle.textContent=title;
      if(locatorSubtitle.textContent!==subtitle)locatorSubtitle.textContent=subtitle;
    }
    canvas.dataset.portal=active?'yes':'no';
    canvas.dataset.viewYaw=camera.a.toFixed(4);canvas.dataset.viewPitch=camera.pitch.toFixed(4);canvas.dataset.worldX=camera.x.toFixed(2);canvas.dataset.worldZ=camera.z.toFixed(2);
    entry.hidden=!active;
    if(active) entry.setAttribute('aria-label',(active.residential?'切换三维版进入':'进入')+active.name);
    status(active?.name);
    cityMaterials?.beginFrame({cam,project,camera,width:W,height:H,cssWidth:W/Math.min(1.5,window.devicePixelRatio||1),near:NEAR});
    const nextWeather=districtWeather?.state()?.style??null;
    if(frameWeather!==nextWeather){frameWeather=nextWeather;blended.clear();}
    const baseLight=moodAt(window.XileWorldTime?.state?.()?.worldMs??Date.now());
    const light=frameWeather?.skyMix?{...baseLight,colors:baseLight.colors.map((color,i)=>mixRGB(color,mixRGB(frameWeather.colors[i],frameWeather.night[i],baseLight.dark),frameWeather.skyMix))}:baseLight;
    if(canvas.dataset.lightPeriod!==light.period)canvas.dataset.lightPeriod=light.period;
    const citySeconds=lessMotion?.matches?9:performance.now()/1000;
    backdrop(light);
    for(const poly of ground){
      if(trace(poly.vertices,poly.fill)&&cityMaterials)cityMaterials.paint(ctx,cityMaterials.groundKind(poly.fill),poly.vertices);
    }
    if(frameWeather?.id==='rain')wetStreet(light);
    pondLight(citySeconds,light);
    for(const poly of pavementDetails){
      const dx=poly.x-camera.x,dz=poly.z-camera.z, depth=dx*S+dz*C;
      if(depth>.085&&depth<12.0&&Math.abs(dx*C-dz*S)<depth*1.25+.5)trace(poly.vertices,poly.fill);
    }
    for(const poly of groundShade) if((poly.x-camera.x)*S+(poly.z-camera.z)*C>-1)trace(poly.vertices,poly.fill);
    const renderables=[];
    nearModelActors=new Set(streetActors.filter(a=>a.distance<7.3&&cam(a).z>.68).slice(0,W<640?3:5).map(a=>a.uid));
    function collect(faces){
      for(const face of faces){
        if(face.sprite){const d=cam(face).z;if(d>.1&&(face.sprite!=='lamplight'||light.dark>=.14)) renderables.push([d,face]);continue;}
        if(!visible(face))continue;
        const ds=face.vertices.map(v=>cam(v).z);
        if(Math.max(...ds)<NEAR)continue;
        renderables.push([ds.reduce((a,b)=>a+b,0)/ds.length,face]);
      }
    }
    collect(mesh);
    // Traverse only visible southern blocks. Window details already use distance LOD.
    for(const {x,z,r,height,faces} of southernBlocks){
      const dx=x-camera.x,dz=z-camera.z,depth=dx*S+dz*C,lateral=Math.abs(dx*C-dz*S);
      const far=(depth+r)*PC+Math.max((height-eyeHeight())*PS,-eyeHeight()*PS);
      if(far<NEAR||lateral-r>far*W/(2*F))continue;
      collect(faces);
    }
    window.XileHands?.seePractice(streetActors.filter(a=>allowed(a.x,a.z)));
    for(const actor of streetActors){
      if(!allowed(actor.x,actor.z))continue;
      const depth=cam(actor).z;if(depth>1.2)renderables.push([depth,actor]);
    }
    for(const car of trafficAt(citySeconds)){
      const depth=cam(car).z;
      if(depth>.20&&depth<38&&car.fade>.03)renderables.push([depth,car]);
    }
    renderables.sort((a,b)=>b[0]-a[0]);
    clickDoors=[];
    for(const [depth,face] of renderables){
      if(face.sprite==='resident'){drawResident(face);continue;}
      if(face.sprite==='traffic'){renderTraffic(face,light);continue;}
      if(face.sprite==='lamplight'){lampGlow(face,light);continue;}
      if(face.sprite){renderTree(face);continue;}
      if(!paintFace(face,depth))continue;
      if(face.regionSign)sign(face.regionSign);
      if(face.panels){
        if(face.sign?.residential&&depth>33)continue;
        for(const panel of face.panels)paintFace(panel,depth);
        if(face.smallSign)sign(face.smallSign);
        if(!face.sign)continue;
        sign(face.sign);
        if(active===face.sign){
          ctx.save();const door=trace(face.sign.door);
          if(door){ctx.beginPath();ctx.moveTo(...door[0]);for(const e of door.slice(1))ctx.lineTo(...e);ctx.closePath();ctx.lineWidth=Math.max(2,H/170);ctx.strokeStyle='#fce6a1';ctx.stroke();}
          ctx.restore();
        }
        const door=trace(face.sign.door);
        if(door)clickDoors.push({place:face.sign,door});
      }
    }
    if(light.dark>.025){
      ctx.save();ctx.globalAlpha=.27*light.dark;ctx.fillStyle='#293e57';ctx.fillRect(0,0,W,H);ctx.restore();
    }
    if(frameWeather?.shade){ctx.fillStyle=frameWeather.shade;ctx.fillRect(0,0,W,H);}
    drawMini();
  }
  function inDoor(poly,x,y){
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [a,b]=poly[i],[c,d]=poly[j];
      if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
    }
    return inside;
  }
  function allowed(x,z) {
    const r=.32;
    return x>world.left&&x<world.right&&z>world.south&&z<world.north&&!colliders.some(o=>x>o.x0-r&&x<o.x1+r&&z>o.z0-r&&z<o.z1+r);
  }
  function move(forward,side,turn,dt) {
    const s=Math.sin(camera.a),c=Math.cos(camera.a);
    if(turn)camera.a=(camera.a+turn*1.85*dt)%(Math.PI*2);
    let norm=Math.hypot(forward,side);
    if(norm<1)norm=1;
    const distance=SPEED*(pad?.speed??1)*dt/norm;
    const dx=(forward*s+side*c)*distance, dz=(forward*c-side*s)*distance;
    if(allowed(camera.x+dx,camera.z)&&!traffic?.overlaps(camera.x+dx,camera.z)&&!drive?.overlaps(camera.x+dx,camera.z))camera.x+=dx;
    if(allowed(camera.x,camera.z+dz)&&!traffic?.overlaps(camera.x,camera.z+dz)&&!drive?.overlaps(camera.x,camera.z+dz))camera.z+=dz;
  }
  function driveClear(x,z,a,hit){
    const c=Math.cos(a),s=Math.sin(a);
    for(const [u,v] of [[0,0],[-.60,-1.20],[.60,-1.20],[-.60,1.20],[.60,1.20],[0,-1.20],[0,1.20]]){
      if(!allowed(x+u*c+v*s,z-u*s+v*c))return false;
    }
    const blockedActor=streetActors.find(actor=>hit(actor.x,actor.z,.38,x,z,a));
    for(const other of traffic?.list()||[]){
      if(Math.abs(other.z-z)>2.3||Math.abs(other.x-x)>2.3)continue;
      for(const ox of [-other.halfW,0,other.halfW])for(const oz of [-other.halfL,0,other.halfL]){
        if(hit(other.x+ox,other.z+oz,.08,x,z,a))return false;
      }
    }
    if(blockedActor){
      if(arcade)arcadeStop={uid:blockedActor.uid,x,z};
      return false;
    }
    return true;
  }
  function run(now){
    const dt=Math.min(.045,Math.max(0,(now-previous)/1000));previous=now;
    const down=a=>[...keys].some(k=>actions.get(k)===a)||[...holds.values()].includes(a);
    const analog=window.XileWalkStick?.read();
    const f=Number(down('forward'))-Number(down('back'))+(analog?.forward??0);
    const side=Number(down('right'))-Number(down('left'))+(analog?.side??0);
    const t=Number(down('turnRight'))-Number(down('turnLeft'));
    const oldX=camera.x,oldZ=camera.z;
    const menuOpen=!!document.querySelector('dialog[open]');
    arcadeStop=null;
    if(drive?.isDriving()){
      const clamp=v=>Math.max(-1,Math.min(1,v));
      const stop=menuOpen||keys.has(' ')||brakingPointer!==null||now<brakeUntil;
      drive.physics(dt,menuOpen?0:clamp(f),menuOpen?0:clamp(side+t),stop,driveClear);
      drive.place(camera);driveUI();
      if(Math.abs(drive.car.speed)>.01||f||side||t||Math.hypot(camera.x-oldX,camera.z-oldZ)>1e-4)visualDirty=true;
    }else if((f||side||t)&&!menuOpen){move(f,side,t,dt);visualDirty=true;}
    window.XileHands?.isMoving(!drive?.isDriving()&&Math.hypot(camera.x-oldX,camera.z-oldZ)>1e-4);
    if(now-lastPopulation>65||!streetActors.length){
      const raw=window.XileStreetActors?.sample(Date.now(),camera.x,camera.z)||[];
      streetActors=traffic?.pedestrians(raw,allowed)||raw;lastPopulation=now;
    }
    if(!document.hidden&&!lessMotion?.matches)traffic?.tick(dt,[...(!drive?.isDriving()?[camera]:[]),...streetActors],drive?[drive.bounds()]:[]);
    if(arcade){
      const driving=drive?.isDriving()===true;
      const frame=arcade.update({dt,player:camera,actors:streetActors,enabled:!menuOpen&&!document.hidden,
        vehicle:driving?{x:drive.car.x,z:drive.car.z,driving}:null,
        stoppedAt:driving&&drive.blocked()?arcadeStop:null});
      if(frame.changed)visualDirty=true;
      if(!arcade.active()&&arcadeMessage){if(msg===arcadeMessage)msg='';arcadeMessage='';}
      if(frame.playerHit||frame.carHit){
        arcadeMessage=frame.neighborHit?frame.neighborHit+'发起了街坊对练：你的练习护盾少一格，稍后恢复。':'北区练习标记：参与者的街区护盾少一格。小车已停住。';
        msg=arcadeMessage;msgUntil=now+1850;visualDirty=true;
      }
    }
    if(window.XileStreetActors&&!document.hidden&&now-lastStreetActors>100){lastStreetActors=now;visualDirty=true;}
    if(!document.hidden&&!lessMotion?.matches&&now-lastScenery>41){lastScenery=now;visualDirty=true;}
    if(!document.hidden&&now-lastLightingWall>30000){lastLightingWall=now;visualDirty=true;}
    if(visualDirty){render();visualDirty=false;}
    if(msg&&now>msgUntil)status(active?.name);
    requestAnimationFrame(run);
  }
  const isTyping = e => e.target instanceof Element && !!e.target.closest('input,textarea,select,[contenteditable="true"]');
  let goingInside=false;
  const arenaShopHelp=document.querySelector("#exp-arena-shop-help");
  const markBuildingVisited=b=>{
    const buildingId=b?.lotId||b?.id||b?.url;
    if(buildingId)window.dispatchEvent(new CustomEvent('xile:building-entered',{detail:{buildingId,place:b}}));
  };
  async function navigate(b){
    if(!b?.url?.startsWith('/')||b.url.startsWith('//'))return;
    if(b.residential){window.location.assign(b.url);return;}
    if(b.url!=='/shop?zone=arena#shop'){
      markBuildingVisited(b);
      window.XileStreetReturn?.save(b.url,camera);window.location.assign(b.url);return;
    }
    if(goingInside||camera.z<world.arenaEdge)return;
    goingInside=true;
    try{
      const resp=await fetch('/api/arena-store',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'visit',x:camera.x,z:camera.z})});
      const result=await resp.json();
      if(resp.status===401&&arenaShopHelp)arenaShopHelp.hidden=false;
      if(!resp.ok)throw Error(result.error||'目前不能进入分店。');
      markBuildingVisited(b);
      sessionStorage.setItem('xile-arena-store-visit',result.token);
      window.XileStreetReturn?.save(b.url,camera);
      window.location.assign('/shop?zone=arena&mode=in-store#shop');
    }catch(error){msg=error.message||'进入分店失败，请稍后再试。';msgUntil=performance.now()+3600;status();}
    finally{goingInside=false;}
  }
  function useEntry() { navigate(active); }
  function control(event) {
    if(event.altKey||event.metaKey||event.ctrlKey||isTyping(event)||document.querySelector('dialog[open]'))return;
    // Preserve ordinary keyboard scrolling and keyboard link navigation outside this page's walk controls.
    const inLink=event.target instanceof Element&&event.target.closest('a,summary,header.xile-nav');
    if(inLink)return;
    const k=event.key.toLowerCase(), action=actions.get(k);
    if(k==='f'&&!event.repeat&&(drive?.isDriving()||drive?.near(camera))){event.preventDefault();toggleDrive();return;}
    if(k===' '&&drive?.isDriving()){event.preventDefault();keys.add(k);return;}
    if(k==='home'){event.preventDefault();camera.pitch=0;visualDirty=true;return;}
    if(k==='pageup'||k==='pagedown'){event.preventDefault();camera.pitch=Math.max(-.76,Math.min(.76,camera.pitch+(k==='pageup'?.09:-.09)));visualDirty=true;return;}
    if(k==='e'&&!event.repeat&&active){event.preventDefault();useEntry();return;}
    if(k==='escape'){keys.clear();holds.clear(); for (const b of controls.querySelectorAll('[data-active]'))delete b.dataset.active;return;}
    if(action){event.preventDefault();keys.add(k);}
  }
  function release(event){
    keys.delete(event.key.toLowerCase());
  }
  window.addEventListener('keydown',control);
  window.addEventListener('keyup',release);
  function clearInput(){
    pad?.reset();
    keys.clear();holds.clear();drag=null;brakingPointer=null;window.XileWalkStick?.reset();
    for (const b of controls.querySelectorAll('[data-active]'))delete b.dataset.active;
  }
  document.addEventListener('focusin',e=>{
    if(e.target.closest('dialog[open]')&&!e.relatedTarget?.closest?.('dialog'))clearInput();
  });
  window.addEventListener('blur',clearInput);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
  for(const btn of controls.querySelectorAll('[data-move]')){
    const action=btn.dataset.move;
    btn.addEventListener('pointerdown',e=>{
      if(e.button!==0) return;
      try{btn.setPointerCapture(e.pointerId)}catch{return}
      holds.set(e.pointerId,action);btn.dataset.active='yes';
      nudge(action,.053);
    });
    const stop=e=>{holds.delete(e.pointerId);delete btn.dataset.active;};
    for(const evt of ['pointerup','pointercancel','lostpointercapture'])btn.addEventListener(evt,stop);
    btn.addEventListener('click',e=>{if(e.detail===0) nudge(action,.21);});
  }
  function nudge(a,dt){
    if(!drive?.isDriving())move(Number(a==='forward')-Number(a==='back'),Number(a==='right')-Number(a==='left'),Number(a==='turnRight')-Number(a==='turnLeft'),dt);visualDirty=true;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||drag)return;
    const bounds=WW();
    const canLook=e.pointerType!=='touch'||!window.XileWalkStick||e.clientX>=bounds.left+bounds.width*.40;
    try{canvas.setPointerCapture(e.pointerId)}catch{return}
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,lastY:e.clientY,used:false,canLook};
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>7)drag.used=true;
    if(drag.used&&drag.canLook&&!drive?.isDriving()){
      camera.a=(camera.a+(e.clientX-drag.last)*.007)%(Math.PI*2);
      camera.pitch=Math.max(-.76,Math.min(.76,camera.pitch-(e.clientY-drag.lastY)*.007));
      visualDirty=true;
    }
    drag.last=e.clientX;drag.lastY=e.clientY;
  });
  canvas.addEventListener('pointerup',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const tapped=!drag.used;drag=null;
    if(!tapped||drive?.isDriving())return;
    const {left,top,width,height}=WW();
    const x=(e.clientX-left)*W/width,y=(e.clientY-top)*H/height;
    const hit=[...clickDoors].reverse().find(v=>inDoor(v.door,x,y)&&unobstructed(v.place.x,v.place.front));
    if(!hit){const person=[...clickActors].reverse().find(q=>Math.abs(q.x-x)<q.height*.26&&y>=q.top-14&&y<=q.top+q.height);if(person)window.location.assign('/neighbors?player='+encodeURIComponent(person.uid));return;}
    if(distance(hit.place)<=ENTER&&outsideDoor(hit.place,camera.z))navigate(hit.place);
    else {msg='前方是'+hit.place.name+'，靠近门口再进入。';msgUntil=performance.now()+2400;status(active?.name);}
  });
  for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});
  entry.addEventListener('click',useEntry);
  const level=document.querySelector('#exp-level');
  const settleLook=()=>{camera.pitch=0;visualDirty=true;};
  level?.addEventListener('click',settleLook);
  level?.addEventListener('pointerup',event=>{if(event.pointerType==='touch')settleLook();});
  document.querySelector('#exp-reset').addEventListener('click',()=>{
    clearInput();drive?.reset();arcade?.reset();arcadeStop=null;arcadeMessage='';Object.assign(camera,home);driveUI();msg='已回到银杏路街口。';msgUntil=performance.now()+1250;visualDirty=true;
  });
  if(window.ResizeObserver)new ResizeObserver(()=>resize()).observe(canvas);
  else window.addEventListener('resize',resize);
  window.XileWaypoints?.configure({bounds:world,walkable:allowed,canArrive(href){return active?.url===href;},resolve(href,where){
    const b=places.find(x=>x.url===href&&Math.abs(x.x-where.x)<1)??places.find(x=>x.url===href);
    return b?{x:b.doorX??b.x,z:b.front+(b.residential?1.35:-.77)}:{x:where.x,z:where.z};
  }});
  for(const entry of document.querySelectorAll('#exp-open-three,#exp-transfer-three'))entry.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button)return;
    const handoff=window.XileWorldHandoff;
    if(drive?.isDriving()||!handoff?.inThreeZone(camera)){
      e.preventDefault();msg=drive?.isDriving()?'请先停车下车，再进入银杏路三维街景。':'当前位置无法切换，请先走到附近街道。';
      document.querySelector('#exp-map-position').textContent=msg;
      msgUntil=performance.now()+3500;status(active?.name);return;
    }
    if(!handoff.save('legacy','three',camera)){
      e.preventDefault();
      document.querySelector('#exp-map-position').textContent='无法保存当前位置，请继续在这里漫游。';
      return;
    }
    e.preventDefault();
    const view=document.getElementById('exp-view');
    view.dataset.transferring='true';
    try{window.location.assign('/three-walk/?transfer=street')}
    catch{delete view.dataset.transferring;document.querySelector('#exp-map-position').textContent='未能切换街景，请稍后再试。'}
  });
  const handoff=window.XileWorldHandoff?.take('legacy');
  if(handoff){
    let landing=allowed(handoff.x,handoff.z)?handoff:null;
    for(let ring=1;!landing&&ring<=15;ring++)for(let n=0;n<16;n++){
      const x=handoff.x+.10*ring*Math.cos(n*Math.PI/8),z=handoff.z+.10*ring*Math.sin(n*Math.PI/8);
      if(allowed(x,z)){landing={...handoff,x,z};break}
    }
    if(landing)Object.assign(camera,landing);
    if(landing!==handoff){
      msg=landing?'原位置有障碍，已在附近落脚。':'原位置无法通行，已回到银杏路街口。';
      msgUntil=performance.now()+3500;
    }
  }
  const doorReturn=window.XileStreetReturn?.take();
  const previousDoor=doorReturn&&places.find(b=>b.url===doorReturn.href&&outsideDoor(b,doorReturn.z)&&
    Math.hypot(doorReturn.x-(b.doorX??b.x),doorReturn.z-b.front)<=ENTER);
  if(previousDoor&&allowed(doorReturn.x,doorReturn.z)&&outsideDoor(previousDoor,doorReturn.z)&&
    Math.hypot(doorReturn.x-(previousDoor.doorX??previousDoor.x),doorReturn.z-previousDoor.front)<=ENTER){
    Object.assign(camera,{x:doorReturn.x,z:doorReturn.z,a:doorReturn.a%(2*Math.PI),pitch:Math.min(.76,Math.max(-.76,doorReturn.pitch))});
    msg='已回到'+previousDoor.name+'门外。';msgUntil=performance.now()+2350;
  }
  controls.hidden=false;
  if(document.fullscreenElement===driveView)import('/three-walk/action-pad.js?v=south-pad2').then(({mountPad})=>{
    if(document.fullscreenElement===driveView)
      pad=mountPad({view:driveView,request:()=>{visualDirty=true;},clearInput,driving:()=>drive?.isDriving()});
  }).catch(()=>{ /* The original walking controls remain available. */ });
  resize();
  requestAnimationFrame(run);
})();
