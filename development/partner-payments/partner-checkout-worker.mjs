import {partnerCheckout,partnerPaymentReplay} from './partner-payments.mjs';
const __name=(fn,n)=>fn;
const COOKIE_NAME='__Host-xile_session';
var CATALOG = [{"id":"dog","name":"比鸡除的狗头冰箱贴","price":18,"description":"把滑稽狗头做成一枚虚拟冰箱贴，收进你的背包。"},{"id":"notes","name":"纸上旅行笔记本","price":24,"description":"给下一次阅读和散步留几页空白。"},{"id":"postcard","name":"城市漫游明信片","price":12,"description":"收藏一张故事里的城市风景。"},{"id":"bookmark","name":"线索收藏书签","price":8,"description":"夹住那句让你想回头查一查的话。"},{"id":"tea","name":"绿意补给茶","price":10,"description":"给漫长的阅读时间留一杯清爽。"},{"id":"soda","name":"柑橘气泡饮","price":10,"description":"气泡一响，像故事刚刚翻页。"},{"id":"snack","name":"散步脆脆小食","price":14,"description":"适合边看地图边打开的一份小零食。"},{"id":"noodles","name":"夜读热汤面","price":16,"description":"晚一点的灵感，也值得一碗热气。"},{"id":"pair-bookmark","name":"并肩同行书签","price":9,"description":"把两个人共同走过的那一页，轻轻夹住。"},{"id":"letter-card","name":"晚风来信收藏卡","price":15,"description":"收藏一封写给故事同伴的虚拟来信。"},{"id":"chapter-cover","name":"同频章节纪念封","price":22,"description":"为最喜欢的相遇与并肩，留一张纪念封面。"},{"id":"red-fuji-apples","name":"红富士苹果","price":15,"description":"一袋四枚，清甜脆口；适合切片拌酸奶。"},{"id":"bananas","name":"香蕉","price":10,"description":"一把约四到五根，熟了有细小糖斑，可做早餐或奶昔。"},{"id":"sugar-mandarins","name":"砂糖橘","price":13,"description":"一网袋约500克，皮薄易剥，适合分着吃。"},{"id":"vine-tomatoes","name":"串收番茄","price":9,"description":"一盒约500克；可生食，煮汤也容易出味。"},{"id":"carrots","name":"胡萝卜","price":6,"description":"一份约500克，适合切丝凉拌或切块炖煮。"},{"id":"baby-bok-choy","name":"小油菜","price":5,"description":"一把约300克，炒至菜梗刚变软时还有脆劲。"},{"id":"yellow-potatoes","name":"黄心土豆","price":7,"description":"一袋约600克，蒸熟好压泥，切块也能炖菜。"},{"id":"crisp-cucumbers","name":"脆皮黄瓜","price":6,"description":"一份两根，清爽多汁，拍黄瓜或拌面都合适。"},{"id":"fresh-shiitake","name":"鲜香菇","price":11,"description":"一盒约200克，菌帽厚实，煎烤、煮汤都能提香。"},{"id":"milk-toast","name":"原味吐司","price":12,"description":"一袋六片；烤到边缘微脆，抹果酱或夹煎蛋。"},{"id":"butter-croissants","name":"黄油可颂","price":16,"description":"一盒两只，外皮层层酥，回烤后香味更明显。"},{"id":"red-bean-buns","name":"红豆面包","price":9,"description":"两只装，软面包包着带颗粒的红豆馅。"},{"id":"whole-wheat-rolls","name":"全麦小餐包","price":14,"description":"四只装，有淡淡麦香，可以对切做小三明治。"},{"id":"portuguese-egg-tarts","name":"葡式蛋挞","price":17,"description":"四枚装，酥皮里是细滑蛋奶馅，适合回烤。"},{"id":"whole-fresh-milk","name":"全脂鲜牛奶","price":18,"description":"950毫升纸盒装；适合泡麦片，也能打奶泡。"},{"id":"plain-yogurt","name":"原味酸奶","price":12,"description":"两杯装，乳酸味清爽，配一把燕麦就能当早餐。"},{"id":"fresh-eggs","name":"鲜鸡蛋","price":13,"description":"六枚盒装，适合做水煮蛋、蒸蛋或蛋花汤。"},{"id":"cheese-slices","name":"原味芝士片","price":19,"description":"八片独立包装，夹吐司或放在热锅土豆上融化。"},{"id":"unsweetened-soy-milk","name":"无糖豆浆","price":8,"description":"两盒装，黄豆香明显，不额外加糖。"},{"id":"japonica-rice","name":"东北粳米","price":59,"description":"5千克袋装，蒸熟后米粒饱满，适合日常煮饭。"},{"id":"dried-wheat-noodles","name":"细圆挂面","price":9,"description":"500克装，煮熟后用清汤或拌面酱都合适。"},{"id":"quick-rolled-oats","name":"速煮燕麦片","price":17,"description":"400克袋装，煮稠后可以加坚果或香蕉片。"},{"id":"cornstarch","name":"玉米淀粉","price":7,"description":"200克袋装，适合勾芡、裹粉或调肉馅。"},{"id":"soybean-oil","name":"大豆油","price":29,"description":"1.8升瓶装，味道温和，适合家常炒菜。"},{"id":"rice-vinegar","name":"酿造米醋","price":9,"description":"500毫升瓶装，酸味柔和，适合凉拌或做蘸汁。"},{"id":"light-soy-sauce","name":"鲜味生抽","price":11,"description":"500毫升瓶装，炒菜、拌馅或快手腌制都能用。"},{"id":"crunchy-peanut-butter","name":"颗粒花生酱","price":23,"description":"一罐约250克，能吃到小粒花生，抹吐司很搭。"},{"id":"boneless-chicken-thighs","name":"去骨鸡腿肉","price":24,"description":"一袋约400克，分成两块；解冻后煎、烤都方便。"},{"id":"pork-tenderloin","name":"猪里脊肉","price":26,"description":"一袋约350克，肉质较嫩，解冻后可切片或切丝。"},{"id":"peeled-shrimp","name":"冷冻虾仁","price":49,"description":"一袋约300克，已去壳，解冻后适合炒蛋或煮面。"},{"id":"pork-cabbage-dumplings","name":"白菜猪肉水饺","price":25,"description":"一袋约500克，冻饺直接下锅，煮熟可蘸米醋。"},{"id":"frozen-corn-kernels","name":"甜玉米粒","price":12,"description":"一袋约300克，可按需取用，做炒饭或玉米蛋花汤。"},{"id":"vanilla-ice-cream","name":"香草冰淇淋","price":21,"description":"一盒约350毫升，香草味适合配水果或热蛋挞。"},{"id":"frozen-blueberries","name":"速冻蓝莓","price":28,"description":"一袋约300克，取一小把就能打果昔或烤玛芬。"},{"id":"lemon-dish-soap","name":"柠檬香洗洁精","price":12,"description":"500毫升按压瓶装，洗碗盘时可以单手出液。"},{"id":"microfiber-cloths","name":"纤维清洁抹布","price":9,"description":"三条不同颜色，方便区分擦台面、杯子和灶台。"},{"id":"drawstring-trash-bags","name":"抽绳垃圾袋","price":13,"description":"一卷20只，收口后方便提起，适配常见中号垃圾桶。"},{"id":"zip-food-bags","name":"自封保鲜袋","price":11,"description":"中号20只装，封口可重复开合，方便分装零食。"},{"id":"facial-tissues","name":"三层原色抽纸","price":14,"description":"三包装，每包100抽，适合分放在书桌和客厅。"},{"id":"unscented-laundry-liquid","name":"无香洗衣液","price":27,"description":"1千克提手瓶装，洗后不留香精气味。"},{"id":"toilet-paper-rolls","name":"四层卷纸","price":20,"description":"六卷装，独立小卷，家庭日常补货用。"},{"id":"soft-toothbrush","name":"软毛牙刷","price":6,"description":"单支装，小刷头；手柄末端有防滑纹。"},{"id":"mint-toothpaste","name":"清新薄荷牙膏","price":10,"description":"120克软管装，留下温和的薄荷味。"},{"id":"unscented-handwash","name":"无香洗手液","price":12,"description":"300毫升按压瓶装，不额外添加香精。"},{"id":"cotton-swabs","name":"纸轴棉签","price":3,"description":"一盒100支，双头纸轴，便于日常细节清洁。"},{"id":"daytime-pads","name":"日用棉柔卫生巾","price":15,"description":"240毫米、十片装，单片独立包裹，方便放进随身包。"},{"id":"plain-soda-crackers","name":"原味苏打饼干","price":8,"description":"一盒分成四小包，味道偏咸，可配酸奶或清汤。"},{"id":"roasted-nori-crisps","name":"芝麻海苔脆片","price":11,"description":"三小包，烤海苔夹芝麻；拆开一包随手就能吃完。"},{"id":"unsweetened-oolong","name":"无糖乌龙茶","price":7,"description":"500毫升瓶装，有淡淡烘焙香，冰一下更清爽。"},{"id":"range-glow-launcher","name":"流光靶场发射器","price":45,"description":"可在室内靶场和北侧对练区使用游戏子弹。购买后可在背包检视。","section":"range"},{"id":"range-starbridge-c1","name":"星桥 C1 靶场手枪","price":180,"description":"紧凑型原创外观，钴蓝轮廓和浅色握把。适用于室内靶场和北侧对练区，使用游戏子弹。","section":"range"},{"id":"range-windwatch-s2","name":"巡风 S2 靶场手枪","price":250,"description":"深石墨风格，深石墨上身和暖棕握把。适用于室内靶场和北侧对练区，使用游戏子弹。","section":"range"},{"id":"range-grayridge-r1","name":"灰岭 R1 步枪","price":420,"description":"原创长形竞技装备，哑光绿灰外观。可在室内靶场和北侧对练区使用游戏子弹。","section":"range"},{"id":"game-practice-round","name":"星光训练弹 × 1","price":1,"description":"独立购买的虚构训练额度。每次使用自有装备成功发射扣 1 份；买装备不附赠。","section":"range"}];
function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers }
  });
}
__name(json, "json");
function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  return Boolean(origin && origin === new URL(request.url).origin);
}
__name(sameOrigin, "sameOrigin");
function cookieValue(request, name) {
  const raw = request.headers.get("Cookie") || "";
  for (const part of raw.split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return value.join("=");
  }
  return "";
}
__name(cookieValue, "cookieValue");

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
__name(sha256, "sha256");

async function currentUser(request, env) {
  const db = env.XILE_DB;
  if (!db) return { error: "\u8D26\u6237\u670D\u52A1\u5C1A\u672A\u542F\u7528" };
  const token = cookieValue(request, COOKIE_NAME);
  if (!token) return { user: null };
  const tokenHash = await sha256(token);
  const row = await db.prepare(`SELECT u.id, u.username, u.balance, s.expires_at
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?`).bind(tokenHash, (/* @__PURE__ */ new Date()).toISOString()).first();
  return { user: row ? { id: row.id, username: row.username, balance: row.balance } : null, tokenHash };
}
__name(currentUser, "currentUser");

const ESSENTIAL_IDS=new Set(['lemon-dish-soap','microfiber-cloths','drawstring-trash-bags','zip-food-bags','facial-tissues','unscented-laundry-liquid','toilet-paper-rolls']);
async function assemblyPriceActive(db,now=new Date().toISOString()){
 if(!db)return false;
 const current=await db.prepare("SELECT id FROM assembly_proposals WHERE id='essentials-relief' AND stage='enacted' AND enacted_at<=? AND ends_at>?").bind(now,now).first();
 return !!current;
}
function assemblyPrice(item,active){return active&&ESSENTIAL_IDS.has(item.id)?Math.max(1,Math.floor(item.price*9/10)):item.price;}

function zonePrice(item,active,zone){
 const publicPrice=assemblyPrice(item,active);
 return zone==='arena'&&item.section!=='range'?Math.max(1,Math.floor(publicPrice*9/10)):publicPrice;
}

// arena store access

async function arenaPermissions(db,userId,request,visit){
 try {
  const resident=!!(await db.prepare("SELECT 1 AS ok FROM arena_home_lots WHERE user_id=? AND zone='arena'").bind(userId).first());
  if(resident)return {resident:true,inStore:false,allowed:true};
  if(typeof visit!=='string'||!/^[A-Za-z0-9_-]{31,70}$/.test(visit))return {resident:false,inStore:false,allowed:false};
  const [hash,session]=await Promise.all([sha256(visit),sha256(cookieValue(request,COOKIE_NAME))]);
  const inStore=!!(await db.prepare('SELECT 1 AS ok FROM arena_store_visits WHERE visit_hash=? AND session_hash=? AND expires_at>?').bind(hash,session,Date.now()).first());
  return {resident:false,inStore,allowed:inStore};
 }catch(e){
  if(/no such table:\s*arena_(?:home_lots|store_visits)/i.test(String(e)))return {resident:false,inStore:false,allowed:false,unavailable:true};
  throw e;
 }
}


async function readBounded(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')??'')||!req.body)return null;
 const reader=req.body.getReader(),buf=new Uint8Array(8192);let size=0;
 try{for(;;){const {value,done}=await reader.read();if(done)break;if(size+value.length>buf.length){reader.cancel().catch(()=>{});return null;}buf.set(value,size);size+=value.length;}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,size)));}
 catch{return null;}finally{reader.releaseLock();}
}
async function onRequestPost5({ request, env }) {
  if (!sameOrigin(request)) return json({ error: '请求来源无效，请刷新页面后重试。' }, 403);
  if (!env.XILE_DB) return json({ error: '账户服务尚未启用。' }, 503);
  const current = await currentUser(request, env);
  if (current.error) return json({ error: current.error }, 503);
  if (!current.user) return json({ error: '请先登录，再使用联邦币结账。' }, 401);
  const body = await readBounded(request);
  const bank=body?.bankId,kind=body?.payment;
  if(!['wangxian','xueyang'].includes(bank)||!['debit','credit'].includes(kind))return json({error:'仅受理合作银行的银行卡或信用卡付款。'},400);
  if(body?.payment!==undefined&&!["wallet","debit","credit"].includes(body.payment))return json({error:"不支持这个付款方式。"},400);
  const requestId = typeof body?.requestId === 'string' ? body.requestId.toLowerCase() : '';
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestId)) return json({ error: '购物请求无效，请清空购物车后重试。' }, 400);
  if (!Array.isArray(body?.items) || body.items.length < 1 || body.items.length > 20) return json({ error: '购物车内容无效。' }, 400);

  const combined = new Map();
  for (const item of body.items) {
    if (!item || typeof item.id !== 'string' || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) return json({ error: '商品数量无效。' }, 400);
    combined.set(item.id, (combined.get(item.id) || 0) + item.quantity);
  }
  const db=env.XILE_DB, discounted=await assemblyPriceActive(db),zone=body.zone==='arena'?'arena':'residential';
  const lines = [];
  for (const [id, quantity] of combined) {
    const product = CATALOG.find((entry) => entry.id === id);
    if (!product || quantity > 20) return json({ error: '购物车中有无法识别的商品或数量过多。' }, 400);
    const price=zonePrice(product,discounted,zone);
    lines.push({ ...product, price, quantity, subtotal: price * quantity });
  }
  const total = lines.reduce((sum, item) => sum + item.subtotal, 0);
  if (!Number.isSafeInteger(total) || total <= 0 || total > 100000) return json({ error: '订单金额无效。' }, 400);

  const params={uid:current.user.id,bank,kind,requestId,lines,zone};
  const replay=await partnerPaymentReplay(db,params);
  if(replay)return json({...replay.body,user:current.user},replay.status);
  if(zone==='arena'){
    const access=await arenaPermissions(db,current.user.id,request,body.storeVisit);
    if(!access.allowed)return json({error:access.unavailable?'对练区分店暂时不能结账。':'只有对练区居民能在线下单。其他玩家请步行进对练区分店购买。',arenaAccess:false},access.unavailable?503:403);
  }
  if(body.shownTotal!==undefined&&body.shownTotal!==total)return json({error:'货架价格已经更新。请核对新合计后再结账。',priceChanged:true},409);

  const orderId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const result=await partnerCheckout(db,{...params,orderId,total,createdAt});
  return json({...result.body,user:current.user},result.status);
}

export default{async fetch(request,env){
 const u=new URL(request.url);
 if(u.origin!=='https://xn--fjqs1p.shop'||u.pathname!=='/api/checkout/partner'||u.search)return json({error:'找不到此服务。'},404);
 if(request.method!=='POST')return json({error:'仅接受 POST。'},405,{Allow:'POST'});
 try{const db=env.XILE_DB;return await onRequestPost5({request,env:{XILE_DB:db?.withSession?db.withSession('first-primary'):db}});}
 catch{return json({error:'暂未确认结账，请保留购物车与原请求编号后重试。'},503);}
}};
