/* 喜乐街坊：固定虚构人物和 UTC+8 作息。此模块不连接任何账户或 API。 */
(() => {
  'use strict';
  const places = {
    shop: {name:'喜乐便利店',short:'便利店',href:'/shop#shop'},
    bank: {name:'原耽银行',short:'银行',href:'/bank'},
    reading: {name:'阅读室',short:'阅读室',href:'/reading#reading'},
    archive: {name:'文学档案馆',short:'档案馆',href:'/archive#archive'}
  };
  const known = key => Object.prototype.hasOwnProperty.call(places,key);
  // Start/end in minutes since local midnight. Alternative places vary with the calendar date.
  const cast = [
    {
      id:'lanjian', name:'岚见', sign:'岚', tint:'harbor', hobby:'专门收集旧车票和盖歪了的邮戳',
      bio:'岚见会为了一扇旧站台的窗户提前一站下车。随身带两支铅笔，一支真的用来做笔记。',
      weekday:[[465,530,'shop'],[720,806,'archive','bank'],[870,999,'archive'],[1110,1260,'reading','archive']],
      weekend:[[537,619,'shop'],[669,806,'archive'],[856,1001,'reading'],[1140,1255,'archive','reading']],
      doing:{shop:'挑一瓶路上喝的茶',bank:'把这一周省下的联邦币分进车票收藏预算',reading:'读一篇用票价找故事原型的笔记',archive:'查旧站名第一次出现在时刻表里的年份'},
      greeting:'你好，坐吧。我刚把铅笔削好了。',
      keeps:'我收藏了一套城市漫游明信片。最喜欢的一张，其实没画那座最高的楼。',
      favorite:'我喜欢画面里没什么人的车站明信片。连站钟都慢了一拍，就像还没有决定去哪儿。',
      tip:{shop:'去纸品那一排看看明信片吧。正面是风景，背面却是给写信的人留的。',bank:'我只把暂时不打算买收藏品的那部分存起来。口袋里总得有零钱。',reading:'不妨挑一本从中间一页翻起。刚好碰上一段想读完的话，就不算选错。',archive:'我会先对站名、年份和车的方向，再对时间。丢了其中一个，车票就很容易认错。'}
    },
    {
      id:'maipao',name:'麦穗气泡',sign:'麦',tint:'sand',hobby:'把零食口味记成一页街区地图',
      bio:'麦穗气泡本来只想给柑橘汽水打个分，结果在手账里给每个口味都画了一座小岛。',
      weekday:[[476,611,'shop'],[676,766,'reading','bank'],[917,1043,'shop'],[1180,1320,'reading']],
      weekend:[[562,689,'shop'],[722,811,'bank','shop'],[843,1033,'shop'],[1150,1327,'reading']],
      doing:{shop:'给没尝过的虚拟零食画包装小像',bank:'核对这周留给零食和纸品的预算',reading:'把书里提过的点心抄进小手账',archive:'寻找有没有写过深夜小卖部的档案'},
      greeting:'嗨！我前两天把汽水画成了日落。过来看？',
      keeps:'刚才逛货架，我给自己买过一罐柑橘气泡饮当虚拟收藏。现在怀疑我是被那颗橘子骗进去的。',
      favorite:'我喜欢打开一包松松脆脆的东西，再坐到窗边读书。内容可以沉重，嘴巴先别太辛苦。',
      tip:{shop:'先看柑橘气泡饮的拉环，再把罐子转到有配料标签的一面。小地方最耐看。',bank:'我给必买和想买的纸品分了两列。列完才发现，我最想买的居然是一张空白明信片。',reading:'读不下去就换一篇，不用跟书较劲。给故事一个试吃的机会就好。',archive:'我先找原文哪一页提到那间店。光凭一张招牌照片，我怕自己全认成小时候那家。'}
    },
    {
      id:'yaochuan',name:'遥川',sign:'川',tint:'leaf',hobby:'一边散步一边记录城市路口',
      bio:'遥川看地图总会多看一眼桥的尽头。走错过几次路之后，他开始给好看的岔路也做标记。',
      weekday:[[452,544,'archive'],[660,758,'shop','reading'],[821,980,'archive'],[1062,1175,'bank','reading']],
      weekend:[[483,594,'reading'],[691,829,'archive'],[888,1060,'archive','shop'],[1080,1192,'bank']],
      doing:{shop:'挑一道散步路上能带走的虚拟小食',bank:'整理走街串巷的收藏预算',reading:'找一本适合沿河走完后读的故事',archive:'把两张不同年代的河道图对在一起'},
      greeting:'你也走这条路啊？我老是以为拐过去会是条河。',
      keeps:'我收了一本纸上旅行笔记本，画不准的河就先画个箭头。',
      favorite:'我喜欢下雨后一条平常没人留意的路。地上有水光，人就会发现两边房子其实不一样。',
      tip:{shop:'我会先看包装上的图案。不知道买什么时，让眼睛先挑一次。',bank:'我平常把想慢慢攒的留给银行，临时起意的那份还放在钱包里。',reading:'找一个你走过的地方来读。书里的河和现实的河不必一样，但差异比相像更好看。',archive:'同一段河旧名和新名可能都对。我先确认两岸的道路，再决定它们是不是同一条。'}
    },
    {
      id:'zhiyue',name:'纸月',sign:'月',tint:'cloud',hobby:'习惯在故事中间夹一张空白书签',
      bio:'纸月的读书清单从不按打分排。他专门给读到一半想出门走走的书留了一栏。',
      weekday:[[571,641,'reading'],[733,809,'shop'],[872,987,'reading'],[1158,1361,'reading','archive']],
      weekend:[[579,727,'reading'],[772,837,'bank'],[880,1098,'reading'],[1154,1375,'archive','reading']],
      doing:{shop:'看哪一张书签最适合夹在还没看完的书里',bank:'存起要留给章节纪念封的联邦币',reading:'给今天读到一半的书写两句印象',archive:'找一组描写旧街的原文锚点'},
      greeting:'你好。你不会介意我先把这页的角标记一下吧？',
      keeps:'我收的是并肩同行书签。两张还没挑好各自要夹哪一本。',
      favorite:'好故事有时候看起来很安静。等你走到街上，某一句突然追了过来。',
      tip:{shop:'那对书签可以一张留给现在，一张留给读完的时候。',bank:'想给一个喜欢的东西慢慢攒钱时，我会把它写到书签背后。',reading:'要是只有十分钟，就挑很短的一段读。下次再遇见它，像老朋友一样。',archive:'先找一段能画成路线草图的原文，再看现实候选。资料多的时候不容易走丢。'}
    },
    {
      id:'sutang',name:'苏棠',sign:'棠',tint:'rust',hobby:'用小信封分配愿望清单的预算',
      bio:'苏棠常在愿望旁边画一只喜欢的小动物。喜欢到下周还记得，她就加一颗星。',
      weekday:[[488,582,'bank'],[710,798,'shop'],[851,1010,'bank','shop'],[1115,1233,'reading']],
      weekend:[[530,649,'bank','shop'],[735,836,'shop'],[889,1034,'bank'],[1165,1295,'reading','archive']],
      doing:{shop:'看心愿单上那张晚风来信收藏卡',bank:'给两个虚拟收藏计划重新分预算',reading:'挑一段适合写进礼物卡片的话',archive:'看旧地图上的邮局和商店是不是在同一条街'},
      greeting:'你来得刚好。我正想找个人看看，这两张卡片到底差在哪儿。',
      keeps:'我在街坊故事里用自己的联邦币买了一张晚风来信收藏卡。左边还留着一大片空白，舍不得写。',
      favorite:'我喜欢别人还记得我提过很小的一件事。比如一张画着黄树叶的卡片。',
      tip:{shop:'看一眼晚风来信收藏卡的背面。图案是一回事，留出来能写字的空白是另一回事。',bank:'我记账只写两件事：还剩多少，留着做什么。写太多我就不想记了。',reading:'找一句能写在卡片背面的，不一定要深刻，但要听起来像你。',archive:'我会想象自己站在图里的街口：邮局和店铺哪个在眼前，哪个要绕过去。'}
    },
    {
      id:'beichuang',name:'北窗',sign:'窗',tint:'stone',hobby:'喜欢建筑平面图、模型和夜宵',
      bio:'北窗爱在模型边上留一扇开着的门。要是怎么找也找不到一张平面图，他会先在纸上画一个问号。',
      weekday:[[508,574,'shop'],[708,833,'archive'],[916,1100,'archive','bank'],[1215,1404,'shop','reading']],
      weekend:[[573,663,'shop'],[739,874,'archive'],[921,1102,'archive'],[1230,1402,'shop','reading']],
      doing:{shop:'研究夜读热汤面的虚拟杯盖和印花',bank:'留出一份给立体藏品的联邦币预算',reading:'找本适合配一碗虚拟热汤的书',archive:'核对旧校园建筑的玄关和侧门开在哪边'},
      greeting:'你好。要是聊到夜宵，我可以马上精神起来。',
      keeps:'我收藏了一份夜读热汤面。很想知道做模型的人先画的是蛋黄还是杯盖。',
      favorite:'别人拆开包装先看里面，我习惯先看怎么封口。做小模型时，最难的往往就是这个。',
      tip:{shop:'夜读热汤面值得从上面看，盖子上的蛋可不是画在杯身正面的。',bank:'我会把压岁钱式的长期收藏预算和深夜点心预算分开，不然两项总变成第二项。',reading:'我对有详细建筑描写的篇章没抵抗力，尤其是有个用途不明的侧门。',archive:'先确定平面图画的是哪一层、哪个时期。一张后来翻修的图，不能说明人物当年怎么进门。'}
    }
  ];
  const nickRoots=['朝雾','桥湾','栀野','枝白','浅湾','松汀','方屿','鹭枝','云缝','江雁','青檐','柳晴','野杉','澄溪','湖灯','槐影','觅舟','余澈','秋舟','星埠','风帘','池霁','榆墨','石岑'];
  const nickTails=['拾签','听潮','沏茶','折页','数灯','捡句'];
  const traits=[
    {habit:'在地图上标小吃摊',bio:'走到岔路总想挑有树影的那边。最近的小目标是给街区的每张纸品都找一个放得下的盒子。',s:['给散步前找一点虚拟零食','理顺这周的收藏预算','找旅行手记里的一条小路','查地图上走不通的旧街'],p:['看看零食袋背面的小字。','我给想留到下周的东西另放一笔虚拟预算。','找个窗边的位置，读段跟街坊有关的故事。','先比同一年代的图，再看路是不是改名了。']},
    {habit:'爱写没有寄出的明信片',bio:'办完事也不急着回去，经常在台阶上坐一会儿。最舍不得用的是写到一半的明信片。',s:['挑可以夹进手账的虚拟纸品','给想收藏的纸品留一笔预算','抄两句适合写在卡片上的话','找纸本档案中的旧街名'],p:['试着把收藏卡翻到背面，看看上面给文字留多少地方。','我会在决定想买什么之前先不动存款。','挑一句你真的愿意念出来的话。','先找原文写的是哪一条街，再看现实的招牌。']},
    {habit:'喜欢给饮料做口味手账',bio:'每翻过一页，就想用新颜色画个小杯子。最近最喜欢刚打开的汽水在气泡里透光的样子。',s:['给一瓶虚拟饮料挑颜色','算算这周还有几份饮料预算','抄书里提到的茶饮别名','看看老商店的货架有几层'],p:['转一转汽水罐模型，说不定能找到熟悉的图案。','我买小东西也先给自己留一份下周的预算。','读两段就够，不妨喝口水再回来。','老商店图片值得比拍摄年代，不只比门头。']},
    {habit:'从小说里拆地理线索',bio:'习惯把“像”和“就是”分开写。每逢不知道结论的时候，会附上一张挤满问题的草图。',s:['补一枚适合夹证据卡的活动书签','把长线收藏预算记进小账','记一段小说写的地理方向词','对照场所的老地图和新地图'],p:['可以找块颜色浅一点的书签，记着下次要查哪一页。','我记清楚存进去的是预算，不是已经买到的东西。','找一段能画成路线的句子，再试试据此画地图。','把地点、年代和证据强弱分开记。相似是一条线索。']},
    {habit:'喜欢折腾货架和小模型',bio:'总好奇封口是先压还是后折。遇到模型会转两圈再决定喜欢正面还是背面。',s:['转动一件收藏品的模型看边角','分出一份虚拟模型收藏预算','找描述建筑窗框的故事','比较建筑平面图上两扇门的关系'],p:['试试转动泡面碗和狗头冰箱贴。看背面能品出两种不同的厚度。','我的长期收藏预算和夜宵预算从来不放一块。','读到空间细节时可以顺手画一张小图。','比较平面图时先确定画的是哪一个时期。']},
    {habit:'在阅读室收集配色灵感',bio:'喜欢街区天暗下来那一刻的颜色。读书时经常在蓝色和灰紫色的书签之间犹豫。',s:['给今天的心情挑一件虚拟收藏','把暂时用不到的联邦币划进虚拟存款预算','按封面配色给下周排阅读顺序','翻旧图册找几张印刷边缘未裁齐的插页'],p:['挑一张和今天窗外颜色最像的纸品。','我常在购物前先留下一份想长期攒的预算。','给一本原本没打算读的书十分钟。','比较旧图时也留意纸边和题签，那里常有年份。']}
  ];
  const tints=['harbor','sand','leaf','cloud','rust','stone'];
  const placeOrder=['bank','reading','archive'];
  for(let i=0;i<144;i++){
    const root=nickRoots[Math.floor(i/6)],type=i%6,tail=nickTails[type],t=traits[type],name=root+tail;
    const weekShop=[470,546,667,817,1014,1174][type]+(i*41)%68;
    const weekendShop=Math.max(503,weekShop+((i*13)%74)-24);
    const schedule=(shop,isWeekend)=>{
      const width=24+(i*7)%31, anchor=isWeekend?31:0, drift=(i*17)%60;
      const visits=[[shop,shop+width,'shop']];
      const alternatives=[ [473+drift+anchor,513+drift+anchor], [721+drift,772+drift], [906+drift+anchor,979+drift+anchor], [1135+drift,1197+drift] ];
      for(let j=0;j<alternatives.length;j++){
        if(j===(i+(isWeekend?1:0))%4)continue;
        const [start,end]=alternatives[j];
        if(start<shop+width+12&&end>shop-12)continue;
        visits.push([start,end,placeOrder[(i+j)%3],j===2?placeOrder[(i+j+1)%3]:undefined]);
      }
      return visits.sort((a,b)=>a[0]-b[0]);
    };
    const themes=['桥边','旧街口','窗台旁','纸品架','小灯下','临时书桌'];
    cast.push({
      id:'npc-'+String(i+7).padStart(3,'0'),name,sign:root[0],tint:tints[type],hobby:t.habit,
      bio:t.bio+' 认识他的人常在'+themes[(Math.floor(i/6)+type)%themes.length]+'碰见他。',
      weekday:schedule(weekShop,false),weekend:schedule(weekendShop,true),
      doing:Object.fromEntries(['shop','bank','reading','archive'].map((place,j)=>[place,t.s[j]])),
      tip:Object.fromEntries(['shop','bank','reading','archive'].map((place,j)=>[place,t.p[j]])),
      greeting:['你来啦。今天想在街区哪儿多待一会儿？','你好。等我把手上的小本子收好。','下午好。刚才路过的货架换了一批东西。','你好！有没有东西想随便聊聊？','你也来转一圈？有空一起逛逛。','你好。我刚刚决定今天不赶时间。'][type],
      favorite:['旧票根和薄薄的书页。','背面留白的纸品。','有水果香味的虚拟汽水。','能回到原文里的线索。','转到背面还能看见细节的模型。','颜色像傍晚的封面。'][type],
      keeps:'我的虚拟收藏还在慢慢攒。要是今天已经在超市买过东西，可以看本页的小票。'
    });
  }
  // These are the same four characters seen at the help desk, not four additional NPCs.
  const staffRows=[
    {uid:'NPC-147',desk:'archivist',name:'林葭',role:'档案志愿者',workplace:'archive',hobby:'给旧地图和手写资料编索引',
      bio:'林葭轮值文学档案馆。下班后会绕去买一瓶茶，再把漏掉的索引写在家门边的小黑板上。',
      greeting:'我在给资料卡补索引。你记得一段描写，也可以拿它来找。',
      weekday:[[516,667,'archive'],[687,716,'shop'],[811,1002,'archive'],[1120,1212,'reading']],
      weekend:[[577,623,'shop'],[637,765,'archive'],[875,1015,'reading'],[1060,1120,'bank']],
      doing:{shop:'下班路上挑一瓶自己喝的茶',bank:'整理周末的书签和纸品预算',reading:'翻一本还没登记的旧地图册',archive:'在文学档案馆补资料索引'}},
    {uid:'NPC-148',desk:'manager',name:'周栗',role:'值班店长',workplace:'shop',hobby:'收藏各家小店的纸袋',
      bio:'周栗在便利店值班，也会以玩家身份买东西。回家后常把当天见过的包装画在一页空白手账上。',
      greeting:'货架我来理。你是想看看已经买到的东西，还是找信箱？',
      weekday:[[490,701,'shop'],[730,774,'reading'],[831,991,'shop'],[1055,1120,'bank']],
      weekend:[[550,664,'shop'],[727,822,'reading'],[879,980,'archive'],[1080,1140,'shop']],
      doing:{shop:'在便利店理货，也给自己挑一件虚拟收藏',bank:'把自己的纸品预算记到账本里',reading:'翻找适合摆在货架边的小书',archive:'看看旧时的社区小店怎么布置'}},
    {uid:'NPC-149',desk:'teller',name:'方澄',role:'原耽银行柜员',workplace:'bank',hobby:'把老账本排成一列四季色',
      bio:'方澄在原耽银行轮班。自用的小账记得很简单，家人说，只有收藏书签的时候他最不讲计划。',
      greeting:'想核账的话，先看余额，再对最近一条记录。',
      weekday:[[515,700,'bank'],[723,756,'shop'],[818,1004,'bank'],[1090,1170,'reading']],
      weekend:[[566,641,'shop'],[728,841,'reading'],[930,1020,'bank'],[1130,1200,'archive']],
      doing:{shop:'休息时间挑一件自己喜欢的纸品',bank:'在柜台整理虚拟余额查询说明',reading:'看一篇讲旧信封和手账的短文',archive:'找找历史上街区商店的账本样式'}},
    {uid:'NPC-150',desk:'clerk',name:'乔粒',role:'集市理货员',workplace:'shop',hobby:'按颜色排列零食包装',
      bio:'乔粒是集市理货员，也是热爱逛货架的街坊玩家。家里的小桌上常排着他挑回来的彩色夹子。',
      greeting:'这一排有纸品，那一排有零食。记得名字的话，直接搜更快。',
      weekday:[[496,687,'shop'],[730,801,'reading'],[840,1020,'shop'],[1140,1235,'archive']],
      weekend:[[558,685,'shop'],[727,828,'archive'],[900,1003,'shop'],[1110,1205,'reading']],
      doing:{shop:'整好零食排面，再给家里挑一袋',bank:'核对自己留给收藏品的零钱',reading:'找有小卖部场景的几篇故事',archive:'看集市在旧地图上原来叫什么'}}
  ];
  for(const staff of staffRows){
    const index=Number(staff.uid.slice(4))-1;
    cast[index]={...cast[index],...staff,sign:staff.name[0]};
  }
  const publicUid=index=>'NPC-'+String(index+1).padStart(3,'0');
  function npcIndex(uid){
    const normalized=typeof uid==='string'?uid.trim().toUpperCase():'';
    if(!/^NPC-\d{3}$/.test(normalized))return -1;
    const idx=Number(normalized.slice(4))-1;
    return idx>=0&&idx<cast.length?idx:-1;
  }
  // A separately labeled, client-only purchase history for opted-in fictional arcade participants.
  // These SKU strings describe released fictional collectibles, not mechanics or real equipment.
  const gearItems=[
    Object.freeze({itemId:'range-glow-launcher',itemName:'流光靶场发射器',price:45}),
    Object.freeze({itemId:'range-starbridge-c1',itemName:'星桥 C1 靶场手枪',price:48}),
    Object.freeze({itemId:'range-windwatch-s2',itemName:'巡风 S2 靶场手枪',price:55})
  ];
  const participants=Object.freeze(['NPC-001','NPC-003','NPC-006','NPC-029',...staffRows.map(p=>p.uid)]);
  const gearBook=Object.freeze(Object.fromEntries(participants.map((uid,n)=>{
    const p=cast[npcIndex(uid)],item=gearItems[n%gearItems.length],budget=item.price+25+n*3;
    // Dec 10–11, fictional street clock (UTC+8); never show a receipt before its checkout time.
    const purchasedAt=new Date(Date.UTC(2026,11,10+(n%2),3+n,7+(n*7)%43)).toISOString();
    return [uid,Object.freeze({id:'npc-gear-'+uid.slice(4),uid,name:p.name,...item,
      quantity:1,budget,remainingBudget:budget-item.price,purchasedAt,shopHref:'/props',simulated:true})];
  })));
  function gearFor(uid,at=Date.now()){
    const index=npcIndex(uid),row=index<0?null:gearBook[publicUid(index)];
    return row&&Number.isFinite(Number(at))&&Date.parse(row.purchasedAt)<=Number(at)?row:null;
  }
  window.XileNpcGear=Object.freeze({
    participants,
    get:gearFor,
    list(at=Date.now()){return participants.map(uid=>gearFor(uid,at)).filter(Boolean);}
  });
  const defaultCatalog=[
    ['dog','比鸡除的狗头冰箱贴',18],['notes','纸上旅行笔记本',24],['postcard','城市漫游明信片',12],
    ['bookmark','线索收藏书签',8],['tea','绿意补给茶',10],['soda','柑橘气泡饮',10],
    ['snack','散步脆脆小食',14],['noodles','夜读热汤面',16],['pair-bookmark','并肩同行书签',9],
    ['letter-card','晚风来信收藏卡',15],['chapter-cover','同频章节纪念封',22]
  ].map(([id,name,price])=>({id,name,price}));
  const hashText=text=>{let h=2166136261;for(const c of text){h=Math.imul(h^c.charCodeAt(0),16777619);}return h>>>0;};
  const seed=(day,i,j=0)=>hashText([day,i,j].join(':'));
  function catalogFrom(data){
    const raw=Array.isArray(data)?data:data?.products;
    if(!Array.isArray(raw))return [];
    const byId=new Map();
    for(const item of raw.slice(0,300)){
      if(!item||typeof item.id!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(item.id)||typeof item.name!=='string'||!item.name.trim()||!Number.isSafeInteger(item.price)||item.price<1||item.price>100000000)continue;
      if(!byId.has(item.id))byId.set(item.id,{id:item.id,name:item.name.trim().slice(0,100),price:item.price});
    }
    return [...byId.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  }
  let catalog=catalogFrom(defaultCatalog),catalogSource='当前货架暂不可读，小票使用内置参考标价。';
  const simulationCache=new Map();
  const sortLow=(a,b)=>a.price-b.price||(a.id<b.id?-1:1);
  function simulateDay(day,items){
    const key=day+'|'+JSON.stringify(items);
    if(simulationCache.has(key))return simulationCache.get(key);
    const cheapest=[...items].sort(sortLow)[0], byId=new Map(items.map(item=>[item.id,item]));
    const stock=new Map(items.map((item,i)=>[item.id,31+seed(day,i,1)%49]));
    // Give every NPC a feasible shopping visit and reserve one affordable base item per still-pending NPC.
    stock.set(cheapest.id,cast.length+stock.get(cheapest.id));
    const initialStock=new Map(stock);
    const plans=cast.map((p,i)=>{
      const visit=routine(i,day).find(x=>x.place==='shop');
      return {i,p,minute:visit.start+2+seed(day,i,2)%Math.max(1,visit.end-visit.start-3),budget:cheapest.price+18+seed(day,i,3)%148};
    }).sort((a,b)=>a.minute-b.minute||a.i-b.i);
    const receipts=[];
    for(const [pos,plan] of plans.entries()){
      const {i,p,minute,budget}=plan,reserved=plans.length-pos-1;
      let balance=budget;
      const picked=new Map(),targetUnits=1+(seed(day,i,4)%10<3?1:0)+(seed(day,i,5)%17===0?1:0);
      for(let j=0;j<targetUnits;j++){
        const pool=items.filter(item=>item.price<=balance&&(stock.get(item.id)>(item.id===cheapest.id?reserved:0)));
        if(!pool.length)break;
        const favorites=['postcard','soda','snack','pair-bookmark','letter-card','noodles','tea','bookmark','pair-bookmark','notes','dog','chapter-cover'];
        const preferred=byId.get(favorites[i%favorites.length]);
        const chosen=preferred&&pool.includes(preferred)&&seed(day,i,j+7)%4<2?preferred:pool[seed(day,i,j+17)%pool.length];
        stock.set(chosen.id,stock.get(chosen.id)-1);picked.set(chosen.id,(picked.get(chosen.id)||0)+1);balance-=chosen.price;
      }
      const lines=[...picked].map(([id,qty])=>({...byId.get(id),qty}));
      receipts.push({id:'sim-'+day+'-'+String(i+1).padStart(3,'0'),player:p.id,uid:publicUid(i),name:p.name,minute,total:budget-balance,budget,balance,lines});
    }
    if(simulationCache.size>=5)simulationCache.clear();
    const data={receipts,initialStock,stock};simulationCache.set(key,data);return data;
  }
  function visibleDay(day,upTo,items=catalog){
    return simulateDay(day,items).receipts.filter(r=>r.minute<=upTo);
  }
  function summarize(receipts){
    return receipts.reduce((a,b)=>{
      a.transactions++;a.units+=b.lines.reduce((s,line)=>s+line.qty,0);a.turnover+=b.total;return a;
    },{transactions:0,units:0,turnover:0});
  }
  function getSummary(){
    const {day,minute}=ticks(Date.now());
    return {simulated:true,timeZone:'UTC+8',players:cast.length,
      today:summarize(visibleDay(day,minute)),yesterday:summarize(visibleDay(day-1,1439)),catalogSource};
  }
  window.XileNpcSupermarket=Object.freeze({getSummary});

  const DAY = 86400000, OFFSET = 8 * 3600000;
  const hour = minutes => String(Math.floor(minutes / 60)).padStart(2,'0') + ':' + String(minutes % 60).padStart(2,'0');
  function ticks(time) {
    const shifted = time + OFFSET, day = Math.floor(shifted / DAY);
    return {day,minute:Math.floor((shifted - day * DAY) / 60000),date:new Date(shifted),dow:((day+4)%7+7)%7};
  }
  function routine(index,day) {
    const p=cast[index], dow=((day+4)%7+7)%7;
    const hash = Math.imul(day,2654435761) ^ Math.imul(index+1,374761393);
    const offset = (hash>>>0)%21-10;
    const out=(dow===0||dow===6?p.weekend:p.weekday).map(([start,end,first,second],i)=>({
      start:start+offset,end:end+offset,place:second&&(hash>>>(i+4)&1)?second:first
    }));
    if(!out.some(x=>x.place==='shop')){
      for(let at=480+seed(day,index,32)%31;at<=1320;at+=15){
        if(out.every(x=>at>=x.end+5||at+18<=x.start-5)){out.push({start:at,end:at+18,place:'shop'});break;}
      }
      out.sort((a,b)=>a.start-b.start);
    }
    return out;
  }

  function locate(index,time) {
    const {day,minute}=ticks(time), today=routine(index,day);
    const current=today.find(x=>minute>=x.start&&minute<x.end);
    const later=today.find(x=>x.start>minute);
    return {current, next:later||routine(index,day+1)[0], tomorrow:!later};
  }

  function directoryGet(uid,when=Date.now()){
    const index=npcIndex(uid);
    if(index<0)return null;
    const npc=cast[index],npcUid=publicUid(index),visit=locate(index,when).current?.place||null;
    const contact=encodeURIComponent(npcUid);
    return {
      uid:npcUid,name:npc.name,homeDistrict:(index+1)%3===0?'arena':'residential',place:visit,placeName:places[visit]?.name||null,
      role:npc.role||null,workplace:npc.workplace||null,onDuty:!!npc.workplace&&visit===npc.workplace,
      greeting:npc.greeting,hint:npc.tip?.[visit]||npc.favorite,bio:npc.bio,
      profileHref:'/neighbors?player='+contact,homeHref:'/home?npc='+contact,
      deskHref:npc.desk?'/npc?staff='+contact:null,
      smsHref:'/phone?app=sms&npc='+contact,callHref:'/phone?app=calls&npc='+contact,
      gear:gearFor(npcUid,when)
    };
  }
  window.XileNpcDirectory=Object.freeze({
    get:directoryGet,
    listStaff(when=Date.now()){return staffRows.map(p=>directoryGet(p.uid,when));}
  });
  const find = suffix => document.getElementById('neighbors-'+suffix);
  const e = Object.fromEntries([
    'app','clock','filters','search','roster','roster-status','roster-pages','roster-prev','roster-next','roster-page','site-link',
    'conversation','person-icon','person-tag','person-title','person-bio','person-place','person-activity','prompts','reply','person-link',
    'sales-today','sales-yesterday','sales-source','sales-overview','sales-list','sales-pages','sales-prev','sales-next','sales-page'
  ].map(k=>[k,find(k)]));
  if (!e.app) return;
  const q=new URLSearchParams(window.location.search);
  const requested=(q.get('player')||'').toLowerCase();
  let person=cast.findIndex((p,i)=>p.id===requested||publicUid(i).toLowerCase()===requested);
  let filter=known(q.get('place'))?q.get('place'):'all', when=Date.now(), answer=null,lastMinute=-1;
  const rosterSize=12,salesSize=8;
  let page=0, salesPage=0,salesDayOffset=0, query='';
  let saleRecords=null, renderedSalesKey='', catalogVersion=0;
  const embedded=catalogFrom(window.XileSupermarket);
  if(embedded.length){
    const merged=new Map(catalog.map(p=>[p.id,p]));embedded.forEach(p=>merged.set(p.id,p));
    catalog=catalogFrom([...merged.values()]);catalogSource='小票暂用页面的货架标价。';
  }
  const keys=['all',...Object.keys(places)],filterButtons=new Map();
  const placeTitle=key=>known(key)?places[key].name:'全街区';
  const lastPlace=index=>locate(index,when).current?.place;
  const amount=new Intl.NumberFormat('zh-CN');
  const money=n=>amount.format(n)+' 联邦币';
  const displayId=index=>publicUid(index);
  const make=(tag,text,cls)=>{
    const item=document.createElement(tag);if(text!==undefined)item.textContent=text;if(cls)item.className=cls;return item;
  };
  const setSite=(el,place,label)=>{
    el.hidden=!known(place);
    if(!el.hidden){el.href=places[place].href;el.textContent=label+places[place].name+' ↗';}
  };
  const avatar=p=>{
    const mark=make('span',p.sign,'neighbors-avatar');mark.dataset.tint=p.tint;mark.setAttribute('aria-hidden','true');return mark;
  };
  function formatClock() {
    const {date,minute}=ticks(when);
    e.clock.textContent=(date.getUTCMonth()+1)+' 月 '+date.getUTCDate()+' 日 '+hour(minute)+'（UTC+8）';
    e.clock.dateTime=new Date(when).toISOString();
  }
  function renderFilters() {
    const stats={all:0,shop:0,bank:0,reading:0,archive:0};
    cast.forEach((_,index)=>{const at=lastPlace(index);if(known(at)){stats[at]++;stats.all++;}});
    for(const [key,{btn,count}] of filterButtons){
      btn.setAttribute('aria-pressed',String(filter===key));
      btn.setAttribute('aria-label',placeTitle(key)+'，'+stats[key]+' 位 NPC 玩家在场');
      count.textContent=String(stats[key]);
    }
    return stats;
  }
  function matching(){
    return cast.map((p,i)=>i).filter(index=>{
      if(filter!=='all'&&lastPlace(index)!==filter)return false;
      if(!query)return true;
      const p=cast[index];
      return [p.name,p.hobby,p.role||'',p.id,displayId(index),displayId(index).slice(4),String(index+1)].some(word=>word.toLowerCase().includes(query));
    });
  }
  function pageControls(prefix,size,sizeOfPages,current){
    const pages=Math.max(1,Math.ceil(size/sizeOfPages));
    e[prefix+'-pages'].hidden=pages<=1;
    e[prefix+'-page'].textContent='第 '+(current+1)+' / '+pages+' 页';
    e[prefix+'-prev'].disabled=current===0;
    e[prefix+'-next'].disabled=current>=pages-1;
  }
  function roster(stats) {
    const old=document.activeElement?.dataset?.player, results=matching();
    page=Math.max(0,Math.min(page,Math.ceil(results.length/rosterSize)-1));
    const fragment=document.createDocumentFragment();
    for(const i of results.slice(page*rosterSize,(page+1)*rosterSize)){
      const p=cast[i], at=lastPlace(i), btn=make('button');
      btn.type='button';btn.dataset.player=p.id;
      btn.setAttribute('aria-pressed',String(person===i));btn.setAttribute('aria-controls',e.conversation.id);
      const copy=make('span');
      copy.append(make('strong',p.name),make('small',(p.role?p.role+' · ':'')+(at?places[at].short+' · 在场':'不在街区')+' · '+displayId(i)));
      btn.append(avatar(p),copy);
      btn.addEventListener('click',()=>{person=i;answer=null;roster(renderFilters());conversation(true);});
      const row=make('li');row.append(btn);fragment.append(row);
    }
    e.roster.replaceChildren(fragment);
    if(old)Array.from(e.roster.querySelectorAll('button')).find(b=>b.dataset.player===old)?.focus({preventScroll:true});
    let message=filter==='all'?'现在 '+stats.all+' 位在场，名册共 '+cast.length+' 位。':
      stats[filter]?placeTitle(filter)+'现在有 '+stats[filter]+' 位 NPC 玩家。':placeTitle(filter)+'现在没有 NPC 玩家。';
    if(query) message=results.length?'找到 '+results.length+' 位符合搜索条件的玩家。':'当前地点和搜索条件没有匹配的玩家。';
    if(e['roster-status'].textContent!==message)e['roster-status'].textContent=message;
    setSite(e['site-link'],filter,'进入');
    pageControls('roster',results.length,rosterSize,page);
  }
  const topics={greet:'打个招呼',now:'你在忙什么？',favorite:'聊聊你喜欢的东西',keeps:'你收藏了什么？',tip:'这里有什么可看看？'};
  function lineNames(lines){return lines.map(line=>line.name+' ×'+line.qty).join('、');}
  function promptAnswer(key,p,spot) {
    if(key==='greet')return p.greeting;
    if(key==='now')return '我在'+p.doing[spot]+'，还想在'+places[spot].short+'待一会儿。';
    if(key==='favorite')return p.favorite;
    if(key==='keeps'){
      const {day,minute}=ticks(when), receipt=visibleDay(day,minute).find(r=>r.player===p.id);
      return receipt?'我今天已经在超市买了'+lineNames(receipt.lines)+'。'+p.keeps:p.keeps;
    }
    return p.tip[spot];
  }
  function renderPersonalActivity(){
    e['person-activity'].hidden=person<0;
    if(person<0)return;
    const {day,minute}=ticks(when), p=cast[person], today=visibleDay(day,minute).find(r=>r.player===p.id);
    const spot=routine(person,day).find(x=>x.place==='shop');
    const base=today?'今日购物小票 · '+hour(today.minute)+' · '+lineNames(today.lines)+' · '+money(today.total)+'。'
      :'今天还没购物。计划 '+hour(spot.start)+' 到 '+hour(spot.end)+' 去超市。';
    const gear=gearFor(displayId(person),when);
    e['person-activity'].textContent=base+(gear?'｜装备店模拟小票：'+gear.itemName+'，'+money(gear.price)+'。':'');
  }
  function conversation(focus=false) {
    const house=document.querySelector('#neighbors-home-link'),contacts=document.querySelector('#neighbors-contact-links');
    if(house)house.hidden=person<0;if(contacts)contacts.hidden=person<0;
    let deskLink=document.getElementById('neighbors-staff-link');
    if(!deskLink&&house){deskLink=make('a','去值班台 ↗','neighbors-site-link');deskLink.id='neighbors-staff-link';house.after(document.createTextNode(' '),deskLink);}
    if(deskLink)deskLink.hidden=person<0||!cast[person].desk;
    e.prompts.replaceChildren();e.reply.hidden=true;e.reply.textContent='';
    if(person<0){
      e['person-icon'].textContent='◇';delete e['person-icon'].dataset.tint;
      e['person-tag'].textContent='03 · 街边遇见';e['person-title'].textContent='认识一位街坊';
      e['person-bio'].textContent='从名册选一位 NPC 玩家。正在所选场所的人可以和你聊几句。';
      e['person-place'].hidden=true;setSite(e['person-link'],null,'');renderPersonalActivity();return;
    }
    const p=cast[person],{current,next,tomorrow}=locate(person,when),spot=current?.place;
    const publicProfile=directoryGet(displayId(person),when);
    if(house)house.href=publicProfile.homeHref;
    if(deskLink&&publicProfile.deskHref)deskLink.href=publicProfile.deskHref;
    if(contacts)for(const link of contacts.querySelectorAll('a[data-contact-app]'))link.href=link.dataset.contactApp==='sms'?publicProfile.smsHref:publicProfile.callHref;
    const active=known(spot)&&(filter==='all'||filter===spot);
    e['person-icon'].textContent=p.sign;e['person-icon'].dataset.tint=p.tint;
    e['person-tag'].textContent='NPC 玩家 '+displayId(person)+' · '+(p.role||p.hobby);e['person-title'].textContent=p.name;
    e['person-bio'].textContent=p.bio;e['person-place'].hidden=false;
    e['person-place'].textContent=spot?(active?'在':'现在去了')+places[spot].name+' · '+p.doing[spot]+'，预计到 '+hour(current.end)+'。'
      :'现在不在街区。'+(tomorrow?'明天':'今天')+'预计 '+hour(next.start)+' 在'+places[next.place].name+'见得到。';
    setSite(e['person-link'],spot,'前往');renderPersonalActivity();
    if(active){
      for(const [key,text] of Object.entries(topics)){
        const b=make('button',text,'neighbors-prompt');
        b.type='button';b.setAttribute('aria-pressed',String(answer?.key===key && answer?.place===spot));
        b.addEventListener('click',()=>{
          // Recheck at the time of the click even if the browser paused its background clock.
          const now=locate(person,Date.now()).current?.place;
          if(now!==spot){answer=null;refresh(true);return;}
          refresh();answer={key,place:spot,person};
          for(const btn of e.prompts.children)btn.setAttribute('aria-pressed',String(btn.textContent===text));
          e.reply.hidden=false;e.reply.textContent=p.name+'：「'+promptAnswer(key,p,spot)+'」';
        });
        e.prompts.append(b);
      }
      if(answer?.person===person&&answer.place===spot){e.reply.hidden=false;e.reply.textContent=p.name+'：「'+promptAnswer(answer.key,p,spot)+'」';}
    }
    if(focus)e['person-title'].focus();
  }
  function showSales(){
    const {day,minute}=ticks(when), viewedDay=day-salesDayOffset;
    const available=visibleDay(viewedDay,salesDayOffset?1439:minute);
    const renderKey=[viewedDay,available.length,salesPage,catalogVersion].join(':');
    if(renderedSalesKey===renderKey)return;
    renderedSalesKey=renderKey;
    saleRecords=available.slice().reverse();
    if(salesPage*salesSize>=saleRecords.length)salesPage=Math.max(0,Math.ceil(saleRecords.length/salesSize)-1);
    for(const [button,active] of [['sales-today',!salesDayOffset],['sales-yesterday',!!salesDayOffset]])e[button].setAttribute('aria-pressed',String(active));
    const date=new Date(viewedDay*DAY),dayLabel=(date.getUTCMonth()+1)+' 月 '+date.getUTCDate()+' 日';
    const info=summarize(available);
    e['sales-source'].textContent=catalogSource;
    const overview=info.transactions===0?dayLabel+'暂无 NPC 玩家成交。':
      dayLabel+' · '+info.transactions+' 笔 NPC 玩家成交 · '+info.units+' 件 · '+money(info.turnover);
    if(e['sales-overview'].textContent!==overview)e['sales-overview'].textContent=overview;
    const list=document.createDocumentFragment();
    for(const row of saleRecords.slice(salesPage*salesSize,(salesPage+1)*salesSize)){
      const li=make('li',undefined,'neighbors-receipt');li.dataset.receipt=row.id;
      const title=make('strong'), time=make('time',hour(row.minute),'neighbors-receipt-time');
      time.dateTime=new Date(viewedDay*DAY-OFFSET+row.minute*60000).toISOString();
      title.append(time,document.createTextNode(row.name+' · '+row.uid));li.append(title,make('span',lineNames(row.lines),'neighbors-receipt-items'),make('span',money(row.total),'neighbors-receipt-total'));list.append(li);
    }
    e['sales-list'].replaceChildren(list);
    pageControls('sales',saleRecords.length,salesSize,salesPage);
  }
  function refresh(force=false) {
    const prior=person<0?null:lastPlace(person),oldMinute=lastMinute,nextTime=Date.now(),minute=Math.floor(nextTime/60000);
    if(!force&&minute===oldMinute)return;
    const newDay=ticks(when).day!==ticks(nextTime).day,before=cast.map((_,i)=>lastPlace(i)).join('|');
    lastMinute=minute;when=nextTime;formatClock();
    const moved=person>=0&&prior!==lastPlace(person);
    if(moved)answer=null;
    if(force||newDay||before!==cast.map((_,i)=>lastPlace(i)).join('|'))roster(renderFilters());
    if(force||newDay||moved)conversation();else renderPersonalActivity();
    showSales();
  }
  for(const key of keys){
    const btn=make('button',key==='all'?'全街区':places[key].short,'neighbors-filter');
    btn.type='button';const count=make('span','0','neighbors-count');count.setAttribute('aria-hidden','true');btn.append(count);
    btn.addEventListener('click',()=>{
      filter=key;page=0;answer=null;
      if(person>=0&&filter!=='all'&&lastPlace(person)!==filter)person=-1;
      refresh(true);
    });
    e.filters.append(btn);filterButtons.set(key,{btn,count});
  }
  e.search.addEventListener('input',()=>{query=e.search.value.trim().slice(0,60).toLowerCase();page=0;roster(renderFilters());});
  e['roster-prev'].addEventListener('click',()=>{page--;roster(renderFilters());});
  e['roster-next'].addEventListener('click',()=>{page++;roster(renderFilters());});
  for(const [key,value] of [['sales-today',0],['sales-yesterday',1]])e[key].addEventListener('click',()=>{salesDayOffset=value;salesPage=0;showSales();});
  e['sales-prev'].addEventListener('click',()=>{salesPage=Math.max(0,salesPage-1);showSales();});
  e['sales-next'].addEventListener('click',()=>{salesPage=Math.min(salesPage+1,Math.ceil((saleRecords?.length||0)/salesSize)-1);showSales();});
  if(person>=0&&filter==='all')page=Math.floor(person/rosterSize);
  e.app.hidden=false;
  refresh(true);
  const timer=window.setInterval(refresh,12000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  window.addEventListener('pageshow',event=>{if(event.persisted)refresh(true);});
  window.addEventListener('pagehide',event=>{if(!event.persisted)window.clearInterval(timer);});
  const publicShelf = async () => {
    if(typeof window.fetch!=='function')return;
    try{
      const response=await window.fetch('/api/store',{method:'GET',credentials:'omit',cache:'no-store',redirect:'error'});
      if(!response.ok)return;
      const live=catalogFrom(await response.json());
      if(!live.length)return;
      catalog=live;catalogVersion++;simulationCache.clear();
      catalogSource='以当前超市货架 '+live.length+' 种商品计算金额；历史小票也按当前货架标价显示。';
      renderPersonalActivity();showSales();
    }catch{
      // Offline demonstration uses the explicitly labeled local retail snapshot.
    }
  };
  publicShelf();
})();
