
const N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const ensure=(v,msg)=>{if(!v)throw Error(msg);};
const STATES=new Set(['resident','outside','deceased']);
const C38_BASELINE_ORDINAL=25_000_000;
// Private authenticated data adapters decide which immutable, signed source rows enter this fold.
// Census size is a baseline resident count, not the eligible-elector total or highest ordinal.
function populationAt({baselineResidents,initialSubjects=[],events,cutoffMs}){
 ensure(N(baselineResidents)&&N(cutoffMs)&&Array.isArray(events)&&Array.isArray(initialSubjects),'population basis');
 const state=new Map(initialSubjects.map(({id,state})=>{ensure(typeof id==='string'&&id&&STATES.has(state),'initial subject');return [id,state];}));
 ensure(state.size===initialSubjects.length,'duplicate initial subject');
 const sorted=events.filter(x=>N(x.at)&&x.at<=cutoffMs).sort((a,b)=>a.at-b.at||a.sequence-b.sequence);
 ensure(events.every(x=>N(x.at)&&N(x.sequence,1)),'unverified event time or sequence');
 const seen=new Set(),ordered=new Set();
 const flows={births:0,deaths:0,arrivals:0,departures:0,deathsOutside:0,internalMoves:0};
 for(const e of sorted){
  ensure(typeof e.eventId==='string'&&e.eventId&&typeof e.subject==='string'&&e.subject&&!seen.has(e.eventId)&&!ordered.has(e.sequence),'duplicate or invalid event');
  seen.add(e.eventId);ordered.add(e.sequence);
  let prior=state.get(e.subject);
  if(prior===undefined&&e.origin==='baseline')prior='resident';
  if(prior===undefined&&e.origin==='external')prior='outside';
  if(e.kind==='birth'){
   ensure(prior===undefined&&e.origin==='newborn','invalid birth');
   flows.births++;state.set(e.subject,'resident');
  }else if(e.kind==='residence'){
   ensure(prior==='resident'||prior==='outside','invalid arrival');
   if(prior==='outside')flows.arrivals++;else flows.internalMoves++;
   state.set(e.subject,'resident');
  }else if(e.kind==='outside'){
   ensure(prior==='resident','invalid departure');flows.departures++;state.set(e.subject,'outside');
  }else if(e.kind==='deceased'){
   ensure(prior==='resident'||prior==='outside','invalid death');
   if(prior==='resident')flows.deaths++;else flows.deathsOutside++;
   state.set(e.subject,'deceased');
  }else throw Error('unsupported population event');
 }
 const residents=baselineResidents+flows.births+flows.arrivals-flows.deaths-flows.departures;
 ensure(N(residents),'population underflow');
 return {baselineResidents,residents,...flows,acceptedEvents:seen.size};
}
async function readNpcIdentityFloor(world){
 const x=await world.prepare(`SELECT
  (SELECT COALESCE(MAX(b.seq),0) FROM xile_c38_civic_births b
    WHERE b.birth_world_ms<=n.world_ms AND b.clock_revision<=n.revision) AS births,
  (SELECT COALESCE(MAX(s.ordinal),0) FROM xile_c38_source s
    WHERE s.world_ms<=n.world_ms AND s.revision<=n.revision) AS ordinal
  FROM xile_world_now n`).first();
 ensure(x&&N(x.births,0,75_000_000)&&N(x.ordinal,0,100_000_000),'authoritative NPC roster unavailable');
 return Math.max(C38_BASELINE_ORDINAL+x.births,x.ordinal);
}
// Used in the SAME auth D1 batch after INSERT INTO users, which creates player_uids.
// For existing users use a reviewed backfill with this same function, not a UID rewrite.
const assignIdentitySQL=`INSERT INTO xile_player_identity_number
 (user_id,number,sequence_at_assignment,npc_floor_at_assignment,assigned_at)
 SELECT n.user_id,
  CASE WHEN n.public_uid<=5 THEN 1000000+n.public_uid
       ELSE 1+MAX(?2,1000005,COALESCE((
         SELECT MAX(number) FROM xile_player_identity_number WHERE sequence_at_assignment>5
       ),0)) END,
  n.public_uid,?2,?3
 FROM player_uids n JOIN users u ON u.id=n.user_id
 WHERE n.user_id=?1 AND n.user_id<>?4
 ON CONFLICT(user_id) DO NOTHING`;
function prepareIdentityAssignment(auth,{userId,npcFloor,assignedAt,ownerId}){
 ensure(typeof userId==='string'&&userId&&N(npcFloor,1,9007199254740990)&&typeof assignedAt==='string'&&Number.isFinite(Date.parse(assignedAt))&&typeof ownerId==='string'&&ownerId,'identity assignment basis');
 return auth.prepare(assignIdentitySQL).bind(userId,npcFloor,assignedAt,ownerId);
}
function identityDisplay({identityIssued,number,publicUid,isOwner}){
 if(!identityIssued)return null;
 if(isOwner||number===null||number===undefined)return 'ID-'+publicUid;
 ensure(N(number,1),'assigned identity number');
 return 'ID-'+number;
}
// Wall time is the only mode enabled in the delivery snapshot. The 50× branch is
// local arithmetic for future integration; do not alter a shared live clock.
function electionClockMs(mode,{wallMs,gameMs}){
 ensure(mode==='wall'||mode==='game','election clock mode');
 const t=mode==='wall'?wallMs:gameMs;
 ensure(N(t),'authoritative election clock missing');
 return t;
}

function admitStationQueue({arrivals,opensAt,closesAt,lanes,serviceMs}){
 ensure(N(opensAt)&&N(closesAt,opensAt+1)&&N(lanes,1,10000)&&N(serviceMs,1,60000)&&Array.isArray(arrivals),'station throughput inputs');
 const capacity=lanes*Math.floor(60000/serviceMs);
 const clocks=Array(lanes).fill(opensAt);
 const bucketCounts=new Map(),out=[],seen=new Set();
 for(const a of [...arrivals].sort((x,y)=>x.at-y.at||x.ordinal-y.ordinal)){
  ensure(N(a.at)&&N(a.ordinal,1)&&!seen.has(a.ordinal),'invalid or duplicate station arrival');
  seen.add(a.ordinal);
  if(a.at>=closesAt)continue;
  let lane=0;
  for(let i=1;i<lanes;i++)if(clocks[i]<clocks[lane])lane=i;
  let at=Math.max(opensAt,a.at,clocks[lane])+serviceMs;
  let b=Math.floor((at-opensAt)/60000);
  while((bucketCounts.get(b)??0)>=capacity){
   at=opensAt+(++b)*60000+serviceMs;
  }
  if(at>=closesAt)break;
  clocks[lane]=at;
  bucketCounts.set(b,(bucketCounts.get(b)??0)+1);
  out.push({ordinal:a.ordinal,at});
 }
 return {capacity,admitted:out};
}

var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// _lib.js
var STARTING_BALANCE = 100;
var SESSION_SECONDS = 60 * 60 * 24 * 7;
var COOKIE_NAME = "__Host-xile_session";
var PBKDF2_ITERATIONS = 1e5;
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
function randomToken(bytes = 32) {
  const data = crypto.getRandomValues(new Uint8Array(bytes));
  let binary = "";
  data.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
__name(randomToken, "randomToken");
async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
__name(sha256, "sha256");
function toBase64(data) {
  let binary = "";
  data.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}
__name(toBase64, "toBase64");
async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITERATIONS }, key, 256);
  return toBase64(new Uint8Array(bits));
}
__name(passwordHash, "passwordHash");
function equalText(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}
__name(equalText, "equalText");
async function createSession(db, userId) {
  const token = randomToken();
  const tokenHash = await sha256(token);
  const created = /* @__PURE__ */ new Date();
  const expires = new Date(created.getTime() + SESSION_SECONDS * 1e3).toISOString();
  await db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)").bind(tokenHash, userId, expires, created.toISOString()).run();
  return {
    token,
    cookie: `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_SECONDS}`
  };
}
__name(createSession, "createSession");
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
async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
__name(readJson, "readJson");
function clearCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}
__name(clearCookie, "clearCookie");

// api/auth/login.js
async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "\u8BF7\u6C42\u6765\u6E90\u65E0\u6548\uFF0C\u8BF7\u5237\u65B0\u9875\u9762\u540E\u91CD\u8BD5\u3002" }, 403);
  if (!env.XILE_DB) return json({ error: "\u8D26\u6237\u670D\u52A1\u5C1A\u672A\u542F\u7528\u3002" }, 503);
  const body = await readJson(request);
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!/^[a-z0-9_]{3,20}$/.test(username) || password.length > 128) return json({ error: "\u7528\u6237\u540D\u6216\u5BC6\u7801\u4E0D\u6B63\u786E\u3002" }, 401);
  const db = env.XILE_DB;
  const row = await db.prepare("SELECT id, username, password_salt, password_hash, balance FROM users WHERE username = ?").bind(username).first();
  if (!row) return json({ error: "\u7528\u6237\u540D\u6216\u5BC6\u7801\u4E0D\u6B63\u786E\u3002" }, 401);
  const salt = Uint8Array.from(atob(row.password_salt), (char) => char.charCodeAt(0));
  const candidate = await passwordHash(password, salt);
  if (!equalText(candidate, row.password_hash)) return json({ error: "\u7528\u6237\u540D\u6216\u5BC6\u7801\u4E0D\u6B63\u786E\u3002" }, 401);
  const session = await createSession(db, row.id);
  return json({ user: { id: row.id, username: row.username, balance: row.balance } }, 200, { "set-cookie": session.cookie });
}
__name(onRequestPost, "onRequestPost");

// api/auth/logout.js
async function onRequestPost2({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "\u8BF7\u6C42\u6765\u6E90\u65E0\u6548\uFF0C\u8BF7\u5237\u65B0\u9875\u9762\u540E\u91CD\u8BD5\u3002" }, 403);
  if (!env.XILE_DB) return json({ error: "\u8D26\u6237\u670D\u52A1\u5C1A\u672A\u542F\u7528\u3002" }, 503);
  const current = await currentUser(request, env);
  if (current.tokenHash) await env.XILE_DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(current.tokenHash).run();
  return json({ ok: true }, 200, { "set-cookie": clearCookie() });
}
__name(onRequestPost2, "onRequestPost");

// api/auth/register.js
async function onRequestPost3({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "\u8BF7\u6C42\u6765\u6E90\u65E0\u6548\uFF0C\u8BF7\u5237\u65B0\u9875\u9762\u540E\u91CD\u8BD5\u3002" }, 403);
  if (!env.XILE_DB) return json({ error: "\u8D26\u6237\u670D\u52A1\u5C1A\u672A\u542F\u7528\u3002" }, 503);
  const body = await readJson(request);
  if (!body || body.notBijiChu !== true) return json({ error: "\u8BF7\u5148\u52FE\u9009\u201C\u6211\u4E0D\u662F\u6BD4\u9E21\u9664\u201D\u3002" }, 400);
  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return json({ error: "\u7528\u6237\u540D\u9700\u4E3A 3\u201320 \u4F4D\u5B57\u6BCD\u3001\u6570\u5B57\u6216\u4E0B\u5212\u7EBF\u3002" }, 400);
  if (password.length < 10 || password.length > 128) return json({ error: "\u5BC6\u7801\u957F\u5EA6\u9700\u4E3A 10\u2013128 \u4E2A\u5B57\u7B26\u3002" }, 400);
  const db = env.XILE_DB;
  const id = crypto.randomUUID();
  const createdAt = (/* @__PURE__ */ new Date()).toISOString();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const saltText = toBase64(salt);
  const hash = await passwordHash(password, salt);
  try {
    const identityEnabled=env.XILE_CIVIC_IDENTITY_NUMBERS==="enabled";
    const numberBasis=identityEnabled?await readNpcIdentityFloor(env.XILE_WORLD_DB):null;
    const blankProfile="{\"bag\":{},\"energy\":70,\"firm\":null,\"role\":null,\"xp\":{},\"work\":null,\"suspended\":false,\"review\":[],\"history\":[]}";
    await db.batch([
      db.prepare("INSERT INTO users (id, username, password_salt, password_hash, balance, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, username, saltText, hash, STARTING_BALANCE, createdAt),
      ...(identityEnabled?[prepareIdentityAssignment(db,{userId:id,npcFloor:numberBasis,assignedAt:createdAt,ownerId:env.XILE_OWNER_UID})]:[]),
      // In the admitted formal epoch, create a native role in the same atomic
      // batch as the new account. Pre-world/V1 registration keeps the original
      // canonical blank shape so the bootstrap and V1 reset guard still work.
      db.prepare(`INSERT INTO society_entities (kind,entity_id,revision,body)
       SELECT 'people',?,0,CASE WHEN EXISTS(
        SELECT 1 FROM society_world w JOIN society_receipts r
          ON r.actor='' AND r.request_id='national-initial-world.formal.v2'
          AND r.command='initial-national-world' AND r.delta=0 AND r.version=2
        WHERE w.singleton=1 AND w.version>=r.version AND typeof(r.world_ms)='integer'
          AND r.world_ms>=0 AND json_extract(w.body,'$.format')=2
          AND json_type(w.body,'$.now')='integer' AND json_extract(w.body,'$.now')>=r.world_ms
       ) THEN json_set(?,'$.cid',?,'$.generation',1,'$.health',100) ELSE ? END`)
       .bind(id,blankProfile,crypto.randomUUID(),blankProfile),
      db.prepare(`INSERT INTO wallet_ledger (id, user_id, amount, kind, reference_id, description, created_at)
        VALUES (?, ?, ?, 'welcome', ?, '\u65B0\u73A9\u5BB6\u6CE8\u518C\u5956\u52B1', ?)`).bind(crypto.randomUUID(), id, STARTING_BALANCE, id, createdAt)
    ]);
  } catch {
    const exists = await db.prepare("SELECT 1 AS found FROM users WHERE username = ?").bind(username).first();
    if (exists) return json({ error: "\u8FD9\u4E2A\u7528\u6237\u540D\u5DF2\u7ECF\u88AB\u4F7F\u7528\u3002" }, 409);
    return json({ error: "\u6CE8\u518C\u6682\u65F6\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002" }, 503);
  }
  const session = await createSession(db, id);
  return json({ user: { id, username, balance: STARTING_BALANCE }, welcomeBonus: STARTING_BALANCE }, 201, { "set-cookie": session.cookie });
}
__name(onRequestPost3, "onRequestPost");

// api/telecom.js
const telecomId=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const validSDP=s=>typeof s==='string'&&s.length<=24000&&/^v=0\r?\n/.test(s)&&/(?:^|\n)m=audio\s/.test(s)&&!/(?:^|\n)m=(?:video|application)\s/.test(s);
const postError=(error,status)=>json({error},status);
const adminCredentialHeaders={'cache-control':'private,no-store','x-content-type-options':'nosniff'};
const adminCredentialError=(error,status,code)=>json({error,code},status,adminCredentialHeaders);
async function readAdminCredentialInput(request){
 if(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')return null;
 const reader=request.body?.getReader();if(!reader)return null;
 const dec=new TextDecoder('utf-8',{fatal:true});let size=0,raw='';
 try{
  for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>4096){await reader.cancel();return null;}raw+=dec.decode(x.value,{stream:true});}
  return JSON.parse(raw+dec.decode());
 }catch{return null;}
}
async function telecomScopedAdminSim({db,actor,target,input,requestId,reason,tokenHash,now,selfService=false}){
 if(selfService&&(actor!==target.id||input.action!=='issue'))return adminCredentialError('仅可为本人申领。',403,'SELF_SIM_SCOPE');
 const {action,carrierId,uid}=input;
 const prior=()=>db.prepare(`SELECT target_id,carrier_id,action,reason,issued_before
  FROM xile_telecom_carrier_sim_event WHERE actor_id=? AND request_id=?`).bind(actor,requestId).first();
 const answer=async(p,replayed)=>{
  if(p.target_id!==target.id||p.carrier_id!==carrierId||p.action!==action||p.reason!==reason)
   return adminCredentialError('请求编号已被另一次操作使用。',409,'REQUEST_ID_MISMATCH');
  const card=await db.prepare(`SELECT sim_id,phone_number,legacy_routing,active FROM xile_telecom_sim_status
   WHERE user_id=? AND carrier_id=?`).bind(target.id,carrierId).first();
  if(!card)return adminCredentialError('操作未找到对应手机卡，请刷新重试。',503,'SIM_READBACK_UNAVAILABLE');
  return json({ok:true,uid,kind:'sim',carrierId,simId:card.sim_id,number:card.phone_number,routable:card.legacy_routing===1&&card.active===1,
   state:card.active===1?'issued':'revoked',changed:Boolean(p.issued_before)!==(action==='issue'),replayed},200,adminCredentialHeaders);
 };
 const known=await prior();if(known)return answer(known,true);
 const sql=`INSERT INTO xile_telecom_carrier_sim_event(actor_id,target_id,public_uid,request_id,carrier_id,action,reason,issued_before,decided_at)
  SELECT ?1,n.user_id,n.public_uid,?3,?4,?5,?6,COALESCE((SELECT active FROM xile_telecom_sim_status WHERE user_id=n.user_id AND carrier_id=?4),
  EXISTS(SELECT 1 FROM xile_telecom_effective_profile p JOIN xile_telecom_carrier_choice c USING(user_id)
   WHERE p.user_id=n.user_id AND p.sim_at IS NOT NULL AND c.carrier_id=?4
    AND NOT EXISTS(SELECT 1 FROM xile_telecom_sim_registry WHERE user_id=n.user_id AND legacy_routing=1))),?7
 FROM player_uids n JOIN users u ON u.id=n.user_id WHERE n.user_id=?2 AND n.public_uid=?9
 AND EXISTS(SELECT 1 FROM sessions s WHERE s.user_id=?1 AND s.token_hash=?8 AND s.expires_at>?7)
 AND (?10=0 OR (n.user_id=?1 AND EXISTS(SELECT 1 FROM xile_telecom_effective_profile p WHERE p.user_id=n.user_id AND p.identity_at IS NOT NULL AND
   (p.sim_admin_action IS NOT 'revoke' OR EXISTS(SELECT 1 FROM xile_telecom_sim_registry r WHERE r.user_id=n.user_id AND r.legacy_routing=1)))
   AND (SELECT e.action FROM xile_telecom_carrier_sim_event e WHERE e.target_id=n.user_id AND e.carrier_id=?4 ORDER BY e.seq DESC LIMIT 1) IS NOT 'revoke'))
 ON CONFLICT(actor_id,request_id) DO NOTHING`;
 let written;
 try{written=await db.prepare(sql).bind(actor,target.id,requestId,carrierId,action,reason,now,tokenHash,Number(uid)-100000,selfService?1:0).run();}
 catch(e){
  const message=String(e);
  if(message.includes('xile_sim_request_used'))return adminCredentialError('请求编号已被另一次操作使用。',409,'REQUEST_ID_MISMATCH');
  if(message.includes('xile_sim_legacy_carrier_unassigned'))return adminCredentialError('原号码尚未登记运营商，请先在营业厅选择其运营商。',409,'SIM_CARRIER_UNASSIGNED');
  if(message.includes('xile_sim_selected_not_active'))return adminCredentialError('该运营商没有有效手机卡可撤销，其他运营商的卡不受影响。',409,'SIM_NOT_ACTIVE');
  if(message.includes('xile_sim_state_changed'))return adminCredentialError('手机卡状态刚发生变化，请刷新后重试。',409,'SIM_STATE_CHANGED');
  throw e;
 }
 const row=await prior();
 if(!row&&selfService)return adminCredentialError('需要有效身份证；已撤销的卡请联系站长恢复。',409,'SELF_SIM_INELIGIBLE');
 if(!row||written?.success!==true)return adminCredentialError('会话已过期或目标已失效，请刷新后重试。',409,'CREDENTIAL_TARGET_CHANGED');
 return answer(row,!(written.meta?.changes>0));
}
async function telecomOwnSimCards(db,id,self){
 const data=await db.prepare(`SELECT sim_id,carrier_id,phone_number,active,legacy_routing FROM xile_telecom_sim_status
   WHERE user_id=? ORDER BY legacy_routing DESC,carrier_id`).bind(id).all();
 if(!data?.success)return [];
 const cards=(data.results??[]).map(x=>({simId:x.sim_id,carrierId:x.carrier_id,number:x.phone_number,
  state:x.active===1?'issued':'revoked',routable:x.legacy_routing===1&&x.active===1,legacy:x.legacy_routing===1}));
 if(!cards.some(x=>x.legacy)&&self.sim_at){
  const pref=await db.prepare('SELECT carrier_id FROM xile_telecom_carrier_choice WHERE user_id=?').bind(id).first();
  cards.unshift({simId:null,carrierId:pref?.carrier_id??null,number:'G-'+self.uid,state:'issued',routable:true,legacy:true});
 }
 return cards;
}

async function telecomAdminCredentials(request,env){
 if(request.method!=='POST')return json({error:'请用 POST 提交凭证操作。'},405,{...adminCredentialHeaders,Allow:'POST'});
 if(!sameOrigin(request)||['cross-site','same-site'].includes(request.headers.get('Sec-Fetch-Site')))
  return adminCredentialError('请求来源无效。',403,'ORIGIN_DENIED');
 const {user,tokenHash,error}=await currentUser(request,env);
 if(!user)return adminCredentialError(error||'请登录你的游戏账户。',error?503:401,'LOGIN_REQUIRED');
 if(!env.XILE_OWNER_UID||user.id!==env.XILE_OWNER_UID)
  return adminCredentialError('此操作仅限超级管理员。',403,'SUPER_ADMIN_REQUIRED');
 const input=await readAdminCredentialInput(request);
 if(!input||Array.isArray(input)||typeof input!=='object'||Object.keys(input).length!==(input.kind==='sim'?6:5)||
  !['action','kind','uid','reason','requestId'].every(k=>Object.hasOwn(input,k))||
  !['issue','revoke'].includes(input.action)||!['identity','sim'].includes(input.kind)||
  typeof input.uid!=='string'||!(/^[1-9][0-9]{5,15}$/).test(input.uid)||
  !Number.isSafeInteger(Number(input.uid))||Number(input.uid)<=100000||
  typeof input.reason!=='string'||typeof input.requestId!=='string'||!telecomId.test(input.requestId))
  return adminCredentialError('请检查凭证类别、操作、游戏 UID 和请求编号。',400,'INVALID_CREDENTIAL_REQUEST');
 if(input.kind==='sim'&&(!Object.hasOwn(input,'carrierId')||!['federal','huacheng','xielian'].includes(input.carrierId)))
  return adminCredentialError('请选择有效的游戏手机卡运营商。',400,'SIM_CARRIER_REQUIRED');
 const reason=input.reason.trim().normalize('NFC');
 if(!reason||[...reason].length>280||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(reason))
  return adminCredentialError('请填写 1 至 280 字的处理理由，不要使用控制字符。',400,'INVALID_CREDENTIAL_REASON');
 const db=typeof env.XILE_DB.withSession==='function'?env.XILE_DB.withSession('first-primary'):env.XILE_DB;
 const now=new Date().toISOString(),actor=user.id,requestId=input.requestId.toLowerCase();
 const {kind,action}=input;
 const target=await db.prepare(`SELECT n.user_id id FROM player_uids n JOIN users u ON u.id=n.user_id
  WHERE n.public_uid=?`).bind(Number(input.uid)-100000).first();
 if(!target)return adminCredentialError('找不到这个游戏 UID。',404,'TARGET_NOT_FOUND');
 if(kind==='sim')return telecomScopedAdminSim({db,actor,target,input,requestId,reason,tokenHash,now});
 if(await db.prepare('SELECT 1 FROM xile_telecom_carrier_sim_event WHERE actor_id=? AND request_id=?').bind(actor,requestId).first())
  return adminCredentialError('请求编号已被另一次操作使用。',409,'REQUEST_ID_MISMATCH');
 const prior=()=>db.prepare('SELECT target_id,kind,action,reason,issued_before FROM xile_telecom_admin_credential_event WHERE actor_id=? AND request_id=?').bind(actor,requestId).first();
 const answer=async (p,replayed)=>{
  if(p.target_id!==target.id||p.kind!==kind||p.action!==action||p.reason!==reason)
   return adminCredentialError('请求编号已被另一次操作使用。',409,'REQUEST_ID_MISMATCH');
  const state=await telecomSelf(db,target.id);
  const issued=Boolean(kind==='identity'?state?.identity_at:state?.sim_at);
  return json({ok:true,uid:input.uid,kind,state:issued?'issued':'revoked',changed:Boolean(p.issued_before)!==(action==='issue'),replayed},200,adminCredentialHeaders);
 };
 const before=await prior();if(before)return answer(before,true);
 const log=db.prepare(`INSERT INTO xile_telecom_admin_credential_event(actor_id,target_id,request_id,kind,action,reason,issued_before,decided_at)
  SELECT ?1,n.user_id,?3,?4,?5,?6,CASE ?4 WHEN 'identity' THEN e.identity_at IS NOT NULL ELSE e.sim_at IS NOT NULL END,?7
  FROM player_uids n JOIN users u ON u.id=n.user_id JOIN xile_telecom_effective_profile e ON e.user_id=n.user_id
  WHERE n.user_id=?2 AND n.public_uid=?9 AND EXISTS(SELECT 1 FROM sessions s WHERE s.user_id=?1 AND s.token_hash=?8 AND s.expires_at>?7)
  ON CONFLICT(actor_id,request_id) DO NOTHING`).bind(actor,target.id,requestId,kind,action,reason,now,tokenHash,Number(input.uid)-100000);
 const statements=[log];
 if(kind==='identity'&&action==='issue'&&target.id!==env.XILE_OWNER_UID&&env.XILE_CIVIC_IDENTITY_NUMBERS==='enabled'){
  const assigned=await db.prepare('SELECT 1 FROM xile_player_identity_number WHERE user_id=?').bind(target.id).first();
  if(!assigned){
   let floor;try{floor=await readNpcIdentityFloor(env.XILE_WORLD_DB);}catch{
    return adminCredentialError('目前无法核对身份号码序列，未签发身份证。',503,'IDENTITY_SEQUENCE_UNAVAILABLE');
   }
   const guarded=assignIdentitySQL.replace('WHERE n.user_id=?1 AND n.user_id<>?4',
    `WHERE n.user_id=?1 AND n.user_id<>?4 AND EXISTS(SELECT 1 FROM xile_telecom_admin_credential_event
     WHERE target_id=n.user_id AND actor_id=?6 AND request_id=?5 AND kind='identity' AND action='issue' AND reason=?7)`);
   statements.push(db.prepare(guarded).bind(target.id,floor,now,env.XILE_OWNER_UID,requestId,actor,reason));
  }
 }
 let written;
 try{written=await db.batch(statements);}catch(e){if(String(e).includes('xile_sim_request_used'))
  return adminCredentialError('请求编号已被另一次操作使用。',409,'REQUEST_ID_MISMATCH');throw e;}
 if(written?.length!==statements.length||written.some(r=>r.success!==true))
  return adminCredentialError('操作没有成功保存。',503,'CREDENTIAL_WRITE_UNAVAILABLE');
 const row=await prior();
 if(!row)return adminCredentialError('会话已过期或目标已失效，请刷新后重试。',409,'CREDENTIAL_TARGET_CHANGED');
 return answer(row,!(written[0].meta?.changes>0));
}

async function telecomSelf(db,id){
 return db.prepare(`SELECT CAST(n.public_uid+100000 AS TEXT) AS uid,t.identity_at,t.sim_at,t.identity_admin_action,t.sim_admin_action
 FROM player_uids n LEFT JOIN xile_telecom_effective_profile t ON t.user_id=n.user_id WHERE n.user_id=?`).bind(id).first();
}
const voiceRate=async db=>Number((await db.prepare('SELECT cents FROM xile_telecom_voice_policy WHERE singleton=1 AND enabled=1').first())?.cents||0);
const voicePaidThrough=(start,minutes)=>Number.isSafeInteger(start)&&Number.isSafeInteger(minutes)&&minutes>0?new Date(start+60000*minutes).toISOString():null;
const voiceStateSql=`SELECT c.voice_centi,c.offer,c.answer,c.state,c.expires_at,c.sender,c.recipient,
 p.started_ms,COALESCE((SELECT max(minute) FROM xile_telecom_voice_debit WHERE call_id=c.id),0) AS paid_minute,
 CASE WHEN c.sender_sim_id IS NULL THEN EXISTS(SELECT 1 FROM xile_telecom_effective_profile x WHERE x.user_id=c.sender AND x.sim_at IS NOT NULL)
 ELSE EXISTS(SELECT 1 FROM xile_telecom_sim_status s WHERE s.sim_id=c.sender_sim_id AND s.user_id=c.sender AND s.active=1) END AS from_active,
 CASE WHEN c.recipient_sim_id IS NULL THEN EXISTS(SELECT 1 FROM xile_telecom_effective_profile x WHERE x.user_id=c.recipient AND x.sim_at IS NOT NULL)
 ELSE EXISTS(SELECT 1 FROM xile_telecom_sim_status s WHERE s.sim_id=c.recipient_sim_id AND s.user_id=c.recipient AND s.active=1) END AS to_active
 FROM telecom_calls c LEFT JOIN xile_telecom_voice_pulse p ON p.call_id=c.id WHERE c.id=? AND (c.sender=? OR c.recipient=?)`;
async function voiceMeter(db,callId,id,time,now){
 const read=()=>db.prepare(voiceStateSql).bind(callId,id,id).first();
 const c=await read();
 if(!c)return postError('找不到这通电话。',404);
 if(c.state!=='answered'||c.expires_at<=now||c.voice_centi<1||!c.answer||c.offer==='no-audio')return postError('这通电话没有可计费的语音连接。',409);
 const end=()=>db.prepare("UPDATE telecom_calls SET state='ended',updated_at=?,expires_at=? WHERE id=? AND (sender=? OR recipient=?) AND state='answered'").bind(now,now,callId,id,id).run();
 if(!c.from_active||!c.to_active){await end();return postError('该通话使用的手机卡已停用。',409);}
 if(c.started_ms!==null&&time>c.started_ms+60000*c.paid_minute+20000){await end();return postError('语音连接中断，未继续扣费，请重新拨打。',409);}
 const send=c.sender===id, cutoff=time-24000, from=send?time:null,to=send?null:time;
 try{
  await db.batch([
   db.prepare(`INSERT INTO xile_telecom_voice_pulse(call_id,sender_ms,recipient_ms)
   SELECT id,?,? FROM telecom_calls WHERE id=? AND (sender=? OR recipient=?) AND state='answered' AND expires_at>? AND voice_centi>0 AND answer IS NOT NULL AND offer<>'no-audio'
   ON CONFLICT(call_id) DO UPDATE SET
    sender_ms=max(COALESCE(excluded.sender_ms,0),COALESCE(xile_telecom_voice_pulse.sender_ms,0)),
    recipient_ms=max(COALESCE(excluded.recipient_ms,0),COALESCE(xile_telecom_voice_pulse.recipient_ms,0)),
    started_ms=COALESCE(xile_telecom_voice_pulse.started_ms,CASE
     WHEN max(COALESCE(excluded.sender_ms,0),COALESCE(xile_telecom_voice_pulse.sender_ms,0))>=?
      AND max(COALESCE(excluded.recipient_ms,0),COALESCE(xile_telecom_voice_pulse.recipient_ms,0))>=?
     THEN ? ELSE NULL END)`).bind(from,to,callId,id,id,now,cutoff,cutoff,time),
   db.prepare(`INSERT INTO xile_telecom_voice_debit(call_id,minute,cents,at_ms)
    SELECT c.id,COALESCE(d.minute,0)+1,c.voice_centi,?
    FROM telecom_calls c JOIN xile_telecom_voice_pulse p ON c.id=p.call_id
    LEFT JOIN xile_telecom_voice_debit d ON d.call_id=c.id AND d.minute=(SELECT MAX(minute) FROM xile_telecom_voice_debit WHERE call_id=c.id)
    WHERE c.id=? AND (c.sender=? OR c.recipient=?) AND c.state='answered' AND c.expires_at>? AND c.voice_centi>0
     AND p.sender_ms>=? AND p.recipient_ms>=? AND ? BETWEEN p.started_ms+60000*COALESCE(d.minute,0) AND p.started_ms+60000*COALESCE(d.minute,0)+20000
    ON CONFLICT(call_id,minute) DO NOTHING`).bind(time,callId,id,id,now,cutoff,cutoff,time)
  ]);
 }catch(e){
  const issue=String(e);
  if(issue.includes('xile_voice_balance_insufficient')){await end();return postError(send?'拨出卡话费不足，通话已结束。':'对方的拨出卡话费不足，通话已结束。',409);}
  if(issue.includes('xile_credential_sim_inactive')){await end();return postError('该通话使用的手机卡已停用。',409);}
  throw e;
 }
 const result=await read();
 if(result?.state!=='answered'||result.expires_at<=now)return postError('这通电话已结束。',409);
 return json({ok:true,paidThrough:voicePaidThrough(result.started_ms,result.paid_minute)});
}
async function telecomSnapshot(db,id,now,env){
 const self=await telecomSelf(db,id);
 if(!self)return null;
 const owner=env.XILE_OWNER_UID===id;
 const assigned=env.XILE_CIVIC_IDENTITY_NUMBERS==='enabled'&&!owner
  ?await db.prepare('SELECT number FROM xile_player_identity_number WHERE user_id=?').bind(id).first():null;
 const idCard=identityDisplay({identityIssued:!!self.identity_at,number:assigned?.number,publicUid:self.uid,isOwner:owner}),simCards=await telecomOwnSimCards(db,id,self),sim=(self.sim_at||simCards.some(c=>c.state==='issued'))?'G-'+self.uid:null;
 const voiceRateCenti=await voiceRate(db)||null;
 if(!sim)return {uid:self.uid,idCard,sim,simCards,messages:[],calls:[],iceServers:[],stateOnlyCalls:true,voiceRateCenti};
 const messages=await db.prepare(`SELECT m.id,
 CASE WHEN m.sender=? THEN 'sent' ELSE 'incoming' END AS direction,
 'G-'||CAST(n.public_uid+100000 AS TEXT) AS peer,u.username AS peerName,m.body AS text,m.created_at AS createdAt
 FROM telecom_sms m JOIN users u ON u.id=CASE WHEN m.sender=? THEN m.recipient ELSE m.sender END
 JOIN player_uids n ON n.user_id=u.id WHERE m.sender=? OR m.recipient=?
 ORDER BY m.created_at DESC,m.id DESC LIMIT 100`).bind(id,id,id,id).all();
 const calls=await db.prepare(`SELECT c.id,
 CASE WHEN c.sender=? THEN 'sent' ELSE 'incoming' END AS direction,
 CASE WHEN c.sender=? THEN COALESCE(c.dialed_number,dst.phone_number) ELSE src.phone_number END AS peerExact,
 CASE WHEN c.sender=? THEN src.phone_number ELSE dst.phone_number END AS localNumber,
 'G-'||CAST(n.public_uid+100000 AS TEXT) AS peer,u.username AS peerName,
 CASE WHEN c.state IN ('ringing','answered') AND c.expires_at<=? THEN 'expired' ELSE c.state END AS state,
 CASE WHEN c.state IN ('ringing','answered') AND c.expires_at>? THEN NULLIF(c.offer,'no-audio') ELSE NULL END AS offer,
 CASE WHEN c.state='answered' AND c.expires_at>? THEN c.answer ELSE NULL END AS answer,c.created_at AS createdAt,
 c.voice_centi>0 AS metered,m.started_ms,COALESCE((SELECT MAX(minute) FROM xile_telecom_voice_debit WHERE call_id=c.id),0) AS paid_minute
 FROM telecom_calls c LEFT JOIN xile_telecom_voice_pulse m ON m.call_id=c.id JOIN users u ON u.id=CASE WHEN c.sender=? THEN c.recipient ELSE c.sender END
 LEFT JOIN xile_telecom_sim_registry src ON src.sim_id=c.sender_sim_id
 LEFT JOIN xile_telecom_sim_registry dst ON dst.sim_id=c.recipient_sim_id
 JOIN player_uids n ON n.user_id=u.id WHERE c.sender=? OR c.recipient=?
 ORDER BY c.created_at DESC,c.id DESC LIMIT 24`).bind(id,id,id,now,now,now,id,id,id).all();
 return {uid:self.uid,idCard,sim,simCards,messages:messages.results||[],calls:(calls.results||[]).map(({peerExact,started_ms,paid_minute,...c})=>({...c,peer:peerExact??c.peer,metered:!!c.metered,paidThrough:voicePaidThrough(started_ms,paid_minute)})),iceServers:[],stateOnlyCalls:true,voiceRateCenti};
}
async function telecomHandle(request,env,write){
 if(write&&!sameOrigin(request))return postError('请求来源无效。',403);
 const {user,error,tokenHash}=await currentUser(request,env);
 if(!user)return postError(error||'请登录你的游戏账户。',error?503:401);
 const db=env.XILE_DB,id=user.id,time=Date.now(),now=new Date(time).toISOString();
 const snapshot=()=>telecomSnapshot(db,id,now,env);
 const self=await telecomSelf(db,id);
 if(!self)return postError('找不到游戏 UID。',409);
 if(!write)return json(await snapshot());
 const input=await readJson(request),action=input?.action;
 if(!['apply-id','apply-sim','sms','dial','answer','decline','hangup','voice-meter'].includes(action)||typeof input?.requestId!=='string'||!telecomId.test(input.requestId))return postError('操作或请求编号无效。',400);
 const requestId=input.requestId.toLowerCase();
 const ok=async()=>json({ok:true,...await snapshot()});
 if(action==='apply-id'){
  if(self.identity_admin_action==='revoke')return postError('身份证已被撤销，请联系站长重新签发。',409);
  const statements=[];
  if(env.XILE_CIVIC_IDENTITY_NUMBERS==='enabled'&&id!==env.XILE_OWNER_UID){
   const existing=await db.prepare('SELECT 1 FROM xile_player_identity_number WHERE user_id=?').bind(id).first();
   if(!existing)statements.push(prepareIdentityAssignment(db,{userId:id,npcFloor:await readNpcIdentityFloor(env.XILE_WORLD_DB),assignedAt:now,ownerId:env.XILE_OWNER_UID}));
  }
  statements.push(db.prepare(`INSERT INTO telecom_profiles(user_id,identity_at) SELECT ?,? WHERE EXISTS(SELECT 1 FROM xile_telecom_effective_profile WHERE user_id=? AND identity_admin_action IS NOT 'revoke') ON CONFLICT(user_id) DO UPDATE SET identity_at=excluded.identity_at WHERE telecom_profiles.identity_at=''`).bind(id,now,id));
  await db.batch(statements);
  return ok();
 }
 if(action==='apply-sim'){
  if(Object.hasOwn(input,'carrierId')){
   if(Object.keys(input).length!==3||!['federal','huacheng','xielian'].includes(input.carrierId))return postError('请选择运营商，只能为本人申领。',400);
   if(!self.identity_at)return postError('请先申领有效的联邦身份证。',409);
   const scoped=await telecomScopedAdminSim({db,actor:id,target:{id},input:{uid:self.uid,carrierId:input.carrierId,action:'issue'},requestId,reason:'玩家自助申领手机卡',tokenHash,now,selfService:true});
   if(!scoped.ok)return scoped;
   return json({...await snapshot(),...await scoped.json()});
  }
  if(self.sim_at)return ok();
  if(self.sim_admin_action==='revoke')return postError('手机卡已被撤销，请联系站长重新签发。',409);
  if(!self.identity_at)return postError('请先在市民服务处申领联邦身份证。',409);
  await db.prepare("UPDATE telecom_profiles SET sim_at=? WHERE user_id=? AND sim_at IS NULL AND EXISTS(SELECT 1 FROM xile_telecom_effective_profile WHERE user_id=? AND identity_at IS NOT NULL AND sim_admin_action IS NOT 'revoke')").bind(now,id,id).run();
  return ok();
 }
 const voiceEligible=action==='sms'?false:!!(await db.prepare('SELECT 1 FROM xile_telecom_voice_eligible WHERE user_id=?').bind(id).first());
 if(action==='sms'&&!self.sim_at)return postError('此号码没有可用于旧版短信的主卡，请在营业厅选择支持短信的手机卡。',409);
 if(action!=='sms'&&!voiceEligible)return postError('请先到营业厅办理有效的游戏手机卡。',409);
 if(action==='sms'||action==='dial'){
  const to=typeof input.to==='string'?input.to.trim().toUpperCase():'';
  const normalized=to.match(/^(?:G-)?([0-9]{6,16})$/)?.[1];
  const exact=/^G-[FHX]-[0-9]{6,16}$/.test(to);
  if(!normalized&&!(action==='dial'&&exact))return postError('请输入完整游戏号码，例如 G-100001 或 G-H-100001。',400);
  const targetUid=normalized&&Number.isSafeInteger(Number(normalized))?Number(normalized)-100000:null;
  const dialedNumber=exact?to:'G-'+normalized;
  let p,source=null;
  if(action==='dial'){
   if(Object.hasOwn(input,'simId')){
    if(typeof input.simId!=='string'||!/^SIM-[0-9a-f]{32}$/.test(input.simId))return postError('请重新选择呼出手机卡。',400);
    source=await db.prepare('SELECT sim_id FROM xile_telecom_sim_status WHERE sim_id=? AND user_id=? AND active=1').bind(input.simId,id).first();
    if(!source)return postError('选中的呼出卡已停用或不属于你。',409);
   }else{
    source=await db.prepare('SELECT sim_id FROM xile_telecom_sim_status WHERE user_id=? AND active=1 ORDER BY legacy_routing DESC,carrier_id LIMIT 1').bind(id).first();
    if(!source&&!self.sim_at)return postError('请先到营业厅办理有效的游戏手机卡。',409);
   }
   p=await db.prepare('SELECT user_id AS id,active,sim_id FROM xile_telecom_sim_status WHERE phone_number=?').bind(dialedNumber).first();
   if(!exact&&!p?.active){
    p=await db.prepare(`SELECT n.user_id AS id,1 AS active,
     (SELECT sim_id FROM xile_telecom_sim_status s WHERE s.user_id=n.user_id AND s.active=1 ORDER BY s.legacy_routing DESC,s.carrier_id LIMIT 1) AS sim_id
     FROM player_uids n JOIN xile_telecom_voice_eligible v ON v.user_id=n.user_id WHERE n.public_uid=?`).bind(targetUid).first();
   }
  }else p=await db.prepare('SELECT n.user_id AS id,t.sim_at AS active FROM player_uids n LEFT JOIN xile_telecom_effective_profile t ON t.user_id=n.user_id WHERE n.public_uid=?').bind(targetUid).first();
  if(p?.id===id)return postError('不能拨打或向自己的游戏号码发送短信。',400);
  if(!p?.active)return postError(action==='dial'?'该游戏号码没有已启用的手机卡。':'对方没有可用于旧版短信的主卡。',404);
  const contact=p.id;
  if(action==='sms'){
   const message=typeof input.text==='string'?input.text.trim():'';
   if(!message||[...message].length>600)return postError('短信须为 1 至 600 字。',400);
   const moderation=await db.prepare('SELECT reason FROM mail_restrictions WHERE uid=?').bind(id).first();
   if(moderation)return postError('当前账户的站内通信权限受限。',403);
   const since=new Date(time-60000).toISOString();
   const expected=Number.isSafeInteger(input.expectedSmsCenti)&&input.expectedSmsCenti>=1&&input.expectedSmsCenti<=10000?input.expectedSmsCenti:-1;
   try{
    await db.prepare(`INSERT INTO telecom_sms(id,request_id,sender,recipient,body,created_at)
      SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM telecom_sms WHERE sender=? AND created_at>=?)<10
      AND EXISTS (SELECT 1 FROM xile_telecom_billing_policy WHERE singleton=1 AND (sms_enabled=0 OR sms_centi=?))
      ON CONFLICT(sender,request_id) DO NOTHING`).bind(crypto.randomUUID(),requestId,id,contact,message,now,id,since,expected).run();
   }catch(error){
    if(String(error).includes('telecom_prepaid_insufficient'))return json({error:'话费余额不足，请先充值。',code:'PREPAID_INSUFFICIENT'},409);
    throw error;
   }
   const receipt=await db.prepare('SELECT recipient,body FROM telecom_sms WHERE sender=? AND request_id=?').bind(id,requestId).first();
   if(!receipt){
    const tariff=await db.prepare('SELECT sms_enabled,sms_centi FROM xile_telecom_billing_policy WHERE singleton=1').first();
    if(!tariff)return json({error:'暂时无法确认短信资费。',code:'SMS_PRICING_UNAVAILABLE'},503);
    if(tariff.sms_enabled===1&&expected!==tariff.sms_centi)
     return json({error:'短信费率未确认或已更新，请刷新话费设置后重新确认。',code:'SMS_RATE_CONFIRMATION_REQUIRED',smsCenti:tariff.sms_centi},409);
    return postError('短信发送太频繁，请稍后再试。',429);
   }
   if(receipt.recipient!==contact||receipt.body!==message)return postError('请求编号已被另一次操作使用。',409);
   return ok();
  }
  if(input.offer!=null&&!validSDP(input.offer))return postError('语音信号无效，请检查浏览器麦克风。',400);
  const offer=input.offer??'no-audio';
  const cents=offer==='no-audio'?0:await voiceRate(db);
  if(cents>0&&input.expectedVoiceCenti!==cents)return json({error:'请确认通话费率后再拨打。',code:'VOICE_RATE_CONFIRMATION_REQUIRED',voiceRateCenti:cents},409);
  const moderation=await db.prepare('SELECT reason FROM mail_restrictions WHERE uid=?').bind(id).first();
  if(moderation)return postError('当前账户的站内通信权限受限。',403);
  const expiry=new Date(time+75000).toISOString(),since=new Date(time-60000).toISOString();
  await db.prepare(`INSERT INTO telecom_calls(id,request_id,sender,recipient,state,offer,created_at,updated_at,expires_at,sender_sim_id,recipient_sim_id,dialed_number,voice_centi)
   SELECT ?,?,?,?,'ringing',?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM telecom_calls WHERE sender=? AND created_at>=?)<5
   AND NOT EXISTS (SELECT 1 FROM telecom_calls WHERE state IN ('ringing','answered') AND expires_at>? AND (sender IN (?,?) OR recipient IN (?,?)))
   ON CONFLICT(sender,request_id) DO NOTHING`).bind(crypto.randomUUID(),requestId,id,contact,offer,now,now,expiry,source?.sim_id??null,p.sim_id??null,dialedNumber,cents,id,since,now,id,contact,id,contact).run();
  const receipt=await db.prepare('SELECT recipient,offer,sender_sim_id,recipient_sim_id,dialed_number,voice_centi FROM telecom_calls WHERE sender=? AND request_id=?').bind(id,requestId).first();
  if(!receipt)return postError('线路忙或呼叫太频繁，请稍后再试。',409);
  if(receipt.recipient!==contact||receipt.offer!==offer||receipt.sender_sim_id!==(source?.sim_id??null)||receipt.recipient_sim_id!==(p.sim_id??null)||receipt.dialed_number!==dialedNumber||receipt.voice_centi!==cents)return postError('请求编号已被另一次操作使用。',409);
  return ok();
 }
 if(typeof input.id!=='string'||!telecomId.test(input.id))return postError('呼叫编号无效。',400);
 if(action==='voice-meter')return voiceMeter(db,input.id,id,time,now);
 const call=await db.prepare('SELECT sender,recipient,state,answer,expires_at FROM telecom_calls WHERE id=? AND (sender=? OR recipient=?)').bind(input.id,id,id).first();
 if(!call)return postError('找不到这通电话。',404);
 if(action==='answer'){
  if(call.recipient!==id||(input.answer!=null&&!validSDP(input.answer)))return postError('只有接听人可发送有效应答。',403);
  const answer=input.answer??null;
  if(call.state==='answered'&&call.answer===answer&&call.expires_at>now)return ok();
  const result=await db.prepare(`UPDATE telecom_calls SET state='answered',answer=?,updated_at=?,expires_at=?
   WHERE id=? AND recipient=? AND state='ringing' AND expires_at>?`)
   .bind(answer,now,new Date(time+30*60000).toISOString(),input.id,id,now).run();
  if(!result.meta?.changes)return postError('这通呼叫已结束或超时。',409);
  return ok();
 }
 if(action==='decline'){
  if(call.recipient!==id)return postError('只能拒接打给自己的电话。',403);
  if(call.state==='declined')return ok();
  const result=await db.prepare("UPDATE telecom_calls SET state='declined',updated_at=?,expires_at=? WHERE id=? AND recipient=? AND state='ringing' AND expires_at>?").bind(now,now,input.id,id,now).run();
  if(!result.meta?.changes)return postError('这通呼叫已结束。',409);
  return ok();
 }
 await db.prepare("UPDATE telecom_calls SET state='ended',updated_at=?,expires_at=? WHERE id=? AND (sender=? OR recipient=?) AND state IN ('ringing','answered')").bind(now,now,input.id,id,id).run();
 return ok();
}
const onRequestTelecomGet=({request,env})=>telecomHandle(request,env,false);
const onRequestTelecomPost=({request,env})=>telecomHandle(request,env,true);


export default {async fetch(request,env){
 const u=new URL(request.url),host=u.hostname;
 if(!['xn--fjqs1p.shop','www.xn--fjqs1p.shop'].includes(host))return new Response(null,{status:404});
 try {
  if(u.pathname==='/api/auth/register'&&request.method==='POST')return await onRequestPost3({request,env});
  if(u.pathname==='/api/telecom/admin-credentials'&&!u.search)return await telecomAdminCredentials(request,env);
  if(u.pathname==='/api/telecom'&&['GET','POST'].includes(request.method)){
   const response=await (request.method==='GET'?onRequestTelecomGet:onRequestTelecomPost)({request,env});
   const headers=new Headers(response.headers);headers.set('x-xile-telecom-voice','explicit-multi-sim-meter-v3');
   return new Response(response.body,{status:response.status,headers});
  }
  return json({error:'请求方法不支持。'},405);
 }catch(ex){if(String(ex).includes('xile_voice_rate_changed'))return json({error:'通话费率已更新，请刷新后再拨打。',code:'VOICE_RATE_CONFIRMATION_REQUIRED'},409);if(String(ex).includes('xile_credential_sim_inactive'))return json({error:'一方的手机卡已停用，未完成通信。'},409,{'cache-control':'no-store'});return json({error:'身份服务暂时不可用。'},503,{'cache-control':'no-store'});}
}};

