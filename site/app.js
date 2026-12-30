const records = [
  {
    "id": "02",
    "book": "某某",
    "topic": "校园与城市",
    "title": "附中东门外的明河：先辨年代，再找门位",
    "status": "河系相符，门位待证",
    "note": "内金川河西支确实经过南师附中，2021年又有校园暗涵揭盖工程。",
    "location": "TXT 10071–10077。",
    "sources": [
      [
        "南京市政府答复",
        "https://www.nanjing.gov.cn/xxgkn/jytabljggk/2023njytabl/shirddbjy/202312/t20231205_4115281.html"
      ],
      [
        "2021年治理报道",
        "https://www.zgjssw.gov.cn/shixianchuanzhen/nanjing/202112/t20211217_7351882.shtml"
      ]
    ],
    "limit": "今天看见的河道不能直接搬回小说年代；当年的东门位置和露天河段仍需分别确认。"
  },
  {
    "id": "10",
    "book": "放学等我",
    "topic": "交通与地貌",
    "title": "高铁二等座217元：泉州至宁波的同价记录",
    "status": "同向同价候选",
    "note": "2014年票价表中，泉州至宁波有四趟车二等座标价217元。",
    "location": "第76章，TXT 11069–11076；实体番外14475。",
    "sources": [
      [
        "2014票价表上",
        "https://www.mnw.cn/quanzhou/dongche/811050.html"
      ],
      [
        "下",
        "https://m.mnw.cn/quanzhou/dongche/811050-2.html"
      ],
      [
        "2018年7月泉州站名单",
        "https://www.mnw.cn/quanzhou/news/2034164.html"
      ],
      [
        "改往湖州",
        "https://news.zgyww.cn/system/2018/06/26/010134303.shtml"
      ]
    ],
    "limit": "仍需故事时期同向、同站、同席别的执行价。票根可以佐证，并非必要条件。"
  },
  {
    "id": "23",
    "book": "我喜欢你的信息素",
    "topic": "交通与地貌",
    "title": "断轨过山车：设备相似，位置却对不上",
    "status": "设施相符，园区位置待证",
    "note": "合肥和安顺的游乐园都有可比的倾转式设备。同期导览图与照片所示设施位置，和书中写的园区中央不同。",
    "location": "第40章，TXT 5633–5635。",
    "sources": [
      [
        "制造商访谈",
        "https://interpark.co.uk/uncategorised/tilting-coaster-golden-horse-jinma-co/"
      ],
      [
        "合肥同期导览图，第48页",
        "https://www.trips-n-pics.com/uploads/3/7/0/2/37020851/planningchine2016.pdf#page=48"
      ],
      [
        "安顺2018图",
        "https://pbs.twimg.com/media/DhLU0TOV4AAt75z.jpg"
      ]
    ],
    "limit": "设备类型有对应，不能因此确定整座园区的原型。"
  },
  {
    "id": "33",
    "book": "逃离玫瑰岛",
    "topic": "民俗与历史",
    "title": "老榕树下消灾：习俗有记载，庙址未定",
    "status": "民俗强对应，庙址待证",
    "note": "台湾文献馆记录了以金纸包头发和指甲、埋在老榕树下的习俗。",
    "location": "第33章，TXT 4924–4931、4980。",
    "sources": [
      [
        "台湾文献馆2010年《老树的故事》",
        "https://www.th.gov.tw/EpaperSend/113/63/"
      ],
      [
        "博鳌望流庙地方记述",
        "https://www.sohu.com/a/959132271_121123762"
      ]
    ],
    "limit": "这份材料能对照仪式，不能确认大榕树、庙宇与骑楼在同一处。"
  },
  {
    "id": "36",
    "book": "判官",
    "topic": "校园与城市",
    "title": "宁州将军山：南京有同名城郊山地",
    "status": "地名与区位候选",
    "note": "南京将军山位于城南绕城公路一带，和故事中的城边山头可作对照。",
    "location": "第1章，TXT 26–64。",
    "sources": [
      [
        "南京地价公告",
        "https://ghj.nanjing.gov.cn/njsgtzyj/201810/t20181021_506296.html"
      ],
      [
        "当天南京预报",
        "https://www.info.gov.hk/gia/wr/202004/04/P2020040400192.htm"
      ],
      [
        "历史天气表",
        "https://m.tianqi.com/lishi/nanjing/202004.html"
      ]
    ],
    "limit": "同名和区位相似尚不足以定位小说里的那座山。"
  },
  {
    "id": "47",
    "book": "全球高考",
    "topic": "民俗与历史",
    "title": "荷兰船队越冬：新地岛有木屋，小说写的是石洞",
    "status": "强历史对应",
    "note": "历史航记和遗址测绘都指向巴伦支第三次航程中的新地岛冰港。",
    "location": "第38–39章，TXT 5274–5280、5360–5383。",
    "sources": [
      [
        "荷兰共同遗产地图与航记",
        "https://www.atlasofmutualheritage.nl/page/10599/third-expedition-to-the-arctic-led-by-barentsz-and-heemskerck"
      ],
      [
        "荷俄遗址测绘",
        "https://journalhosting.ucalgary.ca/index.php/arctic/article/view/64301"
      ],
      [
        "博物馆资料",
        "https://svalbardmuseum.no/en/the-discovery-1596"
      ]
    ],
    "limit": "现实越冬地点的居所是木屋；小说中的石洞不能当成历史地貌记录。"
  }
];

if(Array.isArray(window.XileMoumouArchive))records.push(...window.XileMoumouArchive);
let archivePage=1;
const ARCHIVE_PAGE_SIZE=12;
const query=document.querySelector('#query'), topic=document.querySelector('#topic'), saved=document.querySelector('#saved'), cards=document.querySelector('#cards'), count=document.querySelector('#count'), detail=document.querySelector('#detail'), detailBody=document.querySelector('#detail-body');
const productQuery=document.querySelector('#product-query'), productGrid=document.querySelector('#product-grid'), productCount=document.querySelector('#product-count');
const products=[
 {id:'dog',name:'比鸡除的狗头冰箱贴',category:'狗头镇店',aisle:'狗头镇店',desc:'把滑稽狗头做成一枚虚拟冰箱贴，收进你的背包。',status:'虚拟收藏品',art:'dog',tags:'比鸡除的狗头表情贴 狗头 狗 吉祥物 滑稽 冰箱贴 磁贴'},
 {id:'notes',name:'纸上旅行笔记本',category:'纸上小物',aisle:'纸上小物',desc:'给下一次阅读和散步留几页空白。',status:'虚拟收藏品',art:'book',tags:'笔记本 文具 阅读 纸本'},
 {id:'postcard',name:'城市漫游明信片',category:'纸上小物',aisle:'纸上小物',desc:'收藏一张故事里的城市风景。',status:'虚拟收藏品',art:'postcard',tags:'明信片 城市 纸品'},
 {id:'bookmark',name:'线索收藏书签',category:'纸上小物',aisle:'纸上小物',desc:'夹住那句让你想回头查一查的话。',status:'虚拟收藏品',art:'bookmark',tags:'书签 阅读 文具'},
 {id:'tea',name:'绿意补给茶',category:'喝点好的',aisle:'喝点好的',desc:'给漫长的阅读时间留一杯清爽。',status:'饮品',art:'can',tags:'茶 饮品 绿茶'},
 {id:'soda',name:'柑橘气泡饮',category:'喝点好的',aisle:'喝点好的',desc:'气泡一响，像故事刚刚翻页。',status:'饮品',art:'soda',tags:'汽水 饮料 柑橘'},
 {id:'snack',name:'散步脆脆小食',category:'吃点好的',aisle:'吃点好的',desc:'适合边看地图边打开的一份小零食。',status:'零食',art:'snack',tags:'零食 薯片 小吃'},
 {id:'noodles',name:'夜读热汤面',category:'速食主食',aisle:'米面粮油',desc:'晚一点的灵感，也值得一碗热气。',status:'即食面',art:'cup',tags:'泡面 速食 夜读'},
 {id:'pair-bookmark',name:'并肩同行书签',category:'原耽书架',aisle:'原耽书架',desc:'把两个人共同走过的那一页，轻轻夹住。',status:'虚拟收藏品',art:'paired',tags:'原耽 耽美 BL GL 双人 书签 阅读'},
 {id:'letter-card',name:'晚风来信收藏卡',category:'原耽书架',aisle:'原耽书架',desc:'收藏一封写给故事同伴的虚拟来信。',status:'虚拟收藏品',art:'letter',tags:'原耽 耽美 BL GL 来信 卡片 故事'},
 {id:'chapter-cover',name:'同频章节纪念封',category:'原耽书架',aisle:'原耽书架',desc:'为最喜欢的相遇与并肩，留一张纪念封面。',status:'虚拟收藏品',art:'chapter',tags:'原耽 耽美 BL GL 章节 纪念 封面'}
];
const marketNew=Array.isArray(window.XileSupermarket)?window.XileSupermarket:[];
const rangeProps=Array.isArray(window.XileRangeProps)?window.XileRangeProps:[];
const marketNewIds=new Set([...marketNew,...rangeProps].map(p=>p.id));
products.push(...marketNew,...rangeProps);
const rangeShop=document.body.classList.contains('page-props');
const shopScreen=document.body.classList.contains('page-shop'),cartScreen=document.body.classList.contains('page-cart');
const shipQuery=new URLSearchParams(location.search),branchToken=shipQuery.get('zone');
let branch='residential';try{branch=branchToken==='arena'?'arena':branchToken==='residential'||shopScreen||rangeShop?'residential':sessionStorage.getItem('xile-last-market')==='arena'?'arena':'residential';if(shopScreen||rangeShop||branchToken)sessionStorage.setItem('xile-last-market',branch);}catch{}
const inStoreFlow=branch==='arena'&&shipQuery.get('mode')==='in-store';
let storeVisit='',arenaCheckout=false,arenaAccessMessage='对练区分店只对本区居民开放线上下单。其他玩家可步行进店购买。';
if(inStoreFlow)try{storeVisit=sessionStorage.getItem('xile-arena-store-visit')||'';}catch{}
const arenaQs=inStoreFlow?'&mode=in-store':'';
const storePath='/api/store?section=all'+(branch==='arena'?'&zone=arena':'');
const shopCopy=document.querySelector('#shop .section-heading div > p:not(.eyebrow)');
if(shopScreen&&branch==='arena'){
 document.querySelector('#shop h2').textContent='喜乐超市 · 对练区分店';
 if(shopCopy)shopCopy.textContent='本分店在对练区。商品按区内价出售。对练区居民可在线下单，其他玩家请从第一人称街区步行进店。';
}
const checkoutBranch=document.querySelector('#cart-branch');
if(checkoutBranch)checkoutBranch.textContent=branch==='arena'?'结账门店：对练区分店 · '+(inStoreFlow?'到店购买':'线上购买'):'结账门店：生活区总店';
for(const a of document.querySelectorAll('.xile-nav a[href="/cart"],#cart-trigger')){
 if(branch==='arena')a.href='/cart?zone=arena'+arenaQs;
}
const checkoutBranchToggle=document.querySelector('#cart-branch-toggle');
if(checkoutBranchToggle){
 checkoutBranchToggle.textContent=branch==='arena'?'切换到生活区总店价格':'切换到对练区分店价格';
 checkoutBranchToggle.href=branch==='arena'?'/cart?zone=residential':'/cart?zone=arena';
 checkoutBranchToggle.addEventListener('click',e=>{if(checkoutPending)e.preventDefault();});
}


const aisleProducts=products.filter(p=>rangeShop?p.section==='range':p.section!=='range');
let shopPage=1;
const SHOP_PAGE_SIZE=12;
const stories=[
 {n:'01',tag:'阅读练习',title:'一处地名，能告诉我们多少？',intro:'从方向词和空间关系开始，把故事里的地点拆成能核对的小线索。',body:`读到“城南”“东门”“河边”时，先不要急着给它贴上真实地名。把方向、相邻地点、人物走过的路线和故事发生的年代分开记下来。

一条线索能缩小搜索范围，却不一定能单独确定地点。把三四条相互独立的线索放在一起，才更容易看出它们是否指向同一片区域。`},
 {n:'02',tag:'资料小课',title:'旧地图应该怎么看？',intro:'地图上的道路、校门和水系都会变，年份是读图时最先要记下的线索。',body:`先核对地图的出版或测绘时间，再观察图例、比例尺和地图覆盖范围。同一个地方的道路名称可能改过，河道也可能被覆盖或改线。

如果小说写的是多年前的校园，就要找相近年代的校区图或城市地图。今天的街景可以帮助认路，无法独自证明过去的布局。`},
 {n:'03',tag:'证据练习',title:'一张票价能证明出发地吗？',intro:'票价可以成为线索，时刻、车次、年份和票种也要一并核对。',body:`发现相同金额后，继续核对它对应的线路、日期、席别和购票规则。不同车次可能同价，同一条线路也可能随时间调整价格。

把候选解释和还缺的资料写在一起，比只保留一个“相同数字”更诚实，也更方便下次复查。`},
 {n:'04',tag:'档案习惯',title:'给每个结论留一道回去的路',intro:'资料标题、发布机构、原文位置和待解问题，都是档案的一部分。',body:`记录资料时写下它的标题、发布者、时间、链接和访问日期。引用原文时保留准确位置，并把“资料写了什么”与“我们据此怎么判断”分开。

如果找到反向材料，也把它留下来。结论有边界，读者才知道下一步可以从哪里继续。`}
];
const el=(tag,value,cls)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n;};
const CART_MAX_TYPES=20,CART_MAX_PER_ITEM=20; // Keep these limits aligned with the checkout contract.
const storage={wish:'xile-shop-wishlist-v2',bookmarks:'xile-research-bookmarks',notes:'xile-shop-notes',cart:'xile-shop-cart-v1',cartRequest:'xile-shop-cart-request-v1'};
let checkoutPending=null;
// An unconfirmed original request may only be retried by its opening account on this page.
let checkoutUnresolved=null;
let wishes=[],bookmarks=new Set(),category='全部',storeCatalog=new Map(),cart=[],account=null,accountState='connecting',walletLedger=[],purchaseOrders=[],inventoryItems=[],historyError='',cartRequestId=crypto.randomUUID(),cartMessage='';
// Observe the item list and its idempotency key together. Never write just to mirror another tab.
let cartRevision='';
syncSharedCart('init');
try{const v=JSON.parse(localStorage.getItem(storage.wish)||'[]');if(Array.isArray(v))wishes=[...new Set(v.map(x=>products.find(p=>p.id===x||p.name===x)?.id).filter(Boolean))];}catch{}
try{const v=JSON.parse(localStorage.getItem(storage.bookmarks)||'[]');if(Array.isArray(v))bookmarks=new Set(v);}catch{}
addEventListener('storage',event=>{
 if(event.key===null||event.key===storage.cart||event.key===storage.cartRequest)syncSharedCart();
});
addEventListener('pageshow',()=>syncSharedCart());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncSharedCart();});
function persistWishes(){try{localStorage.setItem(storage.wish,JSON.stringify(wishes));}catch{} renderWishes();renderProducts();}
function persistCart(){try{localStorage.setItem(storage.cart,JSON.stringify(cart));}catch{}saveCartRequest();renderCart();window.dispatchEvent(new Event('xile:cart-updated'));}
async function api(path,options={}){const headers={...(options.body?{'content-type':'application/json'}:{}),...(options.headers||{})};let response;try{response=await fetch(path,{credentials:'same-origin',cache:'no-store',...options,headers});}catch{throw Object.assign(new Error('无法连接账户服务，请检查网络后重试。'),{status:0});}let data={};try{data=await response.json();}catch{}if(!response.ok)throw Object.assign(new Error(data.error||'请求没有完成，请稍后重试。'),{status:response.status,data});return data;}
function renderWishes(){const list=document.querySelector('#wishlist');list.replaceChildren();document.querySelector('#wish-count').textContent=String(wishes.length);document.querySelector('#wishlist-total').textContent=wishes.length+' 件';if(!wishes.length){list.append(el('li','心愿清单还是空的，去货架上挑一件吧。','empty-wish'));return;}wishes.forEach(id=>{const p=products.find(x=>x.id===id);if(!p)return;const li=el('li');li.append(el('span',p.name));const rm=el('button','移除','remove-wish');rm.type='button';rm.setAttribute('aria-label','移除'+p.name);rm.onclick=()=>{wishes=wishes.filter(x=>x!==id);persistWishes();};li.append(rm);list.append(li);});}
function download(name,text){const a=el('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
function saveCartRequest(){
 try{
  localStorage.setItem(storage.cartRequest,cartRequestId);
  cartRevision=JSON.stringify([localStorage.getItem(storage.cart),cartRequestId]);
 }catch{}
}
function addToCart(id){
 if(cartCannotAdd(id)||syncSharedCart())return false;
 const line=cart.find(x=>x.id===id);
 if(line)line.quantity+=1;else cart.push({id,quantity:1});
 cartRequestId=crypto.randomUUID();cartMessage='已放进购物车。';persistCart();
 return true;
}
function syncSharedCart(mode='normal'){
 if(checkoutPending&&mode==='normal')return false;
 let raw,requestId,revision,rows;
 try{
  raw=localStorage.getItem(storage.cart);
  requestId=localStorage.getItem(storage.cartRequest);
  revision=JSON.stringify([raw,requestId]);
  if(revision===cartRevision)return false;
  rows=JSON.parse(raw||'[]');
 }catch{return false;}
 if(!Array.isArray(rows))return false;
 cart=rows.filter(x=>products.some(p=>p.id===x?.id)&&Number.isInteger(x.quantity)&&x.quantity>0&&x.quantity<=CART_MAX_PER_ITEM);
 cartRequestId=requestId||crypto.randomUUID();
 cartRevision=revision;
 if(mode==='normal'){
  cartMessage='购物车已在其他页面更新，请核对商品和金额。';
  renderCart();
 }
 return true;
}
const cartCannotCheckout=()=>!cart.length||cart.length>CART_MAX_TYPES||cart.some(x=>!storeCatalog.has(x.id))||(branch==='arena'&&!arenaCheckout);
function cartAddLimit(id){
 const quantity=cart.find(x=>x.id===id)?.quantity||0;
 if(quantity>=CART_MAX_PER_ITEM)return '已达 '+CART_MAX_PER_ITEM+' 件上限';
 if(!quantity&&cart.length>=CART_MAX_TYPES)return '购物车已满 '+CART_MAX_TYPES+' 种';
 return '';
}
const cartCannotAdd=id=>!!checkoutPending||!storeCatalog.has(id)||(branch==='arena'&&!arenaCheckout)||!!cartAddLimit(id);
function syncCartAdd(button){
 const id=button.dataset.cartAdd;
 const unavailable=branch==='arena'&&!arenaCheckout?'仅限到店或本区居民':!storeCatalog.has(id)?'暂不可购买':'';
 const limit=unavailable?'':cartAddLimit(id);
 button.disabled=cartCannotAdd(id);
 button.textContent=unavailable||limit||'加入购物车';
 button.toggleAttribute('data-cart-limit',!!limit);
}
const checkoutLabel={wallet:'正在核对钱包余额…',debit:'正在核对银行卡余额…',credit:'正在核对信用额度…'};
function renderCart(){
 const box=document.querySelector('#cart-lines'),totalEl=document.querySelector('#cart-total'),status=document.querySelector('#cart-status'),checkout=document.querySelector('#checkout-button');
 if(!box)return;
 const locked=!!checkoutPending;
 box.replaceChildren();
 const count=cart.reduce((sum,line)=>sum+line.quantity,0);
 document.querySelector('#cart-count').textContent=String(count);
 let total=0;
 for(const line of cart){
  const product=products.find(p=>p.id===line.id),item=storeCatalog.get(line.id);
  if(!product)continue;
  const row=el('article',undefined,'cart-line'),copy=el('div',undefined,'cart-line-copy');
  copy.append(el('strong',product.name),el('span',item?item.price+' 联邦币 / 件':'正在获取价格'));
  const subtotal=item?item.price*line.quantity:0;total+=subtotal;
  const qty=el('div',undefined,'cart-quantity'),minus=el('button','−','qty-button'),plus=el('button','+','qty-button'),remove=el('button','移除','remove-cart-line');
  minus.setAttribute('aria-label','减少'+product.name);
  plus.setAttribute('aria-label','增加'+product.name);
  for(const button of [minus,plus,remove]){button.type='button';button.disabled=locked;}
  plus.disabled=locked||line.quantity>=CART_MAX_PER_ITEM;
  if(line.quantity>=CART_MAX_PER_ITEM)plus.title='每种商品最多 '+CART_MAX_PER_ITEM+' 件';
  minus.onclick=()=>{
   if(checkoutPending||syncSharedCart())return;
   line.quantity-=1;if(line.quantity<=0)cart=cart.filter(x=>x.id!==line.id);
   cartRequestId=crypto.randomUUID();cartMessage='购物车已更新。';persistCart();
  };
  plus.onclick=()=>{
   if(checkoutPending||syncSharedCart())return;
   if(line.quantity>=CART_MAX_PER_ITEM)return;
   line.quantity+=1;cartRequestId=crypto.randomUUID();cartMessage='购物车已更新。';
   persistCart();
  };
  remove.onclick=()=>{
   if(checkoutPending||syncSharedCart())return;
   cart=cart.filter(x=>x.id!==line.id);cartRequestId=crypto.randomUUID();cartMessage='商品已移除。';persistCart();
  };
  qty.append(minus,el('span',String(line.quantity)),plus,remove);
  row.append(copy,el('strong',item?subtotal+' 联邦币':'—','cart-subtotal'),qty);box.append(row);
 }
 if(!cart.length)box.append(el('p','购物车还是空的，去货架挑点东西吧。','empty-cart'));
 totalEl.textContent=total+' 联邦币';
 checkout.disabled=locked||cartCannotCheckout();
 checkout.setAttribute('aria-busy',String(locked));
 checkout.textContent=locked?checkoutLabel[checkoutPending.payment]:account?'使用联邦币结账':'注册 / 登录后结账';
 const payControl=document.querySelector('#pay-method');
 if(payControl)payControl.disabled=locked;
 if(checkoutBranchToggle)checkoutBranchToggle.setAttribute('aria-disabled',String(locked));
 for(const buy of document.querySelectorAll('[data-cart-add]'))syncCartAdd(buy);
 if(locked){status.textContent='正在确认这笔订单，请稍等。确认前不会修改购物车。';}
 else if(cart.length>CART_MAX_TYPES){status.textContent='目前有 '+cart.length+' 种商品。每单最多 '+CART_MAX_TYPES+' 种，请先移除 '+(cart.length-CART_MAX_TYPES)+' 种后结账。';}
 else if(cartMessage){status.textContent=cartMessage;}
 else if(branch==='arena'&&!arenaCheckout){status.textContent=arenaAccessMessage;}
 else if(account){status.textContent='当前余额 '+account.balance+' 联邦币。结账时由服务器重新核算价格和余额。';}
 else if(accountState==='unavailable'){status.textContent='账户服务尚未启用，暂时不能结账。';}
 else{status.textContent='登录后即可用虚拟联邦币结账。';}
}
function renderWallet(){const headerBalance=document.querySelector('#header-balance'),walletTrigger=document.querySelector('#wallet-trigger'),state=document.querySelector('#wallet-state'),balance=document.querySelector('#page-balance'),owner=document.querySelector('#wallet-owner'),logout=document.querySelector('#logout-button');document.querySelectorAll('.account-trigger').forEach(button=>{button.textContent=account?'账户 · '+account.username:'注册 / 登录';});walletTrigger.hidden=!account;if(account){headerBalance.textContent=String(account.balance);balance.textContent=String(account.balance);state.textContent='账户已连接 · 余额由服务器保管';owner.textContent='玩家：'+account.username+' · 联邦币仅用于站内虚拟购物';logout.hidden=false;}else{balance.textContent=accountState==='unavailable'?'暂不可用':'—';state.textContent=accountState==='unavailable'?'账户服务器还未接通':'注册或登录后启用你的钱包';owner.textContent=accountState==='unavailable'?'服务器钱包准备中，当前无法创建账户。':'新玩家注册后获赠 100 联邦币。余额不会由浏览器修改。';logout.hidden=true;}const ledger=document.querySelector('#wallet-ledger');ledger.replaceChildren();if(!account||!walletLedger.length){ledger.append(el('li',account?'暂时没有钱包记录':'登录后查看钱包记录','ledger-empty'));}else walletLedger.forEach(entry=>{const li=el('li',undefined,'ledger-entry');li.append(el('span',entry.description),el('strong',(entry.amount>0?'+':'')+entry.amount+' 联邦币'),el('small',new Date(entry.created_at).toLocaleDateString('zh-CN')));ledger.append(li);});const history=document.querySelector('#order-history'),inventory=document.querySelector('#inventory-items');if(history){history.replaceChildren();if(!account||!purchaseOrders.length)history.append(el('li',account?'还没有购买记录':'登录后查看订单','ledger-empty'));else purchaseOrders.forEach(order=>{const li=el('li',undefined,'order-entry');li.append(el('span',order.items.map(item=>item.name+' ×'+item.quantity).join('、')),el('strong','−'+order.total+' 联邦币'),el('small',new Date(order.createdAt).toLocaleDateString('zh-CN')));history.append(li);});}if(inventory)renderInventory(inventory);if(!account)renderAccountGuest();renderCart();}
const goodsAssetVersion='city-goods-20261213-v21';
const productArtworkUrl=product=>{
 const id=product?.id||'unknown';
 return '/item-art/'+(/^[a-z][a-z0-9-]+$/.test(id)?id:'unknown')+'.svg?v='+goodsAssetVersion;
};
const artwork=(item,product)=>{
 const img=el('img');
 img.src=productArtworkUrl(product);
 img.alt=item.name+'插画';img.decoding='async';
 img.addEventListener('error',()=>{img.src='/item-art/unknown.svg?v='+goodsAssetVersion;},{once:true});
 return img;
};
let activeTurntable=null;
function openInventory(item,mode){
  const dialog=document.querySelector('#inspect-dialog'), content=document.querySelector('#inspect-body');
  const p=products.find(x=>x.id===item.id);
  const img=artwork(item,p), frame=el('div',undefined,'inspect-art');frame.append(img);
  const stage=el('div',undefined,'turntable-stage'), controls=el('div',undefined,'turntable-controls');
  const title=el('h2',item.name,'story-title');title.id='inspect-title';
  const toolbar=el('div',undefined,'inspect-actions');
  const picture=el('button','查看大图','button button-outline'), details=el('button','立体检视','button button-outline'), zoom=el('button','放大','button button-outline');
  [picture,details,zoom].forEach(x=>x.type='button');
  const info=el('div',undefined,'inspect-meta'),dl=el('dl');
  for(const [k,v] of [['商品编号',item.id],[item.preview?'展示状态':'持有数量',item.preview?'货架预览，尚未入库':String(item.quantity)+' 件'],['类别',p?.category||'历史商品'],['类型',p?.status||'站内虚拟物品']])dl.append(el('dt',k),el('dd',v));
  info.append(el('p',p?.desc||'记录来自你的历史订单。'),dl);
  const buttons=[
    ['向左转',()=>activeTurntable?.step(-.36,0)],['向右转',()=>activeTurntable?.step(.36,0)],
    ['拉近',()=>activeTurntable?.zoom(1.18)],['拉远',()=>activeTurntable?.zoom(.85)],
    ['复位',()=>activeTurntable?.reset()]
  ];
  for(const [label,act] of buttons){const b=el('button',label,'button button-outline');b.type='button';b.onclick=act;controls.append(b);}
  const spin=el('button','自动旋转','button button-outline');spin.type='button';spin.setAttribute('aria-pressed','false');
  spin.onclick=()=>{const on=spin.getAttribute('aria-pressed')!=='true';spin.setAttribute('aria-pressed',String(on));spin.textContent=on?'停止旋转':'自动旋转';activeTurntable?.spin(on);};controls.append(spin);
  const instruction=el('p','按住拖动旋转 · 滚轮或按钮缩放 · 方向键也可旋转','turntable-hint');
  function setView(view){
    activeTurntable?.destroy();activeTurntable=null;stage.replaceChildren();
    const preview=view==='photo';picture.setAttribute('aria-pressed',String(preview));details.setAttribute('aria-pressed',String(!preview));
    info.hidden=preview;stage.hidden=controls.hidden=instruction.hidden=preview;zoom.hidden=!preview;frame.hidden=!preview;
    frame.classList.toggle('inspect-photo',preview);frame.classList.remove('is-zoomed');zoom.textContent='放大';zoom.setAttribute('aria-pressed','false');
    spin.textContent='自动旋转';spin.setAttribute('aria-pressed','false');
    if(!preview){activeTurntable=(p&&marketNewIds.has(p.id)?window.XileMarketInspect?.mount(stage,p,img.src):window.XileTurntable?.mount(stage,p?.id||'unknown'))||null;if(!activeTurntable){stage.hidden=controls.hidden=instruction.hidden=true;frame.hidden=false;}}
  }
  picture.onclick=()=>setView('photo');details.onclick=()=>setView('detail');
  zoom.onclick=()=>{const on=frame.classList.toggle('is-zoomed');zoom.setAttribute('aria-pressed',String(on));zoom.textContent=on?'恢复大小':'放大';// Start the zoom on the product instead of the illustration's top-left margin.
    const centered=on&&['red-fuji-apples','unsweetened-oolong'].includes(item.id);
    frame.scrollTop=centered?Math.max(0,(frame.scrollHeight-frame.clientHeight)/2):0;
    frame.scrollLeft=centered?Math.max(0,(frame.scrollWidth-frame.clientWidth)/2):0;};
  toolbar.append(picture,details,zoom);
  content.replaceChildren(el('p','ITEM VIEW · 物品检视','eyebrow'),title,toolbar,frame,stage,instruction,controls,info);
  if(marketNewIds.has(item.id))details.textContent='立体检视';
  if(!dialog.open)dialog.showModal();setView(mode);
}
document.querySelector('#inspect-dialog').addEventListener('close',()=>{activeTurntable?.destroy();activeTurntable=null;});
function renderInventory(list){
  list.replaceChildren();
  if(historyError&&account){const li=el('li',undefined,'ledger-empty'), again=el('button','重试读取背包','button button-outline');again.type='button';again.onclick=()=>loadWalletHistory();li.append(el('p',historyError),again);list.append(li);return;}
  if(!account||!inventoryItems.length){list.append(el('li',account?'背包还是空的，买下的虚拟物品会出现在这里。':'登录后查看虚拟背包。','ledger-empty'));return;}
  for(const item of inventoryItems){
    const p=products.find(x=>x.id===item.id), li=el('li',undefined,'inventory-card'), photo=el('button',undefined,'inventory-thumb'), inspect=el('button','检视物品','button button-outline');
    photo.type=inspect.type='button';photo.setAttribute('aria-label','查看'+item.name+'的大图');photo.append(artwork(item,p));photo.onclick=()=>openInventory(item,'photo');
    inspect.setAttribute('aria-label','检视物品：'+item.name);inspect.onclick=()=>openInventory(item,'detail');
    li.append(photo,el('strong',item.name),el('span','持有 '+item.quantity+' 件','inventory-count'),inspect);list.append(li);
  }
}
let mailboxData=null, mailboxFolder='inbox';
let privateReadEpoch=0,privateSessionFlight=null;
function privateReadScope(){return account?.id?{id:account.id,epoch:privateReadEpoch}:null;}
function currentPrivateRead(scope){return !!scope&&account?.id===scope.id&&privateReadEpoch===scope.epoch;}
function replacePrivateAccount(user,state){
 ++privateReadEpoch;
 account=null;accountState='connecting';walletLedger=[];purchaseOrders=[];inventoryItems=[];historyError='';mailboxData=null;arenaCheckout=false;
 renderWallet();
 account=user;accountState=state;renderWallet();
}
async function readPrivateAccount(path,scope){
 if(!currentPrivateRead(scope))return null;
 try{
  const result=await api(path,{headers:{'X-Xile-Expected-Account':scope.id}});
  if(!currentPrivateRead(scope))return null;
  const responseId=path==='/api/orders'?result?.user?.id:result?.accountId;
  if(responseId!==scope.id){replacePrivateAccount(null,'guest');return null;}
  return result;
 }catch(error){
  if(!currentPrivateRead(scope))return null;
  if(error.status===401||error.data?.accountChanged){replacePrivateAccount(null,'guest');return null;}
  throw error;
 }
}
function paintMailbox(data,phase='ready'){
  const panel=document.querySelector('#mailbox-page');if(!panel)return;
  const select=(id)=>panel.querySelector('#'+id);
  const list=select('mailbox-list'),detail=select('mailbox-detail'),status=select('mailbox-status');
  const receipt=select('mailbox-receipt');
  const owner=select('mailbox-account'),sign=select('mailbox-signin'),retry=select('mailbox-retry');
  const inbound=select('mailbox-in-button'),outbound=select('mailbox-sent-button');
  list.replaceChildren();detail.replaceChildren();sign.hidden=phase!=='guest'&&phase!=='expired';retry.hidden=phase!=='error';outbound.hidden=!data;
  if(outbound.hidden)mailboxFolder='inbox';
  inbound.setAttribute('aria-pressed',String(mailboxFolder==='inbox'));outbound.setAttribute('aria-pressed',String(mailboxFolder==='sent'));
  owner.textContent=data?.publicUid?'昵称：'+account?.username+' · UID：'+data.publicUid:account?'昵称：'+account.username:'';
  if(phase!=='ready'){
   status.textContent={guest:'登录你原有的账户后，即可查看信件。',expired:'登录已失效，请重新登录。',error:'信箱暂时无法读取。',loading:'正在读取信箱…'}[phase]||'';
   return;
  }
  const incoming=mailboxFolder==='inbox',letters=data[mailboxFolder]||[];
  status.textContent=letters.length?(letters.length===100?'显示最近 100 封信。':'共 '+letters.length+' 封信。'):(incoming?'收件箱还是空的。':'还没有发过站内信。');
  function read(m,button){
   list.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');button.setAttribute('aria-pressed','true');
   detail.replaceChildren(el('p',incoming?'发件人：'+m.sender:'收件人：'+m.recipient,'eyebrow'),el('h2',m.subject),el('time',new Date(m.created_at).toLocaleString('zh-CN')),el('p',m.body,'mailbox-body'));
   const del=el('button','删除我这一份','button button-outline mail-delete');del.type='button';
   del.onclick=async()=>{
     if(!window.confirm('从你的'+(incoming?'收件箱':'已发送')+'中删除这封信？对方的副本不会消失。'))return;
     const side=incoming?'inbox':'sent',identity=account?.id;
     del.disabled=true;
     try{
       await api('/api/account-tools',{method:'POST',body:JSON.stringify({action:'delete-mail',id:m.id,side})});
       if(!identity||account?.id!==identity||!mailboxData)return;
       mailboxData={...mailboxData,[side]:(mailboxData[side]||[]).filter(x=>x.id!==m.id)};
       paintMailbox(mailboxData);
       receipt.replaceChildren(el('span','已从你的信箱删除。'));
       const undo=el('button','撤销删除','button button-outline');undo.type='button';
       undo.onclick=async()=>{
         undo.disabled=true;
         try{
           await api('/api/account-tools',{method:'POST',body:JSON.stringify({action:'restore-deleted-mail',id:m.id,side})});
           if(account?.id!==identity||!mailboxData)return;
           const flow=[...(mailboxData[side]||[]).filter(x=>x.id!==m.id),m].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
           mailboxData={...mailboxData,[side]:flow};paintMailbox(mailboxData);
           receipt.replaceChildren(el('span','已恢复到你的信箱。'));
         }catch(error){receipt.prepend(el('p',error.message));undo.disabled=false;}
       };
       receipt.append(undo);
     }catch(error){if(account?.id===identity)receipt.replaceChildren(el('span',error.message));del.disabled=false;}
   };
   if(m.id)detail.append(del);
  }
  for(const m of letters){
   const li=el('li'),b=el('button',undefined,'mailbox-choice');b.type='button';b.setAttribute('aria-pressed','false');
   b.append(el('strong',m.subject),el('span',(incoming?m.sender:m.recipient)+' · '+new Date(m.created_at).toLocaleDateString('zh-CN')));
   b.onclick=()=>read(m,b);li.append(b);list.append(li);
  }
  if(letters.length)detail.append(el('p','点一封信阅读正文。','account-help'));
}
document.querySelector('#mailbox-signin').onclick=()=>showAccount('login');
document.querySelector('#mailbox-retry').onclick=()=>loadAccountTools();
for(const [id,folder] of [['mailbox-in-button','inbox'],['mailbox-sent-button','sent']])document.querySelector('#'+id).onclick=()=>{mailboxFolder=folder;if(mailboxData)paintMailbox(mailboxData);};
function recipientPicker(role,scope){
 const root=el('fieldset',undefined,'recipient-picker');root.append(el('legend','选择收件人'));
 const control=el('div',undefined,'recipient-controls'), search=el('input'),find=el('button','搜索','button button-outline');
 search.type='search';search.placeholder='输入昵称或数字 UID';search.setAttribute('aria-label','搜索收件人昵称或数字 UID');
 find.type='button';find.onclick=()=>load(true);control.append(search,find);root.append(control);
 const status=el('p','正在加载收件人…','account-help');status.setAttribute('role','status');
 const people=el('div',undefined,'recipient-list'), next=el('button','加载更多用户','button button-outline');next.type='button';next.hidden=true;
 const all=el('button','选择所有注册用户','button button-outline');all.type='button';all.hidden=role!=='owner';
 const selected=el('p','尚未选择收件人。','recipient-selected');selected.setAttribute('role','status');
 root.append(status,people,next,all,selected);
 let key=0, cursor='', choice=null, total=0;
 function choose(value){choice=value;selected.textContent=value?.all?'已选：所有 '+value.count+' 位注册用户':value?'已选：'+value.nickname+'（UID '+value.uid+'）':'尚未选择收件人。';}
 async function load(reset){
  if(!currentPrivateRead(scope))return;
  if(reset){cursor='';people.replaceChildren();}
  const seq=++key;next.hidden=true;status.textContent='正在加载收件人…';
  const qs=new URLSearchParams({view:'recipients',q:search.value.trim(),after:cursor});
  try{
   const result=await readPrivateAccount('/api/account-tools?'+qs,scope);
   if(!result||!currentPrivateRead(scope)||seq!==key||!root.isConnected)return;
   cursor=result.next||'';total=Number.isSafeInteger(result.recipientTotal)?result.recipientTotal:0;
   status.textContent=result.users?.length?'选择下方的昵称。':'没有找到符合条件的账号。';
   for(const u of result.users||[]){
    const b=el('button',undefined,'recipient-person');b.type='button';b.append(el('strong',u.username),el('small','UID '+u.uid));
    b.onclick=()=>{people.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');all.setAttribute('aria-pressed','false');b.setAttribute('aria-pressed','true');choose({uid:u.uid,nickname:u.username});};
    people.append(b);
   }
   next.hidden=!cursor;all.hidden=role!=='owner'||!result.canSendAll;all.disabled=total<1;
   if(!all.hidden)all.textContent='选择所有注册用户（'+total+' 位）';
  }catch{if(seq===key)status.textContent='无法读取用户列表，可再点「搜索」。';}
 }
 next.onclick=()=>load(false);search.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();load(true);}});
 all.onclick=()=>{people.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');all.setAttribute('aria-pressed','true');choose({all:true,count:total});};
 return {root,load:()=>load(true),choice:()=>choice,clear(){all.setAttribute('aria-pressed','false');people.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');choose(null);}};
}
function renderAccountGuest(){
  mailboxData=null;document.querySelector('#mailbox-receipt').replaceChildren();paintMailbox(null,accountState==='connecting'?'loading':accountState==='offline'||accountState==='unavailable'?'error':'guest');
  document.querySelector('#account-tools').replaceChildren();document.querySelector('#mailbox-compose').replaceChildren();
  document.querySelector('#account-inbox').replaceChildren();
  document.querySelector('#account-role').hidden=true;
  document.querySelector('#mail-count').hidden=true;
  document.querySelector('#mail-login').hidden=false;
  document.querySelector('#mail-refresh').hidden=true;
  document.querySelector('#mail-state').textContent=accountState==='connecting'?'正在检查登录状态…':accountState==='offline'||accountState==='unavailable'?'暂时无法连接账户服务；连接恢复后可查看站内信。':'请使用你原有的账户登录查看站内信。';
  document.querySelector('#manage-state').textContent='使用原有账户登录后，可在这里查看当前账号权限。';
}
document.querySelector('#mail-login').onclick=()=>showAccount('login');
document.querySelector('#mail-refresh').onclick=()=>loadAccountTools();
async function loadWalletHistory(){
  if(!account)return;
  const scope=privateReadScope();const tools=loadAccountTools();
  walletLedger=[];purchaseOrders=[];inventoryItems=[];historyError='';renderWallet();
  try {
    const result=await readPrivateAccount('/api/orders',scope);
    if(!result||!currentPrivateRead(scope))return;
    walletLedger=result.ledger||[];
    purchaseOrders=result.orders||[];
    inventoryItems=result.inventory||[];
    historyError='';
    if(result.user)account=result.user;
  } catch(error){if(!currentPrivateRead(scope))return;historyError='背包暂时读取失败，请重试。';}
  renderWallet();await tools;
}
async function loadAccountTools(){
  if(!account)return;
  const scope=privateReadScope(),uid=scope.id, panel=document.querySelector('#account-tools'), mailState=document.querySelector('#mail-state');
  const adminState=document.querySelector('#manage-state'), inboxPanel=document.querySelector('#account-inbox');
  const retry=document.querySelector('#mail-refresh'),chip=document.querySelector('#account-role'), count=document.querySelector('#mail-count');
  document.querySelector('#mail-login').hidden=true;retry.hidden=true;chip.hidden=count.hidden=true;
  panel.replaceChildren();inboxPanel.replaceChildren();document.querySelector('#mailbox-compose').replaceChildren();mailboxData=null;
  paintMailbox(null,'loading');mailState.textContent='正在加载站内信…';adminState.textContent='当前账号：'+account.username+'。正在核对权限…';
  try {
    const result=await readPrivateAccount('/api/account-tools',scope);
    if(!result||!currentPrivateRead(scope))return;
    const {role,inbox,publicUid}=result;
    if(!['owner','admin','member'].includes(role)||!Array.isArray(inbox))throw new Error('账户服务返回了无法识别的结果。');
    mailboxData={...result,sent:result.sent||[]};paintMailbox(mailboxData);
    count.textContent=String(inbox.length);count.hidden=!inbox.length;
    mailState.textContent=inbox.length?'收到 '+inbox.length+' 封站内信。':'暂无站内信。';
    for(const message of inbox.slice(0,3)){
      const letter=el('details',undefined,'mail-letter'), body=el('p',message.body);
      letter.append(el('summary',message.subject+' · '+message.sender),el('small',new Date(message.created_at).toLocaleString('zh-CN')),body);
      inboxPanel.append(letter);
    }
    const label={member:'普通成员',owner:'最高管理员',admin:'管理员'}[role];
    chip.textContent=label;chip.hidden=false;
    adminState.textContent='当前账号：'+account.username+' · '+label+(publicUid?' · UID：'+publicUid:'');
    const mailboxView=document.body.classList.contains('page-mailbox');
    const accountView=document.body.classList.contains('page-account');
    const dest=mailboxView?document.querySelector('#mailbox-compose'):panel;
    dest.replaceChildren();
    if(!mailboxView&&!accountView)return;
    const canSend=result.canSend!==false;
    if(mailboxView&&!canSend){dest.append(el('h3','写信'),el('p','你的账号目前被限制发送站内信。'+(result.restrictionReason?' 备注：'+result.restrictionReason:''),'account-help'));return;}
    if(accountView&&role==='member')return;
    const actions=[];
    if(canSend)actions.push(['mail','发送站内信']);
    if(accountView&&role!=='member'){
      actions.push(['restrict-mail','禁止发送站内信'],['restore-mail','解除发信限制'],['broadcast','发布全站广播'],['clear-broadcast','停止当前广播']);
      if(role==='owner')actions.push(['issue','发行联邦币'],['deduct','没收联邦币'],['grant','授予管理员权限'],['revoke','撤销管理员权限']);
    }
    if(!actions.length)return;
    if(mailboxView)dest.append(el('h3','写信'));
    const feedback=el('p','','account-help');feedback.setAttribute('role','status');
    const form=el('form'),action=el('select');action.setAttribute('aria-label','管理操作');action.hidden=actions.length===1;
    for(const [value,label] of actions){const o=el('option',label);o.value=value;action.append(o);}
    const subject=el('input'),body=el('textarea'),amount=el('input'),duration=el('select'),reason=el('input'),submit=el('button','发送站内信','button button-dark');
    submit.type='submit';
    for(const [field,label] of [[subject,'主题'],[body,'正文'],[amount,'发行数量'],[reason,'限制备注（可选）']]){
      field.placeholder=label;field.setAttribute('aria-label',label);
    }
    duration.setAttribute('aria-label','广播展示时间');
    for(const n of [1,6,24]){const opt=el('option','显示 '+n+' 小时');opt.value=String(n);duration.append(opt);}
    amount.inputMode='numeric';subject.maxLength=100;reason.maxLength=160;
    const picker=recipientPicker(role,scope);
    let pickerLoaded=false;
    const syncFields=()=>{
      const act=action.value, mail=act==='mail', broadcast=act==='broadcast';
      const mod=act==='restrict-mail'||act==='restore-mail'||act==='deduct';
      subject.hidden=!mail;subject.required=mail;body.hidden=!(mail||broadcast);body.required=!body.hidden;
      body.maxLength=broadcast?180:5000;body.placeholder=broadcast?'网站顶部公告内容，最多 180 字':'正文';
      body.setAttribute('aria-label',broadcast?'广播内容':'正文');
      reason.hidden=!mod;reason.required=act==='deduct';reason.placeholder=act==='deduct'?'填写没收原因（必填）':'限制备注（可选）';reason.setAttribute('aria-label',reason.placeholder);duration.hidden=!broadcast;
      picker.root.hidden=broadcast||act==='clear-broadcast';picker.root.classList.toggle('without-group',!mail);
      if(!picker.root.hidden&&!pickerLoaded){pickerLoaded=true;picker.load();}
      amount.hidden=act!=='issue'&&act!=='deduct';amount.required=!amount.hidden;amount.placeholder=act==='deduct'?'没收数量':'发行数量';amount.setAttribute('aria-label',amount.placeholder);
      submit.textContent=action.options[action.selectedIndex]?.textContent||'确认';
    };
    action.onchange=()=>{picker.clear();syncFields();};
    let pendingIssue,pendingMail,pendingDeduction;
    form.onsubmit=async event=>{
      event.preventDefault();submit.disabled=true;
      const act=action.value,payload={action:act,uid:'',subject:subject.value,body:body.value,reason:reason.value,amount:Number(amount.value),hours:Number(duration.value)};
      try{
        if(act!=='broadcast'&&act!=='clear-broadcast'){
          const pick=picker.choice();if(!pick){feedback.textContent='请先搜索并选择账号。';return;}
          if(pick.all){
            if(act!=='mail'){feedback.textContent='这项操作只允许选择一个账号。';return;}
            if(!window.confirm('将发送给所有 '+pick.count+' 位注册用户（包括你）。确认群发？'))return;
            payload.recipientMode='all';payload.expectedRecipients=pick.count;
            const signature=JSON.stringify([pick.count,payload.subject,payload.body]);
            if(pendingMail?.signature!==signature)pendingMail={signature,id:crypto.randomUUID()};
            payload.requestId=pendingMail.id;
          }else {
            payload.uid=pick.uid;
            if(act==='deduct'){
              if(!Number.isSafeInteger(payload.amount)||payload.amount<1||!payload.reason.trim()){feedback.textContent='请填写正整数金额和原因。';return;}
              if(!window.confirm('确认没收 '+pick.nickname+'（UID '+pick.uid+'）的 '+payload.amount+' 联邦币？\n原因：'+payload.reason))return;
              const signed=JSON.stringify([payload.uid,payload.amount,payload.reason]);
              if(pendingDeduction?.signed!==signed)pendingDeduction={signed,id:crypto.randomUUID()};
              payload.requestId=pendingDeduction.id;
            }
          }
        }
        if(act==='broadcast'&&!window.confirm('让全站访客在顶部看到这条广播？'))return;
        if(act==='clear-broadcast'&&!window.confirm('确认停止当前全站广播？'))return;
        if(act==='issue'){
          const signature=JSON.stringify([payload.uid,payload.amount]);
          if(pendingIssue?.signature!==signature)pendingIssue={signature,id:crypto.randomUUID()};
          payload.requestId=pendingIssue.id;
        }
        const response=await api('/api/account-tools',{method:'POST',body:JSON.stringify(payload)});
        if(act==='issue')pendingIssue=undefined;
        if(act==='deduct')pendingDeduction=undefined;
        if(act==='mail')pendingMail=undefined;
        form.reset();picker.clear();syncFields();
        feedback.textContent=act==='mail'?'已发送给 '+response.recipientCount+' 位用户。':act==='broadcast'?'广播已发布。':act==='clear-broadcast'?'全站广播已停止。':act==='restrict-mail'?'已限制该账号发送站内信。':act==='restore-mail'?'已解除该账号的限制。':act==='deduct'?'联邦币已扣除，已记入钱包流水。':'操作已完成。';
        if(act==='mail'){
          try{const latest=await readPrivateAccount('/api/account-tools',scope);if(latest&&currentPrivateRead(scope)){mailboxData=latest;paintMailbox(latest);}}catch{}
        }else if(act==='issue'&&(payload.uid===publicUid||payload.uid===uid))await loadWalletHistory();
        else if(act==='broadcast'||act==='clear-broadcast')await fetchBroadcast();
      }catch(error){feedback.textContent=error.message;if(error.status===409&&payload.recipientMode==='all'){picker.clear();picker.load();pendingMail=undefined;}}finally{submit.disabled=false;}
    };
    form.className='auth-form account-admin-form';form.append(action,picker.root,subject,body,reason,amount,duration,submit);dest.append(form,feedback);syncFields();
  } catch(error){
    if(!currentPrivateRead(scope))return;
    mailState.textContent=error.status===401?'登录已失效，请重新登录。':'暂时读不到站内信，可重试。';
    adminState.textContent=error.status===401?'登录已失效，重新登录后查看权限。':'暂时无法读取管理员权限；不会把读取失败当成无权限。';
    retry.hidden=error.status===401;document.querySelector('#mail-login').hidden=error.status!==401;paintMailbox(null,error.status===401?'expired':'error');
  }
}
async function refreshArenaStore(){
 if(branch!=='arena')return;
 try{
  const access=await api('/api/arena-store',{headers:storeVisit?{'X-Xile-Store-Visit':storeVisit}:{}});
  arenaCheckout=!!access.allowed;
  if(inStoreFlow&&!arenaCheckout)arenaAccessMessage='到店购买凭证已失效。请重新步行进入分店。';
 }catch(e){arenaCheckout=false;if(e.status!==401)arenaAccessMessage=e.message;}
 renderProducts();renderCart();
}
if(branch==='arena'){refreshArenaStore();document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshArenaStore();});}
async function refreshSession(){
 if(privateSessionFlight)return privateSessionFlight;
 const epoch=privateReadEpoch;
 const work=async()=>{
  let user=null,state='guest';
  try{const result=await api('/api/session');user=result.user;state=user?'online':'guest';}catch(error){state=error.status===503?'unavailable':'offline';}
  if(epoch!==privateReadEpoch)return;
  replacePrivateAccount(user,state);
  if(account){await loadWalletHistory();await refreshArenaStore();}
 };
 privateSessionFlight=work();try{await privateSessionFlight;}finally{privateSessionFlight=null;}
}
function showAccount(mode='register'){const form=document.querySelector('#account-dialog');document.querySelector('#account-title').textContent=mode==='login'?'欢迎回来':'加入喜乐便利店';document.querySelector('#account-message').textContent=accountState==='unavailable'?'服务器账户服务尚未启用，接通后即可注册和领取奖励。':mode==='login'?'登录后继续使用你的服务器钱包和虚拟商品订单。':'注册新账户即可领取 100 联邦币。';document.querySelectorAll('.auth-tab').forEach(button=>{const active=button.dataset.authTab===mode;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));});document.querySelector('#register-form').hidden=mode!=='register';document.querySelector('#login-form').hidden=mode!=='login';document.querySelectorAll('.auth-form [type=submit]').forEach(button=>button.disabled=accountState==='unavailable');if(!form.open)form.showModal();}
function setAccount(user){replacePrivateAccount(user,'online');loadWalletHistory();refreshArenaStore();document.querySelector('#account-dialog').close();}
async function submitAuth(form,kind){const submit=form.querySelector('[type=submit]'),message=document.querySelector('#account-message'),data=new FormData(form);submit.disabled=true;message.textContent=kind==='register'?'正在创建账户并记入注册奖励…':'正在登录…';try{const result=await api('/api/auth/'+kind,{method:'POST',body:JSON.stringify({username:data.get('username'),password:data.get('password'),notBijiChu:data.get('notBijiChu')=== 'on'})});form.reset();setAccount(result.user);cartMessage=kind==='register'?'注册成功，100 联邦币已记入服务器钱包。':'已登录，可以继续结账。';renderCart();}catch(error){message.textContent=error.message;}finally{submit.disabled=false;}}
// Read the authoritative same-origin session; a cached page is not payment authorization.
async function checkoutSession(){
 try{
  const result=await api('/api/session'),user=result.user;
  if(user===null)return {known:true,user:null,state:'guest'};
  if(typeof user?.id==='string'&&user.id)return {known:true,user,state:'online'};
 }catch(error){return {known:false,user:null,state:error.status===503?'unavailable':'offline'};}
 return {known:false,user:null,state:'offline'};
}
function adoptCheckoutSession(session){
 // Clear all old private rows before rendering a different or unknown account.
 replacePrivateAccount(session.user,session.state);
 if(account&&branch==='arena')void refreshArenaStore();
}
function settleCheckoutCart(){
 // A newer cart may contain edits made after submission. Never clear or replay those rows.
 if(syncSharedCart('settled'))return true;
 cart=[];cartRequestId=crypto.randomUUID();persistCart();return false;
}
async function checkout(){
 if(checkoutPending||syncSharedCart())return;
 if(!account){showAccount('register');document.querySelector('#account-message').textContent='先注册或登录，购物车会为你保留。';return;}
 if(cartCannotCheckout())return;
 const expectedUserId=account.id;
 if(typeof expectedUserId!=='string'||!expectedUserId){cartMessage='当前账号未确认，请重新登录后结账。';renderCart();return;}
 if(checkoutUnresolved?.requestId===cartRequestId&&checkoutUnresolved.userId!==expectedUserId){
  cartMessage='原账号的结账回执尚未确认。请先登录原账号核对订单，不要用其他账号重付这份清单。';renderCart();return;
 }
 const payControl=document.querySelector('#pay-method');
 const value=payControl?.value||'wallet';
 const payment=Object.hasOwn(checkoutLabel,value)?value:'wallet';
 const items=cart.map(({id,quantity})=>({id,quantity}));
 const pending=checkoutPending={requestId:cartRequestId,items,payment,zone:branch,storeVisit:storeVisit||undefined,expectedUserId,
  shownTotal:items.reduce((total,row)=>total+row.quantity*storeCatalog.get(row.id).price,0)};
 saveCartRequest();cartMessage='';renderCart();
 const same=session=>session.known&&session.user?.id===expectedUserId&&account?.id===expectedUserId;
 let posted=false;
 try{
  const before=await checkoutSession();
  if(!same(before)){
   adoptCheckoutSession(before);
   cartMessage=before.known?'付款账号已变化。本次未提交，请核对当前账号和购物车后重新结账。':'未能确认付款账号。本次未提交，请恢复登录后重试。';return;
  }
  if(syncSharedCart('settled')){cartMessage='购物车已在其他页面更新。本次未提交，请核对商品和金额。';return;}
  posted=true;
  const result=await api('/api/checkout',{method:'POST',body:JSON.stringify(pending)});
  if(result.user?.id!==expectedUserId||typeof result.order?.id!=='string')throw Object.assign(new Error('原账号的结账回执无法确认。'),{uncertain:true});
  checkoutUnresolved=null;
  const after=await checkoutSession();
  if(!same(after)){
   adoptCheckoutSession(after);
   const newer=settleCheckoutCart();
   cartMessage='原账号结账已确认，当前账号已变化或未确认。请在原账号查看订单记录。';
   if(newer)cartMessage+=' 其他页面的新清单已保留。';return;
  }
  account=after.user;
  const newer=settleCheckoutCart();
  if(payControl)payControl.value='wallet';
  const source={wallet:'钱包扣除 ',debit:'银行卡扣除 ',credit:'信用卡记账 '}[result.order.payment||payment];
  cartMessage='下单成功，'+source+result.order.total+' 联邦币。订单号：'+result.order.id.slice(0,8);
  if(newer)cartMessage+=' 其他页面已更新购物车，已保留新清单。请对照订单记录，避免重复购买。';
  void loadWalletHistory();
 }catch(error){
  const uncertain=posted&&(error.uncertain||!error.status||error.status>=500);
  if(uncertain)checkoutUnresolved={requestId:pending.requestId,userId:expectedUserId};
  const checked=await checkoutSession();
  if(error.data?.accountChanged||!same(checked)){
   adoptCheckoutSession(checked);
   cartMessage=uncertain?'原账号的结账回执尚未确认。请在原账号核对订单；不要用其他账号重复支付。':'付款账号已变化或未确认，请核对当前账号后重新操作。';
  }else{
   account=checked.user;
   if(posted&&!uncertain&&checkoutUnresolved?.userId===expectedUserId&&checkoutUnresolved.requestId===pending.requestId)checkoutUnresolved=null;
   if(error.data?.priceChanged){
    try{const fresh=await api(storePath);for(const product of fresh.products||[])storeCatalog.set(product.id,product);renderProducts();}catch{}
   }
   cartMessage=uncertain?'结账回执尚未确认，请核对原账号订单；重新确认时仍使用同一购物请求。':error.message;
   if(error.data?.arenaAccess===false)arenaCheckout=false;
  }
  if(syncSharedCart('settled'))cartMessage+=' 其他页面已更新购物车，请先核对订单记录，再决定是否购买新清单。';
  renderWallet();
 }finally{checkoutPending=null;renderCart();}
}
const cartDialog=document.querySelector('#cart-dialog');if(document.body.classList.contains('page-cart')&&cartDialog&&!cartDialog.open)cartDialog.showModal();document.querySelector('#wallet-trigger').onclick=()=>{if(document.body.classList.contains('page-account'))document.querySelector('#desk').scrollIntoView({behavior:'smooth'});else location.assign('/account');};document.querySelectorAll('.account-trigger').forEach(button=>button.addEventListener('click',()=>{if(account){if(document.body.classList.contains('page-account'))document.querySelector('#desk').scrollIntoView({behavior:'smooth'});else location.assign('/account');}else showAccount();}));document.querySelectorAll('[data-auth-tab]').forEach(button=>button.addEventListener('click',()=>showAccount(button.dataset.authTab)));document.querySelector('#register-form').addEventListener('submit',event=>{event.preventDefault();submitAuth(event.currentTarget,'register');});document.querySelector('#login-form').addEventListener('submit',event=>{event.preventDefault();submitAuth(event.currentTarget,'login');});document.querySelector('#logout-button').onclick=async()=>{
 const control=document.querySelector('#logout-button'),status=document.querySelector('#wallet-state');
 if(!account||control.disabled)return;
 if(checkoutPending){status.textContent='请等本次结账确认后再退出。';return;}
 control.disabled=true;status.textContent='正在退出账户…';
 try{
  await api('/api/auth/logout',{method:'POST'});
  replacePrivateAccount(null,'guest');status.textContent='已退出账户。';
 }catch{
  status.textContent='未能确认已退出。请重试，再离开此设备。';
 }finally{control.disabled=false;}
};document.querySelector('#checkout-button').onclick=checkout;
api(storePath).then(result=>{for(const item of result.products||[])if(Number.isInteger(item.price)&&item.price>=0)storeCatalog.set(item.id,item);renderProducts();renderCart();}).catch(()=>{document.querySelector('#product-count').textContent='服务器商品目录暂时不可用。';renderProducts();});
refreshSession();
// A restored account/mailbox tab must not keep another cookie owner's old private panel.
function refreshVisiblePrivateAccount(){
 if(!checkoutPending&&!privateSessionFlight&&(document.body.classList.contains('page-account')||document.body.classList.contains('page-mailbox'))){
  replacePrivateAccount(null,'connecting');void refreshSession();
 }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshVisiblePrivateAccount();});
window.addEventListener('pageshow',event=>{if(event.persisted)refreshVisiblePrivateAccount();});

const broadcastBox=document.querySelector('#site-broadcast'), broadcastMessage=document.querySelector('#broadcast-message'), broadcastPause=document.querySelector('#broadcast-pause');
let broadcastExpiry=0;
async function fetchBroadcast(){
  try{
    const {broadcast}=await api('/api/account-tools?view=broadcast');
    const expires=Date.parse(broadcast?.expires_at||'');
    broadcastExpiry=Number.isFinite(expires)?expires:0;
    const msg=broadcast&&broadcastExpiry>Date.now()?broadcast.message:'';
    broadcastBox.hidden=!msg;
    if(msg!==broadcastMessage.textContent)broadcastMessage.textContent=msg;
  }catch{if(broadcastExpiry<=Date.now())broadcastBox.hidden=true;}
}
broadcastPause.onclick=()=>{const p=broadcastPause.getAttribute('aria-pressed')!=='true';broadcastPause.setAttribute('aria-pressed',String(p));broadcastPause.textContent=p?'继续':'暂停';broadcastBox.classList.toggle('paused',p);};
fetchBroadcast();setInterval(()=>{if(!document.hidden)fetchBroadcast();},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)fetchBroadcast();});

function artMarkup(p){
 return '<img class="stock-thumbnail" loading="lazy" decoding="async" src="'+productArtworkUrl(p)+'" alt="">';
}
function renderProducts(){const words=productQuery.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);const list=aisleProducts.filter(p=>(category==='全部'||p.aisle===category)&&words.every(w=>(p.name+p.category+p.desc+p.tags).toLocaleLowerCase().includes(w)));productCount.textContent='虚拟货架上有 '+list.length+' 件商品';productGrid.replaceChildren();
const pageCount=Math.max(1,Math.ceil(list.length/SHOP_PAGE_SIZE));
shopPage=Math.max(1,Math.min(shopPage,pageCount));
document.querySelector('#shop-pagination').hidden=pageCount<=1;
document.querySelector('#shop-prev').disabled=shopPage<=1;
document.querySelector('#shop-next').disabled=shopPage>=pageCount;
document.querySelector('#shop-page').textContent=shopPage+' / '+pageCount;if(!list.length){productGrid.append(el('p','没有找到这件小物，试试别的关键词。','empty-products'));return;}list.slice((shopPage-1)*SHOP_PAGE_SIZE,shopPage*SHOP_PAGE_SIZE).forEach(p=>{const card=el('article',undefined,'product-card art-'+(marketNewIds.has(p.id)?'supermarket':p.art));const art=el('div',undefined,'product-visual');art.innerHTML=artMarkup(p);const copy=el('div',undefined,'product-copy');const meta=el('div',undefined,'product-meta');meta.append(el('span',p.category),el('span',p.status));const h=el('h3',p.name),desc=el('p',p.desc),price=el('p',storeCatalog.has(p.id)?storeCatalog.get(p.id).price+' 联邦币':'读取服务器价格中…','product-price');const actions=el('div',undefined,'product-actions');const view=el('button','看看这件','view-product');view.type='button';view.onclick=()=>openProduct(p);const buy=el('button',undefined,'buy-product');buy.type='button';buy.dataset.cartAdd=p.id;syncCartAdd(buy);buy.onclick=()=>addToCart(p.id);const wish=el('button',wishes.includes(p.id)?'已放入清单 ✓':'♡ 收进心愿清单','add-wish');wish.type='button';wish.setAttribute('aria-pressed',String(wishes.includes(p.id)));wish.onclick=()=>{if(!wishes.includes(p.id))wishes.push(p.id);else wishes=wishes.filter(x=>x!==p.id);persistWishes();};actions.append(buy,view,wish);copy.append(meta,h,desc,price,actions);card.append(art,copy);productGrid.append(card);});}
function openProduct(p){const body=document.querySelector('#story-body'),item=storeCatalog.get(p.id);body.replaceChildren(el('p',p.category+' · '+p.status,'eyebrow'),el('h2',p.name,'story-title'),el('p',p.desc),el('p',item?item.price+' 联邦币 · 购买后记录在账户订单里':'正在读取服务器商品信息…','story-note'));const buy=el('button',undefined,'button button-dark');buy.type='button';buy.dataset.cartAdd=p.id;syncCartAdd(buy);buy.onclick=()=>{if(addToCart(p.id))document.querySelector('#story-dialog').close();};const wish=el('button',wishes.includes(p.id)?'已在心愿清单 ✓':'♡ 加入心愿清单','button button-outline');wish.type='button';wish.onclick=()=>{if(!wishes.includes(p.id))wishes.push(p.id);persistWishes();wish.textContent='已在心愿清单 ✓';};const inspect=el('button','检视商品','button button-outline');inspect.type='button';inspect.onclick=()=>{document.querySelector('#story-dialog').close();openInventory({id:p.id,name:p.name,preview:true},'detail');};body.append(buy,wish,inspect);document.querySelector('#story-dialog').showModal();}
const categoryGroup=document.querySelector('.category-tabs'),aisleSelect=document.querySelector('#aisle-select');
if(rangeShop){
 document.querySelector('#shop h2').textContent='靶场装备店';
 document.querySelector('#shop .section-heading p.eyebrow').textContent='虚拟装备 · 只在游戏中使用';
 document.querySelector('#shop .section-heading div > p:not(.eyebrow)').textContent='使用联邦币购买虚构靶场装备，购买后进入自己的背包，不涉及真实枪支。';
 const board=document.querySelector('.supermarket-overview');
 board.querySelector('strong').textContent='去独立靶场练习';
 board.querySelector('p').textContent='游戏弹体只针对靶标，不在街区对玩家发射。';
 board.querySelector('a').href='/range';board.querySelector('a').textContent='进入靶场';
 for(const b of categoryGroup.querySelectorAll('.category'))if(b.dataset.category!=='全部')b.remove();
}

for(const aisle of new Set(aisleProducts.map(p=>p.aisle)))if(![...categoryGroup.querySelectorAll('.category')].some(b=>b.dataset.category===aisle)){
 const button=el('button',aisle,'category');button.type='button';button.dataset.category=aisle;categoryGroup.append(button);
}
function setAisle(value){
 const options=[...categoryGroup.querySelectorAll('.category')];
 if(!options.some(b=>b.dataset.category===value))return;
 category=value;shopPage=1;aisleSelect.value=value;
 for(const b of options){const active=b.dataset.category===category;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));}
 renderProducts();
}
for(const b of categoryGroup.querySelectorAll('.category')){
 const option=el('option',b.textContent);option.value=b.dataset.category;aisleSelect.append(option);
 b.type='button';b.onclick=()=>setAisle(b.dataset.category);
 b.setAttribute('aria-pressed',String(b.dataset.category===category));
}
aisleSelect.onchange=()=>setAisle(aisleSelect.value);
productQuery.addEventListener('input',()=>{shopPage=1;renderProducts();});
document.querySelector('#shop-prev').onclick=()=>{shopPage--;renderProducts();productCount.scrollIntoView({block:'start',behavior:'auto'});};
document.querySelector('#shop-next').onclick=()=>{shopPage++;renderProducts();productCount.scrollIntoView({block:'start',behavior:'auto'});};
if(document.body.classList.contains('page-shop')&&new URLSearchParams(location.search).get('aisle')==='dog')setAisle('狗头镇店');
const readingCards=document.querySelector('#reading-cards');stories.forEach((s,i)=>{const card=el('button',undefined,'reading-card');card.type='button';card.onclick=()=>{const b=document.querySelector('#story-body');b.replaceChildren(el('p','店长阅读小册 · '+s.tag,'eyebrow'),el('h2',s.title,'story-title'),el('p',s.intro,'story-intro'),...s.body.split('\n\n').map(t=>el('p',t)));document.querySelector('#story-dialog').showModal();};card.append(el('span',s.n,'story-number'),el('span',s.tag,'story-tag'),el('strong',s.title),el('span','读一读 →','story-go'));readingCards.append(card);});
function openRecord(r){
 const title=el('h2',r.title);title.id='detail-title';
 const sourceList=el('ul');
 for(const [label,url] of r.sources){const li=el('li'),link=el('a',label);link.href=url;link.target='_blank';link.rel='noopener noreferrer';li.append(link);sourceList.append(li);}
 const save=el('button',bookmarks.has(r.id)?'取消收藏':'♡ 收藏档案','button button-outline');save.type='button';save.setAttribute('aria-pressed',String(bookmarks.has(r.id)));
 save.onclick=()=>{if(bookmarks.has(r.id))bookmarks.delete(r.id);else bookmarks.add(r.id);try{localStorage.setItem(storage.bookmarks,JSON.stringify([...bookmarks]));}catch{}save.textContent=bookmarks.has(r.id)?'取消收藏':'♡ 收藏档案';save.setAttribute('aria-pressed',String(bookmarks.has(r.id)));render();};
 const parts=[el('p','《'+r.book+'》 · '+r.status,'eyebrow'),title,el('h3','可核的发现'),el('p',r.note)];
 if(r.limit)parts.push(el('h3','证据边界'),el('p',r.limit,'archive-boundary'));
 parts.push(el('h3','文本线索'),el('p',r.location),el('h3','资料来源'),sourceList,save);
 detailBody.replaceChildren(...parts);detail.showModal();
}
function render(){
 const words=query.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean), only=saved.getAttribute('aria-pressed')==='true';
 const matches=records.filter(r=>{const text=[r.book,r.title,r.topic,r.status,r.note,r.limit].join(' ').toLocaleLowerCase();return words.every(w=>text.includes(w))&&(!topic.value||topic.value===r.topic)&&(!only||bookmarks.has(r.id));});
 const maxPage=Math.max(1,Math.ceil(matches.length/ARCHIVE_PAGE_SIZE));
 archivePage=Math.max(1,Math.min(archivePage,maxPage));
 count.textContent='找到 '+matches.length+' 条档案 · 全库 '+records.length+' 条';
 const pagination=document.querySelector('#archive-pages');
 pagination.hidden=maxPage<=1;
 document.querySelector('#archive-prev').disabled=archivePage===1;
 document.querySelector('#archive-next').disabled=archivePage===maxPage;
 document.querySelector('#archive-page-state').textContent='第 '+archivePage+' / '+maxPage+' 页';
 cards.replaceChildren();
 if(!matches.length){cards.append(el('p','没有找到符合条件的档案。试试清除筛选或换个关键词。','empty-products'));return;}
 matches.slice((archivePage-1)*ARCHIVE_PAGE_SIZE,archivePage*ARCHIVE_PAGE_SIZE).forEach(r=>{
   const card=el('article',undefined,'archive-card');
   card.append(el('div','《'+r.book+'》','archive-book'),el('span',r.topic,'archive-topic'),el('h3',r.title),el('p',r.status,'archive-status'),el('p',r.note,'archive-note'));
   const foot=el('div',undefined,'archive-card-foot');
   foot.append(el('span',r.location),el('button','打开档案 ↗','open-record'));
   foot.querySelector('button').onclick=()=>openRecord(r);
   card.append(foot);cards.append(card);
 });
}
for(const group of new Set(records.map(x=>x.topic))){
 if(Array.from(topic.options).some(opt=>opt.value===group))continue;
 const opt=el('option',group);opt.value=group;topic.append(opt);
}
function resetArchivePage(){archivePage=1;render();}
query.addEventListener('input',resetArchivePage);topic.addEventListener('change',resetArchivePage);
document.querySelector('#archive-prev').onclick=()=>{archivePage--;render();count.scrollIntoView({block:'nearest'});};
document.querySelector('#archive-next').onclick=()=>{archivePage++;render();count.scrollIntoView({block:'nearest'});};
saved.onclick=()=>{const on=saved.getAttribute('aria-pressed')!=='true';saved.setAttribute('aria-pressed',String(on));saved.querySelector('span').textContent=on?'显示全部':'只看收藏';resetArchivePage();};
document.querySelector('#clear-filters').onclick=()=>{query.value='';topic.value='';saved.setAttribute('aria-pressed','false');saved.querySelector('span').textContent='只看收藏';resetArchivePage();};
detail.addEventListener('close',()=>{if(saved.getAttribute('aria-pressed')==='true')document.querySelector('#saved').focus();});
const notes=document.querySelector('#notes'),noteStatus=document.querySelector('#note-status');try{notes.value=localStorage.getItem(storage.notes)||'';}catch{}notes.addEventListener('input',()=>noteStatus.textContent='有未保存的修改');document.querySelector('#save-note').onclick=()=>{try{localStorage.setItem(storage.notes,notes.value);noteStatus.textContent='笔记已保存在当前浏览器。';}catch{noteStatus.textContent='浏览器无法保存，请使用“导出 TXT”。';}};document.querySelector('#export-note').onclick=()=>download('喜乐研究笔记.txt',notes.value||`作品与章节：
原文线索：
资料标题与链接：
支持证据：
冲突之处：
下一步想查：`);document.querySelector('#export-wish').onclick=()=>download('喜乐心愿清单.txt',`喜乐便利店 · 心愿清单
${wishes.map(id=>products.find(p=>p.id===id)?.name).filter(Boolean).join('\n')||'还没有添加心愿'}

这是一份上架意向清单，不构成订单。`);
const doglines=['今天也被狗头盯上了。','这颗狗头的表情管理，显然没及格。','狗头说：挑点喜欢的，慢慢来。','镇店狗头已经替你开心过了。'];let dogline=0;document.querySelector('.hero-shelf').addEventListener('click',e=>{if(e.target.closest('a,button'))return;document.querySelector('.hero-shelf figcaption small').textContent=doglines[dogline++%doglines.length];});
render();renderProducts();renderWishes();
