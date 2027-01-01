import {lots,obstacles} from './lots.js?v=south1';
  const NEAR = .09, EYE = 1.64, ENTER = 3.1, SPEED = 3.55;
  const world = {left:-33,right:33,south:-75,north:45,arenaEdge:15};
  const crossStreets=[-9,11.4,21.5,31,41];
  const avenues=[-19,19];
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
  const placeIds=['xile-mart','youdan-bank','literary-archive','civic-centre','post-office','telecom-hall','neighbour-square','my-home','federal-market','north-market','starlight-range','reading-room','federal-assembly','help-desk','federal-services','friendship-arena','community-hall'];
  places.forEach((place,index)=>{place.id=placeIds[index]||`street-place-${index+1}`;});
  const mesh = [], ground = [], colliders = [], pavementDetails = [], groundShade = [];
  // Residential lots share the same place contract as the original street.
  // Their procedural facades are drawn by south.js, while routing and doors
  // still receive stable identifiers from this source of truth.
  for(const lot of lots){
    places.push({id:lot.id,name:lot.name,tag:'银杏南路住宅',url:`/residence/${lot.id}`,x:lot.x,z:lot.z,w:lot.w,d:lot.d,h:Math.max(3.8,lot.floors*2.7),wall:'#d7d1c0',side:'#9d9a88',roof:'#4a5c50',color:'#476958',light:'#e8d59a',kind:'home',front:lot.front,doorX:lot.doorX,south:true,lotId:lot.id,residence:lot});
    // lots.js registers the building footprint together with street furniture.
  }
  for(const obstacle of obstacles)colliders.push({...obstacle});
  const home = {x:0,z:1.3,a:0,pitch:0};
  const camera = {...home};
  const keys = new Set(), holds = new Map();
  const actions = new Map([['w','forward'],['arrowup','forward'],['s','back'],['arrowdown','back'],['a','left'],['d','right'],['arrowleft','turnLeft'],['arrowright','turnRight'],['q','turnLeft']]);
  const p = (x,y,z) => ({x,y,z});
  const add = (target, vertices, fill, extra={}) => { target.push({vertices, fill, ...extra}); };
  const rect = (x0,z0,x1,z1,color,y=0,target=ground) => add(target,[p(x0,y,z0),p(x0,y,z1),p(x1,y,z1),p(x1,y,z0)],color,{x:(x0+x1)/2,z:(z0+z1)/2});
  const noise=(key)=>{const k=Math.sin(key*127.1+7913.27)*43758.5453123;return k-Math.floor(k);};
  // Store rain graphics on the road polygons themselves. Cached shapes share the
  // asphalt boundaries; a later road, marking or curb can cover an earlier layer.
  function asphalt(x0,z0,x1,z1,fill,y,vertical){
    rect(x0,z0,x1,z1,fill,y);
    const poly=ground[ground.length-1], patches=[];
    poly.wetPatches=patches;
    const lo=vertical?z0:x0,hi=vertical?z1:x1;
    const across=vertical?x0:z0,width=vertical?x1-x0:z1-z0;
    const coord=(u,v)=>vertical?p(v,y,u):p(u,y,v);
    const seed=x0*43+z0*71;
    for(let i=0;i<10;i++){
      const begin=lo+1.25+i*5.5+noise(seed+i)*1.2;
      const end=begin+.33+noise(seed+i+15.5)*.72;
      if(end>hi-.22)break;
      for(const rep of [.16,.79]){
        const a=across+width*rep+(noise(seed+i+rep)-.5)*.12;
        const b=Math.min(across+width-.10,a+.12+noise(seed+i-rep)*.10);
        patches.push({
          x:vertical?(a+b)/2:(begin+end)/2,
          z:vertical?(begin+end)/2:(a+b)/2,
          vertices:[coord(begin,a),coord(end,a+.04),coord(end-.07,b),coord(begin+.10,b-.025)]
        });
      }
    }
  }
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
  // Yinxing Street shopfronts. Render each room with its own wall, clipping
  // recessed geometry to the opening; it must not sort in front of a passerby.
  function attachBays(b,panels,sides,x0,x1,z0,z1){
    const front=(u,y,d=0)=>p(u,y,z0+d);
    const bay=(ps,point,u,w,low,high,role)=>{
      const l=u-w*.5,r=u+w*.5;
      (ps.bays??=[]).push({point,u,w,low,high,role,b,
        hole:[point(l,low),point(r,low),point(r,high),point(l,high)]});
    };
    const strip=(ps,point,l,r,y,h,c,d=0)=>add(ps,[point(l,y,d),point(r,y,d),point(r,y+h,d),point(l,y+h,d)],c);
    const f=(...args)=>strip(panels,front,...args);
    const masonry=b.kind==='archive'||b.kind==='post';
    const limestone=masonry?'#d7b694':'#dedccd';
    const shade=masonry?'#9c7059':'#92958c';
    const hall=b.kind==='plaza';
    const archTop=b.signY-.44;
    // Profiled transom, broad cast shadow, stepped limestone pilasters.
    f(x0+.04,x1-.04,archTop-.17,.18,'#15232d32');
    f(x0+.04,x1-.04,archTop-.064,.058,'#20282d56');
    f(x0+.05,x1-.05,archTop-.015,.031,'#efe4c8',-.02);
    f(x0+.025,x1-.025,b.h-.38,.112,'#2b221d33');
    f(x0+.04,x1-.04,b.h-.31,.046,limestone,-.03);
    if(!hall&&b.h>5.25)f(x0+.05,x1-.05,b.signY+.425,.075,limestone,-.015);
    if(b.h>=5)for(const c of [b.x-b.w*.315,b.x,b.x+b.w*.315]){
      const y=b.signY+.66;
      f(c-.49,c+.49,y-.092,.10,'#352b245a');
      f(c-.48,c+.48,y-.035,.064,shade,-.022);
      f(c-.48,c+.48,y+.013,.029,limestone,-.024);
      f(c-.36,c+.36,y+.51,.027,'#344247');
    }
    for(const s of [-1,1]){
      const a=s<0?x0+.025:x1-.213;
      f(a,a+.188,.20,archTop-.2,shade);
      f(a+.016,a+.154,.21,archTop-.22,limestone,-.008);
      f(a+.027,a+.05,.24,archTop-.27,'#fff9ec9c',-.011);
      for(const y of [.20,.42,archTop-.14])f(a-.016,a+.20,y,.072,shade,-.02);
      f(a-.014,a+.20,archTop-.087,.055,limestone,-.024);
      bay(panels,front,b.x+s*.315*b.w,b.w*.247,.69,2.35,'window');
    }
    bay(panels,front,b.x,2*b.doorHalf,.135,2.43,'entry');
    if(hall)return;
    // Wrap a second run of real shop windows around the street-facing return.
    // The signed local horizontal axis follows the observer's right.
    const east=b.x>0, ps=sides[east?0:1];
    const side=(u,y,d=0)=>p(east?x0+d:x1-d,y,east?z1-u:z0+u);
    const k=(...args)=>strip(ps,side,...args);
    k(0,b.d,.01,.255,b.roof);
    k(0,b.d,.235,.064,shade);
    k(0,b.d,.29,.033,limestone);
    k(0,b.d,b.h-.33,.33,b.roof);
    k(0,b.d,b.h-.31,.046,limestone);
    k(0,b.d,b.h-.454,.122,'#171d2337');
    k(.01,b.d-.01,2.5,.18,'#20293337');
    k(.01,b.d-.01,2.64,.105,b.roof);
    k(.01,b.d-.01,2.748,.048,b.light);
    if(b.h>4){
      for(const z of [.78,1.65,b.d-.80]){
        const c=east?b.d-z:z, y=b.h-1.28;
        k(c-.315,c+.315,y-.084,.09,'#211d1c62');
        k(c-.325,c+.325,y-.043,.062,shade,-.02);
        k(c-.325,c+.325,y+.009,.025,limestone,-.023);
        k(c-.235,c+.235,y+.41,.022,'#344247');
      }
    }
    const span=b.d/2;
    for(const c of [span*.50,span*1.50]){
      const w=span-.54;
      k(c-w/2-.08,c+w/2+.08,.55,1.95,b.roof);
      k(c-w/2-.11,c+w/2+.11,.48,.10,shade);
      k(c-w/2-.125,c+w/2+.125,.562,.059,limestone);
      bay(ps,side,c,w,.64,2.39,'side');
    }
    for(const [l,r] of [[.01,.157],[span-.078,span+.078],[b.d-.157,b.d-.01]]){
      k(l,r,.325,2.295,shade);
      k(l+.014,r-.024,.342,2.26,limestone,-.008);
    }
  }

  function squareGable(b,z){
    const trim=[],x=b.x,y=b.h-.20,h=.93,w=b.w*.5+.16;
    const q=(a,t)=>p(x+a,y+t,z-.25);
    const rim=(lo,hi,c)=>add(trim,[q(-w,lo),q(w,lo),q(w,hi),q(-w,hi)],c);
    const tri=(half,lo,top,c)=>add(trim,[q(-half,lo),q(half,lo),q(0,top)],c);
    tri(w-.12,.03,h-.044,'#e3d8be');
    tri(w-.47,.067,h-.108,'#897358');
    tri(w-.91,.13,h-.19,'#cbbb9d');
    rim(0,.069,'#36443d');rim(.07,.113,'#f2e8c8');
    const arc=(a,r)=>q(r*Math.cos(a),.145+r*Math.sin(a));
    for(let i=0;i<8;i++){
      const a=Math.PI*i/8,d=Math.PI/8;
      add(trim,[arc(0,0),arc(a,.467),arc(a+d,.467)],'#e5d8b6');
      add(trim,[arc(a,.084),arc(a+.051,.401),arc(a+d-.051,.401),arc(a+d,.084)],i%2?'#455d61':'#374e4d');
    }
    return trim;
  }


  function buildOffice(b) {
    const x0=b.x-b.w/2,x1=b.x+b.w/2,z0=b.z-b.d/2,z1=b.z+b.d/2;
    const mainStreet=Math.abs(b.x)>5&&Math.abs(b.x)<9&&b.z<19;
    const detailed=mainStreet||b.kind==='plaza';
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
    if(!detailed){
    panel(doorX-doorHalf+.10,.49,doorX-.035,2.19,'#557870','glass');
    panel(doorX+.035,.49,doorX+doorHalf-.10,2.19,'#6c948a','glass');
    panel(doorX-doorHalf+.14,1.85,doorX+doorHalf-.14,1.93,'#f4e3b782');
    panel(doorX+.08,1.04,doorX+.24,1.11,'#f6dc9c');
    panel(doorX-.24,1.04,doorX-.08,1.11,'#f6dc9c');
    }
    panel(doorX-doorHalf-.13,.02,doorX+doorHalf+.13,.11,'#d8b782');
    for (const c of [b.x-b.w*.315,b.x+b.w*.315]) {
      const bw=b.w*.29;
      const l=c-bw*.43,r=c+bw*.43;
      panel(c-bw*.52,.56,c+bw*.52,2.48,tint(b.roof,.61));
      panel(c-bw*.49,.63,c+bw*.49,2.41,tint(b.roof,.94));
      if(detailed)continue; // The recessed bay covers this static display.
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
        const y=(mainStreet||b.h>4.5)?b.h-1.28:2.17;
        sidePanel(z-.29,z+.29,y,y+.73,'#324644');
        sidePanel(z-.235,z+.235,y+.06,y+.67,'#789299','glass');
        sidePanel(z-.018,z+.018,y+.055,y+.68,'#cdd1bd93');
      }
    }
    if(detailed){
      attachBays(b,panels,sidePanels,x0,x1,z0,z1);
    }
    const awning=b.kind==='market'||b.kind==='post'||b.kind==='telecom';
    if (awning) for (let i=0;i<11;i++) {
      const a=x0+.11+(b.w-.22)*i/11,c=x0+.11+(b.w-.22)*(i+1)/11;
      add(mesh,[p(a,2.69,z0-.72),p(c,2.69,z0-.72),p(c,2.9,z0),p(a,2.9,z0)],i%2?b.light:b.color);
      add(mesh,[p(a,2.57,z0-.72),p(c,2.57,z0-.72),p(c,2.69,z0-.72),p(a,2.69,z0-.72)],i%2?b.light:b.color,{normal:[0,0,-1]});
    }
    if (b.kind==='plaza'||b.kind==='home'||b.url==='/assembly') {
      add(mesh,[p(x0-.16,b.h-.20,z0-.25),p(x1+.16,b.h-.20,z0-.25),p(b.x,b.h+.73,z0-.25)],b.roof,{normal:[0,0,-1],panels:b.kind==='plaza'?squareGable(b,z0):null});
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
  // Keep light and contact footprints in the same world plane as the kerb.
  // Concentric projected discs approximate soft falloff even at a grazing angle.
  const poolLights=[];
  function lamp(x,z) {
    box(x,z,.08,.08,0,2.92,'#4e6252','#385247','#62875d');
    const lens=mesh.length;
    box(x,z,.28,.29,2.53,.40,'#d8d3b6','#bbc2ac','#335b4b');
    for(let i=lens;i<mesh.length-1;i++)mesh[i].lens=true;
    const pool=[];
    for(let i=9;i>=1;--i){
      const r=.18+i*.20;
      ellipsePlane(x,z,r,r,.044,'rgba(255,204,124,'+(.019+(9-i)*.014)+')',0,pool);
    }
    poolLights.push({x,z,pool});
    box(x,z,.34,.35,2.89,.06,'#365447','#263d34','#64826d');
    box(x,z,.15,.14,0,.26,'#536055','#3c4e42','#748879');
    shadow(x,z,.24,.23,.50);
    shadow(x+.35,z+.33,.63,.095,.31,.74);
    mesh.push({sprite:'lamplight',x,y:2.73,z});
  }
  function bench(x,z) {
    blockedBox(x,z,1.28,.37);
    box(x,z,1.28,.37,.36,.13,'#ad7758','#7e6047','#c99b6b');
    box(x,z,1.28,.065,.43,.35,'#98634c','#775641','#d4a372');
    for (const dx of [-.46,.46]) box(x+dx,z,.09,.21,0,.37,'#556557','#3b5146','#709079');
    for(const dx of [-.46,.46])shadow(x+dx,z,.17,.21,.51);
    shadow(x,z,.74,.26,.22);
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
      asphalt(x0+.72,z0,x1-.72,z1,'#818987',.017,true);
      for(let z=z0+.40;z<z1-.21;z+=1.60)rect((x0+x1)/2-.026,z,(x0+x1)/2+.026,z+.61,'#d4dbbf',.024);
      for(let z=z0+.33;z<z1;z+=.79){
        rect(x0,z,x0+.70,z+.014,'#927e674b',.027,pavementDetails);
        rect(x1-.70,z,x1,z+.014,'#927e674b',.027,pavementDetails);
      }
    } else {
      asphalt(x0,z0+.55,x1,z1-.55,'#92978d',.023,false);
      for(let x=x0+.5;x<x1-.5;x+=1.63)rect(x,(z0+z1)/2-.021,x+.73,(z0+z1)/2+.021,'#e5ddbd',.028);
    }
  }
  function pedestrianWay(x0,z0,x1,z1){
    rect(x0-.055,z0-.055,x1+.055,z1+.055,'#b1a98d',.031);
    rect(x0,z0,x1,z1,'#d9ccad',.036);
  }
  function arenaMarker(x, overRoad=false){
    const z=world.arenaEdge;
    const label={x,front:z-.075,w:3.2,name:'北区 · 自愿对练',tag:'NORTH DISTRICT',signY:2.39,light:'#e8cc91'};
    const board=[p(x-1.52,2.04,z-.075),p(x+1.52,2.04,z-.075),p(x+1.52,2.73,z-.075),p(x-1.52,2.73,z-.075)];
    add(mesh,board,'#73582e',{normal:[0,0,-1],regionSign:label});
    add(mesh,[p(x+1.52,2.04,z+.07),p(x-1.52,2.04,z+.07),p(x-1.52,2.73,z+.07),p(x+1.52,2.73,z+.07)],'#4f6f60',{normal:[0,0,1],regionSign:{...label,front:z+.07,name:'南区 · 公共街道',tag:'PUBLIC STREET',light:'#dbe9c8'}});
    if(overRoad)box(x,z,4.92,.13,2.72,.09,'#776950','#6e5a39','#a68f66');
    for(const s of [-1,1])blockedBox(x+s*(overRoad?2.45:1.23),z,.10,.12);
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
  // Height of the visual street strip, not collision or player topography.
  // Reused by both the scenery and the resident soles. Painted marks are
  // deliberately excluded from this profile.
  const curbSkirts=[];
  const curbOpenings=[[10.74,12.05],[20.88,22.10]];
  const curbRuns=[[-10.8,10.74],[12.05,20.88],[22.10,28.35]];
  const curbBands=[[2.43,2.60,.067],[2.60,2.99,.037],[2.99,3.12,.038],[3.12,4.03,.036],[4.03,4.15,.036]];
  function residentSurface(x,z){
    const q=Math.abs(x);
    if(z< -10.8||z>28.35||q>4.15)return 0;
    if(curbRuns.some(([a,b])=>z>=a&&z<=b)){
      const band=curbBands.find(([a,b])=>q>=a&&q<b);
      if(band)return band[2];
    }
    if(q>=2.42&&q<=3.58&&curbOpenings.some(([a,b])=>z>=a+.04&&z<=b-.04)){
      if(q>=2.55&&curbOpenings.some(([a,b])=>z>=a+.16&&z<=b-.16))return .044;
      return .043;
    }
    return q<2.42?.017:q<=2.50?.018:q<=4.14?.012:.008;
  }
  function dressStreetCorners(){
    // Paint and ornamental mesh only. Door triggers and traversable surfaces
    // retain their original coordinates; each kerb is just a low visual lip.
    const openings=curbOpenings,buildings=places.filter(b=>Math.abs(b.x)>5&&Math.abs(b.x)<9&&b.z<19);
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
      for(const [start,stop] of curbRuns){
        for(const [i,[lo,hi,y]] of curbBands.entries())slab(side,lo,hi,start,stop,
          ['#a5a497','#b7b09e','#ece1c7','#d8cdb5','#9e9e86'][i],y);
        const edge=side*2.43;
        add(curbSkirts,[p(edge,.021,start),p(edge,.021,stop),p(edge,.067,stop),p(edge,.067,start)],'#787f74',{normal:[-side,0,0]});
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
  function streetBlade(post,z,name,tag,color='#31584c',overhang=false){
    // Yinxing intersection: retain both curb posts, cantilever the boards
    // above the traffic lane and keep the sightline clear of the lamp/crown.
    blockedBox(post,z,.08,.08);
    const shift=overhang?-Math.sign(post)*1.21:0;
    const x=post+shift,y=overhang?3.52:2.86,front=z-.07,w=overhang?2.48:2.68;
    box(post,z,.074,.078,0,overhang?y+.28:2.83,'#4e6252','#385247','#62875d');
    if(overhang){
      box(x,z,w+.04,.155,y+.277,.037,'#58705f','#345245','#84937c');
      box(x,z,w+.04,.155,y-.329,.032,'#465e51','#344338','#748b73');
      const a=post+shift*.60;
      add(mesh,[p(post,y-.69,z),p(a,y-.32,z),p(a-shift*.09,y-.32,z),p(post,y-.629,z)],'#415347');
      // Two end caps give the sign a solid profile from the side.
      for(const edge of [x-w/2,x+w/2]){
        add(mesh,[p(edge,y-.30,front),p(edge,y-.30,z+.07),p(edge,y+.28,z+.07),p(edge,y+.28,front)],'#32453b',{normal:[Math.sign(edge-x),0,0]});
      }
    }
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
  rect(-90,-145,90,110,'#9bab86');
  rect(world.left,world.arenaEdge,world.right,world.north,'#a7ae77',.004);
  rect(-15,-6,15,31,'#a5b492',.004);
  rect(-15,world.arenaEdge,15,31,'#a5ae7a',.005);
  rect(-4.55,-11,4.55,29,'#c1bda9',.008);
  rect(-4.14,-10.8,4.14,28.4,'#d3cdbc',.012);
  asphalt(-2.42,-11,2.42,29,'#788382',.017,true);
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
  asphalt(-2.42,-14.8,2.42,-11,'#788382',.017,true);
  for(const z of [-14,-12.2])rect(-.031,z,.031,z+.65,'#dbe0c3',.028);
  for(const x of [-4.14,2.42])rect(x,-14.8,x+1.72,-10.8,'#d3cdbc',.012);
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
  // Retain the original arena boundary when expanding residential land south.
  for(let x=world.left;x<world.right;x+=.78){
    rect(x,world.arenaEdge-.055,Math.min(world.right,x+.48),world.arenaEdge+.055,'#e7c174',.054);
  }
  for(const x of [-19,0,19])arenaMarker(x,true);
  for(const x of [-31.4,-10.4,10.45,31.4]){
    blockedBox(x,world.arenaEdge,.11,.11);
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
    bench(x,z);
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
  streetBlade(-3.34,10.32,'← 晴水街','QINGSHUI ST','#31584c',true);
  streetBlade(3.34,10.32,'→ 松影街','SONGYING ST','#435e57',true);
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
    [-12.6,-88.6,6.7,6.1,'sage',[[13,1,1],[3.6,.73,.75]],'plant'],
    [-4.9,-93.2,6.5,7.4,'brick',[[16.7,1,1],[3.8,.73,.71]],'terrace'],
    [5.1,-90.6,6.2,6.0,'blue',[[15.6,1,1],[4.2,.63,.66]],'mast'],
    [14.1,-90.0,6.9,6.5,'stone',[[12.5,1,1],[3.1,.74,.71]],'terrace'],
  ];
  exteriorSkyline.forEach(([x,z,w,d,key,levels,crown],i)=>{
    // The former south horizon is now inside the residential district.
    if(x+w/2>world.left&&x-w/2<world.right&&z+d/2>world.south&&z-d/2<world.north)return;
    towerOver(x,z,w,d,0,key,levels,crown,i*19+390);
  });
  for(const b of places.filter(b=>!b.south)){
    const mark=mesh.length;
    b.kind==='court'?buildCourt(b):buildOffice(b);
    if(b.url==='/shop#shop')for(let i=mark;i<mesh.length;i++)mesh[i].pilotAsset='mart';
  }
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


export {places,colliders,world,SPEED,mesh,ground,curbSkirts,pavementDetails,groundShade,home,EYE,noise};
