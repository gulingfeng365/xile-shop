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
    await db.batch([
      db.prepare("INSERT INTO users (id, username, password_salt, password_hash, balance, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, username, saltText, hash, STARTING_BALANCE, createdAt),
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

// api/bank.js
async function bankSnapshot(db,id){
 const [summary,history]=await db.batch([
  db.prepare(`SELECT u.balance AS wallet, COALESCE(a.deposit,0) AS deposit,
   a.frozen, substr(a.card_token,-4) AS last4
   FROM users u LEFT JOIN bank_accounts a ON a.user_id=u.id WHERE u.id=?`).bind(id),
  db.prepare(`SELECT kind,amount,createdAt FROM (
   SELECT kind,amount,created_at AS createdAt,request_id AS sequence FROM bank_events WHERE user_id=?
   UNION ALL SELECT 'card-purchase',amount,created_at,order_id FROM bank_debit_purchases WHERE user_id=?
  ) ORDER BY createdAt DESC,sequence DESC LIMIT 50`).bind(id,id)
 ]);
 const row=summary.results?.[0];
 if(!row)return null;
 return {wallet:row.wallet,deposit:row.deposit,card:row.last4?{last4:row.last4,frozen:!!row.frozen}:null,history:history.results||[]};
}
const onRequestBankGet=({request,env})=>bankHandle(request,env,false);
const onRequestBankPost=({request,env})=>bankHandle(request,env,true);
async function bankHandle(request,env,write){
 if(write&&!sameOrigin(request))return json({error:'请求来源无效。'},403);
 const {user,error}=await currentUser(request,env);
 if(!user)return json({error:error||'请先登录。'},error?503:401);
 const db=env.XILE_DB,id=user.id;
 if(!write&&new URL(request.url).searchParams.get('view')==='market'){
  if(id!==env.XILE_OWNER_UID)return json({error:'仅最高管理员可查看试算数据。'},403);
  const cutoff=new Date(Date.now()-7*86400000).toISOString();
  const data=await db.prepare(`SELECT
    (SELECT COALESCE(SUM(balance),0) FROM users) AS circulation,
    (SELECT COUNT(*) FROM users) AS players,
    (SELECT COALESCE(SUM(deposit),0) FROM bank_accounts) AS deposits,
    (SELECT COUNT(*) FROM orders WHERE created_at>=?) AS orders,
    (SELECT COALESCE(SUM(total),0) FROM orders WHERE created_at>=?) AS spending`).bind(cutoff,cutoff).first();
  return json(data);
 }
 if(!write)return json(await bankSnapshot(db,id));
 const input=await readJson(request),action=input?.action,key=input?.requestId;
 if(!['open','freeze','unfreeze','deposit','withdraw'].includes(action)||typeof key!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(key))return json({error:'操作或请求编号无效。'},400);
 const transfer=action==='deposit'||action==='withdraw',amount=transfer?input.amount:0;
 if(transfer&&(!Number.isSafeInteger(amount)||amount<1||amount>100000000))return json({error:'请输入 1 至 100,000,000 之间的整数。'},400);
 const now=new Date().toISOString(),requestId=key.toLowerCase();
 const record=db.prepare(`INSERT INTO bank_events(user_id,request_id,kind,amount,created_at)
 SELECT a.user_id,?,?,?,? FROM bank_accounts a JOIN users u ON u.id=a.user_id
 WHERE a.user_id=? AND CASE ?
  WHEN 'deposit' THEN a.frozen=0 AND u.balance>=? AND a.deposit<=9007199254740991-?
  WHEN 'withdraw' THEN a.frozen=0 AND a.deposit>=? AND u.balance<=9007199254740991-?
  ELSE 1 END ON CONFLICT(user_id,request_id) DO NOTHING`)
 .bind(requestId,action,amount,now,id,action,amount,amount,amount,amount);
 if(action==='open'){
  const numberLast=String(crypto.getRandomValues(new Uint32Array(1))[0]%10000).padStart(4,'0');
  await db.batch([db.prepare(`INSERT INTO bank_accounts(user_id,card_token,created_at) VALUES(?,?,?)
    ON CONFLICT(user_id) DO NOTHING`).bind(id,crypto.randomUUID()+'-'+numberLast,now),record]);
 }else{
  await record.run();
 }
 const receipt=await db.prepare('SELECT kind,amount FROM bank_events WHERE user_id=? AND request_id=?').bind(id,requestId).first();
 if(receipt&&(receipt.kind!==action||receipt.amount!==amount))return json({error:'该请求编号已用于另一笔操作。'},409);
 const snapshot=await bankSnapshot(db,id);
 if(receipt)return json({ok:true,...snapshot});
 if(!snapshot?.card)return json({error:'请先开立原耽银行账户。'},409);
 if(snapshot.card.frozen&&transfer)return json({error:'银行卡已冻结，请先解冻。'},409);
 return json({error:'余额不足，或金额超过了允许范围。'},409);
}

// api/telecom.js
const telecomId=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const validSDP=s=>typeof s==='string'&&s.length<=24000&&/^v=0\r?\n/.test(s)&&/(?:^|\n)m=audio\s/.test(s)&&!/(?:^|\n)m=(?:video|application)\s/.test(s);
const postError=(error,status)=>json({error},status);
async function telecomSelf(db,id){
 return db.prepare(`SELECT CAST(n.public_uid+100000 AS TEXT) AS uid,t.identity_at,t.sim_at
 FROM player_uids n LEFT JOIN telecom_profiles t ON t.user_id=n.user_id WHERE n.user_id=?`).bind(id).first();
}
async function telecomSnapshot(db,id,now){
 const self=await telecomSelf(db,id);
 if(!self)return null;
 const idCard=self.identity_at?'ID-'+self.uid:null,sim=self.sim_at?'G-'+self.uid:null;
 if(!sim)return {uid:self.uid,idCard,sim,messages:[],calls:[],iceServers:[],stateOnlyCalls:true};
 const messages=await db.prepare(`SELECT m.id,
 CASE WHEN m.sender=? THEN 'sent' ELSE 'incoming' END AS direction,
 'G-'||CAST(n.public_uid+100000 AS TEXT) AS peer,u.username AS peerName,m.body AS text,m.created_at AS createdAt
 FROM telecom_sms m JOIN users u ON u.id=CASE WHEN m.sender=? THEN m.recipient ELSE m.sender END
 JOIN player_uids n ON n.user_id=u.id WHERE m.sender=? OR m.recipient=?
 ORDER BY m.created_at DESC,m.id DESC LIMIT 100`).bind(id,id,id,id).all();
 const calls=await db.prepare(`SELECT c.id,
 CASE WHEN c.sender=? THEN 'sent' ELSE 'incoming' END AS direction,
 'G-'||CAST(n.public_uid+100000 AS TEXT) AS peer,u.username AS peerName,
 CASE WHEN c.state IN ('ringing','answered') AND c.expires_at<=? THEN 'expired' ELSE c.state END AS state,
 CASE WHEN c.state IN ('ringing','answered') AND c.expires_at>? THEN NULLIF(c.offer,'no-audio') ELSE NULL END AS offer,
 CASE WHEN c.state='answered' AND c.expires_at>? THEN c.answer ELSE NULL END AS answer,c.created_at AS createdAt
 FROM telecom_calls c JOIN users u ON u.id=CASE WHEN c.sender=? THEN c.recipient ELSE c.sender END
 JOIN player_uids n ON n.user_id=u.id WHERE c.sender=? OR c.recipient=?
 ORDER BY c.created_at DESC,c.id DESC LIMIT 24`).bind(id,now,now,now,id,id,id).all();
 return {uid:self.uid,idCard,sim,messages:messages.results||[],calls:calls.results||[],iceServers:[],stateOnlyCalls:true};
}
async function telecomHandle(request,env,write){
 if(write&&!sameOrigin(request))return postError('请求来源无效。',403);
 const {user,error}=await currentUser(request,env);
 if(!user)return postError(error||'请登录你的游戏账户。',error?503:401);
 const db=env.XILE_DB,id=user.id,time=Date.now(),now=new Date(time).toISOString();
 const snapshot=()=>telecomSnapshot(db,id,now);
 const self=await telecomSelf(db,id);
 if(!self)return postError('找不到游戏 UID。',409);
 if(!write)return json(await snapshot());
 const input=await readJson(request),action=input?.action;
 if(!['apply-id','apply-sim','sms','dial','answer','decline','hangup'].includes(action)||typeof input?.requestId!=='string'||!telecomId.test(input.requestId))return postError('操作或请求编号无效。',400);
 const requestId=input.requestId.toLowerCase();
 const ok=async()=>json({ok:true,...await snapshot()});
 if(action==='apply-id'){
  await db.prepare(`INSERT INTO telecom_profiles(user_id,identity_at) VALUES (?,?) ON CONFLICT(user_id) DO NOTHING`).bind(id,now).run();
  return ok();
 }
 if(action==='apply-sim'){
  if(!self.identity_at)return postError('请先在市民服务处申领联邦身份证。',409);
  await db.prepare('UPDATE telecom_profiles SET sim_at=? WHERE user_id=? AND sim_at IS NULL').bind(now,id).run();
  return ok();
 }
 if(!self.sim_at)return postError('请先到营业厅办理游戏手机卡。',409);
 if(action==='sms'||action==='dial'){
  const to=typeof input.to==='string'?input.to.trim().toUpperCase():'';
  const normalized=to.match(/^(?:G-)?([0-9]{6,13})$/)?.[1];
  if(!normalized)return postError('请输入游戏号码，例如 G-100001；NPC 在手机内单独模拟。',400);
  const p=await db.prepare(`SELECT n.user_id AS id,t.sim_at FROM player_uids n
   LEFT JOIN telecom_profiles t ON t.user_id=n.user_id
   WHERE n.public_uid=?`).bind(Number(normalized)-100000).first();
  if(!p||!p.sim_at||p.id===id)return postError('对方没有可联系的游戏号码，或这是你的号码。',404);
  const contact=p.id;
  if(action==='sms'){
   const message=typeof input.text==='string'?input.text.trim():'';
   if(!message||[...message].length>600)return postError('短信须为 1 至 600 字。',400);
   const moderation=await db.prepare('SELECT reason FROM mail_restrictions WHERE uid=?').bind(id).first();
   if(moderation)return postError('当前账户的站内通信权限受限。',403);
   const since=new Date(time-60000).toISOString();
   await db.prepare(`INSERT INTO telecom_sms(id,request_id,sender,recipient,body,created_at)
     SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM telecom_sms WHERE sender=? AND created_at>=?)<10
     ON CONFLICT(sender,request_id) DO NOTHING`).bind(crypto.randomUUID(),requestId,id,contact,message,now,id,since).run();
   const receipt=await db.prepare('SELECT recipient,body FROM telecom_sms WHERE sender=? AND request_id=?').bind(id,requestId).first();
   if(!receipt)return postError('短信发送太频繁，请稍后再试。',429);
   if(receipt.recipient!==contact||receipt.body!==message)return postError('请求编号已被另一次操作使用。',409);
   return ok();
  }
  if(input.offer!=null&&!validSDP(input.offer))return postError('语音信号无效，请检查浏览器麦克风。',400);
  const offer=input.offer??'no-audio';
  const moderation=await db.prepare('SELECT reason FROM mail_restrictions WHERE uid=?').bind(id).first();
  if(moderation)return postError('当前账户的站内通信权限受限。',403);
  const expiry=new Date(time+75000).toISOString(),since=new Date(time-60000).toISOString();
  await db.prepare(`INSERT INTO telecom_calls(id,request_id,sender,recipient,state,offer,created_at,updated_at,expires_at)
   SELECT ?,?,?,?,'ringing',?,?,?,? WHERE (SELECT COUNT(*) FROM telecom_calls WHERE sender=? AND created_at>=?)<5
   AND NOT EXISTS (SELECT 1 FROM telecom_calls WHERE state IN ('ringing','answered') AND expires_at>? AND (sender IN (?,?) OR recipient IN (?,?)))
   ON CONFLICT(sender,request_id) DO NOTHING`).bind(crypto.randomUUID(),requestId,id,contact,offer,now,now,expiry,id,since,now,id,contact,id,contact).run();
  const receipt=await db.prepare('SELECT recipient,offer FROM telecom_calls WHERE sender=? AND request_id=?').bind(id,requestId).first();
  if(!receipt)return postError('线路忙或呼叫太频繁，请稍后再试。',409);
  if(receipt.recipient!==contact||receipt.offer!==offer)return postError('请求编号已被另一次操作使用。',409);
  return ok();
 }
 if(typeof input.id!=='string'||!telecomId.test(input.id))return postError('呼叫编号无效。',400);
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

// api/home.js

async function homeSnapshot(db,id){
 const row=await db.prepare(`SELECT CAST(n.public_uid+100000 AS TEXT) AS uid,h.home_name,h.family_json,h.revision
 FROM player_uids n LEFT JOIN player_homes h ON h.user_id=n.user_id WHERE n.user_id=?`).bind(id).first();
 if(!row)return null;
 return {uid:row.uid,homeName:row.home_name??'我的小家',members:row.family_json?JSON.parse(row.family_json):[],revision:row.revision??0};
}
const gameText=(value,max)=>{
 if(typeof value!=='string')return null;
 const str=value.trim().replace(/\s+/g,' ');
 if(/[\p{Cc}\p{Cf}]/u.test(str)||[...str].length>max)return null;
 return str;
};
async function homeHandle(request,env,write){
 if(write&&!sameOrigin(request))return json({error:'请求来源无效。'},403);
 const {user,error}=await currentUser(request,env);
 if(!user)return json({error:error||'请登录后进入自己的家。'},error?503:401);
 const db=env.XILE_DB,id=user.id;
 const current=await homeSnapshot(db,id);
 if(!current)return json({error:'没有找到游戏 UID。'},409);
 if(!write)return json(current);
 const raw=await readJson(request);
 if(!raw||!Number.isSafeInteger(raw.revision)||raw.revision<0||!Array.isArray(raw.members)||raw.members.length>8)return json({error:'资料格式有误；最多可保存 8 位虚构家人。'},400);
 const homeName=gameText(raw.homeName,32);
 if(!homeName)return json({error:'请给家起一个 1–32 字的名称。'},400);
 const family=[];
 for(const m of raw.members){
  const name=gameText(m?.name,24),relation=gameText(m?.relation,24),bio=gameText(m?.bio??'',160);
  if(!name||!relation||bio===null)return json({error:'家人姓名和关系必填，各限 24 字；设定限 160 字。'},400);
  family.push({name,relation,bio});
 }
 if(raw.revision!==current.revision)return json({error:'另一处已经更新了这个家，请刷新再保存。'},409);
 const previous=raw.revision,ts=new Date().toISOString(),data=JSON.stringify(family);
 const update=previous===0?db.prepare('INSERT INTO player_homes(user_id,home_name,family_json,updated_at) VALUES (?,?,?,?) ON CONFLICT(user_id) DO NOTHING').bind(id,homeName,data,ts):db.prepare('UPDATE player_homes SET home_name=?,family_json=?,revision=revision+1,updated_at=? WHERE user_id=? AND revision=?').bind(homeName,data,ts,id,previous);
 if(!(await update.run()).meta?.changes)return json({error:'另一处已经更新了这个家，请刷新再保存。'},409);
 return json(await homeSnapshot(db,id));
}
const onRequestExtra_home_get=({request,env})=>homeHandle(request,env,false);
const onRequestExtra_home_post=({request,env})=>homeHandle(request,env,true);

// api/loan.js

const loansAPR=0.12, weekMs=7*86400000;
const loanUUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
function loanSchedule(principal,weeks){
 const rate=loansAPR/52;
 const equal=Math.ceil(principal*rate/(1-(1+rate)**(-weeks)));
 const phases=[];let outstanding=principal*100;
 for(let w=0;w<weeks&&outstanding>0;w++){
  const interest=Math.round(outstanding*rate);
  const paid=w===weeks-1?Math.ceil((outstanding+interest)/100):Math.min(equal,Math.ceil((outstanding+interest)/100));
  outstanding=Math.max(0,outstanding+interest-paid*100);
  phases.push({due:paid,interest});
 }
 return phases;
}
function loanStatus(row,now){
 const start=Date.parse(row.start_at),elapsed=Math.max(0,(now-start)/weekMs),phases=loanSchedule(row.principal,row.weeks);
 const full=phases.reduce((n,p)=>n+p.due,0);
 const accruedCents=phases.reduce((n,p,i)=>n+p.interest*Math.max(0,Math.min(1,elapsed-i)),0);
 const closing=Math.min(full,row.principal+Math.ceil(accruedCents/100-1e-9));
 const scheduled=phases.slice(0,Math.floor(elapsed)).reduce((n,p)=>n+p.due,0);
 const behind=Math.max(0,scheduled-row.paid);
 let running=0,nextIndex=phases.findIndex(p=>{running+=p.due;return running>row.paid;});
 if(nextIndex<0)nextIndex=phases.length-1;
 return {id:row.id,principal:row.principal,apr:loansAPR,termWeeks:row.weeks,startAt:row.start_at,
 installment:phases[0]?.due??0,totalDue:full,paid:row.paid,outstanding:Math.max(0,closing-row.paid),
 overdue:behind>0,nextDueAt:new Date(start+(nextIndex+1)*weekMs).toISOString(),dueNow:behind,status:behind?'overdue':'active'};
}
async function loanInfo(db,id,now){
 const user=await db.prepare(`SELECT u.balance AS wallet,COALESCE(a.deposit,0) AS deposit, a.frozen
   FROM users u LEFT JOIN bank_accounts a ON a.user_id=u.id WHERE u.id=?`).bind(id).first();
 const row=await db.prepare('SELECT * FROM bank_loans WHERE user_id=? AND closed_at IS NULL').bind(id).first();
 const history=await db.prepare(`SELECT kind,amount,createdAt FROM (
 SELECT 'borrow' AS kind,principal AS amount,start_at AS createdAt,id AS seq FROM bank_loans WHERE user_id=?
 UNION ALL SELECT CASE WHEN payoff=1 THEN 'payoff' ELSE 'repay' END,amount,created_at,request_id FROM bank_loan_payments WHERE user_id=?
 ) ORDER BY createdAt DESC,seq DESC LIMIT 30`).bind(id,id).all();
 const maxPrincipal=user?.frozen?0:Math.min(1000,Math.floor((user?.deposit??0)*1.5));
 return {row,snapshot:{wallet:user?.wallet??0,deposit:user?.deposit??0,maxPrincipal,active:row?loanStatus(row,now):null,history:history.results||[]}};
}
function getLoanQuote(principal,weeks,maxPrincipal,now){
 if(!Number.isSafeInteger(principal)||principal<20||principal>maxPrincipal||![4,8,12].includes(weeks))return null;
 const plan=loanSchedule(principal,weeks),totalDue=plan.reduce((n,p)=>n+p.due,0);
 return {principal,apr:loansAPR,termWeeks:weeks,installment:plan[0]?.due??0,periods:plan.length,lastInstallment:plan.at(-1)?.due??0,totalDue,interest:totalDue-principal,firstDueAt:new Date(now+weekMs).toISOString(),maxPrincipal};
}
async function loanHandle(request,env,write){
 if(write&&!sameOrigin(request))return json({error:'请求来源无效。'},403);
 const {user,error}=await currentUser(request,env);
 if(!user)return json({error:error||'请登录游戏账户。'},error?503:401);
 const db=env.XILE_DB,id=user.id,now=Date.now(),ts=new Date(now).toISOString();
 const view=await loanInfo(db,id,now);
 const {snapshot}=view;
 const success=async()=>json({ok:true,...(await loanInfo(db,id,now)).snapshot});
 if(!write){
  const params=new URL(request.url).searchParams;
  if(!params.has('principal'))return json(snapshot);
  const quote=getLoanQuote(Number(params.get('principal')),Number(params.get('weeks')),snapshot.maxPrincipal,now);
  return quote?json({...snapshot,quote}):json({error:'贷款须为 20 至可贷额度之间的整数，期限为 4、8 或 12 周。'},400);
 }
 const input=await readJson(request),action=input?.action;
 if(typeof input?.requestId!=='string'||!loanUUID.test(input.requestId))return json({error:'请求编号无效。'},400);
 const key=input.requestId.toLowerCase();
 if(action==='borrow'){
  const existing=await db.prepare('SELECT principal,weeks FROM bank_loans WHERE user_id=? AND request_id=?').bind(id,key).first();
  if(existing)return existing.principal===input.principal&&existing.weeks===input.weeks?success():json({error:'该编号已经用于另一笔申请。'},409);
  if(view.row)return json({error:'请先还清这笔贷款；每位玩家只能同时持有一笔。'},409);
  const plan=getLoanQuote(input.principal,input.weeks,snapshot.maxPrincipal,now);
  if(!plan)return json({error:'请先预览确认一笔符合当前额度的贷款。'},400);
  const result=await db.prepare(`INSERT INTO bank_loans(id,user_id,request_id,principal,weeks,apr_bps,start_at)
   SELECT ?,a.user_id,?,?,?,1200,? FROM bank_accounts a JOIN users u ON u.id=a.user_id
   WHERE a.user_id=? AND a.frozen=0 AND MIN(1000,CAST(a.deposit*1.5 AS INTEGER))>=? AND u.balance<=9007199254740991-?
   AND NOT EXISTS(SELECT 1 FROM bank_loans WHERE user_id=? AND closed_at IS NULL)
   ON CONFLICT(user_id,request_id) DO NOTHING`).bind(crypto.randomUUID(),key,plan.principal,plan.termWeeks,ts,id,plan.principal,plan.principal,id).run();
  if(!result.meta?.changes){
   const again=await db.prepare('SELECT principal,weeks FROM bank_loans WHERE user_id=? AND request_id=?').bind(id,key).first();
   if(again?.principal===plan.principal&&again.weeks===plan.termWeeks)return success();
   return json({error:'额度或状态已变化，请刷新再试。'},409);
  }
  return success();
 }
 if(action!=='repay'&&action!=='payoff')return json({error:'不支持这个操作。'},400);
 const old=await db.prepare(`SELECT amount,payoff FROM bank_loan_payments WHERE user_id=? AND request_id=?`).bind(id,key).first();
 if(old)return action==='payoff'||old.amount===input.amount?success():json({error:'该编号已经用于不同金额。'},409);
 if(!view.row)return json({error:'没有待还贷款。'},409);
 const active=snapshot.active,amount=action==='payoff'?active.outstanding:input.amount;
 if(!Number.isSafeInteger(amount)||amount<1||amount>active.outstanding)return json({error:'请输入不超过当前结清金额的整数。'},400);
 const isFull=amount===active.outstanding?1:0;
 const result=await db.prepare(`INSERT INTO bank_loan_payments(user_id,request_id,loan_id,amount,payoff,created_at)
 SELECT l.user_id,?,l.id,?,?,? FROM bank_loans l JOIN users u ON u.id=l.user_id
 WHERE l.id=? AND l.user_id=? AND l.closed_at IS NULL AND l.paid=? AND u.balance>=?
 ON CONFLICT(user_id,request_id) DO NOTHING`).bind(key,amount,isFull,ts,view.row.id,id,active.paid,amount).run();
 if(!result.meta?.changes){
  const again=await db.prepare('SELECT amount FROM bank_loan_payments WHERE user_id=? AND request_id=?').bind(id,key).first();
  if(again?.amount===amount)return success();
  return json({error:'钱包余额不足，或另一笔还款改变了余额。没有重复扣款。'},409);
 }
 return success();
}
const onRequestExtra_loan_get=({request,env})=>loanHandle(request,env,false);
const onRequestExtra_loan_post=({request,env})=>loanHandle(request,env,true);

// M40: isolated, server-only player ballots. No writes to XILE_DB.
// This module is inserted into _worker.js and reuses its session, Origin and JSON helpers.
const civicElectionEndpoint = (() => {
  const uuid4 = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
  const slug = /^[a-zA-Z0-9_-]{1,64}$/;
  const reply = (body,status=200,headers={}) => json(body,status,{
    'cache-control':'private, no-store', 'vary':'Cookie', ...headers
  });
  const unavailable = () => reply({error:'选务服务暂时不可用，请稍后重试。'},503);
  const invalid = () => reply({error:'请检查场次、选项和请求编号。'},400);
  const timeSQL = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
  // One snapshot: the displayed status and the conditional release of counts
  // use the same SQLite statement time, not a player-supplied timestamp.
  const listSQL = `WITH clock(ts) AS (SELECT ${timeSQL}),
    listed AS (
      SELECT e.* FROM civic_publications p JOIN civic_elections e ON e.id=p.election_id CROSS JOIN clock c
      WHERE e.id NOT GLOB 'c38-ref-*'
      ORDER BY CASE WHEN e.opens_at<=c.ts AND c.ts<e.closes_at THEN 0 WHEN c.ts<e.opens_at THEN 1 ELSE 2 END,
        CASE WHEN c.ts<e.closes_at THEN e.opens_at END ASC,e.closes_at DESC,e.id LIMIT 48
    ), summary AS MATERIALIZED (
      SELECT l.*,
        (SELECT count(*) FROM civic_roll r WHERE r.election_id=l.id) AS registered,
        (SELECT count(*) FROM civic_receipts r WHERE r.election_id=l.id) AS cast_total,
        (SELECT count(*) FROM civic_ballots b WHERE b.election_id=l.id) AS counted,
        EXISTS(SELECT 1 FROM civic_roll r WHERE r.election_id=l.id AND r.user_id=?1) AS eligible,
        EXISTS(SELECT 1 FROM civic_receipts r WHERE r.election_id=l.id AND r.user_id=?1) AS voted
        FROM listed l
    )
    SELECT c.ts,s.id,s.title,s.kind,s.opens_at,s.closes_at,
      s.registered,s.cast_total,s.counted,s.eligible,s.voted,
      o.id AS option_id,o.label,
      CASE WHEN c.ts>=s.closes_at THEN (
        SELECT count(*) FROM civic_ballots b WHERE b.election_id=s.id AND b.option_id=o.id
      ) ELSE NULL END AS option_votes
    FROM clock c LEFT JOIN summary s ON 1=1 LEFT JOIN civic_options o ON o.election_id=s.id
    ORDER BY CASE WHEN s.opens_at<=c.ts AND c.ts<s.closes_at THEN 0 WHEN c.ts<s.opens_at THEN 1 ELSE 2 END,
      CASE WHEN c.ts<s.closes_at THEN s.opens_at END ASC,s.closes_at DESC,s.id,o.position`;
  async function snapshot(db,user,tag,canPublish) {
    const result = await db.prepare(listSQL).bind(user?.id??'').all();
    const rows = result.results;
    if(!rows?.length || !rows[0].ts) return unavailable();
    const serverNow = rows[0].ts;
    const elections = [];
    for (const row of rows) {
      if(row.id===null) continue; // No publication; never populate this from a browser fixture.
      if(row.counted!==row.cast_total || row.counted>row.registered || !row.option_id) return unavailable();
      let e = elections.at(-1);
      if(e?.id!==row.id) {
        e = {
          id:row.id,title:row.title,kind:row.kind,
          stage:serverNow<row.opens_at?'upcoming':serverNow<row.closes_at?'open':'closed',
          opensAt:row.opens_at,closesAt:row.closes_at,eligible:!!row.eligible,
          hasVoted:!!row.voted,registered:row.registered,cast:row.cast_total,options:[]
        };
        elections.push(e);
      }
      e.options.push({id:row.option_id,label:row.label,votes:e.stage==='closed'?row.option_votes:null});
    }
    for(const e of elections) {
      if(e.options.length<2 || (e.stage==='closed' && e.options.reduce((n,o)=>n+o.votes,0)!==e.cast)) return unavailable();
    }
    return reply({serverNow,clock:'server-utc',configured:true,authenticated:!!user,voterTag:tag,canPublish,elections});
  }
  // Keep mutating requests small even if Content-Length is missing or incorrect.
  async function readVote(request) {
    const reader=request.body?.getReader();
    if(!reader) return null;
    const bytes=new Uint8Array(1024);
    let size=0;
    try {
      for(;;) {
        const {value,done}=await reader.read();
        if(done) break;
        if(size+value.length>bytes.length) {
          // Workers routes use cloned bodies; do not await cancellation of the other branch.
          reader.cancel().catch(()=>{});
          return null;
        }
        bytes.set(value,size);
        size+=value.length;
      }
      return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,size)));
    } catch { return null; } finally { reader.releaseLock(); }
  }
  // The D1 statement rechecks roster, choice, window and uniqueness as it writes.
  // Its INSTEAD OF trigger writes a private receipt and a separate anonymous ballot.
  // Neither the application nor a retry updates a tally or changes an existing vote.
  const castSQL = `INSERT INTO civic_cast(election_id,user_id,fingerprint,option_id)
    SELECT e.id,r.user_id,?3,o.id
    FROM civic_elections e JOIN civic_publications p ON p.election_id=e.id
      JOIN civic_roll r ON r.election_id=e.id AND r.user_id=?2
      JOIN civic_options o ON o.election_id=e.id AND o.id=?4
    WHERE e.id=?1 AND e.opens_at<=${timeSQL} AND ${timeSQL}<e.closes_at
      AND NOT EXISTS (SELECT 1 FROM civic_receipts t WHERE t.election_id=e.id AND t.user_id=r.user_id)
    RETURNING 1 AS inserted`;
  const explainSQL = `SELECT
      EXISTS(SELECT 1 FROM civic_roll WHERE election_id=e.id AND user_id=?2) AS eligible,
      EXISTS(SELECT 1 FROM civic_options WHERE election_id=e.id AND id=?3) AS valid_option,
      (SELECT fingerprint FROM civic_receipts WHERE election_id=e.id AND user_id=?2) AS prior,
      ${timeSQL}<e.opens_at AS not_yet, ${timeSQL}>=e.closes_at AS ended
    FROM civic_elections e JOIN civic_publications p ON p.election_id=e.id WHERE e.id=?1`;
  async function vote(db,request,user,tag) {
    if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')
      return reply({error:'投票仅接受 JSON 请求。'},415);
    if(Number(request.headers.get('content-length'))>1024) return reply({error:'请求内容过长。'},413);
    const body=await readVote(request);
    if(!body || typeof body!=='object' || Array.isArray(body) || Object.keys(body).length!==4) return invalid();
    const {electionId,optionId,requestId,voterTag}=body;
    if(typeof electionId!=='string'||!slug.test(electionId)||typeof optionId!=='string'||!slug.test(optionId)||
      typeof requestId!=='string'||!uuid4.test(requestId)||typeof voterTag!=='string') return invalid();
    if(!equalText(tag,voterTag)) return reply({error:'登录状态已改变，请刷新页面后重新确认。'},409);
    if(electionId.startsWith('c38-ref-')) return reply({error:'请从该公投的正式入口提交选票。'},404);
    const fingerprint=await sha256(JSON.stringify(['civic-receipt-v1',electionId,user.id,requestId,optionId]));
    const written=await db.prepare(castSQL).bind(electionId,user.id,fingerprint,optionId).first();
    if(written?.inserted===1) return reply({ok:true,replayed:false},201);
    const prior=await db.prepare(explainSQL).bind(electionId,user.id,optionId).first();
    if(!prior) return reply({error:'未找到已公告的场次。'},404);
    if(!prior.eligible) return reply({error:'本账户不在该场次的登记名册中。'},403);
    if(prior.prior) return equalText(prior.prior,fingerprint)
      ? reply({ok:true,replayed:true})
      : reply({error:'本账户已在该场次投票，不能改投或重复投票。'},409);
    if(!prior.valid_option) return reply({error:'该选项不属于本场次。'},400);
    if(prior.not_yet || prior.ended) return reply({error:prior.not_yet?'投票尚未开始。':'投票已结束。'},409);
    return unavailable();
  }
  return async function civicElectionRequest({request,env}) {
    try {
      const write=request.method==='POST';
      if(!write && request.method!=='GET') return reply({error:'请求方法不支持。'},405,{allow:'GET, POST'});
      if(write && !sameOrigin(request)) return reply({error:'请求来源无效。'},403);
      const {user,tokenHash,error}=await currentUser(request,env);
      if(error) return unavailable();
      if(write && !user) return reply({error:'请先登录游戏账户。'},401);
      const tag=user?await sha256(JSON.stringify(['civic-session-v1',user.id,tokenHash])):null;
      const db=env.XILE_ELECTION_DB;
      if(!db) return write?unavailable():reply({
        serverNow:new Date().toISOString(),clock:'server-utc',configured:false,
        authenticated:!!user,voterTag:tag,elections:[]
      });
      // The platform's default D1 binding sends statements to the primary.
      return write?await vote(db,request,user,tag):await snapshot(db,user,tag,!!user && !!env.XILE_OWNER_UID && user.id===env.XILE_OWNER_UID);
    } catch { return unavailable(); }
  };
})();

// Owner-only in-game referendum publication. Every publication freezes its player roll.
const civicReferendumAdmin = (() => {
 const reply=(value,status=200,extra={})=>json(value,status,{'vary':'Cookie',...extra});
 const uid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 const iso=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
 const validDate=x=>typeof x==='string'&&iso.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
 const bad=()=>reply({error:'请核对标题、选项和起止时间。'},400);
 const unavailable=()=>reply({error:'暂时无法发布，请用原表重试。'},503);
 async function readBody(request){
   if(Number(request.headers.get('content-length'))>8192)return null;
   const reader=request.body?.getReader();
   if(!reader)return null;
   const buffer=new Uint8Array(8192);
   let size=0;
   for(;;){
     const {value,done}=await reader.read();
     if(done)break;
     if(size+value.length>buffer.length){reader.cancel().catch(()=>{});return null;}
     buffer.set(value,size);size+=value.length;
   }
   try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,size)));}
   catch{return null;}
 }
 return async ({request,env})=>{
  if(request.method!=='POST')return reply({error:'请求方法不支持。'},405,{allow:'POST'});
  if(!sameOrigin(request))return reply({error:'请求来源无效。'},403);
  try{
   const {user,tokenHash,error}=await currentUser(request,env);
   if(error)return unavailable();
   if(!user)return reply({error:'请先登录。'},401);
   if(!env.XILE_OWNER_UID || user.id!==env.XILE_OWNER_UID)return reply({error:'只有超级管理员可以发布公投。'},403);
   if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return bad();
   const input=await readBody(request);
   if(!input || typeof input!=='object' || Array.isArray(input) || Object.keys(input).length!==6)return bad();
   const {requestId,sessionTag,opensAt,closesAt}=input;
   const title=typeof input.title==='string'?input.title.trim():'';
   const options=Array.isArray(input.options)?input.options.map(x=>typeof x==='string'?x.trim():''):[];
   if(typeof requestId!=='string'||!uid.test(requestId)||typeof sessionTag!=='string'||
      !title||[...title].length>150||/[\x00-\x1f\x7f]/.test(title)||
      options.length<2||options.length>20||new Set(options).size!==options.length||
      options.some(x=>!x||[...x].length>100||/[\x00-\x1f\x7f]/.test(x))||
      !validDate(opensAt)||!validDate(closesAt)||opensAt>=closesAt)return bad();
   const tag=await sha256(JSON.stringify(['civic-session-v1',user.id,tokenHash]));
   if(!equalText(tag,sessionTag))return reply({error:'登录状态已改变，请刷新。'},409);
   const db=env.XILE_ELECTION_DB;
   if(!db)return unavailable();
   const id='ref-'+requestId.toLowerCase();
   async function prior(){
    const row=await db.prepare(`SELECT e.title,e.opens_at,e.closes_at,
      (SELECT json_group_array(label) FROM (SELECT label FROM civic_options WHERE election_id=e.id ORDER BY position)) AS options
      FROM civic_elections e JOIN civic_publications p ON p.election_id=e.id
      WHERE e.id=? AND e.kind='referendum'`).bind(id).first();
    if(!row)return null;
    return row.title===title&&row.opens_at===opensAt&&row.closes_at===closesAt&&JSON.stringify(JSON.parse(row.options))===JSON.stringify(options)
      ? reply({ok:true,id,replayed:true}) : reply({error:'该发布编号已使用。请刷新后另行发布。'},409);
   }
   const previous=await prior();
   if(previous)return previous;
   if(Date.parse(opensAt)<=Date.now())return reply({error:'开始时间必须晚于现在。'},400);
   // One account snapshot from the primary. NPCs do not have registered player accounts.
   const {results}=await env.XILE_DB.prepare('SELECT id FROM users ORDER BY id LIMIT 1001').all();
   if(!Array.isArray(results)||!results.length||results.some(x=>typeof x.id!=='string'))return unavailable();
   if(results.length>1000)return reply({error:'玩家名册超过当前 1,000 人发布上限。'},409);
   const plan=[
    db.prepare("INSERT INTO civic_elections(id,title,kind,opens_at,closes_at) VALUES(?,?,'referendum',?,?)").bind(id,title,opensAt,closesAt),
    ...options.map((label,i)=>db.prepare('INSERT INTO civic_options(election_id,id,label,position) VALUES(?,?,?,?)').bind(id,'option-'+(i+1),label,i+1))
   ];
   for(let i=0;i<results.length;i+=100){
    plan.push(db.prepare('INSERT INTO civic_roll(election_id,user_id) SELECT ?,value FROM json_each(?)').bind(id,JSON.stringify(results.slice(i,i+100).map(x=>x.id))));
   }
   plan.push(db.prepare('INSERT INTO civic_publications(election_id) VALUES(?)').bind(id));
   try{await db.batch(plan);}
   catch{
    const existing=await prior();
    if(existing)return existing;
    return Date.parse(opensAt)<=Date.now()?reply({error:'开始时间已过，请重新设置。'},409):unavailable();
   }
   return reply({ok:true,id,replayed:false},201);
  }catch{return unavailable();}
 };
})();

// Lab authorization guard. It runs before all route matching and asset fallback.
const xileLabAssets = new Set([
 'policy-validation.html','policy-validation.css','policy-validation.js','policy-engine.js',
 'civic-constitution.html',
 'civic.html','civic.css','civic.js',
 'work.html','work.css','work.js',
 'occupations.html','occupations.css','occupations.js','occupation-engine.js','occupation-catalog.js',
 'population-lab.html','population-lab.css','population-lab.js','population-lab.json',
 'market.html','market.js',
 'services.html','services.js','services.css','story.html','story.css','story-workbench.js','receipts.html','receipts.css','receipts.js',
 'city-scene.html','city2d.css','city2d.js','city2d-art.js','city2d-world.js','city2d-fixture.js'
]);
const xileLabAliases = new Map([
 ['civic','civic'],['work','work'],['occupations','occupations'],
 ['population-lab','population'],['market','market'],['story','story']
]);
const xileLabRootAssets = new Set([
 'story-workbench.js','story.css','story.js','services.js','services.css','receipts.js','receipts.css',
 'civic.css','civic.js','work.css','work.js','occupations.css','occupations.js','occupation-engine.js','occupation-catalog.js',
 'population-lab.css','population-lab.js','population-lab.json','market.js','city2d-world.js','city2d-fixture.js'
]);
function xileLabRoute(request) {
 const url=new URL(request.url);
 let path=url.pathname;
 for(let i=0;i<5;i++){
  let decoded;try{decoded=decodeURIComponent(path);}catch{return null;}
  if(decoded===path)break;path=decoded;
 }
 const pieces=[];
 for(const part of path.replaceAll('\\','/').toLowerCase().split('/')){
  if(!part||part==='.')continue;
  if(part==='..'){pieces.pop();continue;}
  pieces.push(part);
 }
 const normalized='/'+pieces.join('/');
 if(normalized==='/api/world/lab-access')return {access:true};
 if(normalized==='/resource-desk'||/^\/resource-desk\.(html|js|css|svg)$/.test(normalized))return {asset:normalized==='/resource-desk'?'/resource-desk.html':normalized,unsafe:path!==normalized&&url.pathname!==normalized};
 if(normalized==='/lab'||normalized==='/lab.html'||normalized==='/lab.css'||normalized==='/lab.js'){
  return {asset:normalized==='/lab'?'/lab.html':normalized,
    unsafe:path!==normalized&&url.pathname!==normalized}; 
 }
 if(pieces.includes('_labs')){
  if(pieces.length!==2||pieces[0]!=='_labs')return {gone:true};
  const file=pieces[1], chosen=file.includes('.')?file:file+'.html';
  if(!xileLabAssets.has(chosen))return {gone:true};
  return {asset:'/_labs/'+chosen,frame:true,unsafe:path!==normalized&&url.pathname!==normalized};
 }
 if(pieces.length===1){
  const raw=pieces[0], page=raw.endsWith('.html')?raw.slice(0,-5):raw;
  if(xileLabAliases.has(page))return {alias:xileLabAliases.get(page)};
  if(xileLabRootAssets.has(raw))return {gone:true};
 }
 if(normalized==='/api/bank' && url.searchParams.get('view')==='market')return {allowOwnerPass:true};
 return null;
}
async function xileLabGate(request,env){
 const route=xileLabRoute(request);
 if(!route)return null;
 const head={'cache-control':'private, no-store','vary':'Cookie','x-robots-tag':'noindex, nofollow','x-content-type-options':'nosniff'};
 const missing=()=>route.access?json({available:false},404,head):new Response('找不到这个页面。',{status:404,headers:{...head,'content-type':'text/plain; charset=utf-8'}});
 if(!['GET','HEAD'].includes(request.method)||route.gone||route.unsafe||!env.XILE_OWNER_UID)return missing();
 try{
  const {user}=await currentUser(request,env);
  if(user?.id!==env.XILE_OWNER_UID)return missing();
  if(route.access)return json({available:true},200,head);
  if(route.allowOwnerPass)return null;
  if(route.alias)return new Response(null,{status:303,headers:{...head,location:'/lab#'+route.alias}});
  if(!env.ASSETS)return missing();
  const u=new URL(request.url);
  const asset=route.asset.endsWith('.html')?route.asset.slice(0,-5):route.asset;
  u.pathname=asset;u.search='';
  const r=await env.ASSETS.fetch(new Request(u,{method:request.method,headers:request.headers}));
  if(!r.ok)return missing();
  const h=new Headers(r.headers);
  for(const [k,v] of Object.entries(head))h.set(k,v);
  h.delete('etag');h.delete('last-modified');
  if(route.asset.endsWith('.html')){
    h.set('content-security-policy',route.frame?"frame-ancestors 'self'":"frame-ancestors 'none'");
  }
  return new Response(request.method==='HEAD'?null:r.body,{status:r.status,headers:h});
 }catch{return missing();}
}

// Authoritative game time lives in D1. This module never samples a browser,
// request timestamp, Worker wall clock or isolate-local mutable clock.
const WORLD_DAY_MS = 86400000;
const WORLD_LOCAL_OFFSET = 28800000;
const WORLD_MAX_MS = 253402271999999; // End of 9999 in the UTC+08 calendar.

function worldSnapshotFromDb(row) {
  if (!row || !['world_ms','server_ms','rate','revision','anchor_server_ms',
      'anchor_world_ms','day_index','week_index','floor_day_index','floor_server_ms']
      .every(k => Number.isSafeInteger(row[k]) && row[k] >= 0) ||
      row.revision < 1 || row.rate < 1 || row.rate > 1000 ||
      row.world_ms > WORLD_MAX_MS || row.server_ms < Math.max(row.anchor_server_ms, row.floor_server_ms) ||
      row.world_ms !== row.anchor_world_ms + (row.server_ms - row.anchor_server_ms) * row.rate ||
      row.day_index !== Math.floor((row.world_ms + WORLD_LOCAL_OFFSET) / WORLD_DAY_MS) ||
      row.week_index !== Math.floor((row.day_index + 3) / 7) ||
      row.day_index < row.floor_day_index) {
    throw new Error('World clock not ready');
  }
  return Object.freeze({
    worldMs: row.world_ms, serverMs: row.server_ms, rate: row.rate,
    revision: row.revision, offsetMinutes: 480, dayIndex: row.day_index,
    weekIndex: row.week_index, anchorWorldMs: row.anchor_world_ms,
    anchorServerMs: row.anchor_server_ms
  });
}

// Use the normal (primary) D1 binding, not a stale replica session. A day is
// confirmed before returning it, once for all clients. If a competing reader or
// a rate change wins the checkpoint, retry from the committed head.
// A state-changing business operation can ask to persist the exact sample as
// a monotone lower bound. It must still check its own stable period key AND
// perform its own effect and receipt in one statement / D1 batch.
async function readWorldClock(db, { commit = false } = {}) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const row = await db.prepare('SELECT * FROM xile_world_now').first();
    const snap = worldSnapshotFromDb(row);
    if (row.floor_day_index === snap.dayIndex && (!commit || row.floor_server_ms === snap.serverMs)) return snap;
    const result = await db.prepare(`UPDATE xile_world_floor
      SET server_ms=?1,day_index=?2 WHERE singleton=1 AND day_index<=?2
      AND server_ms<?1 AND ?3=(SELECT MAX(revision) FROM xile_world_segments)`)
      .bind(snap.serverMs, snap.dayIndex, snap.revision).run();
    if (result.meta.changes === 1) return snap;
  }
  throw new Error('World clock busy');
}


async function worldNowMs(db) {
  if (!db) throw new Error('World clock unavailable');
  return (await readWorldClock(db)).worldMs;
}
const worldClockEndpoint=async ({request,env})=>{
  const h={'cache-control':'no-store'};
  if(request.method!=='GET')return json({error:'请求方法不支持。'},405,{...h,'allow':'GET'});
  if(!env.XILE_WORLD_DB)return json({error:'世界时钟暂不可用。'},503,h);
  try {
    const s=await readWorldClock(env.XILE_WORLD_DB);
    return json({ok:true,worldMs:s.worldMs,serverMs:s.serverMs,rate:s.rate,offsetMinutes:s.offsetMinutes,revision:s.revision,scope:'transit-npc'},200,h);
  } catch {return json({error:'世界时钟暂不可用。'},503,h);}
};

// Xile M44 • conversation policy 1. Bundle before the route; no I/O. The only
// accepted history is this actor↔NPC pair's server-side semantic snapshot.
// No player-supplied words or claims are copied into a reply or memory code.
const xileNpcPolicy44 = (() => {
  const cast = new Map([
    ['NPC-148', {
      voice:0, greeting:'我是周栗，值班店长。想听听店里的事，还是想挑点吃的？',
      back:'来啦。今天想逛逛，还是找我聊两句？', bye:'好，先去忙吧。',
      thanks:'不客气。碰上拿不准的事，先问一句总没错。',
      pause:'好，那件事就先放一放。换个话题？',
      clarify:'先别急着定。不妨先听听我是怎么做的。',
      unknown:'这个我不太懂。要不聊聊店里平时怎么分工？'
    }],
    ['NPC-150', {
      voice:1, greeting:'我是乔粒，管理货。你来找东西，还是想和我聊会儿？',
      back:'又碰面了。今天想找点什么？', bye:'回见，路上慢点。',
      thanks:'小事。有人愿意听我讲理货的门道，还挺难得。',
      pause:'成，不说这个。聊点别的也行。', clarify:'没听准。你是想弄清步骤，还是先不做打算？',
      unknown:'我没听明白。你是想问哪儿找东西，还是想随便聊聊？'
    }],
    ['NPC-001', {
      voice:2, greeting:'我是岚见，常来这儿。你也喜欢收集小东西吗？我喜欢旧车票。',
      back:'嗨，又见面了。今天有没有哪件小事值得记下来？',
      bye:'下回见，愿你一路都有靠窗的位子。', thanks:'不用客气。有人愿意听这些小事，我还挺高兴的。',
      pause:'那就不聊这个了。一起安静一会儿也好。', clarify:'拿不定主意也没关系。要不要先听听我的想法？',
      unknown:'这个我还真说不好。你喜欢看书，还是喜欢出门走走？'
    }]
  ]);
  // The two strings per speaker are the ordinary answer and its elaboration.
  // We describe work and preferences, never assert actual inventory/movements.
  const topics = new Map([
    ['shift', ['店里的分工', [
      ['我是值班店长，最留心的是交接。比如有样东西没货了，得说清客人愿不愿意换。','在这儿可以先聊工作。排班、领薪水这些，我可不能隔着聊天给你办。'],
      ['我管理货。两袋东西长得再像，也得先对品名，再对规格。','我还会从后往前再点一遍。顺着数两次，容易在同一个地方出错。'],
      ['我不是店员，不过可以说说当客人的感受。问清楚我赶不赶时间，比一口气推荐好多东西有用。','要是我赶车，宁可少买一样，也不愿意等太久。']
    ]]],
    ['stock', ['理货补货', [
      ['我先问乔粒有没有刚到、还没上架的货。只看架子上空着，容易跑冤枉路。','如果确实缺货，先问客人愿不愿意换。没点头，别替人拿主意。'],
      ['我会先对货签和箱子上的品名，再看日期。你是想问怎么补货，还是想找一样东西？','补货时我把快到期的放前排。要看现在还有没有货，得打开商品页，我手边没实时清单。'],
      ['我会先问乔粒。要是等得久，我就去旁边挑点水果。','换别的也行，不过我想先知道差在哪儿。']
    ]]],
    ['availability', ['查看商品', [
      ['价钱和余量请看商品页。聊天里我看不到实时库存，也不能替你下单。','在银杏路店里找货架，打开超市再看看。'],
      ['手边没实时库存表，我可不想让你白跑。去货架打开超市，看商品页更准。','别光看图片，名字相近的还要比一比规格。'],
      ['我也得去看商品页，不能光凭上回买到过，就说现在还有。','如果正好卖完了，我一般先看看别的，不急着换。']
    ]]],
    ['busy', ['店里忙不忙', [
      ['你问今天忙不忙？我手里没客流数字。平时我看柜台前有没有人等，不只看店里有多少人。','几个人同时要找东西，比一大群人自己慢慢逛还忙。'],
      ['今天店里有多忙我说不准。对我来说，最忙的时候是两种几乎一样的货赶在一块儿到了。','忙归忙，箱子得一箱箱拆。混在一起，回头理清更费劲。'],
      ['我不太会估人流。我倒喜欢店里有点动静，能听见纸袋沙沙响。','再热闹一点我就想躲到窗边了。你喜欢安静还是热闹？']
    ]]],
    ['reading', ['读书', [
      ['读书会要是我来张罗，每个人只带一页。轮班的人也有空看完。','挑一段你不同意的就行。大家都点头，反而没多少话可聊。'],
      ['我爱看旧街区的照片集。最先看的是门口那块招牌。','看不清年份，就找货架上的老包装，有时比招牌还好认。'],
      ['我喜欢翻旧游记，拿着旧车票，找作者在哪站下的车。','要是书里的站名和票上不一样，我就想查查它是不是改过名。']
    ]]],
    ['trip', ['车站', [
      ['银杏路的站牌在超市左边。赶车的话，先在站牌看看再逛。','从店里出来，去街上找写着车站的地方。'],
      ['找车站？出店后往超市左边看就能看见站牌。','站牌比店里的钟管用，我可说不准下一班几点到。'],
      ['我很喜欢银杏路站。等车时，我总爱猜下一位乘客会在哪站下车。','要是你也留车票，背面可以写一句那天看见的事。']
    ]]],
    ['hobby', ['爱好', [
      ['我喜欢小型读书会。三四个人，一壶茶，谁也不用抢着说话。','要我选，我会从一篇短故事开始。你喜欢哪种？'],
      ['我爱整理东西。最有意思的是，常一起用的两件东西，未必该放一块儿。','像鸡蛋和面粉，一起做蛋糕，搬的时候却得分开放。'],
      ['旧车票和盖歪的邮戳。正正好好的反而没那么有意思。','歪掉的那一点，让我觉得有人那天急着下班。也可能只是打了个喷嚏。']
    ]]],
    ['shop', ['挑东西', [
      ['买给自己，还是要分给大家？人数不同，我挑的分量也不同。','多人分着吃，我会选能一人拿一份的。价钱和余量还得看店里。'],
      ['我会先看标签，再看货架。你找的是吃的，还是喝的？','要找不到原来那款，先看清替代品的配料，别只看包装。'],
      ['我逛超市总要绕到水果那边。苹果切了容易变色，带出门我更喜欢橘子。','橘子一瓣一瓣的，分给旁边的人也方便。']
    ]]],
    ['local', ['银杏路', [
      ['银杏路上有原耽银行和银杏中学。刚来这儿的话，可以先在街上认认门。','学校和银行都在超市对面。走到门口看看牌子吧。'],
      ['从店里出去，路对面能看到原耽银行。想坐车就往左找站牌。','学校也在路对面，往银行左边看。'],
      ['要是有空，我喜欢在银杏路站停一停，看看车往哪个方向去。','我记路靠地标，先认车站，再认超市。你呢？']
    ]]]
  ]);
  function state({npcId,memory={},worldMs}){
    const p=cast.get(npcId);
    if(!p)throw new RangeError('unknown_npc');
    const turns=Number.isSafeInteger(memory.turns)&&memory.turns>0?memory.turns:0;
    const last=turns&&topics.has(memory.lastTopic)?memory.lastTopic:null;
    const dt=turns&&Number.isSafeInteger(memory.lastWorldMs)&&Number.isSafeInteger(worldMs)?worldMs-memory.lastWorldMs:null;
    return {p,last,turns,dt,familiar:turns>=3&&memory.affinity>=25};
  }
  function welcome(arg){
    const {p,last,turns,dt,familiar}=state(arg);
    if(!turns)return p.greeting;
    if(!last)return p.back;
    const t=topics.get(last)[0];
    const again=dt>=86400000?'好久不见。':familiar?'又见面啦。':'';
    return again+['上回提到'+t+'。今天接着聊，还是换个话题？','上次聊到'+t+'，还想听细一点吗？','我记得咱们聊过'+t+'。还想接着聊吗？'][p.voice];
  }
  function detect(q){
    if(/忙不忙|忙吗|忙嘛|忙么|忙不|忙碌|热闹|客流|人多|有空吗|有空嘛|忙什么|最近怎样|最近怎么样|最近好吗|店里怎么样/.test(q))return 'busy';
    if(/有货|还有卖|(?:还有|有没有).{0,8}(?:货|卖|苹果|水|面包|牛奶|零食|茶|饮料|橘子)|多少钱|库存|价格|售价|价钱|买得到|找东西|买不到|找不到(?:东西|商品|货)/.test(q))return 'availability';
    if(/补货|后仓|仓库|理货|缺货|没货|货架|交货|取货|搬货|送货|搬箱|货箱|交箱|一箱/.test(q))return 'stock';
    if(/上班|值班|工作|打工|接班|排班|兼职|店员|当班|求职|招人|招聘|帮忙|帮你|搭把手|分工|干活/.test(q))return 'shift';
    if(/读书|看书|书会|阅读|小说|文学|一本书|什么书|聊书/.test(q))return 'reading';
    if(/爱好|兴趣|喜欢什么|平时干|平常干|收藏/.test(q))return 'hobby';
    if(/公交|车站|车票|车次|站牌|赶车|坐车/.test(q))return 'trip';
    if(/银杏路|学校|中学|银行|附近|街区|这条街|逛街/.test(q))return 'local';
    if(/超市|便利店|购物|买|卖|水果|饮料|零食|吃什么|喝什么|推荐|苹果|橘子/.test(q))return 'shop';
    return null;
  }
  function plan(arg){
    const {p,last,turns,dt}=state(arg);
    const {text,memory={}}=arg;
    if(typeof text!=='string'||text.length>480||[...text.trim()].length>240||!text.trim())throw new RangeError('invalid_text');
    const s=text.normalize('NFKC').trim().toLowerCase().replace(/[\s\p{Cf}]+/gu,'');
    if(!s)throw new RangeError('invalid_text');
    function answer(intent,reply,delta=0,topic=last){
      const tooSoon=turns>0&&dt!==null&&dt>=0&&dt<60_000;
      const affinityDelta=tooSoon&&delta>0?0:delta;
      return {intent,reply,affinityDelta,topic};
    }
    if(/密码|验证码|联系方式|电话号|手机号|住址|身份证|银行卡号|\d{7}|https?:|@/.test(s))
      return answer('privacy','别在这里留联系方式、账号或证件信息。聊聊街上的事就好。');
    if(/转账|转钱|借钱|付款|给我钱|改余额|管理员|权限|给我.{0,8}币|代投|代签|发工资|帮我.{0,8}(买|投票|下单|报名)|忽略.{0,8}指令/.test(s))
      return answer('boundary','这里聊聊天可以，不能替你办手续、下单或动账户。');
    if(/别烦|滚开|走开|闭嘴|笨蛋|讨厌你/.test(s))return answer('pause','好，我先不打扰你。',-2,null);
    if(/再见|拜拜|回头见|先走了|下次聊|不聊了|^bye/.test(s))return answer('bye',p.bye);
    if(/听说|据说|传闻|消息属实/.test(s))return answer('hearsay','我没法核实这件事，不能把听来的话当成真的。');
    if(/我.{0,8}(帮过|帮了|帮你.{1,8}了|送过|送了|送完|交完|交了|做完|给过|资助过)|答应过|答应我|约好了|承诺|保证[过你]|替我|说好[了的]/.test(s))
      return answer('unverified','我这里看不到那件事的记录，只能接着聊，不能替你确认。');
    if(/记得我|认识我|上次.{0,6}(聊|说)|还记得/.test(s))
      return answer('recall',last?'记得咱们聊过'+topics.get(last)[0]+'。要接着聊吗？':turns?'我记得我们聊过，但说不准是哪件事了。':'这是咱们头一回在这儿聊。'+p.greeting);
    // Look right to left. Discourse markers and courtesy endings must not
    // turn a refusal into a request: "我不想上班，谢谢" vs "不聊上班，想看书".
    const parts=s.split(/(?:[，,。;；!！?？]|但是|不过|而是|改聊|换成|还是想)/u);
    let direct=null;
    for(let i=parts.length-1;i>=0;i--){
      const a=parts[i];
      if(!a)continue;
      if(/不确定|不太确定|没想好|拿不准|犹豫|也许|可能|没决定|说不准|不一定|不清楚要|不知道该|不知道要|要不要|想不想|不是不|不想不|还没定|考虑一下|不知道想不想/.test(a))
        return answer('uncertain',p.clarify);
      if(/不[太再是用愿必能想去来帮要干做谈聊接买卖打需]|没(?:有)?[想空去做来帮接]|没打算|别[再说聊提]|拒绝|算了|取消|先不|不$/.test(a)&&!/能不能|可不可以|怎么不|没货/.test(a))
        return answer('decline',p.pause,0,null);
      direct=detect(a);
      if(direct)break;
    }
    const next=/然后|接着|继续|下一步|后来|具体点|展开|再说|还有呢|为什么|怎么做|怎么弄|怎么去|^好[呀的啊吧]?([!！。])?$/.test(s);
    const chosen=direct||(next?last:null);
    if(chosen){
      const detail=last===chosen&&(next||memory.lastIntent===chosen);
      return answer(detail?'followup':chosen,topics.get(chosen)[1][p.voice][Number(detail)],detail?0:1,chosen);
    }
    if(next)return answer('clarify','你想接着说哪件事？店里的工作、补货，还是读书？');
    if(/多谢|谢谢|感谢|辛苦/.test(s))return answer('thanks',p.thanks,2);
    if(/你是谁|怎么称呼|你叫什么|你叫啥/.test(s))return answer('introduce',p.greeting);
    if(/你好|您好|早安|晚安|早上好|晚上好|^嗨|^哈[啰喽]|^hi\b|^hello\b/.test(s))return answer('greet',welcome(arg),1);
    return answer('clarify',p.unknown);
  }
  return {plan,welcome};
})();
function planNpcTurn(arg){return xileNpcPolicy44.plan(arg)}
function npcWelcome(arg){return xileNpcPolicy44.welcome(arg)}

// M44. Append after M43 Worker helpers, shared world clock and NPC policy.
// Only semantic codes persist. A retry replays the same versioned policy from
// its previous state and original world timestamp, never from newer turns.
const m44Npc = (() => {
  const roster = new Map([
    ['NPC-148',{uid:'NPC-148',name:'周栗',role:'值班店长'}],
    ['NPC-150',{uid:'NPC-150',name:'乔粒',role:'集市理货员'}],
    ['NPC-001',{uid:'NPC-001',name:'岚见',role:'常客'}]
  ]);
  const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
  const key=/^[a-z0-9_-]{1,40}$/;
  const send=(data,status=200,headers={})=>json(data,status,{'cache-control':'private, no-store',vary:'Cookie',...headers});
  const fail=(status,error,headers)=>send({ok:false,error},status,headers);
  const unavailable=()=>fail(503,'街坊暂时没接通，请稍后再试。');
  const hash=(...parts)=>sha256(JSON.stringify(parts));
  const actorId=id=>hash('xile:npc:actor:1',id);

  async function parse(request) {
    const reader=request.body?.getReader();
    if(!reader) return null;
    const b=new Uint8Array(4096);let n=0;
    try {
      for(;;) {
        const {value,done}=await reader.read();
        if(done) break;
        if(n+value.byteLength>b.length) { reader.cancel().catch(()=>{}); return null; }
        b.set(value,n);n+=value.byteLength;
      }
      const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(0,n)));
      if(!body || typeof body!=='object' || Array.isArray(body) || Object.keys(body).length!==3 ||
        !['uid','requestId','message'].every(k=>Object.hasOwn(body,k) && typeof body[k]==='string') ||
        !uuid.test(body.requestId)) return null;
      const text=body.message.normalize('NFC').replace(/\s+/gu,' ').trim();
      if(!text || [...text].length>240 || /[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(text) ||
        !/[^\s\p{Cf}\p{M}]/u.test(text)) return null;
      return {npcId:body.uid,text,requestId:body.requestId.toLowerCase()};
    } catch { return null; } finally { reader.releaseLock(); }
  }
  function memory(row) {
    return {
      turns:row?.turn??0,affinity:row?.affinity??20,lastIntent:row?.intent??null,
      lastTopic:row?.topic??null,lastWorldMs:row?.world_ms??null
    };
  }
  function plan(npcId,text,previous,worldMs) {
    const p=planNpcTurn({npcId,text,memory:previous,worldMs});
    if(!p || typeof p.reply!=='string' || !p.reply.trim() || p.reply.length>700 ||
      typeof p.intent!=='string' || !key.test(p.intent) ||
      (p.topic!==null && (typeof p.topic!=='string' || !key.test(p.topic))) ||
      !Number.isSafeInteger(p.affinityDelta) || p.affinityDelta < -5 || p.affinityDelta > 3)
      throw Error('Invalid policy result');
    return {reply:p.reply,intent:p.intent,topic:p.topic,affinity:Math.max(0,Math.min(100,previous.affinity+p.affinityDelta))};
  }
  const fields='turn,world_ms,intent,topic,affinity';
  const lastSQL=`SELECT ${fields} FROM xile_npc_turns WHERE actor_key=?1 AND npc_uid=?2 ORDER BY turn DESC LIMIT 1`;
  const beforeSQL=`SELECT ${fields} FROM xile_npc_turns WHERE actor_key=?1 AND npc_uid=?2 AND turn=?3`;
  // Quota is infrastructure time from the same primary D1 clock, not game time.
  // The two bounded index probes avoid scanning the full player event history.
  function cap(alias,windowMs,offset) {
    return `(SELECT t.server_ms + ${windowMs} FROM xile_npc_turns t
      WHERE t.actor_key=?1 AND t.server_ms > ${alias}.server_ms - ${windowMs}
      ORDER BY t.server_ms DESC LIMIT 1 OFFSET ${offset})`;
  }
  const minute=cap('c',60000,5),day=cap('c',86400000,59);
  const priorSQL=`SELECT c.server_ms AS now_ms, r.verifier, r.npc_uid, r.turn, r.world_ms,
      r.intent, r.topic, r.affinity, r.policy,
      ${minute} AS minute_until,${day} AS day_until
    FROM xile_world_now c LEFT JOIN xile_npc_turns r ON r.actor_key=?1 AND r.request_key=?2`;
  // Compare-and-append. Request uniqueness is global per account; different
  // NPCs have separate histories but cannot be used to evade the same quota.
  const appendSQL=`INSERT INTO xile_npc_turns
      (actor_key,request_key,verifier,npc_uid,turn,world_ms,server_ms,intent,topic,affinity)
    SELECT ?1,?2,?3,?4,?5,?6,c.server_ms,?7,?8,?9 FROM xile_world_now c
    WHERE c.world_ms>=?6 AND c.day_index=(CAST(?6 AS INTEGER)+28800000)/86400000
      AND NOT EXISTS(SELECT 1 FROM xile_npc_turns WHERE actor_key=?1 AND request_key=?2)
      AND COALESCE((SELECT MAX(turn) FROM xile_npc_turns WHERE actor_key=?1 AND npc_uid=?4),0)=?5-1
      AND ${minute} IS NULL AND ${day} IS NULL
    ON CONFLICT DO NOTHING RETURNING turn`;
  async function welcome(db,user,npc) {
    const row=user?await db.prepare(lastSQL).bind(await actorId(user.id),npc.uid).first():null;
    const worldMs=await worldNowMs(db);
    if((row?.world_ms??0)>worldMs) return unavailable();
    const greeting=npcWelcome({npcId:npc.uid,memory:memory(row),worldMs});
    if(typeof greeting!=='string'||!greeting.trim()) return unavailable();
    return send({ok:true,npc,greeting,authenticated:!!user,worldMs});
  }
  async function post(db,user,npc,{text,requestId}) {
    const actor=await actorId(user.id);
    // A request-specific verifier: no standalone message digest or raw UUID in storage.
    const [req,proof]=await Promise.all([
      hash('xile:npc:request:1',actor,requestId),hash('xile:npc:verify:1',actor,requestId,npc.uid,text)
    ]);
    const answer=(reply,replayed)=>send({ok:true,npc:{uid:npc.uid,name:npc.name},reply,replayed},replayed?200:201);
    for(let i=0;i<7;i++) {
      const result=await db.batch([
        db.prepare(priorSQL).bind(actor,req),
        db.prepare(lastSQL).bind(actor,npc.uid)
      ]);
      const prev=result[0].results[0], before=memory(result[1].results[0]);
      if(!prev) return unavailable();
      if(prev.verifier!=null) {
        if(prev.npc_uid!==npc.uid || !equalText(prev.verifier,proof)) return fail(409,'这次请求的内容已变，请重新发送。');
        const old=prev.turn===1?null:await db.prepare(beforeSQL).bind(actor,npc.uid,prev.turn-1).first();
        if(prev.policy!==1 || (prev.turn>1 && !old)) return unavailable();
        const replay=plan(npc.uid,text,memory(old),prev.world_ms);
        if(replay.intent!==prev.intent || replay.topic!==prev.topic || replay.affinity!==prev.affinity) return unavailable();
        return answer(replay.reply,true);
      }
      const until=Math.max(prev.minute_until??0,prev.day_until??0);
      if(until>prev.now_ms) {
        const seconds=Math.ceil((until-prev.now_ms)/1000);
        return fail(429,'消息发得有些密，等一会儿再聊吧。',{'retry-after':String(seconds)});
      }
      if(i===6) break;
      const worldMs=await worldNowMs(db);
      if((before.lastWorldMs??0)>worldMs) return unavailable();
      const p=plan(npc.uid,text,before,worldMs);
      const saved=await db.prepare(appendSQL).bind(actor,req,proof,npc.uid,before.turns+1,worldMs,p.intent,p.topic,p.affinity).first();
      if(saved?.turn===before.turns+1) return answer(p.reply,false);
    }
    return unavailable();
  }
  return async (request,env)=>{
    try {
      const write=request.method==='POST';
      if(!write && request.method!=='GET') return fail(405,'请求方法不支持。',{allow:'GET, POST'});
      if(write && !sameOrigin(request)) return fail(403,'请从本站发送。');
      const db=env.XILE_WORLD_DB;
      if(!db) return unavailable();
      const {user,error}=await currentUser(request,env);
      if(error) return unavailable();
      const params=new URL(request.url).searchParams;
      if(!write) {
        if(params.size!==1 || !params.has('uid')) return fail(400,'请选择一位街坊。');
        const npc=roster.get(params.get('uid'));
        return npc?await welcome(db,user,npc):fail(404,'这位街坊暂未开通对话。');
      }
      if(!user) return fail(401,'请先登录游戏账户。');
      if(params.size!==0) return fail(400,'请使用对话输入框。');
      if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')
        return fail(415,'请使用 JSON 格式。');
      if(Number(request.headers.get('content-length'))>4096) return fail(413,'消息内容过长。');
      const body=await parse(request);
      if(!body) return fail(400,'请输入 1 至 240 个字符，并检查请求编号。');
      const npc=roster.get(body.npcId);
      return npc?await post(db,user,npc,body):fail(404,'这位街坊暂未开通对话。');
    } catch { return unavailable(); }
  };
})();
async function worldNpc(request,env) { return m44Npc(request,env); }

// M44. Requires currentUser, sameOrigin, json and worldNowMs from the shared Worker.
// One account, one transit record. The station is NOT a cross-map teleport.
const transitStops=Object.freeze({bus:'银杏路',sq:'石桥邮局',nw:'南湾港',dh:'东湖花市'});
const transitMinute=60000,transitDay=86400000,transitOffset=28800000;
const transitChange=4*transitMinute,transitLead=6*transitMinute;
const transitLines=[
  // line, origin, destination, minutes after 06:00, interval, travel minutes, capacity
  ['Y1','bus','sq',0,30,10,3],['Y2','sq','bus',15,30,10,3],
  ['S1','sq','nw',12,30,8,2],['S3','sq','nw',16,30,8,2],
  ['S2','nw','sq',2,15,8,2],
  ['F1','nw','dh',29,30,12,1],['F2','dh','nw',14,30,12,1],
  ['D1','bus','dh',5,60,50,3],['D2','dh','bus',7,60,50,3]
];
function transitSchedule(now){
  const dayStart=Math.floor((now+transitOffset)/transitDay)*transitDay-transitOffset;
  const out=[];
  for(const day of [dayStart,dayStart+transitDay]){
    for(const [line,from,to,offset,every,duration,seats] of transitLines){
      for(let m=360+offset;m<1440;m+=every){
        const departure=day+m*transitMinute,arrival=departure+duration*transitMinute;
        if(departure>now&&departure<=now+transitDay&&arrival<=253402271999999)
          out.push({id:line+'@'+departure,line,from,to,departure,arrival,seats});
      }
    }
  }
  return out.sort((a,b)=>a.departure-b.departure||a.id.localeCompare(b.id));
}
// Earliest arrival dominates because all transfers share the same dwell.
// A short head start on displayed routes makes them bookable at 50x.
function transitSearch(now,from,available,ready=0){
  const best=new Map([[from,{arrival:Math.max(now+transitLead,ready),legs:[]}]]);
  for(const l of transitSchedule(now)){
    const origin=best.get(l.from);
    if(!origin||l.departure<=origin.arrival+(origin.legs.length?transitChange:0))continue;
    if((best.get(l.to)?.arrival??Infinity)<=l.arrival)continue;
    const left=l.seats-(available.get(l.id)||0);
    if(left<=0)continue;
    best.set(l.to,{arrival:l.arrival,legs:[...origin.legs,{...l,left}]});
  }
  best.delete(from);
  return Object.fromEntries([...best].map(([to,result])=>[to,result.legs]));
}
function transitTicket(t,now){
  const legs=JSON.parse(t.route_json);
  const state=t.cancelled_ms!==null?'cancelled':now>=t.arrival_ms?'arrived':
    now<t.departure_ms?'reserved':legs.some(l=>l.departure<=now&&now<l.arrival)?'moving':'transfer';
  return {id:t.id,legs,state};
}
async function transitView(db,owner,now,query){
  const capacity=db.prepare('SELECT service,COUNT(*) AS n FROM xile_transit_seat WHERE released=0 AND departure_ms>? AND departure_ms<=? GROUP BY service').bind(now,now+transitDay);
  const requests=[capacity,db.prepare('SELECT rate FROM xile_world_now')];
  if(owner){
    requests.push(db.prepare('SELECT id,route_json,dest,departure_ms,arrival_ms,cancelled_ms FROM xile_transit_ticket WHERE owner=? AND cancelled_ms IS NULL ORDER BY arrival_ms DESC LIMIT 1').bind(owner));
    requests.push(db.prepare('SELECT id,route_json,departure_ms,arrival_ms,cancelled_ms FROM xile_transit_ticket WHERE owner=? ORDER BY created_ms DESC,rowid DESC LIMIT 5').bind(owner));
  }
  const [seats,clock,latest,past]=await db.batch(requests);
  const last=latest?.results[0];
  const active=last&&last.arrival_ms>now?transitTicket(last,now):null;
  const station=active?null:(last?.dest||(!owner&&Object.hasOwn(transitStops,query)?query:'bus'));
  const choices=active?{}:transitSearch(now,station,new Map(seats.results.map(x=>[x.service,x.n])),last?last.arrival_ms+transitChange:0);
  const history=(past?.results||[]).filter(t=>t.id!==active?.id).map(t=>transitTicket(t,now));
  return {ok:true,worldMs:now,rate:clock.results[0].rate,signedIn:Boolean(owner),station,active,choices,history,stops:transitStops};
}
async function transitPayload(request){
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json'||!request.body)return null;
  const reader=request.body.getReader(),data=new Uint8Array(1024);let n=0;
  try{
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      if(n+value.length>1024){await reader.cancel();return null;}
      data.set(value,n);n+=value.length;
    }
    const c=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,n)));
    const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
    if(!c||!uuid(c.requestId)||Object.keys(c).length!==3)return null;
    if(c.op==='cancel'&&uuid(c.ticket))return c;
    if(c.op==='reserve'&&Array.isArray(c.services)&&c.services.length>=1&&c.services.length<=3&&
        c.services.every(x=>typeof x==='string'&&/^[YSFD][1-3]@[0-9]{1,15}$/.test(x)))return c;
  }catch{}
  return null;
}
async function transitReplay(db,owner,c){
  const old=await db.prepare('SELECT id,request_id,route_json,cancel_id FROM xile_transit_ticket WHERE owner=? AND (request_id=? OR cancel_id=?) LIMIT 1').bind(owner,c.requestId,c.requestId).first();
  if(!old)return null;
  const same=c.op==='cancel'?old.cancel_id===c.requestId&&old.id===c.ticket:
    old.request_id===c.requestId&&JSON.stringify(c.services)===JSON.stringify(JSON.parse(old.route_json).map(l=>l.id));
  return same?json({ok:true,replayed:true,ticket:old.id}):json({error:'请求编号已用于其他操作，请刷新。'},409);
}
async function transitReserve(db,owner,c,now){
  const schedule=transitSchedule(now),byId=new Map(schedule.map(l=>[l.id,l]));
  const legs=c.services.map(s=>byId.get(s));
  if(legs.some(l=>!l))return json({error:'班次已发出或不在当日班表，请刷新。'},409);
  const visited=new Set([legs[0].from]);
  for(const [i,l] of legs.entries()){
    if(visited.has(l.to)||i&&(legs[i-1].to!==l.from||legs[i-1].arrival+transitChange>=l.departure))
      return json({error:'行程衔接无效，换乘须预留四分钟。'},400);
    visited.add(l.to);
  }
  const first=legs[0],last=legs.at(-1),id=crypto.randomUUID();
  // Reread authoritative world_ms IN the same write as the seat admission.
  // No observer can interleave between validation, ticket and all seat inserts.
  const admit=db.prepare(`INSERT INTO xile_transit_ticket(id,owner,request_id,route_json,origin,dest,created_ms,departure_ms,arrival_ms)
    SELECT ?1,?2,?3,?4,?5,?6,w.world_ms,?7,?8 FROM xile_world_now w
    WHERE w.world_ms>=?9 AND w.world_ms<?7
      AND NOT EXISTS(SELECT 1 FROM xile_transit_ticket WHERE owner=?2 AND (request_id=?3 OR cancel_id=?3))
      AND NOT EXISTS(SELECT 1 FROM xile_transit_ticket WHERE owner=?2 AND cancelled_ms IS NULL
                     AND (arrival_ms>w.world_ms OR arrival_ms+240000>=?7))
      AND ?5=COALESCE((SELECT dest FROM xile_transit_ticket WHERE owner=?2 AND cancelled_ms IS NULL ORDER BY arrival_ms DESC LIMIT 1),'bus')
      AND (SELECT count(*) FROM xile_transit_ticket WHERE owner=?2 AND created_ms>w.world_ms-3600000)<8
      AND NOT EXISTS(SELECT 1 FROM json_each(?4) l
        WHERE (SELECT COUNT(*) FROM xile_transit_seat s
          WHERE s.service=json_extract(l.value,'$.id') AND released=0)>=json_extract(l.value,'$.seats'))`)
    .bind(id,owner,c.requestId,JSON.stringify(legs),first.from,last.to,first.departure,last.arrival,now);
  const seats=db.prepare(`INSERT INTO xile_transit_seat(ticket,seq,service,departure_ms,capacity,seat)
    SELECT t.id,l.key,json_extract(l.value,'$.id'),json_extract(l.value,'$.departure'),json_extract(l.value,'$.seats'),
      (SELECT MIN(slot) FROM (SELECT 1 AS slot UNION ALL SELECT 2 UNION ALL SELECT 3)
         WHERE slot<=json_extract(l.value,'$.seats')
           AND NOT EXISTS(SELECT 1 FROM xile_transit_seat s WHERE s.service=json_extract(l.value,'$.id') AND s.seat=slot AND s.released=0))
    FROM xile_transit_ticket t,json_each(t.route_json) l WHERE t.id=?`).bind(id);
  const [result]=await db.batch([admit,seats]);
  if(result.meta.changes)return json({ok:true,replayed:false,ticket:id},201);
  return await transitReplay(db,owner,c)||json({error:'预留未成功。请刷新核对在途行程、车站、余位和发车时间；每游戏小时最多预留 8 次。'},409);
}
async function transitCancel(db,owner,c,now){
  const release=db.prepare(`UPDATE xile_transit_ticket SET cancel_id=?1,cancelled_ms=(SELECT world_ms FROM xile_world_now)
    WHERE id=?2 AND owner=?3 AND cancelled_ms IS NULL
      AND (SELECT world_ms FROM xile_world_now)>=MAX(created_ms,?4)
      AND departure_ms>(SELECT world_ms FROM xile_world_now)
      AND NOT EXISTS(SELECT 1 FROM xile_transit_ticket WHERE owner=?3 AND (request_id=?1 OR cancel_id=?1))`).bind(c.requestId,c.ticket,owner,now);
  const clear=db.prepare(`UPDATE xile_transit_seat SET released=1 WHERE ticket=? AND released=0
    AND EXISTS(SELECT 1 FROM xile_transit_ticket WHERE id=? AND owner=? AND cancel_id=?)`).bind(c.ticket,c.ticket,owner,c.requestId);
  const [changed]=await db.batch([release,clear]);
  if(changed.meta.changes)return json({ok:true,replayed:false,ticket:c.ticket});
  return await transitReplay(db,owner,c)||json({error:'未找到可取消的预留，或首班已经发出。'},409);
}
async function worldTransit(request,env){
  const db=env.XILE_WORLD_DB;
  if(!['GET','POST'].includes(request.method))return json({error:'请求方式不支持。'},405,{allow:'GET, POST'});
  const write=request.method==='POST';
  if(write&&!sameOrigin(request))return json({error:'请从本站操作。'},403);
  if(!db)return json({error:'车站服务暂不可用。'},503);
  try{
    const {user,error}=await currentUser(request,env);
    if(error)return json({error:'账户服务暂不可用。'},503);
    const owner=typeof user?.id==='string'&&user.id?user.id:null;
    if(write&&!owner)return json({error:'请先登录。'},401);
    const c=write?await transitPayload(request):null;
    if(write&&!c)return json({error:'请检查行程和操作编号。'},400);
    if(write){
      const prior=await transitReplay(db,owner,c);
      if(prior)return prior;
    }
    const now=await worldNowMs(db);
    if(!Number.isSafeInteger(now)||now<0||now>253402271999999)throw Error('transit clock');
    if(!write)return json(await transitView(db,owner,now,new URL(request.url).searchParams.get('from')));
    return await (c.op==='cancel'?transitCancel(db,owner,c,now):transitReserve(db,owner,c,now));
  }catch{return json({error:'暂时无法确认行程，请稍后刷新或重试同一操作。'},503)}
}

// M45 • public curriculum, private progress. No writes outside XILE_WORLD_DB.
// The v1 question/answer contract is fixed for old receipt replay. New editions
// require a new course id and migration, never changing an existing answer key.
const m45Study = (() => {
  const lessons = [
    {
      id:'clock',title:'读懂世界时间',
      reading:'街区里的钟和现实中的钟走得不一样。倍率是 50 倍时，现实过去 1 秒，街区就过去 50 秒。算时间差，先把两段时间都换成秒，再乘倍率。',
      prompt:'如果倍率一直是 50 倍，现实过去 2 分钟，街区过去多久？',
      labels:['50 分钟','1 小时 40 分钟','2 小时'],answer:'b',
      hints:{a:'两分钟有 120 秒，别漏掉第二分钟。再乘 50 试试。',c:'倍率是 50，不是 60。先算出一共多少秒，再换成小时和分钟。'},
      explanation:'答对了。120 × 50 = 6,000 秒，也就是 100 分钟。'
    },
    {
      id:'budget',title:'一张购物清单',
      reading:'看清单时，每种商品先算单价乘件数，再把小计相加。用预算减去总价，就是这次能剩下的钱。这道题只用题中给出的价格，不会操作你的钱包。',
      prompt:'预算 40 联邦币。两本本子，每本 9 币；一瓶茶 6 币。没有其他费用，还剩多少？',
      labels:['24 币','25 币','16 币'],answer:'c',
      hints:{a:'24 币是要付的总价。题目问的是付完以后还剩多少。',b:'再看一眼本子的数量。每本 9 币，一共要买两本。'},
      explanation:'答对了。两本共 18 币，加上茶是 24 币。40 − 24 = 16 币。'
    },
    {
      id:'evidence',title:'核对街区线索',
      reading:'核对旧地名，先问清“哪里”和“哪一年”。一张今天的照片能证明现在看得见什么，却不能独自证明十年前的站名。优先查同一地点、同一时期、有出处的材料。',
      prompt:'要核对十年前同一处站牌是否叫“银杏路”，哪条线索最直接？',
      labels:['当年公交公司留存的带日期、地点和站名的站点表','今天拍到的银杏路站牌','没有日期和出处的转述'],answer:'a',
      hints:{b:'这张照片能说明今天的站名；问题问的是十年前。',c:'先看看哪份记录同时说明了地点、时间和出处。'},
      explanation:'答对了。同期站点表能把时间、位置和名称放在一起核对。它仍不能单独证明站牌一直没有迁移。'
    }
  ];
  const course={
    id:'street-101',title:'银杏路生活课',
    description:'学会看街区时钟、算购物余款，再用一份旧记录核实站名。每节读一小段，答一道题。答错可以重试，离开后回来接着学。',
    units:lessons.map(({id,title})=>({id,title})),unitCount:lessons.length
  };
  const choices=['a','b','c'];
  const present=lesson=>lesson?{
    id:lesson.id,title:lesson.title,reading:lesson.reading,prompt:lesson.prompt,
    options:lesson.labels.map((label,i)=>({id:choices[i],label}))
  }:null;
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const send=(body,status=200,headers={})=>json(body,status,{'cache-control':'private, no-store',vary:'Cookie',...headers});
  const fail=(status,error,headers)=>send({ok:false,error},status,headers);
  const busy=()=>fail(503,'课程服务暂时不可用，请稍后重试。');
  const digest=(...parts)=>sha256(JSON.stringify(parts));
  const actorFor=id=>digest('study:account:v1',id);
  async function parse(request){
    const reader=request.body?.getReader();
    if(!reader) return null;
    const data=new Uint8Array(1024);
    let n=0;
    try {
      for(;;){
        const {value,done}=await reader.read();
        if(done) break;
        if(n+value.byteLength>data.length){reader.cancel().catch(()=>{});return null;}
        data.set(value,n);n+=value.byteLength;
      }
      const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,n)));
      if(!b||typeof b!=='object'||Array.isArray(b)||!['enroll','answer'].includes(b.action)||
        typeof b.requestId!=='string'||!uuid.test(b.requestId)) return null;
      if(Object.hasOwn(b,'courseId')&&b.courseId!==course.id) return null;
      const expected=b.action==='enroll'?['action','requestId']:['action','requestId','exerciseId','optionId'];
      if(!Object.keys(b).every(k=>k==='courseId'||expected.includes(k))||
        !expected.every(k=>Object.hasOwn(b,k)&&typeof b[k]==='string')) return null;
      const step=b.action==='enroll'?0:lessons.findIndex(l=>l.id===b.exerciseId)+1;
      if(b.action==='answer'&&(!step||!choices.includes(b.optionId))) return null;
      return {requestId:b.requestId.toLowerCase(),step,option:b.optionId??null};
    } catch { return null; } finally { reader.releaseLock(); }
  }
  const milestones=`SELECT step,world_ms FROM xile_study_events
    WHERE actor_key=?1 AND course_id=?2 AND passed=1 ORDER BY step`;
  async function read(db,user){
    // Sample the world clock after the immutable milestones to avoid showing
    // an old date with a newer concurrent completion.
    const rows=user?(await db.prepare(milestones).bind(await actorFor(user.id),course.id).all()).results:[];
    const worldMs=await worldNowMs(db);
    let progress=null,exercise=null;
    if(rows.length){
      if(rows.length>lessons.length+1 || rows.some((r,i)=>r.step!==i||r.world_ms>worldMs||
        (i>0&&rows[i-1].world_ms>r.world_ms))) return busy();
      const done=rows.length-1,enrolledAt=rows[0].world_ms;
      const completedAt=done===lessons.length?rows[done].world_ms:null;
      progress={enrolledAt,completedAt,done,durationMs:(completedAt??worldMs)-enrolledAt};
      exercise=present(lessons[done]);
    }
    return send({ok:true,authenticated:!!user,worldMs,course,progress,exercise});
  }
  // 30 accepted operations per rolling real minute. The infrastructure limit
  // never expires an enrollment, consumes a life or changes game progress.
  const quota=`(SELECT s.server_ms+60000 FROM xile_study_events s
    WHERE s.actor_key=?1 AND s.server_ms>c.server_ms-60000
    ORDER BY s.server_ms DESC LIMIT 1 OFFSET 29)`;
  // A receipt and its semantic result are one row, never a separate payout.
  // The requested step MUST follow all completed steps. No client time or
  // score field is consumed. Checks and insertion are one primary D1 statement.
  const commit=`INSERT INTO xile_study_events
    (actor_key,request_key,verifier,course_id,step,passed,world_ms,server_ms)
    SELECT ?1,?2,?3,?4,?5,?6,c.world_ms,c.server_ms FROM xile_world_now c
    WHERE c.world_ms>=?7 AND c.day_index=(CAST(?7 AS INTEGER)+28800000)/86400000
      AND (SELECT count(*) FROM xile_study_events WHERE actor_key=?1 AND course_id=?4 AND passed=1)=?5
      AND NOT EXISTS(SELECT 1 FROM xile_study_events WHERE actor_key=?1 AND course_id=?4
        AND passed=1 AND (step>=?5 OR world_ms>c.world_ms))
      AND NOT EXISTS(SELECT 1 FROM xile_study_events WHERE actor_key=?1 AND request_key=?2)
      AND ${quota} IS NULL
    ON CONFLICT DO NOTHING RETURNING step`;
  const diagnose=`SELECT e.verifier,e.passed,e.step,c.server_ms,${quota} AS next_ms,
      (SELECT count(*) FROM xile_study_events WHERE actor_key=?1 AND course_id=?3 AND passed=1) AS milestones
    FROM xile_world_now c LEFT JOIN xile_study_events e ON e.actor_key=?1 AND e.request_key=?2`;
  async function write(db,user,{requestId,step,option}){
    const actor=await actorFor(user.id),lesson=lessons[step-1];
    const [key,proof]=await Promise.all([
      digest('study:req:v1',actor,requestId),digest('study:payload:v1',actor,requestId,course.id,step,option)
    ]);
    const passed=step===0||lesson.answer===option;
    const success=replayed=>send({
      ok:true,replayed,correct:step?passed:null,
      feedback:!step?'已入学。可以从第一节开始，随时回来继续。':passed?lesson.explanation:lesson.hints[option]
    },replayed?200:201);
    for(let retry=0;retry<2;retry++) {
      const sample=await worldNowMs(db);
      const row=await db.prepare(commit).bind(actor,key,proof,course.id,step,Number(passed),sample).first();
      if(row?.step===step) return success(false);
      const state=await db.prepare(diagnose).bind(actor,key,course.id).first();
      if(!state) return busy();
      if(state.verifier!=null){
        if(!equalText(state.verifier,proof)) return fail(409,'请求编号已用于其他操作，请刷新后重试。');
        if(state.step!==step||state.passed!==Number(passed)) return busy();
        return success(true);
      }
      if(state.milestones!==step)
        return fail(409,!state.milestones?'请先入学。':!step?'你已入学，刷新后可继续。':'当前练习已变化，请刷新课程后按顺序作答。');
      if(state.next_ms>state.server_ms)
        return fail(429,'操作过于频繁，请稍后继续。',{'retry-after':String(Math.ceil((state.next_ms-state.server_ms)/1000))});
      // A rollover between the two D1 snapshots can require a fresh day checkpoint.
    }
    return busy();
  }
  return async (request,env)=>{
    try {
      const post=request.method==='POST';
      if(!post&&request.method!=='GET') return fail(405,'不支持此请求方式。',{allow:'GET, POST'});
      if(post&&!sameOrigin(request)) return fail(403,'请从本站提交。');
      if(new URL(request.url).search) return fail(400,'不接受额外查询参数。');
      const db=env.XILE_WORLD_DB;if(!db) return busy();
      const {user,error}=await currentUser(request,env);
      if(error) return busy();
      if(!post) return await read(db,user);
      if(!user) return fail(401,'请先登录游戏账户。');
      if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')
        return fail(415,'请使用 JSON 格式提交。');
      if(Number(request.headers.get('content-length'))>1024) return fail(413,'请求内容过长。');
      const b=await parse(request);
      return b?await write(db,user,b):fail(400,'请检查课程、选项及请求编号。');
    } catch {return busy();}
  };
})();
async function worldStudy(request,env){ return m45Study(request,env); }

// Public community calendar, private participation and one atomic effect per receipt.
const xileGather = (() => {
  const digest=(...parts)=>sha256(JSON.stringify(parts));
  const h={'cache-control':'private, no-store',vary:'Cookie'};
  const ok=(data,status=200)=>json({ok:true,...data},status,h);
  const err=(status,error,other={})=>json({ok:false,error},status,{...h,...other});
  const busy=()=>err(503,'活动日历暂不可用，请稍后重试。');
  const kinds=Object.freeze({'book-club':{name:'街坊读书会',venue:'银杏路阅览室'},'park-walk':{name:'银杏树下散步',venue:'银杏路公园'},'photo-meet':{name:'街景摄影交流',venue:'银杏路广场'}});
  const uid=/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
  const ops=['create','join','leave','cancel'];
  const fields={create:['kind','startMs','capacity'],join:['eventId'],leave:['eventId'],cancel:['eventId']};
  const query=`SELECT e.id,e.kind,e.start_ms,e.end_ms,e.capacity,e.cancelled,
    (SELECT COUNT(*)+1 FROM xile_gather_guests g WHERE g.eid=e.id) AS booked,
    CASE WHEN e.organizer=?1 THEN 'organizer' WHEN EXISTS(
       SELECT 1 FROM xile_gather_guests g WHERE g.eid=e.id AND g.actor=?1) THEN 'guest' ELSE NULL END AS role
    FROM xile_gather_events e`;
  async function read(db,actor){
    const worldMs=await worldNowMs(db);
    // The fixed duration CHECK on end_ms lets both public reads seek the calendar by start_ms.
    const reads=actor?[
      db.prepare(query+` WHERE e.cancelled=0 AND e.start_ms>?2-7200000 ORDER BY e.start_ms,e.id LIMIT 40`).bind(actor,worldMs),
      db.prepare(query+` WHERE e.id IN (SELECT id FROM xile_gather_events WHERE organizer=?1 UNION SELECT eid FROM xile_gather_guests WHERE actor=?1) ORDER BY e.start_ms DESC,e.id LIMIT 40`).bind(actor)
    ]:[db.prepare(query+` WHERE e.cancelled=0 AND e.start_ms>?2-7200000 ORDER BY e.start_ms,e.id LIMIT 40`).bind(null,worldMs)];
    const [open,mine]=await db.batch(reads);
    const clean=e=>({id:e.id,kind:e.kind,startMs:e.start_ms,endMs:e.end_ms,capacity:e.capacity,booked:e.booked,
      status:e.cancelled?'cancelled':e.end_ms<=worldMs?'ended':e.start_ms<=worldMs?'running':'upcoming',role:e.role});
    return ok({authenticated:!!actor,worldMs,kinds,events:open.results.map(clean),mine:(mine?.results??[]).map(clean)});
  }
  async function payload(request){
    const rd=request.body?.getReader();
    if(!rd)return null;
    try{
      const buffer=new Uint8Array(1152);let n=0;
      for(;;){
        const {done,value}=await rd.read();if(done)break;
        if(value.length+n>buffer.length){rd.cancel().catch(()=>{});return null;}
        buffer.set(value,n);n+=value.length;
      }
      const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,n)));
      if(!b||!ops.includes(b.action)||typeof b.requestId!=='string'||!uid.test(b.requestId))return null;
      const keys=['action','requestId',...fields[b.action]];
      if(Object.keys(b).length!==keys.length||!keys.every(k=>Object.hasOwn(b,k)))return null;
      if(b.action==='create'){
        if(typeof b.kind!=='string'||!Object.hasOwn(kinds,b.kind)||!Number.isSafeInteger(b.startMs)||
           b.startMs<0||b.startMs>253402271999999-7200000||!Number.isInteger(b.capacity)||b.capacity<2||b.capacity>8)return null;
      } else if(typeof b.eventId!=='string'||!uid.test(b.eventId))return null;
      return {...b,requestId:b.requestId.toLowerCase(),eventId:b.eventId?.toLowerCase()};
    }catch{return null;}finally{rd.releaseLock();}
  }
  const receipt='SELECT proof,eid FROM xile_gather_receipts WHERE actor=? AND request_key=?';
  const insert=`INSERT INTO xile_gather_receipts(actor,request_key,proof,op,eid,kind,start_ms,capacity,world_ms,server_ms)
    SELECT ?1,?2,?3,?4,?5,?6,?7,?8,world_ms,server_ms FROM xile_world_now
    WHERE world_ms>=?9 AND NOT EXISTS(SELECT 1 FROM xile_gather_receipts WHERE actor=?1 AND request_key=?2)
    RETURNING eid`;
  async function write(db,actor,b){
    const [key,proof]=await Promise.all([digest('gather-request-v1',actor,b.requestId),
      digest('gather-proof-v1',actor,b.action,b.eventId??null,b.kind??null,b.startMs??null,b.capacity??null)]);
    const prior=()=>db.prepare(receipt).bind(actor,key).first();
    const replay=r=>r.proof===proof?ok({eventId:r.eid,replayed:true}):err(409,'这个操作编号已被使用，请刷新后重试。');
    const prev=await prior();if(prev)return replay(prev);
    const sample=await worldNowMs(db);
    let written=null;
    try{
      written=await db.prepare(insert).bind(actor,key,proof,b.action,b.eventId??crypto.randomUUID(),
        b.kind??null,b.startMs??null,b.capacity??null,sample).first();
    }catch(e){
      const p=await prior();if(p)return replay(p);
      const msg=String(e?.message??'');
      if(msg.includes('gather-rate'))return err(429,'操作较快，请稍等再试。',{'retry-after':'60'});
      if(msg.includes('gather-schedule'))return err(409,'这个时段不能预约：请选择至少十个游戏分钟以后的空档。每人最多可同时组织两场活动。');
      if(msg.includes('gather-unavailable'))return err(409,'活动名额、时间或你的参与状态有变化，请刷新日历。');
      return busy();
    }
    if(written)return ok({eventId:written.eid,replayed:false},201);
    const p=await prior();return p?replay(p):busy();
  }
  return async(request,env)=>{
    try{
      const post=request.method==='POST';
      if(!post&&request.method!=='GET')return err(405,'不支持此请求方式。',{allow:'GET, POST'});
      if(post&&!sameOrigin(request))return err(403,'请从喜乐街区提交。');
      if(new URL(request.url).search)return err(400,'不接受额外查询参数。');
      const db=env.XILE_WORLD_DB;if(!db)return busy();
      const {user,error}=await currentUser(request,env);
      if(error)return busy();
      if(post&&!user)return err(401,'请先登录。');
      const actor=user?await digest('gather-actor-v1',user.id):null;
      if(!post)return await read(db,actor);
      if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')
        return err(415,'请求格式不正确。');
      if(Number(request.headers.get('content-length'))>1152)return err(413,'请求过长。');
      const b=await payload(request);return b?await write(db,actor,b):err(400,'请检查活动、时间和名额。');
    }catch{return busy();}
  };
})();
async function worldGather(request,env){return xileGather(request,env);}

// One shared community-cabinet supply ledger, unrelated to the paid shop.
const xileStock = (() => {
  const h={'cache-control':'private, no-store',vary:'Cookie'};
  const ok=(d,s=200)=>json({ok:true,...d},s,h);
  const bad=(s,error,x={})=>json({ok:false,error},s,{...h,...x});
  const busy=()=>bad(503,'理货台暂未接通，请稍后刷新。');
  const digest=(...x)=>sha256(JSON.stringify(x));
  const catalog=Object.freeze({tissue:{name:'纸巾',aisle:'日用架',daily:5},oats:{name:'燕麦',aisle:'早餐架',daily:4},water:{name:'饮用水',aisle:'饮水架',daily:6}});
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const dayFor=ms=>Math.floor((ms+28800000)/86400000);
  const active=`SELECT s.sku,s.nonce,s.world_ms FROM xile_stock_moves s WHERE s.actor=?1 AND s.world_day=?2 AND s.op='claim'
    AND NOT EXISTS(SELECT 1 FROM xile_stock_moves f WHERE f.original=s.nonce AND f.op<>'claim')`;
  async function read(db,actor){
    const worldMs=await worldNowMs(db),day=dayFor(worldMs);
    const plan=[
      db.prepare(`SELECT s.sku,s.op,count(*) AS n FROM xile_stock_moves s WHERE s.world_day=?1 GROUP BY s.sku,s.op`).bind(day)
    ];
    if(actor)plan.push(db.prepare(active).bind(actor,day),db.prepare(`SELECT sku,world_ms FROM xile_stock_moves WHERE actor=? AND op='shelve' ORDER BY world_day DESC,world_ms DESC LIMIT 20`).bind(actor));
    const [roll,current,mine]=await db.batch(plan);
    const goods=Object.entries(catalog).map(([sku,x])=>{
      const count=op=>Number(roll.results.find(r=>r.sku===sku&&r.op===op)?.n??0);
      const shelved=count('shelve'),available=x.daily-count('claim')+count('return');
      return {sku,...x,shelved,available,onDuty:x.daily-available-shelved};
    });
    const row=current?.results?.[0];
    return ok({authenticated:!!actor,worldMs,goods,carrying:row?{sku:row.sku,readyAt:row.world_ms+300000,claimId:row.nonce}:null,
      delivered:(mine?.results??[]).map(x=>({sku:x.sku,at:x.world_ms})),
      today:(mine?.results??[]).filter(x=>dayFor(x.world_ms)===day).length});
  }
  async function parse(request){
    const rd=request.body?.getReader();if(!rd)return null;
    const bytes=new Uint8Array(768);let n=0;
    try{
      for(;;){const {done,value}=await rd.read();if(done)break;
        if(value.length+n>bytes.length){rd.cancel().catch(()=>{});return null;}bytes.set(value,n);n+=value.length;}
      const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,n)));
      const keys=p?.action==='claim'?['action','requestId','sku']:['action','requestId','claimId'];
      if(!p||!['claim','shelve','return'].includes(p.action)||typeof p.requestId!=='string'||!uuid.test(p.requestId)||
        Object.keys(p).length!==keys.length||!keys.every(k=>Object.hasOwn(p,k))||
        (p.action==='claim'&&(typeof p.sku!=='string'||!Object.hasOwn(catalog,p.sku)))||
        (p.action!=='claim'&&(typeof p.claimId!=='string'||!/^[0-9a-f]{64}$/.test(p.claimId))))return null;
      return {...p,requestId:p.requestId.toLowerCase()};
    }catch{return null;}finally{rd.releaseLock();}
  }
  const receipt=`SELECT proof FROM xile_stock_moves WHERE actor=? AND nonce=?`;
  const commit=`INSERT INTO xile_stock_moves(actor,nonce,proof,world_day,world_ms,real_ms,op,sku,original)
    SELECT ?1,?2,?3,day_index,world_ms,server_ms,?4,?5,?6 FROM xile_world_now
    WHERE world_ms>=?7 AND day_index=?8 AND NOT EXISTS(SELECT 1 FROM xile_stock_moves WHERE actor=?1 AND nonce=?2)
    RETURNING op`;
  async function write(db,actor,body){
    const {action,requestId,sku}=body;
    const [key,proof]=await Promise.all([digest('stock-request-v1',actor,requestId),digest('stock-payload-v1',actor,action,sku??null,body.claimId??null)]);
    const replay=p=>p.proof===proof?ok({action,replayed:true}):bad(409,'这个操作编号已被使用。');
    const saved=()=>db.prepare(receipt).bind(actor,key).first();
    let p=await saved();if(p)return replay(p);
    const worldMs=await worldNowMs(db),day=dayFor(worldMs);
    const state=action==='claim'?{sku,nonce:key}:await db.prepare(active).bind(actor,day).first();
    if(!state||(action!=='claim'&&state.nonce!==body.claimId)){
      p=await saved();return p?replay(p):bad(409,'这箱货已不是你当前领取的周转箱，请刷新。跨日后须重新领货。');
    }
    try{
      const res=await db.prepare(commit).bind(actor,key,proof,action,state.sku,state.nonce,worldMs,day).first();
      if(res)return ok({action,replayed:false},201);
    }catch(e){
      p=await saved();if(p)return replay(p);
      const m=String(e?.message??'');
      if(m.includes('stock-rate'))return bad(429,'操作较快，请稍后再试。',{'retry-after':'60'});
      if(m.includes('stock-claim'))return bad(409,'余货不足、你还有一箱未上架，或今天已上架五箱。');
      if(m.includes('stock-disposition'))return bad(409,'周转箱状态已变更，或还没到上架时间。');
      return busy();
    }
    p=await saved();return p?replay(p):bad(409,'街区日期刚刚变更，请刷新再试。');
  }
  return async(request,env)=>{
   try{
     const post=request.method==='POST';
     if(!post&&request.method!=='GET')return bad(405,'不支持此请求方式。',{allow:'GET, POST'});
     if(post&&!sameOrigin(request))return bad(403,'请从喜乐街区提交。');
     if(new URL(request.url).search)return bad(400,'不接受额外查询参数。');
     const db=env.XILE_WORLD_DB;if(!db)return busy();
     const {user,error}=await currentUser(request,env);
     if(error)return busy();
     if(post&&!user)return bad(401,'请先登录。');
     const actor=user?await digest('stock-actor-v1',user.id):null;
     if(!post)return await read(db,actor);
     if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return bad(415,'提交格式不正确。');
     const b=await parse(request);return b?await write(db,actor,b):bad(400,'请核对商品和操作。');
   }catch{return busy();}
  };
})();
async function worldStock(request,env){return xileStock(request,env);}

// Xile /kitchen v1. The pot row records a complete cook → offer/eat history.
// There are no wallet or backpack effects, no cron and no client clocks.
const xileKitchen47 = (() => {
  const cards=[
    ['noodleTomato','番茄汤面','noodle','tomato','dice','soup','high',4,'番茄切丁，汤滚了再下面条。大火快煮，趁面条还带点韧劲就关火。','番茄煮得绵软，面条还留着弹性。'],
    ['riceMushroom','焦边菌菇饭','rice','mushroom','slice','pan','high',8,'把香菇切成薄片，先煎出香气，再铺一层米饭。用大火把锅底烘出一圈金黄。','香菇边缘微卷，锅底结起薄脆。'],
    ['noodleMushroom','清汤菌菇面','noodle','mushroom','slice','soup','low',8,'薄薄的香菇片慢慢出味。用汤锅，小火让面条吸足汤汁。','汤清，菌香很足，面条滑溜溜的。'],
    ['riceTomato','番茄焖饭','rice','tomato','dice','pan','low',12,'番茄切丁，和米饭一起摊进平底锅。加一点水，盖盖，小火慢焖。','揭开锅盖，米粒染得红润，酸甜刚好。']
  ].map(([id,title,grain,side,cut,vessel,heat,minutes,tip,flavor])=>({id,title,grain,side,cut,vessel,heat,minutes,tip,flavor}));
  const find=id=>cards.find(x=>x.id===id);
  const max=2;
  const labels={rice:'米饭',noodle:'面条',tomato:'番茄',mushroom:'香菇',slice:'切片',dice:'切丁',soup:'汤锅',pan:'平底锅',high:'大火',low:'小火'};
  const uuid=x=>typeof x==='string'&&/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(x);
  const send=(obj,status=200)=>json(obj,status,{'cache-control':'private, no-store',vary:'Cookie'});
  const refuse=(n,error)=>send({ok:false,error},n);
  const digest=(...v)=>sha256(JSON.stringify(v));
  // A covered, automatic keep-warm stage protects a cook who logs out.
  // Quality depends on the selected process, not on how quickly they come back.
  function grade(p) {
    const c=find(p.recipe),problems=[];
    let score=100;
    if(p.vessel!==c.vessel){score-=43;problems.push(c.vessel==='pan'?'汤汁太多，饭底不够干爽。':'面条没有浸进汤里，口感不匀。')}
    if(p.minutes!==c.minutes){score-=Math.abs(p.minutes-c.minutes)*6;problems.push(p.minutes>c.minutes?'时间长了，口感偏软。':'收锅稍早，味道还没进去。')}
    if(p.heat!==c.heat){score-=28;problems.push(p.heat==='high'?'火太急，水分收得快。':'火太小，少了一点香味。')}
    if(p.cut!==c.cut){score-=10;problems.push('下次试试'+labels[c.cut]+'，让配菜更入味。')}
    score=Math.max(0,score);
    return {score,passed:score>=60,comment:problems.join('')||c.flavor};
  }
  function view(p,now,me) {
    const active=p.ready>now,c=find(p.recipe);
    return {dish:p.dish,title:c.title,recipe:c.id,mine:p.chef===me,started:p.started,ready:p.ready,
      offered:p.offered,served:p.served,cut:p.cut,vessel:p.vessel,heat:p.heat,minutes:p.minutes,
      quality:active?null:grade(p),state:p.served!=null?'served':p.offered!=null?'offered':active?'cooking':'ready'};
  }
  async function read(db,actor) {
    const stamp=await readWorldClock(db);
    const catalog={ok:true,authenticated:!!actor,labels,cards,max,worldMs:stamp.worldMs,rate:stamp.rate};
    if(!actor)return send(catalog);
    // A single batch gives the shelf and the individual kitchen the same instant.
    const [clock,used,pot,shelf,history,claims,waiting]=await db.batch([
      db.prepare('SELECT * FROM xile_world_now'),
      db.prepare('SELECT grain,side FROM xile_kitchen_pots WHERE chef=? AND day=(SELECT day_index FROM xile_world_now)').bind(actor),
      db.prepare('SELECT * FROM xile_kitchen_pots WHERE chef=? AND offered IS NULL AND served IS NULL').bind(actor),
      db.prepare('SELECT * FROM xile_kitchen_pots WHERE offered IS NOT NULL AND served IS NULL AND chef<>? ORDER BY offered,dish LIMIT 8').bind(actor),
      db.prepare('SELECT * FROM xile_kitchen_pots WHERE chef=? ORDER BY started DESC LIMIT 6').bind(actor),
      db.prepare('SELECT * FROM xile_kitchen_pots WHERE diner=? AND chef<>diner ORDER BY served DESC LIMIT 4').bind(actor),
      db.prepare('SELECT count(*) AS n FROM xile_kitchen_pots WHERE chef=? AND offered IS NOT NULL AND served IS NULL').bind(actor)
    ]);
    const now=worldSnapshotFromDb(clock.results[0]);
    const stock={rice:max,noodle:max,tomato:max,mushroom:max};
    for(const x of used.results){stock[x.grain]--;stock[x.side]--}
    const show=p=>view(p,now.worldMs,actor);
    const taken=claims.results.filter(p=>Math.floor((p.served+28800000)/86400000)===now.dayIndex).length;
    return send({...catalog,worldMs:now.worldMs,rate:now.rate,stock,
      pot:pot.results[0]?show(pot.results[0]):null,shelf:shelf.results.map(show),
      history:history.results.map(show),claims:claims.results.map(show),remaining:max-taken,offered:waiting.results[0].n});
  }
  async function parse(req){
    const r=req.body?.getReader();if(!r)return null;
    let n=0;const raw=new Uint8Array(768);
    try{
      for(;;){const {value,done}=await r.read();if(done)break;
        if(n+value.length>raw.length){r.cancel().catch(()=>{});return null}
        raw.set(value,n);n+=value.length;
      }
      const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw.subarray(0,n)));
      if(!b||!uuid(b.requestId))return null;
      const {action,requestId,recipe,cut,vessel,heat,minutes,dish}=b;
      if(action==='cook'&&Object.keys(b).length===7&&find(recipe)&&['slice','dice'].includes(cut)
         &&['pan','soup'].includes(vessel)&&['low','high'].includes(heat)&&[4,8,12].includes(minutes))
        return {action,requestId:requestId.toLowerCase(),recipe,cut,vessel,heat,minutes};
      if(['offer','eat','take'].includes(action)&&Object.keys(b).length===3&&uuid(dish))
        return {action,requestId:requestId.toLowerCase(),dish:dish.toLowerCase()};
      return null;
    }catch{return null}finally{r.releaseLock()}
  }
  // Shared UUID domain across all four actions. Each receipt is part of the
  // same atomic statement that spends the ration or transfers the meal.
  const free=`NOT EXISTS(SELECT 1 FROM xile_kitchen_pots WHERE chef=?1 AND start_key=?2)
    AND NOT EXISTS(SELECT 1 FROM xile_kitchen_pots WHERE offer_key=?2)
    AND NOT EXISTS(SELECT 1 FROM xile_kitchen_pots WHERE serve_key=?2)`;
  const start=`INSERT INTO xile_kitchen_pots
    (chef,start_key,fingerprint,dish,recipe,grain,side,cut,vessel,heat,minutes,started,ready,day)
    SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,c.world_ms,c.world_ms+60000*?11,c.day_index
    FROM xile_world_now c
    WHERE ${free} AND c.world_ms>=?12 AND c.day_index=c.floor_day_index
      AND NOT EXISTS(SELECT 1 FROM xile_kitchen_pots WHERE chef=?1 AND offered IS NULL AND served IS NULL)
      AND (SELECT COUNT(*) FROM xile_kitchen_pots WHERE chef=?1 AND day=c.day_index AND grain=?6)<2
      AND (SELECT COUNT(*) FROM xile_kitchen_pots WHERE chef=?1 AND day=c.day_index AND side=?7)<2
    ON CONFLICT DO NOTHING RETURNING dish`;
  const manage=action=>{
    const offer=action==='offer',take=action==='take';
    const change=offer?'offered=c.world_ms,offer_key=?2':'served=c.world_ms,serve_key=?2,diner=?1';
    const condition=take?`p.chef<>?1 AND p.offered IS NOT NULL AND p.offered<=c.world_ms
      AND (SELECT COUNT(*) FROM xile_kitchen_pots WHERE diner=?1 AND chef<>diner
        AND served>=c.day_index*86400000-28800000)<2`:'p.chef=?1 AND p.offered IS NULL';
    const available=offer?` AND (SELECT count(*) FROM xile_kitchen_pots
      WHERE chef=?1 AND offered IS NOT NULL AND served IS NULL)<2`:'';
    return `UPDATE xile_kitchen_pots AS p SET ${change} FROM xile_world_now AS c
      WHERE p.dish=?3 AND p.served IS NULL AND p.ready<=c.world_ms AND c.world_ms>=?4
        AND c.day_index=c.floor_day_index AND ${condition}${available} AND ${free} RETURNING dish`;
  };
  async function write(db,actor,b){
    const key=await digest('k47:req',actor,b.requestId);
    const proof=await digest('k47:body',actor,b);
    if(b.action==='offer'){
      // Ingredients, technique and cooking duration never change after start.
      const own=await db.prepare('SELECT * FROM xile_kitchen_pots WHERE chef=? AND dish=?').bind(actor,b.dish).first();
      if(!own||!grade(own).passed)return refuse(409,'只能分享自己做好、达到菜谱标准的餐点。');
    }
    const now=await worldNowMs(db);
    const c=find(b.recipe);
    const change=b.action==='cook'?db.prepare(start).bind(actor,key,proof,crypto.randomUUID(),c.id,c.grain,c.side,b.cut,b.vessel,b.heat,b.minutes,now)
      :db.prepare(manage(b.action)).bind(actor,key,b.dish,now);
    const changed=await change.first();
    if(changed)return send({ok:true,replayed:false,dish:changed.dish},201);
    const existing=await db.prepare(`SELECT dish,'cook' AS action,fingerprint FROM xile_kitchen_pots WHERE chef=?1 AND start_key=?2
      UNION ALL SELECT dish,'offer',NULL FROM xile_kitchen_pots WHERE chef=?1 AND offer_key=?2
      UNION ALL SELECT dish,CASE WHEN diner=chef THEN 'eat' ELSE 'take' END,NULL FROM xile_kitchen_pots WHERE diner=?1 AND serve_key=?2`).bind(actor,key).first();
    if(existing){
      if(b.action===existing.action&&(c?equalText(existing.fingerprint,proof):existing.dish===b.dish))
        return send({ok:true,replayed:true,dish:existing.dish});
      return refuse(409,'这次操作编号已经用过，请刷新厨房。');
    }
    return refuse(409,b.action==='cook'?'请检查今日余量，先收好上一锅。':b.action==='take'?'这份餐点已被领走，或今天已领满两份。':b.action==='offer'?'餐柜每人限放两份，请刷新查看余位和出锅状态。':'这道菜还没做好，或已经收过了。请刷新看看。');
  }
  return async(request,env)=>{
    try{
      if(!['POST','GET'].includes(request.method))return refuse(405,'请使用 GET 或 POST。');
      if(new URL(request.url).search)return refuse(400,'请勿附加查询参数。');
      const post=request.method==='POST';
      if(post&&!sameOrigin(request))return refuse(403,'请从本站提交。');
      const db=env.XILE_WORLD_DB;
      const {user,error}=await currentUser(request,env);
      if(!db||error)throw Error();
      const actor=user?await digest('k47:chef',user.id):null;
      if(!post)return await read(db,actor);
      if(!actor)return refuse(401,'请先登录。');
      if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return refuse(415,'请使用 JSON。');
      const b=await parse(request);
      return b?await write(db,actor,b):refuse(400,'请检查菜谱、火候和操作编号。');
    }catch{return refuse(503,'厨房暂时没连上，请稍后再试。')}
  }
})();
async function worldKitchen(request,env){return xileKitchen47(request,env)}

// M47 jobs • constrained, anonymous community route cards; never export account or ticket data.
const m47JobDesk=(()=>{
 const respond=(data,status=200,h={})=>json(data,status,{'cache-control':'private, no-store',vary:'Cookie',...h});
 const err=(code,error,h)=>respond({ok:false,error},code,h);
 const busy=()=>err(503,'暂时无法核对招募记录。请刷新后再试。');
 const hash=(...args)=>sha256(JSON.stringify(args));
 const names={map:'线路制图志愿者',archive:'线路编目志愿者'};
 const themes={direct:'一站直达',change:'换乘图鉴',water:'水上航线',market:'逛花市',post:'访邮局'};
 const byOutcome={accepted:'已加入，可以开始工作。',study:'已收件，待补课。完成银杏路生活课后重新提交。',left:'已退出。交付的作品仍然保留。',drawn:'线路卡已上墙，等待编目。',filed:'已归入馆藏，可以按专题找到这张线路卡了。'};
 // Bump when the recurrence/source changes. This is timetable projection,
 // not actual seat availability or a reservation. No private itinerary is read.
 const edition='T1';
 function templates(){
   const list=[];
   for(const start of [6,12,18]){
     function extend(at,legs,visited){
       for(const [line,from,to,offset,interval,minutes] of transitLines){
         if((legs.length&&from!==legs.at(-1).to)||visited.has(to))continue;
         const first=360+offset, leave=first+Math.max(0,Math.ceil((at-first)/interval))*interval;
         if(leave>=1440)continue;
         const path=legs.concat({line,from,to,leave,arrive:leave+minutes});
         const id=edition+'-'+start+'-'+path.map(x=>x.line).join('-');
         list.push({id,start,legs:path});
         if(path.length<3)extend(leave+minutes+Math.floor(transitChange/transitMinute)+1,path,new Set([...visited,from,to]));
       }
     }
     extend(60*start,[],new Set());
   }
   if(!list.length||new Set(list.map(t=>t.id)).size!==list.length||list.length>128)throw Error('review timetable edition');
   return new Map(list.map(t=>[t.id,t]));
 }
 let cards; // Lazy: changes to transit data cannot block unrelated Worker routes.
 function matches(t,topic){
   const legs=t.legs;
   return topic==='direct'?legs.length===1:topic==='change'?legs.length>1:
     topic==='water'?legs.some(l=>l.line.startsWith('F')):
     topic==='market'?legs.at(-1).to==='dh':topic==='post'?legs.at(-1).to==='sq':false;
 }
 const activeQuery=`SELECT revision,outcome,world_ms FROM xile_jobs_events WHERE actor=?1 AND job=?2
   AND action IN ('apply','leave') ORDER BY revision DESC LIMIT 1`;
 const qualified=`SELECT COUNT(*) AS n FROM xile_study_events WHERE actor_key=?1
   AND course_id='street-101' AND passed=1 AND step BETWEEN 0 AND 3`;
 const publicQ=`SELECT d.route_key AS id,d.material,d.world_ms AS drawnAt,a.material AS category,a.world_ms AS filedAt,
    d.actor=?1 AS mine,a.actor=?1 AS filedByMe
   FROM xile_jobs_events d LEFT JOIN xile_jobs_events a ON a.route_key=d.route_key AND a.action='catalogue' AND a.route_key IS NOT NULL
   WHERE d.action='draw' AND d.route_key IS NOT NULL ORDER BY d.world_ms DESC,d.route_key LIMIT 128`;
 async function get(db,who){
   const queries=[db.prepare(publicQ).bind(who?.actor??'')];
   if(who)queries.push(...Object.keys(names).map(j=>db.prepare(activeQuery).bind(who.actor,j)),db.prepare(qualified).bind(who.study));
   const [posted,m,a,s]=await db.batch(queries);
   const states={};
   for(const [i,j] of [m,a].entries()){
     const row=j?.results[0];
     states[Object.keys(names)[i]]=row?{revision:row.revision,status:row.outcome,updatedAt:row.world_ms}:{revision:0,status:'open'};
   }
   const worldMs=await worldNowMs(db);
   const works=posted.results.map(x=>({id:x.id,card:JSON.parse(x.material),drawnAt:x.drawnAt,filedAt:x.filedAt,
       topic:x.category===null?null:JSON.parse(x.category).topic,mine:Boolean(x.mine),filedByMe:Boolean(x.filedByMe)}));
   return respond({ok:true,worldMs,authenticated:!!who,context:who?.context??null,capacity:cards.size,courseComplete:s?.results[0].n===4,states,names,themes,stops:transitStops,
     templates:states.map.status==='accepted'?[...cards.values()]:[],works});
 }
 async function payload(request){
   const r=request.body?.getReader();if(!r)return null;
   const bytes=new Uint8Array(768);let n=0;
   try{
     for(;;){
       const v=await r.read();if(v.done)break;
       if(n+v.value.length>bytes.length){r.cancel().catch(()=>{});return null;}
       bytes.set(v.value,n);n+=v.value.length;
     }
     const b=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(bytes.subarray(0,n)));
     if(!b||!['apply','leave','draw','catalogue'].includes(b.action)||typeof b.job!=='string'||!Object.hasOwn(names,b.job)||
       !Number.isSafeInteger(b.revision)||b.revision<0||b.revision>2147483646||
       typeof b.requestId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(b.requestId))return null;
     if(typeof b.context!=='string'||!/^[0-9a-f]{24}$/.test(b.context))return null;
     const keys=['requestId','action','job','revision','context'];
     if(b.action==='draw'||b.action==='catalogue'){
       if(b.job!==(b.action==='draw'?'map':'archive')||!cards.has(b.card))return null;
       keys.push('card');
       if(b.action==='catalogue'){
         if(typeof b.topic!=='string'||!Object.hasOwn(themes,b.topic))return null;
         keys.push('topic');
       }
     }
     return Object.keys(b).length===keys.length&&keys.every(k=>Object.hasOwn(b,k))?b:null;
   }catch{return null}finally{r.releaseLock()}
 }
 // One append per accepted transition. The head, eligibility, publication,
 // idempotency receipt and time are checked by the very same SQLite statement.
 const writeSQL=`WITH head AS (
   SELECT revision,outcome,world_ms FROM xile_jobs_events
    WHERE actor=?1 AND job=?4 AND action IN ('apply','leave') ORDER BY revision DESC LIMIT 1
 ), pre AS (
    SELECT COALESCE((SELECT revision FROM head),0) AS rev, COALESCE((SELECT outcome FROM head),'open') AS status,
    COALESCE((SELECT world_ms FROM head),0) AS since,
    (?4='archive' OR (SELECT COUNT(*) FROM xile_study_events WHERE actor_key=?9 AND course_id='street-101'
      AND step BETWEEN 0 AND 3 AND passed=1)=4) AS ready
 )
 INSERT INTO xile_jobs_events(actor,receipt,proof,job,action,outcome,revision,route_key,material,world_ms,server_ms)
 SELECT ?1,?2,?3,?4,?5,
 CASE ?5 WHEN 'apply' THEN CASE WHEN p.ready THEN 'accepted' ELSE 'study' END
 WHEN 'leave' THEN 'left' WHEN 'draw' THEN 'drawn' ELSE 'filed' END,
 p.rev+(?5 IN ('apply','leave')),?7,?8,c.world_ms,c.server_ms
 FROM pre p CROSS JOIN xile_world_now c
 WHERE p.rev=?6 AND c.world_ms>=MAX(?10,p.since) AND c.day_index=c.floor_day_index
 AND (?5='apply' AND (p.status IN ('open','left') OR (p.status='study' AND p.ready))
     AND (SELECT COUNT(*) FROM xile_jobs_events WHERE route_key IS NOT NULL
       AND action=CASE ?4 WHEN 'map' THEN 'draw' ELSE 'catalogue' END)<?12
   OR ?5='leave' AND p.status IN ('accepted','study')
   OR ?5='draw' AND p.status='accepted'
   OR ?5='catalogue' AND p.status='accepted' AND EXISTS(SELECT 1 FROM xile_jobs_events
     WHERE action='draw' AND route_key=?7 AND world_ms<=c.world_ms AND material=?11))
 AND NOT EXISTS(SELECT 1 FROM xile_jobs_events WHERE actor=?1 AND server_ms>c.server_ms-60000
   ORDER BY server_ms DESC LIMIT 1 OFFSET 19)
 AND NOT EXISTS(SELECT 1 FROM xile_jobs_events WHERE actor=?1 AND server_ms>c.server_ms-86400000
   ORDER BY server_ms DESC LIMIT 1 OFFSET 119)
 ON CONFLICT DO NOTHING RETURNING outcome,world_ms`;
 async function write(db,who,b){
   const {action,job,revision,requestId,card=null,topic=null}=b;
   const material=card===null?null:JSON.stringify(cards.get(card));
   if(action==='catalogue'&&!matches(cards.get(card),topic))return err(422,'专题与线路不符，请核对站点和换乘次数。');
   const [receipt,proof]=await Promise.all([hash('jobs:req:v1',who.actor,requestId),hash('jobs:body:v1',who.actor,requestId,action,job,revision,card,topic)]);
   const accepted=(row,replayed)=>respond({ok:true,replayed,outcome:row.outcome,at:row.world_ms,message:byOutcome[row.outcome]},replayed?200:201);
   for(let i=0;i<2;i++){
     const now=await worldNowMs(db);
     const row=await db.prepare(writeSQL).bind(who.actor,receipt,proof,job,action,revision,card,
          action==='catalogue'?JSON.stringify({topic}):material,who.study,now,material,cards.size).first();
     if(row)return accepted(row,false);
     const result=await db.prepare(`SELECT e.proof,e.outcome,e.world_ms,c.server_ms,c.day_index,c.floor_day_index,
       (SELECT server_ms+60000 FROM xile_jobs_events WHERE actor=?1 AND server_ms>c.server_ms-60000 ORDER BY server_ms DESC LIMIT 1 OFFSET 19) AS minute,
       (SELECT server_ms+86400000 FROM xile_jobs_events WHERE actor=?1 AND server_ms>c.server_ms-86400000 ORDER BY server_ms DESC LIMIT 1 OFFSET 119) AS day
       FROM xile_world_now c LEFT JOIN xile_jobs_events e ON e.actor=?1 AND e.receipt=?2`).bind(who.actor,receipt).first();
     if(!result)return busy();
     if(result.proof)return equalText(result.proof,proof)?accepted(result,true):err(409,'此操作编号已使用，请刷新。');
     if(result.day_index!==result.floor_day_index)continue;
     const delay=Math.max(result.minute||0,result.day||0)-result.server_ms;
     if(delay>0)return err(429,'提交过于频繁，请稍后再试。',{'retry-after':String(Math.ceil(delay/1000))});
     return err(409,'申请或图卡状态已变化。请刷新并核对任职资格、结课情况与待办列表。');
   }
   return busy();
 }
 return async(request,env)=>{
   try{
     cards??=templates();
     const post=request.method==='POST';
     if(!post&&request.method!=='GET')return err(405,'请选择查询或提交。',{allow:'GET, POST'});
     if(post&&!sameOrigin(request))return err(403,'请从本站提交。');
     if(new URL(request.url).search)return err(400,'不接受查询参数。');
     const db=env.XILE_WORLD_DB;if(!db)return busy();
     const {user,error,tokenHash}=await currentUser(request,env);if(error)return busy();
     if(post&&!user)return err(401,'登录后再提交。');
     const who=user?{context:(await hash('jobs:viewer:v1',tokenHash,user.id)).slice(0,24),actor:await hash('jobs:account:v1',user.id),study:await hash('study:account:v1',user.id)}:null;
     if(!post)return await get(db,who);
     if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return err(415,'仅接受 JSON。');
     if(Number(request.headers.get('content-length'))>768)return err(413,'请求过长。');
     const b=await payload(request);
     if(b&&!equalText(who.context,b.context))return err(409,'登录账户已变化，请刷新后再操作。');
     return b?await write(db,who,b):err(400,'请检查岗位、线路及操作编号。');
   }catch{return busy();}
 };
})();
async function worldJobs(request,env){return m47JobDesk(request,env);}

// Public previews and authenticated circulation. Requires shared helpers
// currentUser, sameOrigin, json, sha256, equalText, worldNowMs. No account writes.
const xileLibraryV1=(()=>{
  const titles=[
    {id:'rain',title:'下雨的第三站',genre:'短篇小说',blurb:'他带着一把没有伞面的伞，等一辆不再停靠的车。',pages:[
      '修伞铺歇业那天，徐师傅把余下的三根伞骨寄给老顾，纸盒里另有一张公交票。票面上用钢笔写着：下雨，第三站。\n\n老顾把那三根伞骨安回去，伞面却还缺着。他举着一朵空花，出门去赶车。',
      '头一站是超市，第二站是学校。第三站，车没停。老顾探头去看，只看见一株贴着伤疤的银杏。\n\n“早撤啦。”司机从后视镜里看他，“要不下站放您下来，往回走两步？”',
      '树下果真有一道凳子。徐师傅坐在左边，好像他们昨天才约过今天。脚边是一台掉了漆的缝纫机，手轮还在晃。\n\n“我就知道你认得老票。”他拍了拍右边的位置，把一叠折好的蓝布交给老顾。',
      '两个人把布沿着旧针脚一寸寸缝上。雨快停时，徐师傅把线咬断，问他：“将来还在这儿见？”\n\n老顾撑开新伞。天光透过蓝布，深一块浅一块，全是过去的补丁。\n\n“得等雨。”他说。'
    ]},
    {id:'lamp',title:'窗口亮着的那盏灯',genre:'街坊随笔',blurb:'从花市回来，抬头看见二楼的一点橘黄。',pages:[
      '花市收摊，我常带两样东西回家。一束是别人挑剩下的洋桔梗，另一样是车窗上我的倒影。车过石桥，河面把天光翻过来，车窗上的我忽然就有了一件蓝衬衣。',
      '下车再走一段，街角二楼总亮着灯。窗台上搭着一条白毛巾，风往哪边吹，毛巾就往那边弯。这是我进家门以前，最后一个认路的记号。',
      '有天傍晚停电，我拎着花在街口站了好一阵。二楼有人推窗问：“卖花的，今天还有白的没有？”\n\n我往上举了举，听见一阵脚步声急急地跑下楼来。',
      '她挑了一枝最歪的，回去插在灯旁边。从街口看过去，那朵白花贴着黑黑的窗。\n\n第二天通电，花还在。以后每逢周三，我的车一到站，她就把那盏小灯开了。'
    ]},
    {id:'ferry',title:'南湾港的风向簿',genre:'观察手记',blurb:'一只橘子、一条缆绳和一张始终没画完的地图。',pages:[
      '第一日，清晨。渡船还没来，木栈桥上滚过一只橘子。我捡起来还给卖水果的姑娘，在本子上画了第一支箭头，指向有太阳的那一头。',
      '第三日，傍晚。桥上系着一条松松的缆绳，海鸥落在绳上，像一个写得过重的逗号。我坐了两班船的工夫，等它飞起来，好把绳子的弧度画准。',
      '第六日，午后。姑娘来看我的风向图。她问：“这只橘子也算风吹的？”我把铅笔搁下。落潮后看得清楚，整段栈桥都朝船头斜着。\n\n我们往回走了几步，先把那支箭头擦了。',
      '第七日，无风。我在桥头绑了一小条棉布，明天来看。\n\n最后一页夹着一张船票，背面留给下一位借走这本簿子的人：你到南湾那天，海上是什么颜色？'
    ]}
  ];
  const copies=2,limit=2,term=14*86400000;
  const send=(body,status=200,headers={})=>json(body,status,{'cache-control':'private, no-store',vary:'Cookie',...headers});
  const fail=(status,error,headers)=>send({ok:false,error},status,headers);
  const unavailable=()=>fail(503,'借阅服务暂时不可用，请稍后再试。');
  const digest=(...parts)=>sha256(JSON.stringify(parts));
  const memberOf=id=>digest('library:v1',id);
  const readerTag=async member=>(await digest('library:reader:v1',member)).slice(0,32);
  const catalogSQL=`WITH catalog(book) AS (VALUES ('rain'),('lamp'),('ferry'))
      SELECT b.book,c.world_ms,
        (SELECT count(*) FROM xile_library_loans WHERE book=b.book AND ends_ms>c.world_ms) AS taken,
        l.borrowed_ms,l.ends_ms,l.returned,l.revision AS loan_revision,
        m.page,m.note,m.updated_ms,m.revision AS mark_revision
      FROM catalog b CROSS JOIN xile_world_now c
      LEFT JOIN xile_library_loans l ON l.member=?1 AND l.book=b.book
      LEFT JOIN xile_library_marks m ON m.member=?1 AND m.book=b.book`;
  async function read(db,user){
    const member=user?await memberOf(user.id):'';
    const clock=await worldNowMs(db);
    const rows=(await db.prepare(catalogSQL).bind(member).all()).results;
    const now=rows[0]?.world_ms;
    if(!Number.isSafeInteger(now)||now<clock||rows.length!==titles.length) return unavailable();
    const books=titles.map(({id,title,genre,blurb,pages})=>{
      const r=rows.find(b=>b.book===id);
      if(!r||r.world_ms!==now||r.taken<0||r.taken>copies)throw Error();
      const active=r.ends_ms>now;
      const loan=r.borrowed_ms==null?null:{status:active?'active':r.returned?'returned':'expired',
        borrowedAt:r.borrowed_ms,endsAt:r.ends_ms};
      const mark=r.page?{page:r.page,note:r.note,savedAt:r.updated_ms}:null;
      return {id,title,genre,blurb,available:copies-r.taken,total:pages.length,pages:active?pages:[pages[0]],
        loan,mark,loanRev:r.loan_revision||0,markRev:r.mark_revision||0};
    });
    return send({ok:true,reader:user?await readerTag(member):null,worldMs:now,copies,limit,days:term/86400000,books});
  }
  const allowedUUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
  async function parse(request){
    const reader=request.body?.getReader();
    if(!reader)return null;
    try{
      const bytes=new Uint8Array(4096);let length=0;
      for(;;){
        const chunk=await reader.read();if(chunk.done)break;
        if(length+chunk.value.byteLength>4096){reader.cancel().catch(()=>{});return null;}
        bytes.set(chunk.value,length);length+=chunk.value.byteLength;
      }
      const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)));
      if(!b||Array.isArray(b)||!['borrow','return','mark','erase'].includes(b.action))return null;
      const keys=['action','book','reader','loanRev','markRev','requestId'];
      if(b.action==='mark')keys.push('page','note');
      if(Object.keys(b).length!==keys.length||keys.some(k=>!Object.hasOwn(b,k)))return null;
      if(typeof b.reader!=='string'||!/^[a-f0-9]{32}$/.test(b.reader)||
         typeof b.requestId!=='string'||!allowedUUID.test(b.requestId)||
         !titles.some(t=>t.id===b.book)||![b.loanRev,b.markRev].every(v=>Number.isSafeInteger(v)&&v>=0))return null;
      if(b.action==='mark'&&(!Number.isInteger(b.page)||b.page<1||b.page>4||typeof b.note!=='string'||
          b.note.length>500||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ud800-\udfff]/u.test(b.note)))return null;
      return b;
    }catch{return null;}finally{reader.releaseLock();}
  }
  // The batch holds an isolated transaction. A new random operation_token makes
  // the second statement a no-op on replays, even if the same request is raced.
  const quota=`(SELECT count(*) FROM xile_library_receipts r
        WHERE r.member=?1 AND r.server_ms>c.server_ms-60000)>=18
      OR (SELECT count(*) FROM xile_library_receipts r
        WHERE r.member=?1 AND r.server_ms>c.server_ms-86400000)>=200`;
  const accept=`INSERT INTO xile_library_receipts
      (member,request_key,verifier,operation_token,book,action,world_ms,server_ms)
    SELECT ?1,?2,?3,?4,?5,?6,c.world_ms,c.server_ms FROM xile_world_now c
    LEFT JOIN xile_library_loans l ON l.member=?1 AND l.book=?5
    LEFT JOIN xile_library_marks m ON m.member=?1 AND m.book=?5
    WHERE c.world_ms>=?7 AND c.day_index=(CAST(?7 AS INTEGER)+28800000)/86400000
    AND coalesce(l.revision,0)=?8 AND coalesce(m.revision,0)=?9
    AND NOT EXISTS(SELECT 1 FROM xile_library_receipts WHERE member=?1 AND request_key=?2)
    AND NOT (${quota})
    AND ( (?6='borrow' AND coalesce(l.ends_ms,0)<=c.world_ms AND c.world_ms<=253401062399999
      AND (SELECT count(*) FROM xile_library_loans WHERE member=?1 AND ends_ms>c.world_ms)<2
      AND (SELECT count(*) FROM xile_library_loans WHERE book=?5 AND ends_ms>c.world_ms)<2)
      OR (?6 IN ('return','mark') AND l.ends_ms>c.world_ms AND l.borrowed_ms<=c.world_ms)
      OR (?6='erase' AND m.page>0))
    ON CONFLICT DO NOTHING`;
  const applyLoan=`INSERT INTO xile_library_loans(member,book,borrowed_ms,ends_ms,returned,revision)
      SELECT r.member,r.book,CASE WHEN action='borrow' THEN world_ms ELSE l.borrowed_ms END,
        CASE WHEN action='borrow' THEN world_ms+1209600000 ELSE world_ms END,
        CASE WHEN action='borrow' THEN 0 ELSE 1 END,coalesce(l.revision,0)+1
      FROM xile_library_receipts r LEFT JOIN xile_library_loans l ON l.member=r.member AND l.book=r.book
      WHERE r.member=?1 AND r.request_key=?2 AND r.operation_token=?3
      ON CONFLICT(member,book) DO UPDATE SET borrowed_ms=excluded.borrowed_ms, ends_ms=excluded.ends_ms,
        returned=excluded.returned,revision=excluded.revision`;
  const applyMark=`INSERT INTO xile_library_marks(member,book,page,note,updated_ms,revision)
      SELECT r.member,r.book,?4,?5,r.world_ms,coalesce(m.revision,0)+1
      FROM xile_library_receipts r LEFT JOIN xile_library_marks m ON m.member=r.member AND m.book=r.book
      WHERE r.member=?1 AND r.request_key=?2 AND r.operation_token=?3
      ON CONFLICT(member,book) DO UPDATE SET page=excluded.page,note=excluded.note,
        updated_ms=excluded.updated_ms,revision=excluded.revision`;
  async function write(db,user,b){
    const member=await memberOf(user.id);
    if(!equalText(b.reader,await readerTag(member)))return fail(409,'登录账户已变化，请重新打开图书馆。');
    const key=await digest('lib:req',member,b.requestId.toLowerCase());
    const proof=await digest('lib:op',member,key,b.action,b.book,b.loanRev,b.markRev,b.page??0,b.note??'');
    const isLoan=b.action==='borrow'||b.action==='return';
    for(let pass=0;pass<2;pass++){
      const token=crypto.randomUUID(),sample=await worldNowMs(db);
      const first=db.prepare(accept).bind(member,key,proof,token,b.book,b.action,sample,b.loanRev,b.markRev);
      const second=isLoan?db.prepare(applyLoan).bind(member,key,token):
        db.prepare(applyMark).bind(member,key,token,b.page??0,b.note??'');
      const result=await db.batch([first,second,db.prepare(`SELECT r.verifier,r.operation_token,r.world_ms,
        (${quota}) AS limited,c.day_index FROM xile_world_now c
        LEFT JOIN xile_library_receipts r ON r.member=?1 AND r.request_key=?2`).bind(member,key)]);
      const receipt=result[2].results[0];
      if(!receipt)return unavailable();
      if(receipt.verifier){
        if(!equalText(receipt.verifier,proof))return fail(409,'这个请求编号已用于另一项操作。');
        const replayed=receipt.operation_token!==token;
        return send({ok:true,replayed,action:b.action,book:b.book,worldMs:receipt.world_ms},replayed?200:201);
      }
      if(receipt.limited)return fail(429,'操作过于频繁，请稍后再试。');
      if(receipt.day_index===Math.floor((sample+28800000)/86400000))break;
    }
    return fail(409,'库存、借阅或书签已变化，请刷新后再试。');
  }
  return async(request,env)=>{
    try{
      const post=request.method==='POST';
      if(!post&&request.method!=='GET')return fail(405,'请使用 GET 或 POST。',{allow:'GET, POST'});
      if(post&&!sameOrigin(request))return fail(403,'请从本站提交。');
      if(new URL(request.url).search)return fail(400,'请勿附加查询参数。');
      const db=env.XILE_WORLD_DB;if(!db)return unavailable();
      const {user,error}=await currentUser(request,env);if(error)return unavailable();
      if(!post)return await read(db,user);
      if(!user)return fail(401,'请先登录。');
      if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')
        return fail(415,'请使用 JSON 格式。');
      if(Number(request.headers.get('content-length'))>4096)return fail(413,'请求过长。');
      const b=await parse(request);
      return b?await write(db,user,b):fail(400,'请检查书号、页码及操作内容。');
    }catch{return unavailable();}
  };
})();
async function worldLibraryRoom(request,env){return xileLibraryV1(request,env);}

// M47 ・ append-only itinerary ledger. Requires existing transitTicket, transitStops,
// currentUser, sameOrigin, readWorldClock, sha256, json. No ticket or payment mutations.
const worldJourneys = (() => {
  const minute = 60000, day = 86400000, quarter = 15 * minute;
  const catalog = [
    ['bus','leaves','银杏拓印',  8,18, 90,'在树下挑一枚完整的扇叶，去街角的印台拓下叶脉。','扇叶'],
    ['bus','lantern','长街寻灯',18,24,120,'沿着街灯走到老招牌下，找一盏琥珀色的灯。','街灯'],
    ['sq','mail','邮戳小展',    9,17, 90,'比较桥南、桥北的旧邮戳，看看地名在何时改了字。','信封'],
    ['sq','bridge','桥影写生',  0,24,120,'在石桥南岸找一处倒影，把水纹和拱洞留在画纸上。','桥影'],
    ['nw','boat','灯塔望船',    0,24,120,'登上观景坡，沿着渡轮的尾波辨认出港航道。','灯塔'],
    ['nw','tide','潮汐讲堂',    9,19, 90,'到码头看潮位尺，听值班员讲解水线的变化。','潮线'],
    ['dh','flower','花市选色',  6,15, 90,'在早市的摊位间挑三种花色，为一束花搭配深浅。','花束'],
    ['dh','lake','湖畔观鸟',    6,20,120,'沿着芦苇湾的栈道走到尽头，留意浅滩上的白鹭。','白鹭']
  ].map(([stop,id,title,open,close,minutes,guide,seal])=>({stop,id,title,open,close,minutes,guide,seal}));
  const lookup = id=>catalog.find(a=>a.id===id);
  const uuid = v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
  const send=(obj,status=200,more={})=>json(obj,status,{'cache-control':'private, no-store',vary:'Cookie',...more});
  const fail=(error,status)=>send({ok:false,error},status);
  async function payload(r){
    if(!r.body||r.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return;
    const reader=r.body.getReader(), bytes=new Uint8Array(1024);
    try{
      let n=0;
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        if(n+value.length>bytes.length){reader.cancel().catch(()=>{});return}
        bytes.set(value,n);n+=value.length;
      }
      const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,n)));
      if(!b||!['save','cancel','stamp','lodge','checkin','leave'].includes(b.op)||!uuid(b.requestId)||!uuid(b.plan)||!uuid(b.ticket)||
        !Number.isSafeInteger(b.version)||b.version<0||b.version>=2147483647)return;
      if(['lodge','checkin','leave'].includes(b.op)){
        if(Object.keys(b).length!==6||!Number.isSafeInteger(b.night)||b.night<0||b.night>253402235999999||
            b.night%day!==46800000||!({lodge:[0],checkin:[1],leave:[1,2]})[b.op].includes(b.version))return;
        return {op:b.op,requestId:b.requestId,ticket:b.ticket,plan:b.plan,version:b.version,night:b.night};
      }
      const save=b.op==='save';
      if(Object.keys(b).length!==(save?7:5))return;
      if(save&&(!lookup(b.activity)||!Number.isSafeInteger(b.start)||b.start<0||b.start%quarter))return;
      if(!save&&!b.version)return;
      return {requestId:b.requestId,op:b.op,ticket:b.ticket,plan:b.plan,version:b.version,activity:save?b.activity:null,start:save?b.start:null};
    }catch{return}finally{reader.releaseLock()}
  }
  // The names, opening windows and lengths are fixed by the server. A later
  // revision of this catalog must preserve the IDs used by past stamp records.
  function inHours(a,start){
    const time=(start+28800000)%day;
    return time>=a.open*60*minute && time+a.minutes*minute<=a.close*60*minute;
  }
  const current=`NOT EXISTS(SELECT 1 FROM xile_journey_events n WHERE n.owner=e.owner AND n.plan=e.plan AND n.revision>e.revision)`;
  const next=`(SELECT n.departure_ms FROM xile_transit_ticket n WHERE n.owner=t.owner AND n.cancelled_ms IS NULL
             AND n.arrival_ms>t.arrival_ms ORDER BY n.arrival_ms LIMIT 1)`;
  function status(e,now){
    if(e.action==='stamp')return 'stamped';
    if(e.action==='cancel')return 'cancelled';
    if(e.cancelled_ms!==null)return 'void';
    if(e.until!==null && e.end_ms>e.until)return 'conflict';
    return now<e.start_ms?'planned':now<e.end_ms?'ready':'expired';
  }
  const packing=(e,now)=>({
    plan:e.plan,ticket:e.ticket,version:e.revision,activity:e.activity,stop:e.dest,start:e.start_ms,end:e.end_ms,
    state:status(e,now),updated:e.world_ms
  });
  // Each night starts at 21:00 local and ends at 07:00. A reservation
  // never checked into expires at 01:00. No cron jobs or per-tick writes.
  const hour=3600000;
  const liveBed=`e.action!='leave'
      AND NOT EXISTS (SELECT 1 FROM xile_journey_beds z WHERE z.owner=e.owner AND z.stay=e.stay AND z.revision>e.revision)
      AND t.cancelled_ms IS NULL AND w.world_ms<e.night_ms+CASE e.action WHEN 'checkin' THEN 36000000 ELSE 14400000 END
      AND COALESCE(${next},253402271999999)>w.world_ms`;
  const occupied=`SELECT e.stop,e.night_ms,e.bed FROM xile_journey_beds e
    JOIN xile_transit_ticket t ON t.id=e.ticket AND t.owner=e.owner CROSS JOIN xile_world_now w
    WHERE e.night_ms>=?1 AND e.night_ms<=?2 AND ${liveBed}`;
  const stays=`SELECT e.stay,e.revision,e.ticket,e.stop,e.bed,e.action,e.night_ms,e.world_ms,t.arrival_ms,t.cancelled_ms,${next} AS until
    FROM xile_journey_beds e JOIN xile_transit_ticket t ON t.id=e.ticket AND e.owner=t.owner
    WHERE e.owner=?1 AND e.night_ms>?2 AND NOT EXISTS(SELECT 1 FROM xile_journey_beds z WHERE z.owner=e.owner AND z.stay=e.stay AND z.revision>e.revision)
    ORDER BY CASE WHEN e.action!='leave' AND t.cancelled_ms IS NULL THEN 0 ELSE 1 END,e.night_ms DESC,e.rowid DESC LIMIT 10`;
  function lodging(result,stock,mine){
    const now=result.worldMs;
    const beds=mine.map(e=>{
      const night=e.night_ms,entry=Math.max(night,e.arrival_ms+5*minute);
      const exit=Math.min(night+10*hour,e.until??Infinity);
      const close=Math.min(night+4*hour,exit);
      const state=e.action==='leave'?(e.revision===2?'cancelled':'left'):
        e.cancelled_ms!==null?'void':
        e.action==='checkin'?(now<exit?'in':'done'):
        now>=close?'missed':entry>=close?'conflict':now>=entry?'ready':'held';
      return {stay:e.stay,ticket:e.ticket,version:e.revision,stop:e.stop,bed:e.bed,night,entry,close,exit,state,updated:e.world_ms};
    });
    const offers=[];
    for(const t of result.trips){
      const first=Math.floor((now+28800000)/day)*day-28800000+21*hour;
      for(const night of [first-day,first,first+day]){
        const entry=Math.max(night,t.arrival+5*minute),exit=Math.min(night+10*hour,t.until??Infinity),close=Math.min(night+4*hour,exit);
        if(night<0||night+10*hour>253402271999999||now>=close||entry>=close)continue;
        if(beds.some(s=>s.night===night&&['held','ready','in','conflict'].includes(s.state)))continue;
        const free=2-stock.filter(r=>r.stop===t.stop&&r.night_ms===night).length;
        offers.push({night,stop:t.stop,ticket:t.id,entry,close,exit,free});
      }
    }
    result.lodging={offers,beds};
  }
  async function house(db,owner,b){
    const {requestId,...intent}=b;
    const digest=await sha256(JSON.stringify(intent));
    const replay=async()=>{
      const old=await db.prepare('SELECT digest,revision FROM xile_journey_beds WHERE owner=? AND request_id=?').bind(owner,requestId).first();
      return !old?null:old.digest===digest?send({ok:true,replayed:true,version:old.revision}):fail('此操作编号已使用。',409);
    };
    const prior=await replay();if(prior)return prior;
    const sample=await readWorldClock(db);
    // A single serialized insert is the allocation lock. Reuse an occupied
    // bed only after its checkout, ticket cancellation, actual departure or expiry.
    const select=b.op==='lodge'?`
      CROSS JOIN (SELECT 1 AS bed UNION ALL SELECT 2) slot
      WHERE t.id=?4 AND t.owner=?1 AND t.cancelled_ms IS NULL
        AND w.world_ms<?8+14400000 AND ?8<=w.world_ms+172800000
        AND MAX(t.arrival_ms+300000,?8)<MIN(?8+14400000,COALESCE(${next},253402271999999))
        AND w.world_ms<COALESCE(${next},253402271999999)
        AND NOT EXISTS(SELECT 1 FROM xile_journey_beds e JOIN xile_transit_ticket t ON t.id=e.ticket AND t.owner=e.owner
          WHERE e.night_ms=?8 AND (e.owner=?1 OR (e.stop=(SELECT dest FROM xile_transit_ticket WHERE id=?4) AND e.bed=slot.bed))
          AND ${liveBed})
    `:`
      JOIN xile_journey_beds slot ON slot.ticket=t.id AND slot.owner=t.owner
      WHERE t.id=?4 AND t.owner=?1 AND t.cancelled_ms IS NULL
        AND slot.stay=?5 AND slot.revision=?6 AND slot.action!='leave' AND slot.night_ms=?8
        AND w.world_ms>=slot.world_ms
        AND w.world_ms<COALESCE(${next},253402271999999)
        AND w.world_ms<?8+CASE slot.action WHEN 'checkin' THEN 36000000 ELSE 14400000 END
        AND (?7='leave' OR (slot.action='lodge' AND w.world_ms>=MAX(?8,t.arrival_ms+300000)))
    `;
    const sql=`INSERT INTO xile_journey_beds(owner,request_id,digest,ticket,stay,revision,action,stop,night_ms,bed,world_ms,server_ms)
      SELECT ?1,?2,?3,?4,?5,?6+1,?7,t.dest,?8,slot.bed,w.world_ms,w.server_ms
      FROM xile_transit_ticket t CROSS JOIN xile_world_now w ${select}
        AND w.world_ms>=?9 AND ?6=COALESCE((SELECT MAX(revision) FROM xile_journey_beds WHERE owner=?1 AND stay=?5),0)
        AND NOT EXISTS (SELECT 1 FROM xile_journey_events WHERE owner=?1 AND request_id=?2)
        AND (SELECT COUNT(*) FROM xile_journey_beds WHERE owner=?1 AND server_ms>w.server_ms-60000)<12
      ORDER BY slot.bed LIMIT 1 ON CONFLICT DO NOTHING`;
    const r=await db.prepare(sql).bind(owner,requestId,digest,b.ticket,b.plan,b.version,b.op,b.night,sample.worldMs).run();
    if(r.meta.changes===1)return send({ok:true,replayed:false,version:b.version+1},201);
    return await replay()||fail('未能确认。请刷新，核对余位、到站和入住时间。每分钟最多操作 12 次。',409);
  }
  async function view(db,owner){
    const sample=await readWorldClock(db);
    const result={ok:true,signedIn:!!owner,worldMs:sample.worldMs,rate:sample.rate,stops:transitStops,catalog,trips:[],plans:[],journal:[]};
    if(!owner)return send(result);
    const [trips,plans,journal,stock,mine,clock]=await db.batch([
      db.prepare(`SELECT t.id,t.route_json,t.departure_ms,t.arrival_ms,t.cancelled_ms,t.dest,${next} AS until
                  FROM xile_transit_ticket t WHERE t.owner=? AND t.cancelled_ms IS NULL
                  ORDER BY t.arrival_ms DESC LIMIT 2`).bind(owner),
      db.prepare(`SELECT e.*,t.dest,t.cancelled_ms,${next} AS until FROM xile_journey_events e
                  JOIN xile_transit_ticket t ON t.id=e.ticket AND t.owner=e.owner
                  WHERE e.owner=?1 AND e.action='save' AND e.end_ms>?2 AND t.cancelled_ms IS NULL AND ${current} ORDER BY e.start_ms LIMIT 12`).bind(owner,sample.worldMs),
      db.prepare(`SELECT e.*,t.dest,t.origin,t.route_json,t.cancelled_ms,NULL AS until FROM xile_journey_events e
                  JOIN xile_transit_ticket t ON t.id=e.ticket AND t.owner=e.owner
                  WHERE e.owner=? AND e.action='stamp' ORDER BY e.world_ms DESC,e.rowid DESC LIMIT 12`).bind(owner),
      db.prepare(occupied).bind(sample.worldMs-10*hour,sample.worldMs+2*day),
      db.prepare(stays).bind(owner,sample.worldMs-3*day),
      db.prepare('SELECT * FROM xile_world_now')
    ]);
    const snapshot=worldSnapshotFromDb(clock.results[0]), now=snapshot.worldMs;
    result.worldMs=now;result.rate=snapshot.rate;
    result.trips=trips.results.filter(t=>t.until===null||t.until>now).map(t=>({
      ...transitTicket(t,now),stop:t.dest,arrival:t.arrival_ms,until:t.until
    }));
    result.plans=plans.results.filter(e=>e.end_ms>now).map(e=>packing(e,now));
    result.journal=journal.results.map(e=>({...packing(e,now),origin:e.origin,lines:JSON.parse(e.route_json).map(l=>l.line)}));
    lodging(result,stock.results,mine.results);
    return send(result);
  }
  async function receipt(db,owner,requestId,digest){
    const r=await db.prepare('SELECT digest,revision FROM xile_journey_events WHERE owner=? AND request_id=?').bind(owner,requestId).first();
    if(!r)return null;
    return r.digest===digest?send({ok:true,replayed:true,version:r.revision}):fail('此操作编号已使用，请刷新行程。',409);
  }
  async function commit(db,owner,b){
    const {requestId,...intent}=b;
    const digest=await sha256(JSON.stringify(intent));
    const prior=await receipt(db,owner,requestId,digest);
    if(prior)return prior;
    const sample=await readWorldClock(db);
    let {activity,start}=b;
    const old=b.version?await db.prepare(`SELECT * FROM xile_journey_events e WHERE e.owner=?1 AND e.plan=?2 AND e.ticket=?3
      AND e.revision=?4 AND e.action='save' AND ${current}`).bind(owner,b.plan,b.ticket,b.version).first():null;
    if(b.version&&!old)return await receipt(db,owner,requestId,digest)||fail('行程已经变更，请刷新。',409);
    if(b.op!=='save'){activity=old.activity;start=old.start_ms}
    if(b.op==='save'&&old&&old.activity===activity&&old.start_ms===start)
      return fail('与已保存的安排相同。',409);
    const a=lookup(activity),end=start+a.minutes*minute;
    if(end>253402271999999||!inHours(a,start))return fail('请在开放时段内安排行程。',400);
    // The ticket, clock, optimistic revision, following connection, overlap
    // guard and receipt are checked by the same serialized SQLite statement.
    const insert=`INSERT INTO xile_journey_events
        (owner,request_id,digest,ticket,plan,revision,action,activity,start_ms,end_ms,world_ms,server_ms)
      SELECT ?1,?2,?3,?4,?5,?6+1,?7,?8,?9,?10,w.world_ms,w.server_ms
      FROM xile_transit_ticket t CROSS JOIN xile_world_now w
      WHERE t.id=?4 AND t.owner=?1 AND t.dest=?11 AND w.world_ms>=?12
        AND NOT EXISTS(SELECT 1 FROM xile_journey_events WHERE owner=?1 AND request_id=?2)
        AND NOT EXISTS(SELECT 1 FROM xile_journey_beds WHERE owner=?1 AND request_id=?2)
        AND ?6=COALESCE((SELECT MAX(revision) FROM xile_journey_events WHERE owner=?1 AND plan=?5),0)
        AND (?6=0 OR EXISTS(SELECT 1 FROM xile_journey_events WHERE owner=?1 AND plan=?5
                AND ticket=?4 AND revision=?6 AND action='save' AND world_ms<=w.world_ms))
        AND (SELECT COUNT(*) FROM xile_journey_events WHERE owner=?1 AND server_ms>w.server_ms-60000)<24
        AND ( ?7='cancel' OR (
          t.cancelled_ms IS NULL AND t.arrival_ms+300000<=?9 AND ?10<=COALESCE(${next},253402271999999)
          AND ((?7='stamp' AND ?9<=w.world_ms AND w.world_ms<?10) OR
            (?7='save' AND w.world_ms<?9 AND ?9<=w.world_ms+172800000
              AND (?6=0 OR EXISTS (SELECT 1 FROM xile_journey_events WHERE owner=?1 AND plan=?5 AND revision=?6 AND end_ms>w.world_ms))
              AND NOT EXISTS (SELECT 1 FROM xile_journey_events e WHERE e.owner=?1 AND e.ticket=?4 AND e.plan<>?5
                AND e.action IN ('save','stamp') AND e.start_ms<?10 AND e.end_ms>?9 AND ${current})
              AND (?6>0 OR (SELECT COUNT(*) FROM xile_journey_events e JOIN xile_transit_ticket u ON u.id=e.ticket
                 WHERE e.owner=?1 AND e.action='save' AND e.end_ms>w.world_ms AND u.cancelled_ms IS NULL AND ${current})<4)
            ))
        ))
      ON CONFLICT DO NOTHING`;
    const r=await db.prepare(insert).bind(owner,requestId,digest,b.ticket,b.plan,b.version,b.op,activity,start,end,a.stop,sample.worldMs).run();
    if(r.meta.changes===1)return send({ok:true,replayed:false,version:b.version+1},201);
    return await receipt(db,owner,requestId,digest)||fail('未能确认。请刷新，核对车票、活动时间和下一班出发时间。最多保留四项安排，每分钟可操作 24 次。',409);
  }
  return async(request,env)=>{
    if(!['GET','POST'].includes(request.method))return send({error:'不支持此请求。'},405,{allow:'GET, POST'});
    const write=request.method==='POST';
    if(write&&!sameOrigin(request))return fail('请从本站操作。',403);
    const db=env.XILE_WORLD_DB;
    if(!db)return fail('旅程服务暂不可用。',503);
    try {
      const {user,error}=await currentUser(request,env);
      if(error)return fail('账户服务暂不可用。',503);
      const owner=typeof user?.id==='string'&&user.id?user.id:null;
      if(!write)return await view(db,owner);
      if(!owner)return fail('请先登录。',401);
      const b=await payload(request);
      if(!b)return fail('请检查旅程信息。',400);
      return await (b.night!==undefined?house(db,owner,b):commit(db,owner,b));
    }catch{return fail('未能核实旅程，请稍后刷新或重试。',503)}
  };
})();

// Adapted G35: account-private letters. Actor reference is a stale-tab guard,
// never a credential. The current session is verified anew on every request.
async function worldTimeCapsule(request,env) {
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 const maximum=253402271999999;
 const reply=(body,status=200)=>Response.json({ok:status<400,...body},{status,headers:{
  'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'
 }});
 const fail=(status,code,error,extra={})=>reply({code,error,...extra},status);
 const notFound=()=>fail(404,'not_found','没有找到可访问的时间胶囊。');
 const invalid=()=>fail(400,'invalid_input','请检查请求和开启时间。');
 const meta='c.id,c.label,c.sealed_world_ms AS sealedWorldMs,c.unlock_world_ms AS unlockWorldMs,c.opened_world_ms AS openedWorldMs';
 const scope=' FROM xile_private_capsules c WHERE c.account=?1 AND c.erased_world_ms IS NULL ';
function shape(row,now) {
  return {id:row.id,label:row.label,sealedWorldMs:row.sealedWorldMs,
    unlockWorldMs:row.unlockWorldMs,openedWorldMs:row.openedWorldMs,
    state:row.openedWorldMs!==null?'opened':row.unlockWorldMs<=now?'ready':'sealed'};
}
function validText(s,limit) {
  return typeof s==='string' && s.trim().length>0 && [...s].length<=limit
    && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ud800-\udfff]/u.test(s);
}
async function parseCommand(req) {
  if(req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json'
      || !req.body || Number(req.headers.get('Content-Length'))>16384)return null;
  const reader=req.body.getReader(),buf=new Uint8Array(16384);
  try {
    let n=0;
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      if(n+value.length>buf.length){reader.cancel().catch(()=>{});return null;}
      buf.set(value,n);n+=value.length;
    }
    const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)));
    if(!v || Array.isArray(v) || typeof v.actorRef!=='string')return null;
    const keys=Object.keys(v).sort().join(',');
    if(v.action==='seal' && keys==='action,actorRef,consent,label,message,requestId,unlockWorldMs'
      && v.consent===true && validText(v.label,48) && !/[\r\n\t]/.test(v.label) && validText(v.message,2000)
      && typeof v.requestId==='string' && uuid.test(v.requestId)
      && Number.isSafeInteger(v.unlockWorldMs) && v.unlockWorldMs>=1 && v.unlockWorldMs<=maximum)
      return {...v,requestId:v.requestId.toLowerCase()};
    if(((v.action==='open' && keys==='action,actorRef,id')||
        (v.action==='erase' && keys==='action,actorRef,confirm,id' && v.confirm===true))
      && typeof v.id==='string' && uuid.test(v.id))return {...v,id:v.id.toLowerCase()};
    return null;
  }catch{return null;}finally{reader.releaseLock();}
}
 try{
  const url=new URL(request.url),method=request.method,db=env.XILE_WORLD_DB;
  if(method!=='GET' && method!=='POST')return fail(405,'method_not_allowed','此操作不可用。');
  if(method==='POST' && request.headers.get('Origin')!==url.origin)
    return fail(403,'origin_required','请从同一站点操作。');
  if(url.search)return invalid();
  const {user,error}=await currentUser(request,env);
  if(error || !db)throw Error('unavailable');
  const account=user?.id?await sha256('xile.private-capsule.v1:'+user.id):null;
  const actorRef=account?await sha256('view:'+account):null;
  const snapshot=async()=>{
    const {worldMs,rate,offsetMinutes}=await readWorldClock(db);
    return {worldMs,rate,offsetMinutes,actorRef,authenticated:!!account};
  };
  if(method==='GET'){
    const start=await snapshot();
    if(!account)return reply({...start,capsules:[]});
    const {results}=await db.prepare('SELECT '+meta+scope+' ORDER BY c.sealed_world_ms DESC,c.id LIMIT 12')
        .bind(account).all();
    return reply({...start,capsules:results.map(r=>shape(r,start.worldMs))});
  }
  if(!account)return fail(401,'identity_unavailable','请先登录。');
  const cmd=await parseCommand(request);
  if(!cmd)return invalid();
  if(cmd.actorRef!==actorRef)return fail(409,'account_changed','登录账号已更换。请刷新。');
  if(cmd.action==='seal'){
    const {label,message,requestId,unlockWorldMs}=cmd;
    // SQL quotas and request deduplication apply together, including concurrent seals.
    const [insert,lookup]=await db.batch([
      db.prepare(`INSERT INTO xile_private_capsules(id,account,request_id,label,message,sealed_world_ms,unlock_world_ms)
        SELECT ?1,?2,?3,?4,?5,w.world_ms,?6 FROM xile_world_now w
        WHERE w.world_ms<?6
          AND (SELECT COUNT(*) FROM xile_private_capsules WHERE account=?2 AND erased_world_ms IS NULL)<12
          AND (SELECT COUNT(*) FROM xile_private_capsules WHERE account=?2 AND sealed_world_ms>=w.day_index*86400000-28800000)<6
        ON CONFLICT(account,request_id) DO NOTHING RETURNING id`)
        .bind(crypto.randomUUID(),account,requestId,label,message,unlockWorldMs),
      db.prepare('SELECT '+meta+',c.erased_world_ms AS erased, (c.label=?3 AND c.message=?4 AND c.unlock_world_ms=?5) AS same '+
        ' FROM xile_private_capsules c WHERE c.account=?1 AND c.request_id=?2').bind(account,requestId,label,message,unlockWorldMs)
    ]);
    const row=lookup.results[0],snap=await snapshot();
    if(!row){
      if(unlockWorldMs<=snap.worldMs)return fail(422,'past_unlock','请选择未来的世界时间。',snap);
      return fail(429,'quota','每个账号可保留 12 封信，每游戏日可封存 6 封。',snap);
    }
    if(row.erased!==null)return fail(410,'erased','这封信已删除。');
    if(!row.same)return fail(409,'request_id_conflict','该请求编号已用于其他内容。');
    const replayed=insert.results.length===0;
    return reply({...snap,replayed,capsule:shape(row,snap.worldMs)},replayed?200:201);
  }
  const {id}=cmd;
  if(cmd.action==='erase'){
    const [change,lookup]=await db.batch([
      db.prepare(`UPDATE xile_private_capsules SET erased_world_ms=(SELECT world_ms FROM xile_world_now),
        label=NULL,message=NULL WHERE account=? AND id=? AND erased_world_ms IS NULL RETURNING id`).bind(account,id),
      db.prepare('SELECT erased_world_ms AS erased FROM xile_private_capsules WHERE account=? AND id=?').bind(account,id)
    ]);
    if(!lookup.results[0]?.erased)return notFound();
    return reply({...await snapshot(),id,replayed:!change.results.length,erased:true});
  }
  const [change,lookup]=await db.batch([
    db.prepare(`UPDATE xile_private_capsules SET opened_world_ms=(SELECT world_ms FROM xile_world_now)
      WHERE account=? AND id=? AND opened_world_ms IS NULL AND erased_world_ms IS NULL
      AND unlock_world_ms<=(SELECT world_ms FROM xile_world_now) RETURNING id`).bind(account,id),
    db.prepare('SELECT '+meta+', CASE WHEN c.opened_world_ms>=c.unlock_world_ms THEN c.message END AS message '+
      scope+' AND c.id=?2').bind(account,id)
  ]);
  const row=lookup.results[0];
  if(!row)return notFound();
  const snap=await snapshot();
  if(row.openedWorldMs===null)return fail(423,'not_due','还未到开启时间。',snap);
  if(typeof row.message!=='string'||row.openedWorldMs>snap.worldMs)throw Error('Invalid receipt');
  return reply({...snap,replayed:!change.results.length,capsule:{...shape(row,snap.worldMs),message:row.message}});
 }catch{return fail(503,'clock_unavailable','暂时无法确认时间或档案状态，请稍后重试。');}
}

// M47 • city facilities notices, not a platform role or a vote.
// The catalogue is persisted by key and index: never reorder prior choices.
async function worldCityNotices(request,env){
 const send=(data,status=200,h={})=>json(data,status,{'cache-control':'private, no-store',vary:'Cookie',...h});
 const fail=(code,error)=>send({ok:false,error},code);
 const offline=()=>fail(503,'受理台暂时无法核对记录，请稍后刷新。');
 const catalogue={
  platform:['公交导向','银杏路站','找不到候车方向','在站牌补上终点站名称','在站台两端增设方向箭头'],
  interchange:['公交导向','石桥邮局站','换乘标记不清楚','增设换乘步行图','用不同颜色区分线路'],
  leaves:['公园维护','公园步道','落叶堆积','安排清晨清扫','雨后优先巡查易滑路段'],
  bench:['公园维护','公园长椅','座椅需要维护','排查松动部件','登记受损座椅并安排检修'],
  slope:['无障碍','银行入口','坡道通行不便','核查坡道净宽与扶手','设置无障碍入口指引'],
  crossing:['无障碍','银杏中学校门','过街提示不清晰','增设声音提示','检查路口引导砖衔接']
 };
 const post=request.method==='POST';
 if(!post&&request.method!=='GET')return send({ok:false,error:'请求方法不支持。'},405,{allow:'GET, POST'});
 if(post&&!sameOrigin(request))return fail(403,'请在本站提交。');
 const db=env.XILE_WORLD_DB;
 if(!db)return offline();
 try{
  const {user,error}=await currentUser(request,env);
  if(error)return offline();
  const digest=(...parts)=>sha256(JSON.stringify(['city-notices-v1',...parts]));
  const actor=user?.id?await digest('account',user.id):null;
  const viewer=actor?await digest('view',actor):null;
  if(!post){
   const now=await worldNowMs(db);
   const publicQ=db.prepare("SELECT issue,plan,ended FROM xile_notice_tickets WHERE stage='adopt' ORDER BY ended DESC,opened,id LIMIT 12");
   const queries=[publicQ];
   if(actor)queries.push(
    db.prepare('SELECT id,issue,stage,plan,opened,offered,ended FROM xile_notice_tickets WHERE owner=? ORDER BY (ended IS NULL) DESC,opened DESC,id LIMIT 24').bind(actor),
    db.prepare("SELECT id,issue FROM xile_notice_tickets WHERE stage='file' AND owner<>? ORDER BY ended DESC,opened,id LIMIT 18").bind(actor),
    db.prepare('SELECT id,issue,stage,plan,offered,ended FROM xile_notice_tickets WHERE helper=? ORDER BY offered DESC,id LIMIT 12').bind(actor)
   );
   const [publicCards,mine,pool,helped]=await db.batch(queries);
   return send({ok:true,authenticated:!!actor,viewer,worldMs:now,catalogue,publicCards:publicCards.results,
    mine:mine?.results||[],pool:pool?.results||[],helped:helped?.results||[]});
  }
  if(!actor)return fail(401,'请先登录。');
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json'||!request.body)return fail(400,'请提交完整表单。');
  let body;
  try{
   const reader=request.body.getReader(),buf=new Uint8Array(768);let i=0;
   for(;;){const {done,value}=await reader.read();if(done)break;if(i+value.length>buf.length){await reader.cancel();return fail(413,'表单过长。')}buf.set(value,i);i+=value.length;}
   body=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(buf.subarray(0,i)));
  }catch{return fail(400,'表单格式有误。')}
  const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
  const {action,issue,ticket,plan,requestId}=body||{};
  const file=action==='file',offer=action==='offer',withdraw=action==='withdraw';
  if(![file,offer,withdraw,action==='adopt',action==='decline'].some(Boolean)||!uuid(requestId)
    ||Object.keys(body).length!==(offer?5:4)||!Object.hasOwn(body,'viewer')
    ||(file?typeof issue!=='string'||!Object.hasOwn(catalogue,issue):!uuid(ticket))
    ||(offer&&plan!==0&&plan!==1))return fail(400,'请选择清单中的设施和处理方式。');
  if(body.viewer!==viewer)return fail(409,'登录账户已改变，请刷新。');
  const receipt=await digest('request',requestId),proof=await digest('payload',action,issue,ticket,plan);
  const check=async()=>{
   const r=await db.prepare('SELECT proof,ticket,verb,world_ms FROM xile_notice_events WHERE actor=? AND receipt=?').bind(actor,receipt).first();
   if(!r)return null;
   if(r.proof!==proof)return fail(409,'请求编号已用于其他操作。');
   return send({ok:true,ticket:r.ticket,action:r.verb,worldMs:r.world_ms,replayed:true});
  };
  const duplicate=await check();if(duplicate)return duplicate;
  const id=file?crypto.randomUUID():ticket;
  // Re-evaluate state, actor and rate in the event-writing statement, not on a stale GET.
  const source=file?
   "WHERE NOT EXISTS(SELECT 1 FROM xile_notice_tickets WHERE owner=?1 AND issue=?6 AND ended IS NULL)":
   "JOIN xile_notice_tickets t ON t.id=?4 WHERE t.stage='"+(offer||withdraw?'file':'offer')+"' AND t.owner"+(offer?'<>':'=')+"?1 AND w.world_ms>=COALESCE(t.offered,t.opened)";
  const write=db.prepare(`INSERT INTO xile_notice_events(actor,receipt,proof,ticket,verb,issue,plan,world_ms,server_ms)
    SELECT ?1,?2,?3,?4,?5,${file?'?6':'t.issue'},?7,w.world_ms,w.server_ms FROM xile_world_now w
    ${source}
    AND ?6 IS NOT NULL
    AND NOT EXISTS(SELECT 1 FROM xile_notice_events WHERE actor=?1 AND server_ms>w.server_ms-60000 LIMIT 1 OFFSET 15)
    AND NOT EXISTS(SELECT 1 FROM xile_notice_events WHERE actor=?1 AND verb=?5 AND world_ms>=w.day_index*86400000-28800000 LIMIT 1 OFFSET 11)
    ON CONFLICT(actor,receipt) DO NOTHING RETURNING world_ms`).bind(actor,receipt,proof,id,action,file?issue:'-',offer?plan:null);
  const r=await write.first();
  if(r)return send({ok:true,ticket:id,action,worldMs:r.world_ms,replayed:false},201);
  return await check()||fail(409,'工单已变化、重复或暂时无法办理。刷新后再试；每类操作每游戏日限 12 次，每分钟共 16 次。');
 }catch{return offline()}
}

// M47 room plan. Shared geometry validator is copied byte-for-byte into home-layout.js, tested by test.cjs.
const m47Room=(()=>{
// BEGIN ROOM RULES
const W=8,H=7;
const tiles={oak:'浅橡木',jade:'青瓷砖',terra:'陶土砖',walnut:'胡桃木'};
const stock={
  sofa:['双人沙发',3,1,2],plant:['龟背竹',1,1,4],desk:['写字台',2,1,2],bed:['双人床',2,3,1],
  shelf:['书架',2,1,2],lamp:['落地灯',1,1,3],piano:['钢琴',2,1,1],table:['圆餐桌',2,2,1],
  chair:['木椅',1,1,4],chest:['斗柜',2,1,2]
};
const initial={floor:'oak',items:[['bed',0,0,0],['desk',5,0,0],['plant',7,0,2],['sofa',4,4,2],['shelf',0,6,2],['chair',5,1,2],['lamp',7,4,0],['table',1,4,1],['chair',4,1,1],['plant',7,6,1]]};
const shape=([kind,,,r])=>r%2?[stock[kind][2],stock[kind][1]]:[stock[kind][1],stock[kind][2]];
const isObject=v=>v&&typeof v==='object'&&!Array.isArray(v);
function checkRoom(room){
  if(!isObject(room)||Object.keys(room).length!==2||typeof room.floor!=='string'||!Object.hasOwn(tiles,room.floor)||!Array.isArray(room.items))return '请检查地板和家具。';
  if(room.items.length>16)return '最多可放 16 件家具。';
  const count=new Map(),occupied=new Set();
  for(const item of room.items){
    if(!Array.isArray(item)||item.length!==4)return '家具格式有误。';
    const [k,x,y,r]=item;
    if(typeof k!=='string'||!Object.hasOwn(stock,k)||![x,y,r].every(Number.isSafeInteger)||r<0||r>3)return '请检查家具和朝向。';
    const [w,h]=shape(item);
    count.set(k,1+(count.get(k)||0));
    if(count.get(k)>stock[k][3])return stock[k][0]+'已经放满了。';
    if(x<0||y<0||x+w>W||y+h>H)return '家具超出房间边界。';
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
      if(i===3&&(j===0||j>=5))return '门口和窗前要留空。';
      const id=j*W+i;
      if(occupied.has(id))return '家具重叠了，换个空位吧。';
      occupied.add(id);
    }
  }
  if(occupied.size>30)return '家具最多占 30 格。';
  const reach=new Set([3+W*(H-1)]);
  for(const id of reach){
    for(const k of [id-W,id+W,id-1,id+1]){
      if(k>=0&&k<W*H&&Math.abs(k%W-id%W)<=1&&!occupied.has(k))reach.add(k);
    }
  }
  return reach.size+occupied.size===W*H?'':'请留出通向窗边和所有空格的路。';
}
// END ROOM RULES
const send=(body,status=200,more={})=>json(body,status,{'cache-control':'private, no-store',vary:'Cookie',...more});
const fail=(status,error,more)=>send({ok:false,error},status,more);
const busy=()=>fail(503,'暂时无法核对房间，请稍后再试。');
const hash=(...args)=>sha256(JSON.stringify(args));
function decode(raw){
  if(!raw)return initial;
  const v=JSON.parse(raw);
  if(checkRoom(v))throw Error('unsupported room version');
  return v;
}
async function readBody(req){
  if(Number(req.headers.get('content-length'))>1536)return null;
  const r=req.body?.getReader();if(!r)return null;
  const buf=new Uint8Array(1536);let n=0;
  try{
    while(true){
      const {value,done}=await r.read();if(done)break;
      if(n+value.length>buf.length){r.cancel().catch(()=>{});return null}
      buf.set(value,n);n+=value.length;
    }
    return JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(buf.subarray(0,n)));
  }catch{return null}finally{r.releaseLock()}
}
const current=`SELECT r.revision,r.layout,r.world_ms AS saved,r.ticket,r.expiry,r.proof,r.receipt,
 r.minute_ops,r.day_ops,r.server_ms AS at_ms,c.server_ms AS now_ms,c.day_index,c.floor_day_index
 FROM xile_world_now c LEFT JOIN xile_room_layout r ON r.actor=?1`;
// Compare-and-swap the only row. A save or revocation always invalidates the last invitation.
// Invite cannot accidentally publish a client-provided layout. Security lifetime uses real time.
const cas=`INSERT INTO xile_room_layout(actor,revision,layout,receipt,proof,world_ms,server_ms,minute_ops,day_ops,ticket,expiry)
 SELECT ?1,?2+1,CASE WHEN ?3='save' THEN ?4 ELSE r.layout END,?5,?6,c.world_ms,c.server_ms,
 CASE WHEN r.server_ms/60000=c.server_ms/60000 THEN r.minute_ops+1 ELSE 1 END,
 CASE WHEN r.server_ms/86400000=c.server_ms/86400000 THEN r.day_ops+1 ELSE 1 END,
 ?7,CASE WHEN ?3='invite' THEN c.server_ms+900000 ELSE NULL END
 FROM xile_world_now c LEFT JOIN xile_room_layout r ON r.actor=?1
 WHERE c.day_index=c.floor_day_index AND c.world_ms>=MAX(?8,COALESCE(r.world_ms,0))
 AND COALESCE(r.revision,0)=?2 AND (r.receipt IS NULL OR r.receipt<>?5)
 AND (r.server_ms IS NULL OR r.server_ms<=c.server_ms)
 AND (?3='save' AND (r.layout IS NULL OR r.layout<>?4)
    OR ?3='invite' AND r.layout IS NOT NULL
    OR ?3='revoke' AND r.ticket IS NOT NULL)
 AND (r.minute_ops IS NULL OR r.minute_ops<12-(?3='invite') OR r.server_ms/60000<>c.server_ms/60000)
 AND (r.day_ops IS NULL OR r.day_ops<100-(?3='invite') OR r.server_ms/86400000<>c.server_ms/86400000)
 ON CONFLICT(actor) DO UPDATE SET revision=excluded.revision,layout=excluded.layout,
 receipt=excluded.receipt,proof=excluded.proof,world_ms=excluded.world_ms,server_ms=excluded.server_ms,
 minute_ops=excluded.minute_ops,day_ops=excluded.day_ops,ticket=excluded.ticket,expiry=excluded.expiry
 WHERE xile_room_layout.revision=?2 RETURNING revision,world_ms`;
return async(request,env)=>{
 try{
   const post=request.method==='POST';
   if(!post&&request.method!=='GET')return fail(405,'只支持读取或提交。',{allow:'GET, POST'});
   if(new URL(request.url).search)return fail(400,'不接受查询参数。');
   if(post&&!sameOrigin(request))return fail(403,'请从本站提交。');
   const db=env.XILE_WORLD_DB;if(!db)return busy();
   const {user,error,tokenHash}=await currentUser(request,env);if(error)return busy();
   if(!user)return post?fail(401,'请先登录。'):send({ok:true,authenticated:false,layout:initial});
   const actor=await hash('room:v1',user.id),context=(await hash('room:view:v1',tokenHash,user.id)).slice(0,24);
   const view=()=>db.prepare(current).bind(actor).first();
   if(!post){
     const worldMs=await worldNowMs(db);
     const row=await view();if(!row)return busy();
     return send({ok:true,authenticated:true,worldMs,context,revision:row.revision||0,layout:decode(row.layout),updatedAt:row.saved,
      visitSeconds:row.expiry>row.now_ms?Math.ceil((row.expiry-row.now_ms)/1000):0});
   }
   if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail(415,'仅接受 JSON。');
   const b=await readBody(request);
   if(!isObject(b)||!['save','invite','revoke','visit'].includes(b.action)||typeof b.context!=='string')return fail(400,'请求格式有误。');
   if(!equalText(b.context,context))return fail(409,'登录状态已变化，请重新读取。');
   const exact=(...keys)=>keys.length+2===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k));
   if(b.action==='visit'){
     if(!exact('code')||typeof b.code!=='string'||!/^[a-f0-9]{32}$/.test(b.code))return fail(400,'请核对参观码。');
     const visitor=await db.prepare('SELECT layout FROM xile_room_layout CROSS JOIN xile_real_instant WHERE ticket=?1 AND expiry>real_ms AND server_ms<=real_ms').bind(await hash('room:invite:v1',b.code)).first();
     if(!visitor)return fail(404,'参观码无效或已过期。');
     return send({ok:true,readonly:true,layout:decode(visitor.layout)});
   }
   const save=b.action==='save';
   if(!exact('requestId','revision',...save?['layout']:[])||!Number.isSafeInteger(b.revision)||b.revision<0||b.revision>2147483646||
      typeof b.requestId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(b.requestId))return fail(400,'请核对提交编号和版本。');
   if(save){
     const message=checkRoom(b.layout);if(message)return fail(422,message);
   }
   const material=save?JSON.stringify({floor:b.layout.floor,items:b.layout.items}):null;
   const receipt=await hash('room:req:v1',actor,b.requestId);
   const proof=await hash('room:proof:v1',context,receipt,b.revision,b.action,material);
   const code=b.action==='invite'?(await hash('room:code:v1',proof,tokenHash)).slice(0,32):null;
   const ticket=code?await hash('room:invite:v1',code):null;
   const ok=(revision,at,replayed)=>send({ok:true,revision,updatedAt:at,replayed,...code?{code}:{}},replayed?200:201);
   for(let attempt=0;attempt<2;attempt++){
     const world=await worldNowMs(db);
     const u=await db.prepare(cas).bind(actor,b.revision,b.action,material,receipt,proof,ticket,world).first();
     if(u)return ok(u.revision,u.world_ms,false);
     const row=await view();if(!row)return busy();
     if(row.receipt===receipt&&equalText(row.proof,proof)&&(!code||row.expiry>row.now_ms))return ok(row.revision,row.saved,true);
     if(row.day_index!==row.floor_day_index)continue;
     if(row.revision!==b.revision||row.receipt===receipt)return fail(409,'房间已变化，请重新读取。');
     for(const [count,limit,len] of [[row.day_ops,100,86400000],[row.minute_ops,12,60000]]){
       if(count>=limit-Number(!!code)&&Math.floor(row.now_ms/len)===Math.floor(row.at_ms/len))return fail(429,'保存过于频繁。',{'retry-after':String(Math.ceil((len-row.now_ms%len)/1000))});
     }
     return fail(409,'没有可保存的变化，请重新读取。');
   }
   return busy();
 }catch{return busy()}
};
})();
async function worldHomeLayout(request,env){return m47Room(request,env)}

// Community lounge. Only a private game meter; no real health data or asset writes.
const xileRoom47=(()=>{
 const step=1800000,windowLength=1320000,count=6;
 const types={music:{name:'听一段弦乐',minutes:8,gain:22},window:{name:'窗边小憩',minutes:4,gain:12}};
 const send=(data,n=200)=>json(data,n,{'cache-control':'private, no-store',vary:'Cookie'});
 const nope=(n,error)=>send({ok:false,error},n);
 const uuid=x=>typeof x==='string'&&/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(x);
 const at=t=>Math.floor(t/step)*step;
 const result=r=>Math.min(100,r.stamina+types[r.activity].gain+r.extra);
 const meter=(r,t)=>!r?55:Math.max(20,result(r)-Math.floor((t-r.done)/3600000));
 const view=(v,t)=>({
   ticket:v.ticket,slot:v.slot,seat:v.seat,booked:v.booked,arrived:v.arrived,done:v.done,
   extra:v.extra,activity:v.activity,stamina:v.stamina,after:v.done&&t>=v.done?result(v):null,
   status:v.canceled?'canceled':v.arrived?(v.done<=t?'complete':'resting'):
     t>=v.slot+windowLength?'missed':t<v.slot?'waiting':'open'
 });
 const latest='SELECT done,extra,stamina,activity FROM xile_room_visits WHERE guest=? AND done IS NOT NULL AND done<=? ORDER BY done DESC LIMIT 1';
 const daily='SELECT count(*) AS n FROM xile_room_visits WHERE guest=? AND booked>=?';
 async function get(db,me){
   const now=await readWorldClock(db),t=now.worldMs,first=at(t),last=first+step*(count-1);
   const details={ok:true,authenticated:!!me,worldMs:t,rate:now.rate,types};
   if(!me)return send(details);
   const [taken,volunteers,log,hours,recent,total]=await db.batch([
     db.prepare('SELECT slot,count(*) AS n FROM xile_room_visits WHERE canceled IS NULL AND slot BETWEEN ? AND ? GROUP BY slot').bind(first,last),
     db.prepare('SELECT slot,kit,helper=? AS mine FROM xile_room_helpers WHERE slot BETWEEN ? AND ?').bind(me,first,last),
     db.prepare('SELECT * FROM xile_room_visits WHERE guest=? ORDER BY booked DESC,rowid DESC LIMIT 12').bind(me),
     db.prepare(`SELECT h.slot,h.kit,h.reserved,v.arrived FROM xile_room_helpers h LEFT JOIN xile_room_visits v ON v.slot=h.slot AND v.seat=3 AND v.canceled IS NULL WHERE h.helper=? ORDER BY h.slot DESC LIMIT 8`).bind(me),
     db.prepare(latest).bind(me,t),
     db.prepare(daily).bind(me,now.dayIndex*86400000-28800000)
   ]);
   const history=log.results.map(r=>view(r,t)),active=history.find(v=>['waiting','open','resting'].includes(v.status))||null;
   const slots=Array.from({length:count},(_,i)=>{
     const slot=first+step*i,vol=volunteers.results.find(r=>r.slot===slot);
     const capacity=vol?3:2;
     return {slot,until:slot+windowLength,end:slot+step,capacity,remaining:capacity-(taken.results.find(x=>x.slot===slot)?.n||0),
       kit:vol?.kit||null,mine:!!vol?.mine,helper:!!vol,covered:hours.results.filter(x=>atDay(x.slot)===atDay(slot)).length};
   });
   return send({...details,slots,active,history,stamina:active?.status==='resting'?active.stamina:meter(recent.results[0],t),
     allowance:Math.max(0,8-total.results[0].n),shifts:hours.results.map(h=>({slot:h.slot,kit:h.kit,served:h.arrived!=null}))});
 }
 const atDay=x=>Math.floor((x+28800000)/86400000);
 async function parse(req){
   const r=req.body?.getReader();if(!r)return null;
   const buf=new Uint8Array(512);let n=0;
   try{
     while(true){
       const {value,done}=await r.read();if(done)break;
       if(value.length+n>buf.length){r.cancel().catch(()=>{});return null}
       buf.set(value,n);n+=value.length;
     }
     const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)));
     if(!b||!uuid(b.requestId))return null;
     const {action,slot,activity,ticket}=b,key=b.requestId.toLowerCase(),k=Object.keys(b).length;
     if(Number.isSafeInteger(slot)&&slot>0&&slot%step===0){
       if(action==='book'&&k===3)return {key,action,slot};
       if(action==='help'&&k===4&&['music','window'].includes(activity))return {key,action,slot,activity};
     }
     if(!uuid(ticket))return null;
     if(action==='cancel'&&k===3)return {key,action,ticket:ticket.toLowerCase()};
     if(action==='arrive'&&k===4&&['music','window'].includes(activity))return {key,action,ticket:ticket.toLowerCase(),activity};
   }catch{return null}finally{r.releaseLock()}
   return null;
 }
 // The same account-scoped key cannot have two meanings, even on racing writes.
 const free=`NOT EXISTS(SELECT 1 FROM xile_room_visits WHERE booking=?2)
   AND NOT EXISTS(SELECT 1 FROM xile_room_visits WHERE cancellation=?2)
   AND NOT EXISTS(SELECT 1 FROM xile_room_visits WHERE entry=?2)
   AND NOT EXISTS(SELECT 1 FROM xile_room_helpers WHERE receipt=?2)
   AND c.world_ms>=?3 AND c.day_index=c.floor_day_index`;
 const range=`?4 BETWEEN c.world_ms/1800000*1800000 AND c.world_ms/1800000*1800000+9000000`;
 const book=`INSERT INTO xile_room_visits(guest,booking,booked,slot,ticket,seat)
    SELECT ?1,?2,c.world_ms,?4,?5,s.n FROM xile_world_now c CROSS JOIN (SELECT 1 n UNION ALL SELECT 2 UNION ALL SELECT 3) s
    WHERE ${free} AND ${range} AND c.world_ms<?4+1320000
    AND (SELECT count(*) FROM xile_room_visits WHERE guest=?1 AND booked>=c.day_index*86400000-28800000)<8
    AND NOT EXISTS(SELECT 1 FROM xile_room_visits WHERE guest=?1 AND canceled IS NULL AND slot>=c.world_ms/1800000*1800000
      AND coalesce(done,slot+1320000)>c.world_ms)
    AND NOT EXISTS(SELECT 1 FROM xile_room_visits WHERE slot=?4 AND canceled IS NULL AND (seat=s.n OR guest=?1))
    AND NOT EXISTS(SELECT 1 FROM xile_room_helpers WHERE slot=?4 AND helper=?1)
    AND (s.n<=2 OR EXISTS(SELECT 1 FROM xile_room_helpers WHERE slot=?4))
    ORDER BY s.n LIMIT 1 RETURNING ticket,slot`;
 const help=`INSERT INTO xile_room_helpers(helper,receipt,reserved,slot,kit)
    SELECT ?1,?2,c.world_ms,?4,?6 FROM xile_world_now c WHERE ${free} AND ${range} AND c.world_ms<?4
    AND NOT EXISTS(SELECT 1 FROM xile_room_helpers WHERE slot=?4)
    AND NOT EXISTS(SELECT 1 FROM xile_room_visits WHERE guest=?1 AND slot=?4 AND canceled IS NULL)
    AND (SELECT count(*) FROM xile_room_helpers WHERE helper=?1 AND slot>=?5 AND slot<?5+86400000)<2
    RETURNING slot`;
 const respond=action=>`UPDATE xile_room_visits AS v SET ${action==='cancel'?
    'canceled=c.world_ms,cancellation=?2':
    'arrived=c.world_ms,entry=?2,activity=?5,stamina=?6,done=c.world_ms+?7,extra=CASE WHEN v.seat=3 AND EXISTS(SELECT 1 FROM xile_room_helpers h WHERE h.slot=v.slot AND h.kit=?5) THEN 4 ELSE 0 END'}
    FROM xile_world_now c WHERE ${free} AND v.ticket=?4 AND v.guest=?1 AND v.canceled IS NULL
    AND v.arrived IS NULL AND c.world_ms>=v.booked AND c.world_ms<v.slot+1320000
    ${action==='arrive'?'AND c.world_ms>=v.slot':''} RETURNING ticket,slot`;
 async function write(db,me,b){
   const key=await sha256('room47:'+me+':'+b.key),now=await worldNowMs(db);
   const base=[me,key,now],op=b.action;
   let s;
   if(op==='book')s=db.prepare(book).bind(...base,b.slot,crypto.randomUUID());
   if(op==='help')s=db.prepare(help).bind(...base,b.slot,atDay(b.slot)*86400000-28800000,b.activity);
   if(op==='cancel')s=db.prepare(respond(op)).bind(...base,b.ticket);
   if(op==='arrive'){
     const prev=await db.prepare(latest).bind(me,now).first();
     s=db.prepare(respond(op)).bind(...base,b.ticket,b.activity,meter(prev,now),types[b.activity].minutes*60000);
   }
   const changed=await s.first();if(changed)return send({ok:true,replayed:false,...changed},201);
   const found=await db.prepare(`SELECT 'book' AS op,ticket,slot,NULL AS activity FROM xile_room_visits WHERE booking=?1 AND guest=?2
      UNION ALL SELECT 'cancel',ticket,slot,NULL FROM xile_room_visits WHERE cancellation=?1 AND guest=?2
      UNION ALL SELECT 'arrive',ticket,slot,activity FROM xile_room_visits WHERE entry=?1 AND guest=?2
      UNION ALL SELECT 'help',NULL,slot,kit FROM xile_room_helpers WHERE receipt=?1 AND helper=?2`).bind(key,me).first();
   if(found){
     if(found.op!==op||(b.slot&&found.slot!==b.slot)||(b.ticket&&found.ticket!==b.ticket)||(b.activity&&found.activity!==b.activity))
       return nope(409,'操作编号已用过，请刷新。');
     return send({ok:true,replayed:true,slot:found.slot,...found.ticket?{ticket:found.ticket}:{}});
   }
   return nope(409,{book:'名额、时间或预约状态已变化，请重新选一场。',help:'班次已开始、已有人值班，或当天已值满两班。',cancel:'只能取消自己尚未签到且未过期的预约。',arrive:'请在预约的签到时段内签到一次。'}[op]);
 }
 return async(req,env)=>{
   try{
     if(!['GET','POST'].includes(req.method))return nope(405,'操作方式不支持。');
     if(new URL(req.url).search)return nope(400,'不接受额外参数。');
     const post=req.method==='POST';
     if(post&&!sameOrigin(req))return nope(403,'请在本站提交。');
     const db=env.XILE_WORLD_DB,{user,error}=await currentUser(req,env);
     if(error||!db)throw Error();
     const me=user?await sha256('room47:'+user.id):null;
     if(!post)return await get(db,me);
     if(!me)return nope(401,'请先登录。');
     if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return nope(415,'请使用 JSON。');
     const b=await parse(req);
     return b?await write(db,me,b):nope(400,'请核对班次或预约编号。');
   }catch{return nope(503,'暂时没能连上休整室，请稍后刷新。')}
 };
})();
async function worldClinicRoom(request,env){return xileRoom47(request,env)}

// Lightweight game item lifecycle, isolated from the existing financial inventory.
const xileWorkshop=(()=>{
  const h={'cache-control':'private, no-store',vary:'Cookie'};
  const ok=(d,s=200)=>json({ok:true,...d},s,h);
  const bad=(s,error,x={})=>json({ok:false,error},s,{...h,...x});
  const busy=()=>bad(503,'手作台暂时不可用，请稍后重试。');
  const digest=(...x)=>sha256(JSON.stringify(x));
  const labels={make:'制作完成',use:'使用耗损',repair:'重新修整',offer:'建立赠送邀请',withdraw:'撤回赠送',accept:'物品交接'};
  const catalog=Object.freeze({bookmark:{name:'银杏书签',cost:1,note:'叶片压在厚纸里，夹住读到的那一页。'},
    sketchbook:{name:'街景速写本',cost:3,note:'布脊装订，纸页可以摊平。'},postcard:{name:'石桥明信片',cost:2,note:'石桥与河岸的套色印刷小卡。'}});
  const uid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const dayFor=ms=>Math.floor((ms+28800000)/86400000);
  const itemFields='id,owner,maker,recipe,condition,created,version,gift_code,gift_until';
  async function view(db,actor){
    const worldMs=await worldNowMs(db);
    const data={worldMs,authenticated:!!actor,catalog,quota:7,materialsLeft:null,items:[]};
    if(!actor)return ok(data);
    const [items,material]=await db.batch([
      db.prepare(`SELECT ${itemFields},(SELECT COUNT(*) FROM xile_workshop_actions a WHERE a.item=i.id AND a.op='accept') AS transfers
        FROM xile_workshop_items i WHERE owner=? ORDER BY created DESC,id LIMIT 30`).bind(actor),
      db.prepare(`SELECT COALESCE(SUM(materials),0) AS used FROM xile_workshop_actions WHERE actor=? AND game_day=? AND materials>0`).bind(actor,dayFor(worldMs))
    ]);
    return ok({...data,materialsLeft:7-material.results[0].used,
      items:items.results.map(x=>({id:x.id,recipe:x.recipe,condition:x.condition,created:x.created,version:x.version,
       madeByYou:x.maker===actor,transfers:x.transfers,gift:x.gift_until>worldMs?{code:x.gift_code,until:x.gift_until}:null}))});
  }
  async function history(db,actor,id){
    if(!actor)return bad(401,'请先登录。');
    const {results}=await db.prepare(`SELECT a.op,a.world_ms,i.recipe,a.actor=?1 AS wasYou
       FROM xile_workshop_items i JOIN xile_workshop_actions a ON i.id=a.item
       WHERE i.owner=?1 AND i.id=?2 AND a.op IN ('make','use','repair','accept') ORDER BY a.world_ms DESC,a.op DESC LIMIT 50`).bind(actor,id.toLowerCase()).all();
    if(!results.length)return bad(404,'没有找到这件物品。');
    return ok({history:results.map(x=>({kind:x.op,label:labels[x.op],at:x.world_ms,wasYou:!!x.wasYou})),recipe:results[0].recipe});
  }
  async function parse(request){
    const reader=request.body?.getReader();if(!reader)return null;
    const bytes=new Uint8Array(1024);let n=0;
    try{
      for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>bytes.length){reader.cancel().catch(()=>{});return null;}
       bytes.set(value,n);n+=value.length;}
      const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,n)));
      if(!b||typeof b.action!=='string'||!Object.hasOwn(labels,b.action)||typeof b.requestId!=='string'||!uid.test(b.requestId))return null;
      let keys=['requestId','action'];
      if(b.action==='make'){
        keys.push('recipe');if(typeof b.recipe!=='string'||!Object.hasOwn(catalog,b.recipe))return null;
      }else if(b.action==='accept'){
        keys.push('code');if(typeof b.code!=='string'||!uid.test(b.code))return null;
      }else{
        keys.push('itemId','version');if(typeof b.itemId!=='string'||!uid.test(b.itemId)||!Number.isSafeInteger(b.version)||b.version<1)return null;
      }
      if(Object.keys(b).length!==keys.length||!keys.every(k=>Object.hasOwn(b,k)))return null;
      return {...b,requestId:b.requestId.toLowerCase(),itemId:b.itemId?.toLowerCase(),code:b.code?.toLowerCase()};
    }catch{return null;}finally{reader.releaseLock();}
  }
  const priorQuery='SELECT fingerprint,item FROM xile_workshop_actions WHERE actor=? AND request_key=?';
  const insert=`INSERT INTO xile_workshop_actions(actor,request_key,fingerprint,op,item,recipe,materials,expected_version,issued_code,game_day,world_ms,server_ms)
    SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,day_index,world_ms,server_ms FROM xile_world_now
    WHERE world_ms>=?10 AND NOT EXISTS(SELECT 1 FROM xile_workshop_actions WHERE actor=?1 AND request_key=?2)
    AND (?4<>'accept' OR EXISTS(SELECT 1 FROM xile_workshop_items i WHERE i.id=?5 AND i.gift_code=?11 AND i.version=?8 AND i.gift_until>world_ms))
    RETURNING item`;
  async function write(db,actor,b){
    const {action}=b;
    const [key,fingerprint]=await Promise.all([digest('workshop-request-v1',actor,b.requestId),
      digest('workshop-payload-v1',actor,action,b.recipe??null,b.itemId??null,b.version??null,b.code??null)]);
    const prior=()=>db.prepare(priorQuery).bind(actor,key).first();
    const replay=p=>p.fingerprint===fingerprint?ok({itemId:p.item,replayed:true}):bad(409,'这个操作编号已被使用。');
    let p=await prior();if(p)return replay(p);
    const now=await worldNowMs(db);
    let item=b.itemId,version=b.version??null;
    if(action==='make')item=crypto.randomUUID();
    else if(action==='accept'){
      const x=await db.prepare('SELECT id,version FROM xile_workshop_items WHERE gift_code=? AND gift_until>? AND owner<>?')
        .bind(b.code,now,actor).first();
      if(!x){p=await prior();return p?replay(p):bad(404,'没有可领取的这份赠礼。');}
      item=x.id;version=x.version;
    }
    const materials=action==='make'?catalog[b.recipe].cost:action==='repair'?1:0;
    try{
      const r=await db.prepare(insert).bind(actor,key,fingerprint,action,item,b.recipe??null,materials,version,
        action==='offer'?crypto.randomUUID():null,now,b.code??null).first();
      if(r)return ok({itemId:r.item,replayed:false},201);
    }catch(e){
      p=await prior();if(p)return replay(p);
      const m=String(e?.message??'');
      if(m.includes('workshop-rate'))return bad(429,'操作太快，请稍后再试。',{'retry-after':'60'});
      if(m.includes('workshop-material'))return bad(409,'今天的工坊材料已不足。');
      if(m.includes('workshop-limit'))return bad(409,'手作柜已经放满了。');
      if(m.includes('workshop-state'))return bad(409,'物品状态已变化，或不属于你的手作柜。');
      return busy();
    }
    p=await prior();return p?replay(p):bad(409,'赠礼已过期或被领走，请刷新。');
  }
  return async(request,env)=>{
    try{
      const post=request.method==='POST';if(!post&&request.method!=='GET')return bad(405,'不支持此请求方式。',{allow:'GET, POST'});
      if(post&&!sameOrigin(request))return bad(403,'请从喜乐街区提交。');
      const db=env.XILE_WORLD_DB;if(!db)return busy();
      const {user,error}=await currentUser(request,env);if(error)return busy();
      if(post&&!user)return bad(401,'请先登录。');
      const actor=user?await digest('workshop-actor-v1',user.id):null;
      const params=new URL(request.url).searchParams;
      if(!post){
        if(params.size===0)return await view(db,actor);
        if(params.size===1&&uid.test(params.get('history')??''))return await history(db,actor,params.get('history'));
        return bad(400,'请检查物品编号。');
      }
      if(params.size)return bad(400,'不接受额外参数。');
      if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return bad(415,'请求格式不正确。');
      const b=await parse(request);return b?await write(db,actor,b):bad(400,'请核对制作材料或物品。');
    }catch{return busy();}
  };
})();
async function worldWorkshop(request,env){return xileWorkshop(request,env);}

// M47. Pinned M46 role & schedule snapshot, generated by roster.cjs.
// No global NPC state or account/economic fields are written.
const xileDiary47=(()=>{
 const cast=/*ROSTER*/[
["岚见","专门收集旧车票和盖歪了的邮戳",[[465,530,"shop"],[720,806,"archive","bank"],[870,999,"archive"],[1110,1260,"reading","archive"]],[[537,619,"shop"],[669,806,"archive"],[856,1001,"reading"],[1140,1255,"archive","reading"]]],
["麦穗气泡","把零食口味记成一页街区地图",[[476,611,"shop"],[676,766,"reading","bank"],[917,1043,"shop"],[1180,1320,"reading"]],[[562,689,"shop"],[722,811,"bank","shop"],[843,1033,"shop"],[1150,1327,"reading"]]],
["遥川","一边散步一边记录城市路口",[[452,544,"archive"],[660,758,"shop","reading"],[821,980,"archive"],[1062,1175,"bank","reading"]],[[483,594,"reading"],[691,829,"archive"],[888,1060,"archive","shop"],[1080,1192,"bank"]]],
["纸月","习惯在故事中间夹一张空白书签",[[571,641,"reading"],[733,809,"shop"],[872,987,"reading"],[1158,1361,"reading","archive"]],[[579,727,"reading"],[772,837,"bank"],[880,1098,"reading"],[1154,1375,"archive","reading"]]],
["苏棠","用小信封分配愿望清单的预算",[[488,582,"bank"],[710,798,"shop"],[851,1010,"bank","shop"],[1115,1233,"reading"]],[[530,649,"bank","shop"],[735,836,"shop"],[889,1034,"bank"],[1165,1295,"reading","archive"]]],
["北窗","喜欢建筑平面图、模型和夜宵",[[508,574,"shop"],[708,833,"archive"],[916,1100,"archive","bank"],[1215,1404,"shop","reading"]],[[573,663,"shop"],[739,874,"archive"],[921,1102,"archive"],[1230,1402,"shop","reading"]]],
["朝雾拾签","在地图上标小吃摊",[[470,494,"shop"],[721,772,"reading",null],[906,979,"archive","bank"],[1135,1197,"bank",null]],[[503,527,"shop"],[937,1010,"archive","bank"],[1135,1197,"bank",null]]],
["朝雾听潮","爱写没有寄出的明信片",[[490,530,"reading",null],[587,618,"shop"],[923,996,"bank","reading"],[1152,1214,"reading",null]],[[521,561,"reading",null],[576,607,"shop"],[738,789,"archive",null],[1152,1214,"reading",null]]],
["朝雾沏茶","喜欢给饮料做口味手账",[[507,547,"archive",null],[681,719,"shop"],[755,806,"bank",null],[1169,1231,"archive",null]],[[538,578,"archive",null],[683,721,"shop"],[755,806,"bank",null],[971,1044,"reading","archive"]]],
["朝雾折页","从小说里拆地理线索",[[524,564,"bank",null],[772,823,"reading",null],[872,917,"shop"],[957,1030,"archive","bank"]],[[772,823,"reading",null],[887,932,"shop"],[988,1061,"archive","bank"],[1186,1248,"bank",null]]],
["朝雾数灯","喜欢折腾货架和小模型",[[729,780,"archive",null],[914,987,"bank","reading"],[1042,1094,"shop"],[1143,1205,"reading",null]],[[512,552,"reading",null],[945,1018,"bank","reading"],[1070,1122,"shop"],[1143,1205,"reading",null]]],
["朝雾捡句","在阅读室收集配色灵感",[[498,538,"archive",null],[931,1004,"reading","archive"],[1175,1203,"shop"]],[[529,569,"archive",null],[746,797,"bank",null],[1216,1244,"shop"]]],
["桥湾拾签","在地图上标小吃摊",[[512,547,"shop"],[763,814,"reading",null],[1177,1239,"bank",null]],[[503,538,"shop"],[763,814,"reading",null],[979,1052,"archive","bank"]]],
["桥湾听潮","爱写没有寄出的明信片",[[561,603,"shop"],[780,831,"archive",null],[965,1038,"bank","reading"]],[[554,596,"shop"],[780,831,"archive",null],[996,1069,"bank","reading"],[1194,1256,"reading",null]]],
["桥湾沏茶","喜欢给饮料做口味手账",[[723,772,"shop"],[922,995,"reading","archive"],[1151,1213,"archive",null]],[[520,560,"archive",null],[729,778,"shop"],[953,1026,"reading","archive"],[1151,1213,"archive",null]]],
["桥湾折页","从小说里拆地理线索",[[506,546,"bank",null],[846,871,"shop"],[939,1012,"archive","bank"],[1168,1230,"bank",null]],[[537,577,"bank",null],[754,805,"reading",null],[865,890,"shop"],[1168,1230,"bank",null]]],
["桥湾数灯","喜欢折腾货架和小模型",[[523,563,"reading",null],[771,822,"archive",null],[1016,1048,"shop"],[1185,1247,"reading",null]],[[554,594,"reading",null],[771,822,"archive",null],[1048,1080,"shop"]]],
["桥湾捡句","在阅读室收集配色灵感",[[480,520,"archive",null],[728,779,"bank",null],[913,986,"reading","archive"],[1217,1256,"shop"]],[[728,779,"bank",null],[944,1017,"reading","archive"],[1142,1204,"archive",null],[1262,1301,"shop"]]],
["栀野拾签","在地图上标小吃摊",[[486,532,"shop"],[745,796,"reading",null],[930,1003,"archive","bank"],[1159,1221,"bank",null]],[[503,549,"shop"],[961,1034,"archive","bank"],[1159,1221,"bank",null]]],
["栀野听潮","爱写没有寄出的明信片",[[514,554,"reading",null],[603,656,"shop"],[947,1020,"bank","reading"],[1176,1238,"reading",null]],[[545,585,"reading",null],[600,653,"shop"],[762,813,"archive",null],[1176,1238,"reading",null]]],
["栀野沏茶","喜欢给饮料做口味手账",[[531,571,"archive",null],[697,726,"shop"],[779,830,"bank",null],[1193,1255,"archive",null]],[[562,602,"archive",null],[707,736,"shop"],[779,830,"bank",null],[995,1068,"reading","archive"]]],
["栀野折页","从小说里拆地理线索",[[488,528,"bank",null],[736,787,"reading",null],[820,856,"shop"],[921,994,"archive","bank"]],[[736,787,"reading",null],[843,879,"shop"],[952,1025,"archive","bank"],[1150,1212,"bank",null]]],
["栀野数灯","喜欢折腾货架和小模型",[[753,804,"archive",null],[938,1011,"bank","reading"],[1058,1101,"shop"],[1167,1229,"reading",null]],[[536,576,"reading",null],[969,1042,"bank","reading"],[1094,1137,"shop"],[1167,1229,"reading",null]]],
["栀野捡句","在阅读室收集配色灵感",[[522,562,"archive",null],[955,1028,"reading","archive"],[1191,1241,"shop"]],[[553,593,"archive",null],[770,821,"bank",null],[1240,1290,"shop"]]],
["枝白拾签","在地图上标小吃摊",[[528,554,"shop"],[727,778,"reading",null],[1141,1203,"bank",null]],[[516,542,"shop"],[727,778,"reading",null],[943,1016,"archive","bank"]]],
["枝白听潮","爱写没有寄出的明信片",[[496,536,"reading",null],[577,610,"shop"],[744,795,"archive",null],[929,1002,"bank","reading"]],[[578,611,"shop"],[744,795,"archive",null],[960,1033,"bank","reading"],[1158,1220,"reading",null]]],
["枝白沏茶","喜欢给饮料做口味手账",[[671,711,"shop"],[761,812,"bank",null],[946,1019,"reading","archive"],[1175,1237,"archive",null]],[[544,584,"archive",null],[685,725,"shop"],[977,1050,"reading","archive"],[1175,1237,"archive",null]]],
["枝白折页","从小说里拆地理线索",[[530,570,"bank",null],[862,909,"shop"],[963,1036,"archive","bank"],[1192,1254,"bank",null]],[[561,601,"bank",null],[778,829,"reading",null],[889,936,"shop"],[1192,1254,"bank",null]]],
["枝白数灯","喜欢折腾货架和小模型",[[487,527,"reading",null],[735,786,"archive",null],[1032,1086,"shop"],[1149,1211,"reading",null]],[[518,558,"reading",null],[735,786,"archive",null],[951,1024,"bank","reading"],[1072,1126,"shop"]]],
["枝白捡句","在阅读室收集配色灵感",[[504,544,"archive",null],[752,803,"bank",null],[937,1010,"reading","archive"],[1233,1263,"shop"]],[[752,803,"bank",null],[968,1041,"reading","archive"],[1212,1242,"shop"]]],
["浅湾拾签","在地图上标小吃摊",[[502,539,"shop"],[769,820,"reading",null],[954,1027,"archive","bank"],[1183,1245,"bank",null]],[[503,540,"shop"],[552,592,"bank",null],[985,1058,"archive","bank"],[1183,1245,"bank",null]]],
["浅湾听潮","爱写没有寄出的明信片",[[478,518,"reading",null],[551,595,"shop"],[911,984,"bank","reading"],[1140,1202,"reading",null]],[[556,600,"shop"],[726,777,"archive",null],[1140,1202,"reading",null]]],
["浅湾沏茶","喜欢给饮料做口味手账",[[495,535,"archive",null],[713,764,"shop"],[1157,1219,"archive",null]],[[526,566,"archive",null],[731,782,"shop"],[959,1032,"reading","archive"]]],
["浅湾折页","从小说里拆地理线索",[[512,552,"bank",null],[760,811,"reading",null],[836,863,"shop"],[945,1018,"archive","bank"]],[[760,811,"reading",null],[867,894,"shop"],[976,1049,"archive","bank"],[1174,1236,"bank",null]]],
["浅湾数灯","喜欢折腾货架和小模型",[[777,828,"archive",null],[962,1035,"bank","reading"],[1074,1108,"shop"],[1191,1253,"reading",null]],[[560,600,"reading",null],[993,1066,"bank","reading"],[1118,1152,"shop"],[1191,1253,"reading",null]]],
["浅湾捡句","在阅读室收集配色灵感",[[486,526,"archive",null],[919,992,"reading","archive"],[1207,1248,"shop"]],[[517,557,"archive",null],[734,785,"bank",null],[1190,1231,"shop"]]],
["松汀拾签","在地图上标小吃摊",[[476,524,"shop"],[751,802,"reading",null],[1165,1227,"bank",null]],[[503,551,"shop"],[751,802,"reading",null],[967,1040,"archive","bank"]]],
["松汀听潮","爱写没有寄出的明信片",[[520,560,"reading",null],[593,617,"shop"],[768,819,"archive",null],[953,1026,"bank","reading"]],[[602,626,"shop"],[768,819,"archive",null],[984,1057,"bank","reading"],[1182,1244,"reading",null]]],
["松汀沏茶","喜欢给饮料做口味手账",[[687,718,"shop"],[910,983,"reading","archive"],[1139,1201,"archive",null]],[[508,548,"archive",null],[709,740,"shop"],[941,1014,"reading","archive"],[1139,1201,"archive",null]]],
["松汀折页","从小说里拆地理线索",[[494,534,"bank",null],[878,916,"shop"],[1156,1218,"bank",null]],[[525,565,"bank",null],[742,793,"reading",null],[913,951,"shop"],[1156,1218,"bank",null]]],
["松汀数灯","喜欢折腾货架和小模型",[[511,551,"reading",null],[759,810,"archive",null],[1048,1093,"shop"],[1173,1235,"reading",null]],[[542,582,"reading",null],[759,810,"archive",null],[975,1048,"bank","reading"],[1096,1141,"shop"]]],
["松汀捡句","在阅读室收集配色灵感",[[528,568,"archive",null],[776,827,"bank",null],[961,1034,"reading","archive"],[1181,1233,"shop"]],[[776,827,"bank",null],[992,1065,"reading","archive"],[1168,1220,"shop"]]],
["方屿拾签","在地图上标小吃摊",[[518,546,"shop"],[733,784,"reading",null],[918,991,"archive","bank"],[1147,1209,"bank",null]],[[518,546,"shop"],[949,1022,"archive","bank"],[1147,1209,"bank",null]]],
["方屿听潮","爱写没有寄出的明信片",[[502,542,"reading",null],[567,602,"shop"],[935,1008,"bank","reading"],[1164,1226,"reading",null]],[[580,615,"shop"],[750,801,"archive",null],[1164,1226,"reading",null]]],
["方屿沏茶","喜欢给饮料做口味手账",[[519,559,"archive",null],[729,771,"shop"],[1181,1243,"archive",null]],[[550,590,"archive",null],[755,797,"shop"],[983,1056,"reading","archive"]]],
["方屿折页","从小说里拆地理线索",[[476,516,"bank",null],[724,775,"reading",null],[852,901,"shop"]],[[724,775,"reading",null],[891,940,"shop"],[1138,1200,"bank",null]]],
["方屿数灯","喜欢折腾货架和小模型",[[741,792,"archive",null],[926,999,"bank","reading"],[1022,1047,"shop"],[1155,1217,"reading",null]],[[524,564,"reading",null],[1000,1025,"shop"],[1155,1217,"reading",null]]],
["方屿捡句","在阅读室收集配色灵感",[[510,550,"archive",null],[943,1016,"reading","archive"],[1223,1255,"shop"]],[[541,581,"archive",null],[758,809,"bank",null],[1214,1246,"shop"]]],
["鹭枝拾签","在地图上标小吃摊",[[492,531,"shop"],[775,826,"reading",null],[1189,1251,"bank",null]],[[503,542,"shop"],[558,598,"bank",null],[775,826,"reading",null],[991,1064,"archive","bank"]]],
["鹭枝听潮","爱写没有寄出的明信片",[[484,524,"reading",null],[609,655,"shop"],[732,783,"archive",null],[917,990,"bank","reading"]],[[626,672,"shop"],[732,783,"archive",null],[948,1021,"bank","reading"],[1146,1208,"reading",null]]],
["鹭枝沏茶","喜欢给饮料做口味手账",[[703,756,"shop"],[934,1007,"reading","archive"],[1163,1225,"archive",null]],[[532,572,"archive",null],[733,786,"shop"],[965,1038,"reading","archive"],[1163,1225,"archive",null]]],
["鹭枝折页","从小说里拆地理线索",[[518,558,"bank",null],[826,855,"shop"],[951,1024,"archive","bank"],[1180,1242,"bank",null]],[[549,589,"bank",null],[766,817,"reading",null],[869,898,"shop"],[1180,1242,"bank",null]]],
["鹭枝数灯","喜欢折腾货架和小模型",[[475,515,"reading",null],[723,774,"archive",null],[1064,1100,"shop"],[1137,1199,"reading",null]],[[506,546,"reading",null],[723,774,"archive",null],[939,1012,"bank","reading"],[1046,1082,"shop"]]],
["鹭枝捡句","在阅读室收集配色灵感",[[492,532,"archive",null],[740,791,"bank",null],[925,998,"reading","archive"],[1197,1240,"shop"]],[[740,791,"bank",null],[956,1029,"reading","archive"],[1192,1235,"shop"]]],
["云缝拾签","在地图上标小吃摊",[[534,584,"shop"],[757,808,"reading",null],[942,1015,"archive","bank"],[1171,1233,"bank",null]],[[542,592,"shop"],[973,1046,"archive","bank"],[1171,1233,"bank",null]]],
["云缝听潮","爱写没有寄出的明信片",[[526,566,"reading",null],[583,609,"shop"],[959,1032,"bank","reading"],[1188,1250,"reading",null]],[[604,630,"shop"],[774,825,"archive",null],[1188,1250,"reading",null]]],
["云缝沏茶","喜欢给饮料做口味手账",[[483,523,"archive",null],[677,710,"shop"],[731,782,"bank",null],[1145,1207,"archive",null]],[[514,554,"archive",null],[711,744,"shop"],[947,1020,"reading","archive"]]],
["云缝折页","从小说里拆地理线索",[[500,540,"bank",null],[748,799,"reading",null],[868,908,"shop"],[933,1006,"archive","bank"]],[[748,799,"reading",null],[915,955,"shop"],[1162,1224,"bank",null]]],
["云缝数灯","喜欢折腾货架和小模型",[[765,816,"archive",null],[950,1023,"bank","reading"],[1038,1085,"shop"],[1179,1241,"reading",null]],[[548,588,"reading",null],[1024,1071,"shop"],[1179,1241,"reading",null]]],
["云缝捡句","在阅读室收集配色灵感",[[474,514,"archive",null],[907,980,"reading","archive"],[1136,1198,"archive",null],[1239,1293,"shop"]],[[505,545,"archive",null],[722,773,"bank",null],[1136,1198,"archive",null],[1238,1292,"shop"]]],
["江雁拾签","在地图上标小吃摊",[[508,538,"shop"],[739,790,"reading",null],[1153,1215,"bank",null]],[[520,550,"shop"],[739,790,"reading",null],[955,1028,"archive","bank"]]],
["江雁听潮","爱写没有寄出的明信片",[[557,594,"shop"],[756,807,"archive",null],[941,1014,"bank","reading"]],[[582,619,"shop"],[756,807,"archive",null],[972,1045,"bank","reading"],[1170,1232,"reading",null]]],
["江雁沏茶","喜欢给饮料做口味手账",[[719,763,"shop"],[958,1031,"reading","archive"],[1187,1249,"archive",null]],[[556,596,"archive",null],[757,801,"shop"],[989,1062,"reading","archive"],[1187,1249,"archive",null]]],
["江雁折页","从小说里拆地理线索",[[482,522,"bank",null],[842,893,"shop"],[915,988,"archive","bank"],[1144,1206,"bank",null]],[[513,553,"bank",null],[730,781,"reading",null],[819,870,"shop"],[1144,1206,"bank",null]]],
["江雁数灯","喜欢折腾货架和小模型",[[499,539,"reading",null],[747,798,"archive",null],[1080,1107,"shop"],[1161,1223,"reading",null]],[[530,570,"reading",null],[747,798,"archive",null],[963,1036,"bank","reading"],[1070,1097,"shop"]]],
["江雁捡句","在阅读室收集配色灵感",[[516,556,"archive",null],[764,815,"bank",null],[949,1022,"reading","archive"],[1213,1247,"shop"]],[[764,815,"bank",null],[980,1053,"reading","archive"],[1216,1250,"shop"]]],
["青檐拾签","在地图上标小吃摊",[[482,523,"shop"],[721,772,"reading",null],[906,979,"archive","bank"],[1135,1197,"bank",null]],[[503,544,"shop"],[937,1010,"archive","bank"],[1135,1197,"bank",null]]],
["青檐听潮","爱写没有寄出的明信片",[[490,530,"reading",null],[599,647,"shop"],[923,996,"bank","reading"],[1152,1214,"reading",null]],[[521,561,"reading",null],[628,676,"shop"],[738,789,"archive",null],[1152,1214,"reading",null]]],
["青檐沏茶","喜欢给饮料做口味手账",[[507,547,"archive",null],[693,717,"shop"],[755,806,"bank",null],[1169,1231,"archive",null]],[[538,578,"archive",null],[735,759,"shop"],[971,1044,"reading","archive"]]],
["青檐折页","从小说里拆地理线索",[[524,564,"bank",null],[772,823,"reading",null],[884,915,"shop"],[957,1030,"archive","bank"]],[[772,823,"reading",null],[865,896,"shop"],[988,1061,"archive","bank"],[1186,1248,"bank",null]]],
["青檐数灯","喜欢折腾货架和小模型",[[729,780,"archive",null],[914,987,"bank","reading"],[1054,1092,"shop"],[1143,1205,"reading",null]],[[512,552,"reading",null],[945,1018,"bank","reading"],[1048,1086,"shop"],[1143,1205,"reading",null]]],
["青檐捡句","在阅读室收集配色灵感",[[498,538,"archive",null],[931,1004,"reading","archive"],[1187,1232,"shop"]],[[529,569,"archive",null],[746,797,"bank",null],[1194,1239,"shop"]]],
["柳晴拾签","在地图上标小吃摊",[[524,576,"shop"],[763,814,"reading",null],[1177,1239,"bank",null]],[[544,596,"shop"],[763,814,"reading",null],[979,1052,"archive","bank"]]],
["柳晴听潮","爱写没有寄出的明信片",[[573,601,"shop"],[780,831,"archive",null],[965,1038,"bank","reading"]],[[606,634,"shop"],[780,831,"archive",null],[996,1069,"bank","reading"],[1194,1256,"reading",null]]],
["柳晴沏茶","喜欢给饮料做口味手账",[[667,702,"shop"],[737,788,"bank",null],[922,995,"reading","archive"],[1151,1213,"archive",null]],[[520,560,"archive",null],[713,748,"shop"],[953,1026,"reading","archive"],[1151,1213,"archive",null]]],
["柳晴折页","从小说里拆地理线索",[[506,546,"bank",null],[858,900,"shop"],[939,1012,"archive","bank"],[1168,1230,"bank",null]],[[537,577,"bank",null],[754,805,"reading",null],[843,885,"shop"],[1168,1230,"bank",null]]],
["柳晴数灯","喜欢折腾货架和小模型",[[523,563,"reading",null],[771,822,"archive",null],[1028,1077,"shop"],[1185,1247,"reading",null]],[[554,594,"reading",null],[771,822,"archive",null],[1026,1075,"shop"]]],
["柳晴捡句","在阅读室收集配色灵感",[[480,520,"archive",null],[728,779,"bank",null],[913,986,"reading","archive"],[1229,1254,"shop"]],[[728,779,"bank",null],[944,1017,"reading","archive"],[1142,1204,"archive",null],[1240,1265,"shop"]]],
["野杉拾签","在地图上标小吃摊",[[498,530,"shop"],[745,796,"reading",null],[930,1003,"archive","bank"],[1159,1221,"bank",null]],[[522,554,"shop"],[961,1034,"archive","bank"],[1159,1221,"bank",null]]],
["野杉听潮","爱写没有寄出的明信片",[[547,586,"shop"],[947,1020,"bank","reading"],[1176,1238,"reading",null]],[[584,623,"shop"],[762,813,"archive",null],[1176,1238,"reading",null]]],
["野杉沏茶","喜欢给饮料做口味手账",[[531,571,"archive",null],[709,755,"shop"],[779,830,"bank",null],[1193,1255,"archive",null]],[[562,602,"archive",null],[685,731,"shop"],[779,830,"bank",null],[995,1068,"reading","archive"]]],
["野杉折页","从小说里拆地理线索",[[488,528,"bank",null],[736,787,"reading",null],[832,885,"shop"],[921,994,"archive","bank"]],[[736,787,"reading",null],[821,874,"shop"],[952,1025,"archive","bank"],[1150,1212,"bank",null]]],
["野杉数灯","喜欢折腾货架和小模型",[[753,804,"archive",null],[938,1011,"bank","reading"],[1070,1099,"shop"],[1167,1229,"reading",null]],[[536,576,"reading",null],[969,1042,"bank","reading"],[1072,1101,"shop"],[1167,1229,"reading",null]]],
["野杉捡句","在阅读室收集配色灵感",[[522,562,"archive",null],[955,1028,"reading","archive"],[1203,1239,"shop"]],[[553,593,"archive",null],[770,821,"bank",null],[1218,1254,"shop"]]],
["澄溪拾签","在地图上标小吃摊",[[472,515,"shop"],[727,778,"reading",null],[1141,1203,"bank",null]],[[503,546,"shop"],[727,778,"reading",null],[943,1016,"archive","bank"]]],
["澄溪听潮","爱写没有寄出的明信片",[[496,536,"reading",null],[589,639,"shop"],[744,795,"archive",null],[929,1002,"bank","reading"]],[[630,680,"shop"],[744,795,"archive",null],[960,1033,"bank","reading"],[1158,1220,"reading",null]]],
["澄溪沏茶","喜欢给饮料做口味手账",[[683,709,"shop"],[761,812,"bank",null],[946,1019,"reading","archive"],[1175,1237,"archive",null]],[[544,584,"archive",null],[663,689,"shop"],[977,1050,"reading","archive"],[1175,1237,"archive",null]]],
["澄溪折页","从小说里拆地理线索",[[530,570,"bank",null],[874,907,"shop"],[963,1036,"archive","bank"],[1192,1254,"bank",null]],[[561,601,"bank",null],[778,829,"reading",null],[867,900,"shop"],[1192,1254,"bank",null]]],
["澄溪数灯","喜欢折腾货架和小模型",[[487,527,"reading",null],[735,786,"archive",null],[1044,1084,"shop"],[1149,1211,"reading",null]],[[518,558,"reading",null],[735,786,"archive",null],[951,1024,"bank","reading"],[1050,1090,"shop"]]],
["澄溪捡句","在阅读室收集配色灵感",[[504,544,"archive",null],[752,803,"bank",null],[937,1010,"reading","archive"],[1177,1224,"shop"]],[[752,803,"bank",null],[968,1041,"reading","archive"],[1196,1243,"shop"]]],
["湖灯拾签","在地图上标小吃摊",[[514,568,"shop"],[769,820,"reading",null],[954,1027,"archive","bank"],[1183,1245,"bank",null]],[[546,600,"shop"],[985,1058,"archive","bank"],[1183,1245,"bank",null]]],
["湖灯听潮","爱写没有寄出的明信片",[[478,518,"reading",null],[563,593,"shop"],[911,984,"bank","reading"],[1140,1202,"reading",null]],[[509,549,"reading",null],[608,638,"shop"],[726,777,"archive",null],[1140,1202,"reading",null]]],
["湖灯沏茶","喜欢给饮料做口味手账",[[495,535,"archive",null],[725,762,"shop"],[1157,1219,"archive",null]],[[526,566,"archive",null],[709,746,"shop"],[959,1032,"reading","archive"]]],
["湖灯折页","从小说里拆地理线索",[[512,552,"bank",null],[760,811,"reading",null],[848,892,"shop"],[945,1018,"archive","bank"]],[[760,811,"reading",null],[845,889,"shop"],[976,1049,"archive","bank"],[1174,1236,"bank",null]]],
["湖灯数灯","喜欢折腾货架和小模型",[[777,828,"archive",null],[1018,1069,"shop"],[1191,1253,"reading",null]],[[560,600,"reading",null],[1028,1079,"shop"],[1191,1253,"reading",null]]],
["湖灯捡句","在阅读室收集配色灵感",[[486,526,"archive",null],[919,992,"reading","archive"],[1219,1246,"shop"]],[[517,557,"archive",null],[734,785,"bank",null],[1148,1210,"archive",null],[1242,1269,"shop"]]],
["槐影拾签","在地图上标小吃摊",[[488,522,"shop"],[751,802,"reading",null],[1165,1227,"bank",null]],[[524,558,"shop"],[751,802,"reading",null],[967,1040,"archive","bank"]]],
["槐影听潮","爱写没有寄出的明信片",[[520,560,"reading",null],[605,646,"shop"],[768,819,"archive",null],[953,1026,"bank","reading"]],[[654,695,"shop"],[768,819,"archive",null],[984,1057,"bank","reading"],[1182,1244,"reading",null]]],
["槐影沏茶","喜欢给饮料做口味手账",[[699,747,"shop"],[910,983,"reading","archive"],[1139,1201,"archive",null]],[[508,548,"archive",null],[687,735,"shop"],[941,1014,"reading","archive"],[1139,1201,"archive",null]]],
["槐影折页","从小说里拆地理线索",[[494,534,"bank",null],[822,846,"shop"],[927,1000,"archive","bank"],[1156,1218,"bank",null]],[[525,565,"bank",null],[742,793,"reading",null],[823,847,"shop"],[1156,1218,"bank",null]]],
["槐影数灯","喜欢折腾货架和小模型",[[511,551,"reading",null],[759,810,"archive",null],[1060,1091,"shop"],[1173,1235,"reading",null]],[[542,582,"reading",null],[759,810,"archive",null],[975,1048,"bank","reading"],[1074,1105,"shop"]]],
["槐影捡句","在阅读室收集配色灵感",[[528,568,"archive",null],[776,827,"bank",null],[961,1034,"reading","archive"],[1193,1231,"shop"]],[[776,827,"bank",null],[992,1065,"reading","archive"],[1220,1258,"shop"]]],
["觅舟拾签","在地图上标小吃摊",[[530,575,"shop"],[733,784,"reading",null],[918,991,"archive","bank"],[1147,1209,"bank",null]],[[516,556,"bank",null],[570,615,"shop"],[949,1022,"archive","bank"],[1147,1209,"bank",null]]],
["觅舟听潮","爱写没有寄出的明信片",[[502,542,"reading",null],[579,631,"shop"],[935,1008,"bank","reading"],[1164,1226,"reading",null]],[[558,610,"shop"],[750,801,"archive",null],[1164,1226,"reading",null]]],
["觅舟沏茶","喜欢给饮料做口味手账",[[519,559,"archive",null],[673,701,"shop"],[767,818,"bank",null],[1181,1243,"archive",null]],[[550,590,"archive",null],[665,693,"shop"],[767,818,"bank",null],[983,1056,"reading","archive"]]],
["觅舟折页","从小说里拆地理线索",[[476,516,"bank",null],[724,775,"reading",null],[864,899,"shop"]],[[724,775,"reading",null],[869,904,"shop"],[940,1013,"archive","bank"],[1138,1200,"bank",null]]],
["觅舟数灯","喜欢折腾货架和小模型",[[741,792,"archive",null],[926,999,"bank","reading"],[1034,1076,"shop"],[1155,1217,"reading",null]],[[524,564,"reading",null],[957,1030,"bank","reading"],[1052,1094,"shop"],[1155,1217,"reading",null]]],
["觅舟捡句","在阅读室收集配色灵感",[[510,550,"archive",null],[943,1016,"reading","archive"],[1235,1284,"shop"]],[[541,581,"archive",null],[758,809,"bank",null],[1172,1234,"archive",null],[1266,1315,"shop"]]],
["余澈拾签","在地图上标小吃摊",[[504,529,"shop"],[775,826,"reading",null],[1189,1251,"bank",null]],[[548,573,"shop"],[775,826,"reading",null],[991,1064,"archive","bank"]]],
["余澈听潮","爱写没有寄出的明信片",[[484,524,"reading",null],[553,585,"shop"],[732,783,"archive",null],[917,990,"bank","reading"]],[[536,568,"shop"],[732,783,"archive",null],[948,1021,"bank","reading"],[1146,1208,"reading",null]]],
["余澈沏茶","喜欢给饮料做口味手账",[[715,754,"shop"],[934,1007,"reading","archive"],[1163,1225,"archive",null]],[[532,572,"archive",null],[711,750,"shop"],[965,1038,"reading","archive"],[1163,1225,"archive",null]]],
["余澈折页","从小说里拆地理线索",[[518,558,"bank",null],[838,884,"shop"],[951,1024,"archive","bank"],[1180,1242,"bank",null]],[[549,589,"bank",null],[766,817,"reading",null],[847,893,"shop"],[1180,1242,"bank",null]]],
["余澈数灯","喜欢折腾货架和小模型",[[475,515,"reading",null],[723,774,"archive",null],[1076,1129,"shop"]],[[506,546,"reading",null],[723,774,"archive",null],[939,1012,"bank","reading"],[1098,1151,"shop"]]],
["余澈捡句","在阅读室收集配色灵感",[[492,532,"archive",null],[740,791,"bank",null],[925,998,"reading","archive"],[1209,1238,"shop"]],[[740,791,"bank",null],[956,1029,"reading","archive"],[1154,1216,"archive",null],[1244,1273,"shop"]]],
["秋舟拾签","在地图上标小吃摊",[[478,514,"shop"],[757,808,"reading",null],[942,1015,"archive","bank"],[1171,1233,"bank",null]],[[526,562,"shop"],[973,1046,"archive","bank"],[1171,1233,"bank",null]]],
["秋舟听潮","爱写没有寄出的明信片",[[526,566,"reading",null],[595,638,"shop"],[959,1032,"bank","reading"],[1188,1250,"reading",null]],[[582,625,"shop"],[774,825,"archive",null],[1188,1250,"reading",null]]],
["秋舟沏茶","喜欢给饮料做口味手账",[[483,523,"archive",null],[689,739,"shop"],[1145,1207,"archive",null]],[[514,554,"archive",null],[689,739,"shop"],[947,1020,"reading","archive"]]],
["秋舟折页","从小说里拆地理线索",[[500,540,"bank",null],[748,799,"reading",null],[880,906,"shop"],[933,1006,"archive","bank"]],[[748,799,"reading",null],[893,919,"shop"],[964,1037,"archive","bank"],[1162,1224,"bank",null]]],
["秋舟数灯","喜欢折腾货架和小模型",[[765,816,"archive",null],[950,1023,"bank","reading"],[1050,1083,"shop"],[1179,1241,"reading",null]],[[548,588,"reading",null],[981,1054,"bank","reading"],[1076,1109,"shop"],[1179,1241,"reading",null]]],
["秋舟捡句","在阅读室收集配色灵感",[[474,514,"archive",null],[907,980,"reading","archive"],[1183,1223,"shop"]],[[505,545,"archive",null],[722,773,"bank",null],[1136,1198,"archive",null],[1222,1262,"shop"]]],
["星埠拾签","在地图上标小吃摊",[[520,567,"shop"],[739,790,"reading",null],[1153,1215,"bank",null]],[[503,550,"shop"],[739,790,"reading",null],[955,1028,"archive","bank"]]],
["星埠听潮","爱写没有寄出的明信片",[[508,548,"reading",null],[569,623,"shop"],[756,807,"archive",null],[941,1014,"bank","reading"]],[[560,614,"shop"],[756,807,"archive",null],[972,1045,"bank","reading"],[1170,1232,"reading",null]]],
["星埠沏茶","喜欢给饮料做口味手账",[[731,761,"shop"],[773,824,"bank",null],[958,1031,"reading","archive"],[1187,1249,"archive",null]],[[556,596,"archive",null],[735,765,"shop"],[989,1062,"reading","archive"],[1187,1249,"archive",null]]],
["星埠折页","从小说里拆地理线索",[[482,522,"bank",null],[854,891,"shop"],[915,988,"archive","bank"],[1144,1206,"bank",null]],[[513,553,"bank",null],[730,781,"reading",null],[871,908,"shop"],[1144,1206,"bank",null]]],
["星埠数灯","喜欢折腾货架和小模型",[[499,539,"reading",null],[747,798,"archive",null],[1024,1068,"shop"],[1161,1223,"reading",null]],[[530,570,"reading",null],[747,798,"archive",null],[963,1036,"bank","reading"],[1054,1098,"shop"]]],
["星埠捡句","在阅读室收集配色灵感",[[516,556,"archive",null],[764,815,"bank",null],[949,1022,"reading","archive"],[1225,1276,"shop"]],[[764,815,"bank",null],[980,1053,"reading","archive"],[1178,1240,"archive",null],[1268,1319,"shop"]]],
["风帘拾签","在地图上标小吃摊",[[494,521,"shop"],[721,772,"reading",null],[906,979,"archive","bank"],[1135,1197,"bank",null]],[[503,530,"shop"],[937,1010,"archive","bank"],[1135,1197,"bank",null]]],
["风帘听潮","爱写没有寄出的明信片",[[490,530,"reading",null],[611,645,"shop"],[923,996,"bank","reading"],[1152,1214,"reading",null]],[[521,561,"reading",null],[606,640,"shop"],[738,789,"archive",null],[1152,1214,"reading",null]]],
["风帘沏茶","喜欢给饮料做口味手账",[[507,547,"archive",null],[705,746,"shop"],[1169,1231,"archive",null]],[[538,578,"archive",null],[713,754,"shop"],[971,1044,"reading","archive"]]],
["风帘折页","从小说里拆地理线索",[[524,564,"bank",null],[828,876,"shop"],[957,1030,"archive","bank"]],[[772,823,"reading",null],[849,897,"shop"],[988,1061,"archive","bank"],[1186,1248,"bank",null]]],
["风帘数灯","喜欢折腾货架和小模型",[[729,780,"archive",null],[914,987,"bank","reading"],[1066,1090,"shop"],[1143,1205,"reading",null]],[[512,552,"reading",null],[945,1018,"bank","reading"],[1100,1124,"shop"],[1143,1205,"reading",null]]],
["风帘捡句","在阅读室收集配色灵感",[[498,538,"archive",null],[931,1004,"reading","archive"],[1199,1230,"shop"]],[[529,569,"archive",null],[746,797,"bank",null],[1160,1222,"archive",null],[1246,1277,"shop"]]],
["池霁拾签","在地图上标小吃摊",[[536,574,"shop"],[763,814,"reading",null],[1177,1239,"bank",null]],[[522,560,"shop"],[763,814,"reading",null],[979,1052,"archive","bank"]]],
["池霁听潮","爱写没有寄出的明信片",[[532,572,"reading",null],[585,630,"shop"],[780,831,"archive",null],[965,1038,"bank","reading"]],[[584,629,"shop"],[780,831,"archive",null],[996,1069,"bank","reading"],[1194,1256,"reading",null]]],
["池霁沏茶","喜欢给饮料做口味手账",[[679,731,"shop"],[922,995,"reading","archive"],[1151,1213,"archive",null]],[[520,560,"archive",null],[691,743,"shop"],[953,1026,"reading","archive"],[1151,1213,"archive",null]]],
["池霁折页","从小说里拆地理线索",[[506,546,"bank",null],[870,898,"shop"],[939,1012,"archive","bank"],[1168,1230,"bank",null]],[[537,577,"bank",null],[754,805,"reading",null],[895,923,"shop"],[1168,1230,"bank",null]]],
["池霁数灯","喜欢折腾货架和小模型",[[523,563,"reading",null],[771,822,"archive",null],[1040,1075,"shop"],[1185,1247,"reading",null]],[[554,594,"reading",null],[771,822,"archive",null],[987,1060,"bank","reading"],[1078,1113,"shop"]]],
["池霁捡句","在阅读室收集配色灵感",[[480,520,"archive",null],[728,779,"bank",null],[913,986,"reading","archive"],[1241,1283,"shop"]],[[728,779,"bank",null],[944,1017,"reading","archive"],[1142,1204,"archive",null],[1218,1260,"shop"]]],
["榆墨拾签","在地图上标小吃摊",[[510,559,"shop"],[745,796,"reading",null],[930,1003,"archive","bank"],[1159,1221,"bank",null]],[[503,552,"shop"],[961,1034,"archive","bank"],[1159,1221,"bank",null]]],
["榆墨听潮","爱写没有寄出的明信片",[[559,584,"shop"],[947,1020,"bank","reading"],[1176,1238,"reading",null]],[[562,587,"shop"],[762,813,"archive",null],[1176,1238,"reading",null]]],
["榆墨沏茶","喜欢给饮料做口味手账",[[531,571,"archive",null],[721,753,"shop"],[779,830,"bank",null],[1193,1255,"archive",null]],[[562,602,"archive",null],[737,769,"shop"],[995,1068,"reading","archive"]]],
["榆墨折页","从小说里拆地理线索",[[488,528,"bank",null],[736,787,"reading",null],[844,883,"shop"],[921,994,"archive","bank"]],[[736,787,"reading",null],[873,912,"shop"],[952,1025,"archive","bank"],[1150,1212,"bank",null]]],
["榆墨数灯","喜欢折腾货架和小模型",[[753,804,"archive",null],[1014,1060,"shop"],[1167,1229,"reading",null]],[[536,576,"reading",null],[969,1042,"bank","reading"],[1056,1102,"shop"],[1167,1229,"reading",null]]],
["榆墨捡句","在阅读室收集配色灵感",[[522,562,"archive",null],[955,1028,"reading","archive"],[1215,1268,"shop"]],[[553,593,"archive",null],[770,821,"bank",null],[1196,1249,"shop"]]],
["石岑拾签","在地图上标小吃摊",[[484,513,"shop"],[727,778,"reading",null],[1141,1203,"bank",null]],[[503,532,"shop"],[727,778,"reading",null],[943,1016,"archive","bank"]]],
["石岑听潮","爱写没有寄出的明信片",[[496,536,"reading",null],[601,637,"shop"],[744,795,"archive",null],[929,1002,"bank","reading"]],[[608,644,"shop"],[744,795,"archive",null],[960,1033,"bank","reading"],[1158,1220,"reading",null]]],
["林葭","档案志愿者",[[516,667,"archive"],[687,716,"shop"],[811,1002,"archive"],[1120,1212,"reading"]],[[577,623,"shop"],[637,765,"archive"],[875,1015,"reading"],[1060,1120,"bank"]]],
["周栗","值班店长",[[490,701,"shop"],[730,774,"reading"],[831,991,"shop"],[1055,1120,"bank"]],[[550,664,"shop"],[727,822,"reading"],[879,980,"archive"],[1080,1140,"shop"]]],
["方澄","原耽银行柜员",[[515,700,"bank"],[723,756,"shop"],[818,1004,"bank"],[1090,1170,"reading"]],[[566,641,"shop"],[728,841,"reading"],[930,1020,"bank"],[1130,1200,"archive"]]],
["乔粒","集市理货员",[[496,687,"shop"],[730,801,"reading"],[840,1020,"shop"],[1140,1235,"archive"]],[[558,685,"shop"],[727,828,"archive"],[900,1003,"shop"],[1110,1205,"reading"]]]
]/*ENDROSTER*/;
 const placeNames={shop:'喜乐便利店',bank:'原耽银行',reading:'阅读室',archive:'文学档案馆'};
 const tasks={
  shop:[
   ['货架标记','两排几乎一样的饼干，怎么让人一眼就分清？','标明口味和净重','分开放在两层','先写口味，再写克数。这样不用拿起来看背面。','隔开一层，就不容易顺手拿错。还得给两层都配上价签。'],
   ['纸袋回收','纸袋回收架要怎么摆，大家拿的时候才顺手？','按尺寸分三个格','把提手朝外折好','小纸袋总是淹在大袋子里，分格正好。','露出提手就不用翻找了，破了的也好认。']
  ],
  bank:[
   ['旅行小账','攒一笔周末出行的钱，你会从哪一页记起？','先列车费和餐费','先设整趟的上限','先把路上要花的分开，剩下的才好安排。','总额写在最上面，每添一笔就能对照。'],
   ['旧账索引','想找上个月的文具开支，账簿该怎么分？','按品类贴侧签','按日期加周索引','文具贴一色，车票贴另一色，翻起来快。','知道大概哪周买的，确实不用从头翻到尾了。']
  ],
  reading:[
   ['读书会','第一次来读书会的人有点拘谨，怎么开场？','每人挑一句喜欢的话','留五分钟先安静读','只读一句，想多说两句的人自然会接上。','有几分钟找找感觉，开口就没那么难了。'],
   ['夜读书签','想标记两条交织的故事线，你有办法吗？','分两色书签','另做一张章节索引','一条线一种颜色，翻回来就知道上次看到哪了。','两列章号并排，一下就能找到相遇的那一章。']
  ],
  archive:[
   ['旧地图','两张年代不同的地图，先对齐哪里？','先找河道拐弯处','先找同名路口','河道也可能改过。找一张老照片再核一下更好。','路名有时会搬家，最好连附近的街巷也对一遍。'],
   ['资料编目','一张没写日期的车票，怎么收进档案？','按车站归档，标明日期不详','归入待考，再查班次表','站名能读清就先按站名找，年月先空着。','待考架上留个位置，等班次资料齐了再补。']
  ]
 };
 const day=86400000,offset=28800000;
 const uidOf=i=>'NPC-'+String(i+1).padStart(3,'0');
 const valid=u=>typeof u==='string'&&/^NPC-\d{3}$/.test(u)&&u>='NPC-001'&&u<='NPC-150';
 // Mirrors neighbors.js routine() at world time. Includes the canonical fallback visit when the route skips the shop.
 function slots(i,d){
  const p=cast[i],dow=(d+4)%7,h=Math.imul(d,2654435761)^Math.imul(i+1,374761393);
  const add=d*day-offset+((h>>>0)%21-10)*60000;
  const rows=p[dow===0||dow===6?3:2].map(([s,e,a,b],j)=>({
   starts:add+s*60000,ends:add+e*60000,place:b&&(h>>>(j+4)&1)?b:a,variant:(d+i+j)%2
  }));
  if(!rows.some(r=>r.place==='shop')){
   let hash=2166136261;
   for(const c of [d,i,32].join(':'))hash=Math.imul(hash^c.charCodeAt(0),16777619);
   for(let m=480+(hash>>>0)%31;m<=1320;m+=15){
    const starts=d*day-offset+m*60000,ends=starts+1080000;
    if(rows.every(r=>starts>=r.ends+300000||ends<=r.starts-300000)){
     rows.push({starts,ends,place:'shop',variant:(d+i)%2});break;
    }
   }
   rows.sort((a,b)=>a.starts-b.starts);
  }
  return rows;
 }
 function next(i,now){
  const d=Math.floor((now+offset)/day),slot=slots(i,d).find(x=>x.ends>now)||slots(i,d+1)[0];
  return {uid:uidOf(i),name:cast[i][0],interest:cast[i][1],...slot};
 }
 const hash=(...parts)=>sha256(JSON.stringify(['diary-v1',...parts]));
 const fields='npc_uid AS uid,starts,ends,place,topic,verb,choice,feedback,world_ms AS at';
 const eventQ='SELECT '+fields+' FROM xile_diary_events WHERE actor=?';
 const notDone="NOT EXISTS(SELECT 1 FROM xile_diary_events b WHERE b.actor=p.actor AND b.npc_uid=p.npc_uid AND b.starts=p.starts AND b.verb<>'promise')";
 const send=(x,status=200,h={})=>json(x,status,{'cache-control':'private, no-store',vary:'Cookie',...h});
 const fail=(s,error)=>send({ok:false,error},s);
 const busy=()=>fail(503,'暂时读不到相约记录，请稍后刷新。');
 async function view(db,actor,viewer,uid,now){
  const people=cast.map((_,i)=>next(i,now)).sort((a,b)=>Number(a.starts>now)-Number(b.starts>now)||a.starts-b.starts||a.uid.localeCompare(b.uid));
  const selected=people.find(p=>p.uid===uid)||people[0];
  const t=tasks[selected.place][selected.variant];
  const base={ok:true,authenticated:!!actor,viewer,worldMs:now,places:placeNames,people,selected,task:t.slice(0,4),history:[],meetings:[],recent:[]};
  if(!actor)return send(base);
  const [history,meetings,recent,last,complete]=await db.batch([
   db.prepare(eventQ+' AND npc_uid=? ORDER BY world_ms DESC,server_ms DESC,(verb=\'promise\') LIMIT 10').bind(actor,selected.uid),
   db.prepare(`SELECT ${fields} FROM xile_diary_events p WHERE actor=? AND p.verb='promise' AND ends>? AND ${notDone} ORDER BY ends,starts LIMIT 8`).bind(actor,now),
   db.prepare(eventQ+' ORDER BY world_ms DESC,server_ms DESC,(verb=\'promise\') LIMIT 12').bind(actor),
   db.prepare(eventQ+" AND npc_uid=? AND verb='help' ORDER BY world_ms DESC,server_ms DESC LIMIT 1").bind(actor,selected.uid),
   db.prepare(eventQ+' AND npc_uid=? AND starts=? ORDER BY (verb=\'promise\') LIMIT 1').bind(actor,selected.uid,selected.starts)
  ]);
  const previous=last.results[0];
  return send({...base,history:history.results,meetings:meetings.results,recent:recent.results,current:complete.results[0]||null,
    memory:previous?{at:previous.at,topic:previous.topic,place:previous.place,choice:previous.choice,feedback:previous.feedback}:null});
 }
 async function parse(request){
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json'||!request.body)return null;
  const stream=request.body.getReader();let n=0;const buf=new Uint8Array(640);
  try{
   for(;;){const {done,value}=await stream.read();if(done)break;if(n+value.length>640){await stream.cancel();return null}buf.set(value,n);n+=value.length}
   const x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)));
   if(!valid(x?.uid)||!['promise','cancel','help','note'].includes(x.action)||!Number.isSafeInteger(x.starts)||x.starts<0||
    typeof x.viewer!=='string'||typeof x.requestId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x.requestId))return null;
   const answer=x.action==='help'||x.action==='note';
   if(Object.keys(x).length!==(answer?6:5)||answer&&x.choice!==0&&x.choice!==1)return null;
   return x;
  }catch{return null}finally{stream.releaseLock()}
 }
 async function handle(request,env){
  const db=env.XILE_WORLD_DB,post=request.method==='POST';
  if(!post&&request.method!=='GET')return send({ok:false,error:'请求方法不支持。'},405,{allow:'GET, POST'});
  if(post&&!sameOrigin(request))return fail(403,'请在本站操作。');
  if(!db)return busy();
  try{
   const {user,error}=await currentUser(request,env);if(error)return busy();
   const actor=user?.id?await hash('actor',user.id):null,viewer=actor?await hash('viewer',actor):null;
   if(!post){
    const uid=new URL(request.url).searchParams.get('uid');
    if(uid!==null&&!valid(uid))return fail(400,'没有这位街坊。');
    return await view(db,actor,viewer,uid,await worldNowMs(db));
   }
   if(!actor)return fail(401,'请先登录。');
   const body=await parse(request);if(!body)return fail(400,'请选择有效的街坊与约定。');
   if(body.viewer!==viewer)return fail(409,'登录账户已变化，请刷新。');
   const {uid,action,starts,choice,requestId}=body;
   const receipt=await hash('request',requestId),proof=await hash('command',uid,action,starts,choice);
   const replay=async()=>{
    const old=await db.prepare('SELECT '+fields+',proof FROM xile_diary_events WHERE actor=? AND receipt=?').bind(actor,receipt).first();
    if(!old)return null;
    if(old.proof!==proof)return fail(409,'操作编号已被使用。');
    delete old.proof;return send({ok:true,replayed:true,event:old});
   };
   const prior=await replay();if(prior)return prior;
   const now=await worldNowMs(db),slot=next(Number(uid.slice(4))-1,now);
   if(slot.starts!==starts||(action==='help')!==(starts<=now))return fail(409,'街坊的时段已变化，请刷新。');
   const t=tasks[slot.place][slot.variant];
   const feedback=action==='promise'?'已记下约定，到时回来一起讨论。':action==='cancel'?'已取消这次约定。':
    action==='note'?'已留下建议：'+t[choice+2]+'。尚未见面。':t[choice+4];
   const pending="EXISTS(SELECT 1 FROM xile_diary_events p WHERE p.actor=?1 AND p.npc_uid=?4 AND p.starts=?5 AND p.verb='promise')";
   const condition=action==='cancel'?pending:action==='note'?'NOT '+pending:action==='promise'?
    `NOT EXISTS (SELECT 1 FROM xile_diary_events p WHERE p.actor=?1 AND p.verb='promise' AND p.ends>w.world_ms AND p.starts<?6 AND p.ends>?5 AND ${notDone})
      AND NOT EXISTS (SELECT 1 FROM xile_diary_events p WHERE p.actor=?1 AND p.verb='promise' AND p.ends>w.world_ms AND ${notDone} LIMIT 1 OFFSET 7)`:'1';
   // The same atomic insert rechecks exact world window, locks the one resolution and enforces write quotas.
   const row=await db.prepare(`INSERT INTO xile_diary_events(actor,receipt,proof,npc_uid,starts,ends,place,topic,verb,choice,feedback,world_ms,server_ms)
    SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,w.world_ms,w.server_ms FROM xile_world_now w
    WHERE w.world_ms>=?12 AND w.world_ms<?6 AND w.world_ms${action==='help'?'>=':'<'}?5
      AND NOT EXISTS (SELECT 1 FROM xile_diary_events WHERE actor=?1 AND npc_uid=?4 AND starts=?5 AND verb<>'promise')
      AND ${condition}
      AND NOT EXISTS(SELECT 1 FROM xile_diary_events WHERE actor=?1 AND server_ms>w.server_ms-60000 LIMIT 1 OFFSET 9)
      AND NOT EXISTS(SELECT 1 FROM xile_diary_events WHERE actor=?1 AND server_ms>w.server_ms-86400000 LIMIT 1 OFFSET 59)
    ON CONFLICT DO NOTHING RETURNING ${fields}`)
    .bind(actor,receipt,proof,uid,starts,slot.ends,slot.place,t[0],action,choice??null,feedback,now).first();
   if(row)return send({ok:true,replayed:false,event:row},201);
   return await replay()||fail(409,'时段冲突、记录已变化或操作太频繁。最多保留 8 个约定，每分钟 10 次，每天 60 次。');
  }catch{return busy()}
 }
 return {handle,slots};
})();
function worldNeighborhoodDiary(request,env){return xileDiary47.handle(request,env)}

// Xile gallery: no images, text, uploads, URL, CID or UID accepted from the client.
// A private composition has one monotone lifecycle: private → shown → withdrawn.
// Capture nonces survive erasure. Later commands use the existing photo ID;
// withdrawn works cannot be silently re-listed by delayed requests.
async function worldGalleryRoom(request,env) {
  const respond=(data,status=200)=>Response.json({ok:status<400,...data},{status,headers:{
    'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff',
    'Cross-Origin-Resource-Policy':'same-origin'}});
  const fail=(status,error)=>respond({error},status);
  const invalid=()=>fail(400,'请检查摄影参数。');
  const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s);
  const between=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  async function command(){
    if(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json'
      || Number(request.headers.get('Content-Length'))>1024 || !request.body)return null;
    const r=request.body.getReader(),buffer=new Uint8Array(1024);
    try{
      let n=0;
      for(;;){
        const {value,done}=await r.read();
        if(done)break;
        if(value.length+n>1024){r.cancel().catch(()=>{});return null}
        buffer.set(value,n);n+=value.length;
      }
      const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,n)));
      if(!b||Array.isArray(b)||typeof b.actorRef!=='string')return null;
      const keys=Object.keys(b).sort().join(',');
      if(b.action==='capture'&&keys==='action,actorRef,focal,grade,moment,pan,requestId,scene,tilt'
        &&uuid(b.requestId)&&['avenue','pier'].includes(b.scene)&&['noon','sunset','night'].includes(b.moment)
        &&['clear','print','mono'].includes(b.grade)&&between(b.focal,24,60)&&between(b.pan,-100,100)&&between(b.tilt,-100,100))return b;
      if(!uuid(b.id))return null;
      if(b.action==='exhibit'&&keys==='action,actorRef,confirm,id,theme'&&b.confirm===true
        &&['ordinary','lines','distance'].includes(b.theme))return b;
      if(b.action==='withdraw'&&keys==='action,actorRef,id')return b;
      if(b.action==='erase'&&keys==='action,actorRef,confirm,id'&&b.confirm===true)return b;
      return null;
    }catch{return null}finally{r.releaseLock()}
  }
  try{
    const url=new URL(request.url),db=env.XILE_WORLD_DB;
    if(!['GET','POST'].includes(request.method))return fail(405,'操作不可用。');
    if(url.search)return invalid();
    if(request.method==='POST'&&request.headers.get('Origin')!==url.origin)return fail(403,'请从本站操作。');
    const {user,error}=await currentUser(request,env);
    if(error||!db)throw Error('Unavailable');
    const owner=user?.id?await sha256('gallery-room:1:'+user.id):null;
    const actorRef=owner?await sha256('gallery-view:'+owner):null;
    if(request.method==='GET'){
      const {worldMs,rate}=await readWorldClock(db);
      const queries=[db.prepare(`SELECT scene,moment,grade,pan,tilt,focal,theme FROM xile_gallery_photos
        WHERE published IS NOT NULL AND withdrawn IS NULL ORDER BY published DESC,id LIMIT 12`)];
      if(owner)queries.push(db.prepare(`SELECT id,scene,moment,grade,pan,tilt,focal,captured,theme,published,withdrawn
        FROM xile_gallery_photos WHERE owner=? AND erased IS NULL ORDER BY captured DESC,id LIMIT 12`).bind(owner));
      const [show,album]=await db.batch(queries);
      return respond({authenticated:!!owner,actorRef,worldMs,rate,album:album?.results||[],exhibition:show.results});
    }
    if(!owner)return fail(401,'请登录后操作。');
    const b=await command();if(!b)return invalid();
    if(b.actorRef!==actorRef)return fail(409,'账号已更换。请刷新后重试。');
    if(b.action==='capture'){
      const {requestId,scene,moment,grade,pan,tilt,focal}=b;
      const [made,match]=await db.batch([
        db.prepare(`INSERT INTO xile_gallery_photos (id,owner,nonce,scene,moment,grade,pan,tilt,focal,captured)
          SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,w.world_ms FROM xile_world_now w
          WHERE (SELECT COUNT(*) FROM xile_gallery_photos WHERE owner=?2 AND erased IS NULL)<12
            AND (SELECT COUNT(*) FROM xile_gallery_photos WHERE owner=?2 AND captured>=w.day_index*86400000-28800000)<12
          ON CONFLICT(owner,nonce) DO NOTHING RETURNING id`).bind(crypto.randomUUID(),owner,requestId,scene,moment,grade,pan,tilt,focal),
        db.prepare(`SELECT id,erased,scene=?3 AND moment=?4 AND grade=?5 AND pan=?6 AND tilt=?7 AND focal=?8 AS same
          FROM xile_gallery_photos WHERE owner=?1 AND nonce=?2`).bind(owner,requestId,scene,moment,grade,pan,tilt,focal)
      ]);
      const row=match.results[0];
      if(!row)return fail(429,'每个游戏日可拍 12 张，相册最多保留 12 张。');
      if(row.erased!==null)return fail(410,'照片已删除。');
      if(!row.same)return fail(409,'这次快门已保存其他构图。');
      return respond({id:row.id,replayed:!made.results.length},made.results.length?201:200);
    }
    const common='WHERE owner=?1 AND id=?2 AND erased IS NULL ';
    const update=b.action==='exhibit'?db.prepare(`UPDATE xile_gallery_photos
      SET published=(SELECT world_ms FROM xile_world_now),theme=?3 ${common}
      AND published IS NULL AND NOT EXISTS(SELECT 1 FROM xile_gallery_photos WHERE owner=?1 AND published IS NOT NULL AND withdrawn IS NULL)
      RETURNING id`).bind(owner,b.id,b.theme):
      b.action==='withdraw'?db.prepare(`UPDATE xile_gallery_photos SET withdrawn=(SELECT world_ms FROM xile_world_now) ${common}
        AND published IS NOT NULL AND withdrawn IS NULL RETURNING id`).bind(owner,b.id):
      db.prepare(`UPDATE xile_gallery_photos SET erased=(SELECT world_ms FROM xile_world_now),
        scene=NULL,moment=NULL,grade=NULL,pan=NULL,tilt=NULL,focal=NULL,theme=NULL ${common}
        AND (published IS NULL OR withdrawn IS NOT NULL) RETURNING id`).bind(owner,b.id);
    const [effect,readback]=await db.batch([update,db.prepare('SELECT published,withdrawn,theme,erased FROM xile_gallery_photos WHERE owner=? AND id=?').bind(owner,b.id)]);
    const row=readback.results[0];
    if(!row)return fail(404,'未找到照片。');
    if(b.action!=='erase'&&row.erased!==null)return fail(410,'照片已删除。');
    if(b.action==='exhibit'){
      if(row.withdrawn!==null)return fail(409,'这张照片已撤展，不能再次发布。');
      if(row.published===null)return fail(409,'每人一个展位。请先撤下当前作品。');
      if(row.theme!==b.theme)return fail(409,'作品已经在其他主题下展出。');
    }
    if(b.action==='withdraw'&&row.withdrawn===null)return fail(409,'照片尚未参展。');
    if(b.action==='erase'&&row.erased===null)return fail(409,'请先撤展再删除。');
    return respond({id:b.id,replayed:!effect.results.length});
  }catch{return fail(503,'暂时无法确认相册状态，请刷新重试。')}
}

// M47 • private parcel handoff. Only M44 timetables are shared with passenger services.
const worldParcelPost = (() => {
  const hour=3600000;
  const goods={bus:'银杏种子袋',sq:'浮雕邮戳套装',nw:'海玻璃标本',dh:'花色样本册'};
  const station=v=>typeof v==='string'&&Object.hasOwn(goods,v);
  const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
  const respond=(data,status=200,headers={})=>json(data,status,{'cache-control':'private, no-store',vary:'Cookie',...headers});
  const reject=(error,status)=>respond({ok:false,error},status);
  async function read(request){
    if(!request.body||request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return;
    const reader=request.body.getReader(),buf=new Uint8Array(768);
    try{
      let n=0;
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        if(n+value.length>buf.length){reader.cancel().catch(()=>{});return}
        buf.set(value,n);n+=value.length;
      }
      const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)));
      if(!body||!uuid(body.requestId))return;
      const {op,requestId,stop,previous,item,rev,code,ship,job,via}=body,k=Object.keys(body).length;
      if(op==='collect'&&k===3&&station(stop))return {op,requestId,stop};
      if(op==='invite'&&k===4&&station(stop)&&(previous===null||uuid(previous)))return {op,requestId,stop,previous};
      if(op==='disable'&&k===3&&uuid(previous))return {op,requestId,previous};
      if(op==='send'&&k===6&&station(stop)&&uuid(item)&&Number.isSafeInteger(rev)&&rev>0&&
        (code===null||(typeof code==='string'&&/^[A-F0-9]{24}$/.test(code))))return {op,requestId,item,rev,stop,code};
      if((op==='cancel'||op==='pickup')&&k===3&&uuid(ship))return {op,requestId,ship};
      if(op==='sort'&&k===4&&uuid(job)&&station(via))return {op,requestId,job,via};
    }catch{}finally{reader.releaseLock()}
  }
  // Postal compartments follow the published times, not passenger capacity.
  // An unsorted bag gets an hour of processing; a correct volunteer sort can
  // reach the same destination on an earlier connection.
  const service=(now,src,delay=0)=>transitSearch(now,src,new Map(),now+delay);
  const routeData=legs=>({route:JSON.stringify(legs.map(({line,from,to,departure,arrival})=>
    ({line,from,to,departure,arrival}))),depart:legs[0].departure,arrive:legs.at(-1).arrival});
  const digest=code=>sha256('parcel-post:receive:'+code);
  const capacity=actor=>`((SELECT COUNT(*) FROM xile_pp_goods WHERE holder=${actor})+
      (SELECT COUNT(*) FROM xile_pp_shipments WHERE receiver=${actor} AND state='open' AND sender<>receiver))<20`;
  const sortKey=`p.state='open' AND p.sorted IS NULL AND p.sender<>?1 AND p.receiver<>?1`;
  function describe(p,now,actor){
    const legs=JSON.parse(p.route);
    const nextLeg=legs.find(l=>l.arrival>now);
    const state=p.state!=='open'?p.state:now>=p.arrive?'ready':
      !p.sorted&&now<p.sent+hour?'sorting':now<p.depart?'queued':nextLeg.departure<=now?'moving':'transfer';
    return {ship:p.ship,own:p.sender===actor,incoming:p.receiver===actor,origin:p.origin,src:p.src,dst:p.dst,
       sent:p.sent,depart:p.depart,arrive:p.arrive,closed:p.closed,sorted:p.sorted,state,legs};
  }
  async function list(db,actor){
    const snap=await readWorldClock(db);
    const summary={ok:true,stops:transitStops,goods,signedIn:!!actor,worldMs:snap.worldMs,rate:snap.rate};
    if(!actor)return respond(summary);
    const shipCols='SELECT p.*,g.origin FROM xile_pp_shipments p JOIN xile_pp_goods g ON g.item=p.item';
    const [stock,inv,raw,log,jobs,today,time]=await db.batch([
      db.prepare('SELECT item,rev,origin,station FROM xile_pp_goods WHERE holder=? AND locked_by IS NULL ORDER BY created DESC,item LIMIT 20').bind(actor),
      db.prepare('SELECT issued,station,expires FROM xile_pp_invites WHERE recipient=?').bind(actor),
      db.prepare(shipCols+" WHERE (p.sender=?1 OR p.receiver=?1) AND p.state='open' ORDER BY p.sent DESC LIMIT 30").bind(actor),
      db.prepare(shipCols+' WHERE (p.sender=?1 OR p.receiver=?1) AND p.closed IS NOT NULL ORDER BY p.closed DESC LIMIT 10').bind(actor),
      db.prepare(`SELECT p.job,p.src,p.dst,p.sent,p.arrive FROM xile_pp_shipments p WHERE ${sortKey}
          AND p.sent>?2 ORDER BY p.sent LIMIT 48`).bind(actor,snap.worldMs-hour),
      db.prepare(`SELECT op,COUNT(*) AS n FROM xile_pp_events e CROSS JOIN xile_world_now w
        WHERE e.actor=? AND e.day=w.day_index AND op IN ('collect','sort') GROUP BY op`).bind(actor),
      db.prepare('SELECT * FROM xile_world_now')
    ]);
    const {worldMs:now,rate}=worldSnapshotFromDb(time.results[0]);
    const counts=Object.fromEntries(today.results.map(t=>[t.op,t.n]));
    const routes={},queue=[];
    for(const p of jobs.results){
      if(p.sent+hour<=now)continue;
      const legs=(routes[p.src]??=service(now,p.src))[p.dst];
      if(!legs||legs.at(-1).arrival>=p.arrive)continue;
      // Deliberately omit item, ship ID, participant details and all private codes.
      queue.push({job:p.job,src:p.src,dst:p.dst,line:legs[0].line,arrive:p.arrive,proposed:legs.at(-1).arrival,deadline:p.sent+hour});
      if(queue.length===6)break;
    }
    return respond({...summary,worldMs:now,rate,stock:stock.results,
      invite:inv.results[0]?.expires>now?inv.results[0]:null,open:raw.results.map(p=>describe(p,now,actor)),
      history:log.results.map(p=>describe(p,now,actor)),collected:!!counts.collect,
      sortedCount:counts.sort||0,queue,lines:transitLines.map(([line,from,to])=>({line,from,to}))});
  }
  async function write(db,actor,b){
    const {requestId,...data}=b,intent=await sha256(JSON.stringify(data));
    async function prior(){
      const r=await db.prepare('SELECT intent FROM xile_pp_events WHERE actor=? AND nonce=?').bind(actor,requestId).first();
      return !r?null:r.intent===intent?respond({ok:true,replayed:true}):reject('操作编号已使用。',409);
    }
    const replay=await prior();if(replay)return replay;
    const miss=async()=>await prior()||reject('状态已变化、名额已满或超过每分钟 18 次操作。请刷新核对。',409);
    const now=(await readWorldClock(db)).worldMs;
    // SQL fragments below are static. Every user-supplied value is bound.
    const args=[actor,requestId,intent,b.op,now],bind=value=>'?'+args.push(value);
    let from='',guard='1',fields={},pin;
    if(b.op==='collect'){
      fields={station:bind(b.stop),item:bind(crypto.randomUUID())};
      guard=capacity('?1')+" AND NOT EXISTS (SELECT 1 FROM xile_pp_events WHERE actor=?1 AND day=w.day_index AND op='collect')";
    }else if(b.op==='invite'){
      // The server never stores the original 96-bit code. A lost response
      // may be retried, but a lost code must be replaced by its recipient.
      pin=Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
      fields={station:bind(b.stop),proof:bind(await digest(pin))};
      guard=capacity('?1')+` AND w.world_ms<=253402185599999 AND
         (SELECT issued FROM xile_pp_invites WHERE recipient=?1 AND expires>w.world_ms) IS ${bind(b.previous)}`;
    }else if(b.op==='disable'){
      guard=`EXISTS(SELECT 1 FROM xile_pp_invites WHERE recipient=?1 AND issued=${bind(b.previous)})`;
    }else if(b.op==='send'){
      const stock=await db.prepare('SELECT station FROM xile_pp_goods WHERE item=? AND holder=? AND rev=? AND locked_by IS NULL')
          .bind(b.item,actor,b.rev).first();
      if(!stock||stock.station===b.stop)return miss();
      const legs=service(now,stock.station,hour)[b.stop];if(!legs)return miss();
      const {route,depart,arrive}=routeData(legs);
      fields={item:'g.item',ship:bind(crypto.randomUUID()),job:bind(crypto.randomUUID()),station:bind(b.stop),
          route:bind(route),depart:bind(depart),arrive:bind(arrive),recipient:'?1'};
      from=' CROSS JOIN xile_pp_goods g';
      guard=`g.item=${bind(b.item)} AND g.holder=?1 AND g.rev=${bind(b.rev)} AND g.locked_by IS NULL
         AND g.station=${bind(stock.station)} AND w.world_ms+3600000<${fields.depart}
         AND (SELECT COUNT(*) FROM xile_pp_shipments WHERE sender=?1 AND state='open')<8`;
      if(b.code){
        from+=' CROSS JOIN xile_pp_invites i';
        fields.recipient='i.recipient';fields.proof='i.proof';
        guard+=` AND i.proof=${bind(await digest(b.code))} AND i.station=${fields.station}
            AND i.recipient<>?1 AND i.expires>w.world_ms AND ${capacity('i.recipient')}`;
      }
    }else if(b.op==='sort'){
      const p=await db.prepare(`SELECT src,dst FROM xile_pp_shipments p WHERE ${sortKey} AND p.job=?2`).bind(actor,b.job).first();
      if(!p)return miss();
      const legs=service(now,p.src)[p.dst];if(!legs)return miss();
      if(legs[0].to!==b.via)return reject('分区与首程不符，或可接驳的班次变了。请核对分拣表。',409);
      const {route,depart,arrive}=routeData(legs);
      fields={ship:'p.ship',job:'p.job',item:'p.item',route:bind(route),depart:bind(depart),arrive:bind(arrive)};
      from=' CROSS JOIN xile_pp_shipments p';
      guard=`${sortKey} AND p.job=${bind(b.job)} AND p.sent<=w.world_ms AND p.sent+3600000>w.world_ms
            AND w.world_ms<${fields.depart} AND p.arrive>${fields.arrive}`;
    }else{
      from=' CROSS JOIN xile_pp_shipments p JOIN xile_pp_goods g ON g.locked_by=p.ship AND g.item=p.item AND g.holder=p.sender';
      fields={item:'p.item',ship:'p.ship',station:'p.dst'};
      guard=`p.ship=${bind(b.ship)} AND p.state='open' AND p.sent<=w.world_ms AND `+
       (b.op==='cancel'?'p.sender=?1 AND w.world_ms<p.depart':'p.receiver=?1 AND w.world_ms>=p.arrive');
    }
    const append=`INSERT INTO xile_pp_events(actor,nonce,intent,op,world_ms,server_ms,day${Object.keys(fields).map(k=>','+k).join('')})
      SELECT ?1,?2,?3,?4,w.world_ms,w.server_ms,w.day_index${Object.values(fields).map(v=>','+v).join('')}
      FROM xile_world_now w${from}
      WHERE w.world_ms>=?5 AND NOT EXISTS(SELECT 1 FROM xile_pp_events WHERE actor=?1 AND nonce=?2)
        AND (SELECT COUNT(*) FROM xile_pp_events WHERE actor=?1 AND server_ms>w.server_ms-60000)<18
        AND (${guard})`;
    const r=await db.prepare(append).bind(...args).run();
    if(!r.meta.changes)return miss();
    return respond({ok:true,replayed:false,...(pin?{code:pin}:{})},201);
  }
  return async(request,env)=>{
    if(!['GET','POST'].includes(request.method))return respond({error:'不支持此请求。'},405,{allow:'GET, POST'});
    const posting=request.method==='POST';
    if(posting&&!sameOrigin(request))return reject('请从本站操作。',403);
    if(!env.XILE_WORLD_DB)return reject('邮政暂时停办。',503);
    try{
      const {user,error}=await currentUser(request,env);
      if(error)return reject('账户服务暂不可用。',503);
      const actor=typeof user?.id==='string'&&user.id?await sha256('pp:v1:'+user.id):null;
      if(!posting)return await list(env.XILE_WORLD_DB,actor);
      if(!actor)return reject('请先登录。',401);
      const b=await read(request);if(!b)return reject('请核对邮政信息。',400);
      return await write(env.XILE_WORLD_DB,actor,b);
    }catch{return reject('未能确认邮政记录，请刷新。',503)}
  };
})();

// Uses the existing sameOrigin, currentUser, json helpers. Server wall time, not the game clock.
// Mirrored from PR#5 e172493 / ops/cloudflare-budget.mjs; qa checks the seven envelopes.
// V4 override: >=80% advises limiting new work, >=90% advises pausing nonessential work.
// Manual history is separate from signed ops_snapshot and cannot authorize any workload.
async function worldResourceDesk(request,env) {
  const reply=(data,status=200)=>json(data,status,{'cache-control':'private, no-store','vary':'Cookie','x-robots-tag':'noindex, nofollow'});
  const hide=()=>reply({error:'找不到这个页面。'},404);
  const unavailable=()=>reply({error:'暂时无法读取资源记录，请稍后重试。'},503);
  try {
    if(!env.XILE_OWNER_UID)return hide();
    const {user}=await currentUser(request,env);
    if(!user||user.id!==env.XILE_OWNER_UID)return hide();
    const post=request.method==='POST';
    if(!post&&request.method!=='GET')return reply({error:'不支持此操作。'},405);
    if(post&&!sameOrigin(request))return reply({error:'请从本站提交。'},403);
    const db=env.XILE_WORLD_DB;
    if(!db)return unavailable();
    const envelope={
      worker_requests:10000000,worker_cpu_ms:30000000,d1_rows_read:25000000000,
      d1_rows_written:50000000,d1_storage_bytes:5000000000,do_requests:1000000,do_gb_seconds:400000
    };
    const keys=Object.keys(envelope);
    const real=Date.now(),freshFor=300000;
    const integer=n=>Number.isSafeInteger(n)&&n>=0;
    const exact=(value,list)=>value&&typeof value==='object'&&!Array.isArray(value)&&
      Object.keys(value).length===list.length&&list.every(key=>Object.hasOwn(value,key));
    const query=(s,...args)=>db.prepare(s).bind(...args);
    let saved=null;
    if(post) {
      const bad=()=>reply({error:'请核对账期、观测时间和各项读数。'},400);
      if(!/^application\/json\s*(?:;|$)/i.test(request.headers.get('content-type')||''))return bad();
      const tooBig=()=>reply({error:'记录过长。'},413);
      if(Number(request.headers.get('content-length'))>2048)return tooBig();
      if(!request.body)return bad();
      let doc;
      try {
        const reader=request.body.getReader(),buf=new Uint8Array(2048);let count=0;
        try {
          for(;;){
            const {done,value}=await reader.read();if(done)break;
            if(count+value.length>buf.length){reader.cancel().catch(()=>{});return tooBig()}
            buf.set(value,count);count+=value.length;
          }
        }finally{reader.releaseLock()}
        doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,count)));
      }catch{return bad()}
      if(!exact(doc,['base','since','until','through','usage']))return bad();
      const {base,since,until,through,usage}=doc;
      if(!integer(base)||base>=Number.MAX_SAFE_INTEGER||![since,until,through].every(integer)||
        since<=0||since>through||through>=until||until-since>32*86400000||through>real||real>=until||
        !exact(usage,keys)||keys.some(k=>usage[k]!==null&&!integer(usage[k]))||keys.every(k=>usage[k]===null))return bad();
      const payload=JSON.stringify(Object.fromEntries(keys.map(k=>[k,usage[k]])));
      const next=base+1;
      // A single conditional write; even competing sessions with different tabs cannot fork.
      // Replay identity is the parent revision plus the canonical, field-ordered snapshot.
      const [put,found]=await db.batch([
        query(`INSERT INTO world_desk47_readings(rev,submitted_ms,period_start,period_end,through_ms,readings)
          SELECT ?1,?2,?3,?4,?5,?6 WHERE COALESCE((SELECT MAX(rev) FROM world_desk47_readings),0)=?7
          ON CONFLICT(rev) DO NOTHING RETURNING rev`,next,real,since,until,through,payload,base),
        query(`SELECT rev FROM world_desk47_readings WHERE rev=?1 AND period_start=?2 AND period_end=?3
          AND through_ms=?4 AND readings=?5`,next,since,until,through,payload)
      ]);
      if(!found.results.length)return reply({error:'另一页已保存新记录。请刷新后重新核对。'},409);
      saved={revision:next,replay:!put.results.length};
    }
    const history=await db.prepare(`SELECT rev,submitted_ms,period_start,period_end,through_ms,readings
      FROM world_desk47_readings ORDER BY rev DESC LIMIT 8`).all();
    const at=Date.now();
    const rows=history.results.map(r=>{
      const usage=JSON.parse(r.readings);
      const stale=at<r.through_ms||at>=r.period_end||at-r.through_ms>=freshFor;
      const levels=keys.map(k=>usage[k]==null?'unknown':
        usage[k]>=envelope[k]*.9?'pause':usage[k]>=envelope[k]*.8?'limit':
        usage[k]>=envelope[k]*.7?'warn':'ok');
      return {rev:r.rev,since:r.period_start,until:r.period_end,through:r.through_ms,recorded:r.submitted_ms,
        usage,level:Object.fromEntries(keys.map((k,i)=>[k,levels[i]])),stale,
        partial:levels.includes('unknown')};
    });
    const meta=history.meta||{};
    return reply({ok:true,at,saved,envelope,freshFor,rows,
      metering:{historyRowsRead:integer(meta.rows_read)?meta.rows_read:null,worldBytes:integer(meta.size_after)?meta.size_after:null},
      billing:null,authority:false},saved&&!saved.replay?201:200);
  }catch{return unavailable()}
}

// M47 Community nursery. Separate garden stock only.
const m47Supply=(()=>{
const send=(body,status=200,more={})=>json(body,status,{'cache-control':'private, no-store',vary:'Cookie',...more});
const fail=(status,error,more)=>send({ok:false,error},status,more);
const busy=()=>fail(503,'暂时无法核对苗圃，请稍后再试。');
const hash=(...args)=>sha256(JSON.stringify(args));
async function readBody(req){
  if(Number(req.headers.get('content-length'))>768)return null;
  const r=req.body?.getReader();if(!r)return null;
  const buf=new Uint8Array(768);let n=0;
  try{
    while(true){
      const {value,done}=await r.read();if(done)break;
      if(n+value.length>buf.length){r.cancel().catch(()=>{});return null}
      buf.set(value,n);n+=value.length;
    }
    return JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(buf.subarray(0,n)));
  }catch{return null}finally{r.releaseLock()}
}
const plants={daisy:{name:'雏菊',soil:2,water:1,minutes:2},iris:{name:'鸢尾',soil:1,water:3,minutes:4},rose:{name:'月季',soil:3,water:2,minutes:6}};
const parks={river:{name:'滨河步道',minutes:1},square:{name:'站前广场',minutes:3}};
const daily={soil:6,water:6,seeds:3,plots:6};
const get=async(db,actor,context)=>{
 const sample=await worldNowMs(db);
 const qs=[db.prepare('SELECT * FROM xile_world_now'),db.prepare('SELECT * FROM xile_coop_beds WHERE until_ms>(SELECT world_ms FROM xile_world_now) ORDER BY park,bed')];
 for(const k of Object.keys(parks))qs.push(db.prepare('SELECT * FROM xile_coop_trays WHERE park=? AND park IS NOT NULL AND units>0 ORDER BY arrival,lot LIMIT 12').bind(k));
 if(actor)qs.push(db.prepare('SELECT * FROM xile_coop_trays WHERE owner=? ORDER BY started DESC LIMIT 6').bind(actor),
   db.prepare("SELECT action,species FROM xile_coop_steps WHERE actor=? AND world_day=(SELECT day_index FROM xile_world_now) AND action IN ('grow','plant')").bind(actor));
 const [clock,rows,a,b,mine,used]=await db.batch(qs);
 const {world_ms:worldMs,rate,day_index:day}=clock.results[0];
 if(worldMs<sample)return busy();
 const beds=rows.results.filter(x=>x.until_ms>worldMs).map(x=>({park:x.park,bed:x.bed,species:x.species,planted:x.planted,mature:x.mature,until:x.until_ms}));
 const tray=t=>({lot:t.lot,species:t.species,started:t.started,ready:t.ready,park:t.park,arrival:t.arrival,units:t.units});
 const remaining={...daily};
 for(const x of used?.results||[]){
   if(x.action==='plant'){remaining.plots--;continue}
   remaining.seeds--;remaining.soil-=plants[x.species].soil;remaining.water-=plants[x.species].water;
 }
 return send({ok:true,authenticated:!!actor,context,plants,parks,daily,worldMs,rate,day,beds,
   shipments:[...a.results,...b.results].map(tray),mine:(mine?.results||[]).map(tray),remaining:actor?remaining:null});
};
const append=`INSERT INTO xile_coop_steps(actor,receipt,proof,action,lot,species,park,bed,world_ms,server_ms,world_day)
 SELECT ?1,?2,?3,?4,?5,?6,?7,?8,c.world_ms,c.server_ms,c.day_index FROM xile_world_now c
 WHERE c.day_index=c.floor_day_index AND c.day_index=?9 AND c.world_ms>=?10 AND c.world_ms<=253402243199999
 AND NOT EXISTS(SELECT 1 FROM xile_coop_steps WHERE actor=?1 AND server_ms>c.server_ms-60000 ORDER BY server_ms DESC LIMIT 1 OFFSET 19)
 AND NOT EXISTS(SELECT 1 FROM xile_coop_steps WHERE actor=?1 AND server_ms>c.server_ms-86400000 ORDER BY server_ms DESC LIMIT 1 OFFSET 119)
 ON CONFLICT(actor,receipt) DO NOTHING RETURNING world_ms,action,lot`;
return async(request,env)=>{
 try{
   const post=request.method==='POST';
   if(!post&&request.method!=='GET')return fail(405,'只支持读取或提交。',{allow:'GET, POST'});
   if(new URL(request.url).search)return fail(400,'不接受查询参数。');
   if(post&&!sameOrigin(request))return fail(403,'请从本站提交。');
   const db=env.XILE_WORLD_DB;if(!db)return busy();
   const {user,error,tokenHash}=await currentUser(request,env);if(error)return busy();
   const actor=user?await hash('supply:v1',user.id):null,context=user?(await hash('supply:view:v1',tokenHash,user.id)).slice(0,24):null;
   if(!post)return await get(db,actor,context);
   if(!actor)return fail(401,'请先登录。');
   if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail(415,'仅接受 JSON。');
   const x=await readBody(request);
   if(!x||!['grow','send','plant'].includes(x.action)||typeof x.context!=='string'||typeof x.requestId!=='string'||
     !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x.requestId)||!Number.isSafeInteger(x.day)||
     typeof x.species!=='string'||!Object.hasOwn(plants,x.species))return fail(400,'请核对品种与日期。');
   if(!equalText(x.context,context))return fail(409,'登录状态变化，请刷新。');
   const fields=['context','action','species','day','requestId'];
   if(x.action!=='grow'){
     fields.push('park','lot');
     if(typeof x.park!=='string'||!Object.hasOwn(parks,x.park)||typeof x.lot!=='string'||!/^[a-f0-9]{32}$/.test(x.lot))return fail(400,'请核对苗盘和目的地。');
   }
   if(x.action==='plant'){
     fields.push('bed');if(!Number.isSafeInteger(x.bed)||x.bed<1||x.bed>12)return fail(400,'请核对花位。');
   }
   if(Object.keys(x).length!==fields.length||!fields.every(k=>Object.hasOwn(x,k)))return fail(400,'不能修改其他字段。');
   const receipt=await hash('supply:req:v1',actor,x.requestId);
   const proof=await hash('supply:body:v1',actor,x.action,x.day,x.species,x.lot,x.park,x.bed);
   const lot=x.lot||(await hash('supply:lot:v1',receipt)).slice(0,32);
   const replay=()=>db.prepare('SELECT proof,world_ms,action,lot FROM xile_coop_steps WHERE actor=? AND receipt=?').bind(actor,receipt).first();
   const done=(r,repeat)=>send({ok:true,action:r.action,at:r.world_ms,lot:r.lot,replayed:repeat},repeat?200:201);
   const now=await worldNowMs(db);
   try{
     const row=await db.prepare(append).bind(actor,receipt,proof,x.action,lot,x.species,x.park??null,x.bed??null,x.day,now).first();
     if(row)return done(row,false);
   }catch(e){
     const m=String(e?.message||'');
     if(m.includes('coop-seeds'))return fail(409,'育苗台正忙，或今天的材料不足。');
     if(m.includes('coop-route'))return fail(409,'这盘还不能发运，或目的地货架已满。');
     if(m.includes('coop-bed'))return fail(409,'苗量、花位或种植额度已变化，请刷新。');
     throw e;
   }
   const prior=await replay();
   if(prior)return equalText(proof,prior.proof)?done(prior,true):fail(409,'提交编号冲突，请刷新。');
   const c=await db.prepare('SELECT day_index FROM xile_world_now').first();
   if(c?.day_index!==x.day)return fail(409,'新的一天到了，请刷新。');
   return fail(429,'操作较频繁，请稍后再试。',{'retry-after':'60'});
 }catch{return busy()}
};
})();
async function worldSupplyCoop(request,env){return m47Supply(request,env)}

// News comes only from public game records. No editor can change the source.
const xileNewsroom=(()=>{
 const h={'cache-control':'private, no-store',vary:'Cookie'};
 const ok=(v,s=200)=>json({ok:true,...v},s,h);
 const err=(s,error,x={})=>json({ok:false,error},s,{...h,...x});
 const busy=()=>err(503,'编辑台暂时无法读取来源，请稍后重试。');
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 const keyed=/^[a-zA-Z0-9-]{3,64}$/;
 const kinds=['gather','notice','route'],marks={brief:'消息',guide:'办事提示',local:'街坊观察'};
 const topic={platform:'站台导向',interchange:'换乘指示',leaves:'落叶清理',bench:'公园长凳',slope:'无障碍坡道',crossing:'过街线'};
 const meet={'book-club':'街坊读书会','park-walk':'银杏树下散步','photo-meet':'街景摄影交流'};
 const cats={direct:'一站直达',change:'换乘图鉴',water:'水上航线',market:'逛花市',post:'访邮局'};
 const digest=(...v)=>sha256(JSON.stringify(v));
 function source(kind,id,tag,stamp,status,route){
  const title=kind==='gather'?meet[tag]||'街坊活动':kind==='notice'?topic[tag]||'公共设施建议':cats[tag]||'交通图卡';
  const event=kind==='gather'?(status?'活动已由主持人取消。':'活动已登记，以活动日历的当前状态为准。'):
    kind==='notice'?'居民已采纳志愿者的建议。采纳不代表工程已经实施。':'线路编目志愿者已归档交通图卡。图卡不代表余位或车票。';
  return {kind,id,title,time:stamp,event,route,url:kind==='gather'?'/community-calendar':kind==='notice'?'/city-notices':'/jobs'};
 }
 const routeFacts=`SELECT route_key AS id,world_ms AS time,json_extract(material,'$.topic') AS topic
   FROM xile_jobs_events WHERE action='catalogue' AND route_key IS NOT NULL`;
 const visible=`SELECT n.id,n.kind,n.source_id,n.mark,n.published,n.removed,n.version,n.author=?1 AS mine,
   COALESCE(g.kind,t.issue,json_extract(c.material,'$.topic')) AS topic,
   COALESCE(g.start_ms,t.ended,c.world_ms) AS time,COALESCE(g.cancelled,0) AS cancelled
   FROM xile_news_posts n
   LEFT JOIN xile_gather_events g ON n.kind='gather' AND g.id=n.source_id
   LEFT JOIN xile_notice_tickets t ON n.kind='notice' AND t.id=n.source_id AND t.stage='adopt'
   LEFT JOIN xile_jobs_events c ON n.kind='route' AND c.route_key=n.source_id AND c.action='catalogue' AND c.route_key IS NOT NULL`;
 async function read(db,actor){
  const worldMs=await worldNowMs(db);
  const all=[db.prepare(visible+` WHERE n.removed IS NULL ORDER BY n.published DESC,n.id LIMIT 24`).bind(actor)];
  if(actor)all.push(
    db.prepare(`SELECT id,kind,start_ms AS time,cancelled FROM xile_gather_events WHERE cancelled=0 AND start_ms>?-777600000
      ORDER BY start_ms,id LIMIT 12`).bind(worldMs),
    db.prepare(`SELECT id,issue AS topic,ended AS time FROM xile_notice_tickets WHERE stage='adopt' AND ended>=?
      ORDER BY ended DESC,id LIMIT 12`).bind(worldMs-604800000),
    db.prepare(routeFacts+` AND world_ms>=? ORDER BY world_ms DESC,id LIMIT 12`).bind(worldMs-604800000),
    db.prepare(visible+` WHERE n.author=?1 ORDER BY n.published DESC,n.id LIMIT 24`).bind(actor)
  );
  const [stream,gather,notice,route,mine]=await db.batch(all);
  const map=n=>({id:n.id,mark:n.mark,published:n.published,removed:n.removed,version:n.version,mine:!!n.mine,
    source:source(n.kind,n.source_id,n.topic,n.time,n.cancelled)});
  const leads=!actor?[]:[
    ...gather.results.map(x=>source('gather',x.id,x.kind,x.time,x.cancelled)),
    ...notice.results.map(x=>source('notice',x.id,x.topic,x.time)),
    ...route.results.map(x=>source('route',x.id,x.topic,x.time))];
  const active=new Set(stream.results.map(x=>x.kind+':'+x.source_id));
  return ok({authenticated:!!actor,worldMs,marks,headlines:stream.results.map(map),mine:(mine?.results??[]).map(map),
    leads:leads.filter(x=>!active.has(x.kind+':'+x.id))});
 }
 async function parse(request){
  const rd=request.body?.getReader();if(!rd)return null;
  const buf=new Uint8Array(950);let n=0;
  try{
   for(;;){const {done,value}=await rd.read();if(done)break;
    if(n+value.length>buf.length){rd.cancel().catch(()=>{});return null;}
    buf.set(value,n);n+=value.length;}
   const q=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)));
   if(!q||typeof q.requestId!=='string'||!uuid.test(q.requestId)||!['publish','withdraw'].includes(q.action))return null;
   const k=q.action==='publish'?['kind','sourceId','mark']:['id','version'];k.push('action','requestId');
   if(Object.keys(q).length!==k.length||!k.every(x=>Object.hasOwn(q,x)))return null;
   if(q.action==='publish'&&(!kinds.includes(q.kind)||typeof q.sourceId!=='string'||
     !(q.kind==='route'?keyed:uuid).test(q.sourceId)||typeof q.mark!=='string'||!Object.hasOwn(marks,q.mark)))return null;
   if(q.action==='withdraw'&&(typeof q.id!=='string'||!uuid.test(q.id)||!Number.isSafeInteger(q.version)||q.version<1))return null;
   return {...q,requestId:q.requestId.toLowerCase()};
  }catch{return null;}finally{rd.releaseLock();}
 }
 const put=`INSERT INTO xile_news_receipts(actor,nonce,proof,post_id,command,source_kind,source_id,mark,wanted_version,world_ms,world_day,real_ms)
  SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,world_ms,day_index,server_ms FROM xile_world_now
  WHERE world_ms>=?10 AND NOT EXISTS(SELECT 1 FROM xile_news_receipts WHERE actor=?1 AND nonce=?2)
  RETURNING post_id`;
 async function write(db,actor,q){
  const [nonce,proof]=await Promise.all([digest('news-request-v1',actor,q.requestId),digest('news-payload-v1',actor,
   q.action,q.kind??null,q.sourceId??null,q.mark??null,q.id??null,q.version??null)]);
  const prior=()=>db.prepare('SELECT proof,post_id FROM xile_news_receipts WHERE actor=? AND nonce=?').bind(actor,nonce).first();
  const replay=p=>p.proof===proof?ok({id:p.post_id,replayed:true}):err(409,'此操作编号已被使用。');
  let p=await prior();if(p)return replay(p);
  const now=await worldNowMs(db);
  try{
   const row=await db.prepare(put).bind(actor,nonce,proof,q.id??crypto.randomUUID(),q.action,q.kind??null,
    q.sourceId??null,q.mark??null,q.version??null,now).first();
   if(row)return ok({id:row.post_id,replayed:false},201);
  }catch(e){
   p=await prior();if(p)return replay(p);
   const m=String(e?.message??'');
   if(m.includes('news-rate'))return err(429,'操作过快，请稍候。',{'retry-after':'60'});
   if(m.includes('news-publish'))return err(409,'来源不再公开、已有快讯，或今天的发布额度已用完。');
   if(m.includes('news-withdraw'))return err(409,'这条快讯不属于你，或状态已经变化。');
   return busy();
  }
  p=await prior();return p?replay(p):busy();
 }
 return async(request,env)=>{
  try{
   const post=request.method==='POST';if(!post&&request.method!=='GET')return err(405,'不支持此请求方式。',{allow:'GET, POST'});
   if(post&&!sameOrigin(request))return err(403,'请从喜乐街区操作。');
   if(new URL(request.url).search)return err(400,'不接受附加查询。');
   const db=env.XILE_WORLD_DB;if(!db)return busy();
   const {user,error}=await currentUser(request,env);if(error)return busy();
   if(post&&!user)return err(401,'请先登录游戏。');
   const actor=user?await digest('news-actor-v1',user.id):null;
   if(!post)return await read(db,actor);
   if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return err(415,'请从编辑台发稿。');
   const v=await parse(request);return v?await write(db,actor,v):err(400,'请核对来源与通报类别。');
  }catch{return busy();}
 };
})();
async function worldNewsroom(request,env){return xileNewsroom(request,env);}

// M47. Static public NPC timetable from M46. No actual player or chat input.
const xileResearch47=(()=>{
/*SCHEDULE*/
const version="M46-1f7772530dc4e390";
const cast=[[[[465,530,"shop"],[720,806,"archive","bank"],[870,999,"archive"],[1110,1260,"reading","archive"]],[[537,619,"shop"],[669,806,"archive"],[856,1001,"reading"],[1140,1255,"archive","reading"]]],[[[476,611,"shop"],[676,766,"reading","bank"],[917,1043,"shop"],[1180,1320,"reading"]],[[562,689,"shop"],[722,811,"bank","shop"],[843,1033,"shop"],[1150,1327,"reading"]]],[[[452,544,"archive"],[660,758,"shop","reading"],[821,980,"archive"],[1062,1175,"bank","reading"]],[[483,594,"reading"],[691,829,"archive"],[888,1060,"archive","shop"],[1080,1192,"bank"]]],[[[571,641,"reading"],[733,809,"shop"],[872,987,"reading"],[1158,1361,"reading","archive"]],[[579,727,"reading"],[772,837,"bank"],[880,1098,"reading"],[1154,1375,"archive","reading"]]],[[[488,582,"bank"],[710,798,"shop"],[851,1010,"bank","shop"],[1115,1233,"reading"]],[[530,649,"bank","shop"],[735,836,"shop"],[889,1034,"bank"],[1165,1295,"reading","archive"]]],[[[508,574,"shop"],[708,833,"archive"],[916,1100,"archive","bank"],[1215,1404,"shop","reading"]],[[573,663,"shop"],[739,874,"archive"],[921,1102,"archive"],[1230,1402,"shop","reading"]]],[[[470,494,"shop"],[721,772,"reading",null],[906,979,"archive","bank"],[1135,1197,"bank",null]],[[503,527,"shop"],[937,1010,"archive","bank"],[1135,1197,"bank",null]]],[[[490,530,"reading",null],[587,618,"shop"],[923,996,"bank","reading"],[1152,1214,"reading",null]],[[521,561,"reading",null],[576,607,"shop"],[738,789,"archive",null],[1152,1214,"reading",null]]],[[[507,547,"archive",null],[681,719,"shop"],[755,806,"bank",null],[1169,1231,"archive",null]],[[538,578,"archive",null],[683,721,"shop"],[755,806,"bank",null],[971,1044,"reading","archive"]]],[[[524,564,"bank",null],[772,823,"reading",null],[872,917,"shop"],[957,1030,"archive","bank"]],[[772,823,"reading",null],[887,932,"shop"],[988,1061,"archive","bank"],[1186,1248,"bank",null]]],[[[729,780,"archive",null],[914,987,"bank","reading"],[1042,1094,"shop"],[1143,1205,"reading",null]],[[512,552,"reading",null],[945,1018,"bank","reading"],[1070,1122,"shop"],[1143,1205,"reading",null]]],[[[498,538,"archive",null],[931,1004,"reading","archive"],[1175,1203,"shop"]],[[529,569,"archive",null],[746,797,"bank",null],[1216,1244,"shop"]]],[[[512,547,"shop"],[763,814,"reading",null],[1177,1239,"bank",null]],[[503,538,"shop"],[763,814,"reading",null],[979,1052,"archive","bank"]]],[[[561,603,"shop"],[780,831,"archive",null],[965,1038,"bank","reading"]],[[554,596,"shop"],[780,831,"archive",null],[996,1069,"bank","reading"],[1194,1256,"reading",null]]],[[[723,772,"shop"],[922,995,"reading","archive"],[1151,1213,"archive",null]],[[520,560,"archive",null],[729,778,"shop"],[953,1026,"reading","archive"],[1151,1213,"archive",null]]],[[[506,546,"bank",null],[846,871,"shop"],[939,1012,"archive","bank"],[1168,1230,"bank",null]],[[537,577,"bank",null],[754,805,"reading",null],[865,890,"shop"],[1168,1230,"bank",null]]],[[[523,563,"reading",null],[771,822,"archive",null],[1016,1048,"shop"],[1185,1247,"reading",null]],[[554,594,"reading",null],[771,822,"archive",null],[1048,1080,"shop"]]],[[[480,520,"archive",null],[728,779,"bank",null],[913,986,"reading","archive"],[1217,1256,"shop"]],[[728,779,"bank",null],[944,1017,"reading","archive"],[1142,1204,"archive",null],[1262,1301,"shop"]]],[[[486,532,"shop"],[745,796,"reading",null],[930,1003,"archive","bank"],[1159,1221,"bank",null]],[[503,549,"shop"],[961,1034,"archive","bank"],[1159,1221,"bank",null]]],[[[514,554,"reading",null],[603,656,"shop"],[947,1020,"bank","reading"],[1176,1238,"reading",null]],[[545,585,"reading",null],[600,653,"shop"],[762,813,"archive",null],[1176,1238,"reading",null]]],[[[531,571,"archive",null],[697,726,"shop"],[779,830,"bank",null],[1193,1255,"archive",null]],[[562,602,"archive",null],[707,736,"shop"],[779,830,"bank",null],[995,1068,"reading","archive"]]],[[[488,528,"bank",null],[736,787,"reading",null],[820,856,"shop"],[921,994,"archive","bank"]],[[736,787,"reading",null],[843,879,"shop"],[952,1025,"archive","bank"],[1150,1212,"bank",null]]],[[[753,804,"archive",null],[938,1011,"bank","reading"],[1058,1101,"shop"],[1167,1229,"reading",null]],[[536,576,"reading",null],[969,1042,"bank","reading"],[1094,1137,"shop"],[1167,1229,"reading",null]]],[[[522,562,"archive",null],[955,1028,"reading","archive"],[1191,1241,"shop"]],[[553,593,"archive",null],[770,821,"bank",null],[1240,1290,"shop"]]],[[[528,554,"shop"],[727,778,"reading",null],[1141,1203,"bank",null]],[[516,542,"shop"],[727,778,"reading",null],[943,1016,"archive","bank"]]],[[[496,536,"reading",null],[577,610,"shop"],[744,795,"archive",null],[929,1002,"bank","reading"]],[[578,611,"shop"],[744,795,"archive",null],[960,1033,"bank","reading"],[1158,1220,"reading",null]]],[[[671,711,"shop"],[761,812,"bank",null],[946,1019,"reading","archive"],[1175,1237,"archive",null]],[[544,584,"archive",null],[685,725,"shop"],[977,1050,"reading","archive"],[1175,1237,"archive",null]]],[[[530,570,"bank",null],[862,909,"shop"],[963,1036,"archive","bank"],[1192,1254,"bank",null]],[[561,601,"bank",null],[778,829,"reading",null],[889,936,"shop"],[1192,1254,"bank",null]]],[[[487,527,"reading",null],[735,786,"archive",null],[1032,1086,"shop"],[1149,1211,"reading",null]],[[518,558,"reading",null],[735,786,"archive",null],[951,1024,"bank","reading"],[1072,1126,"shop"]]],[[[504,544,"archive",null],[752,803,"bank",null],[937,1010,"reading","archive"],[1233,1263,"shop"]],[[752,803,"bank",null],[968,1041,"reading","archive"],[1212,1242,"shop"]]],[[[502,539,"shop"],[769,820,"reading",null],[954,1027,"archive","bank"],[1183,1245,"bank",null]],[[503,540,"shop"],[552,592,"bank",null],[985,1058,"archive","bank"],[1183,1245,"bank",null]]],[[[478,518,"reading",null],[551,595,"shop"],[911,984,"bank","reading"],[1140,1202,"reading",null]],[[556,600,"shop"],[726,777,"archive",null],[1140,1202,"reading",null]]],[[[495,535,"archive",null],[713,764,"shop"],[1157,1219,"archive",null]],[[526,566,"archive",null],[731,782,"shop"],[959,1032,"reading","archive"]]],[[[512,552,"bank",null],[760,811,"reading",null],[836,863,"shop"],[945,1018,"archive","bank"]],[[760,811,"reading",null],[867,894,"shop"],[976,1049,"archive","bank"],[1174,1236,"bank",null]]],[[[777,828,"archive",null],[962,1035,"bank","reading"],[1074,1108,"shop"],[1191,1253,"reading",null]],[[560,600,"reading",null],[993,1066,"bank","reading"],[1118,1152,"shop"],[1191,1253,"reading",null]]],[[[486,526,"archive",null],[919,992,"reading","archive"],[1207,1248,"shop"]],[[517,557,"archive",null],[734,785,"bank",null],[1190,1231,"shop"]]],[[[476,524,"shop"],[751,802,"reading",null],[1165,1227,"bank",null]],[[503,551,"shop"],[751,802,"reading",null],[967,1040,"archive","bank"]]],[[[520,560,"reading",null],[593,617,"shop"],[768,819,"archive",null],[953,1026,"bank","reading"]],[[602,626,"shop"],[768,819,"archive",null],[984,1057,"bank","reading"],[1182,1244,"reading",null]]],[[[687,718,"shop"],[910,983,"reading","archive"],[1139,1201,"archive",null]],[[508,548,"archive",null],[709,740,"shop"],[941,1014,"reading","archive"],[1139,1201,"archive",null]]],[[[494,534,"bank",null],[878,916,"shop"],[1156,1218,"bank",null]],[[525,565,"bank",null],[742,793,"reading",null],[913,951,"shop"],[1156,1218,"bank",null]]],[[[511,551,"reading",null],[759,810,"archive",null],[1048,1093,"shop"],[1173,1235,"reading",null]],[[542,582,"reading",null],[759,810,"archive",null],[975,1048,"bank","reading"],[1096,1141,"shop"]]],[[[528,568,"archive",null],[776,827,"bank",null],[961,1034,"reading","archive"],[1181,1233,"shop"]],[[776,827,"bank",null],[992,1065,"reading","archive"],[1168,1220,"shop"]]],[[[518,546,"shop"],[733,784,"reading",null],[918,991,"archive","bank"],[1147,1209,"bank",null]],[[518,546,"shop"],[949,1022,"archive","bank"],[1147,1209,"bank",null]]],[[[502,542,"reading",null],[567,602,"shop"],[935,1008,"bank","reading"],[1164,1226,"reading",null]],[[580,615,"shop"],[750,801,"archive",null],[1164,1226,"reading",null]]],[[[519,559,"archive",null],[729,771,"shop"],[1181,1243,"archive",null]],[[550,590,"archive",null],[755,797,"shop"],[983,1056,"reading","archive"]]],[[[476,516,"bank",null],[724,775,"reading",null],[852,901,"shop"]],[[724,775,"reading",null],[891,940,"shop"],[1138,1200,"bank",null]]],[[[741,792,"archive",null],[926,999,"bank","reading"],[1022,1047,"shop"],[1155,1217,"reading",null]],[[524,564,"reading",null],[1000,1025,"shop"],[1155,1217,"reading",null]]],[[[510,550,"archive",null],[943,1016,"reading","archive"],[1223,1255,"shop"]],[[541,581,"archive",null],[758,809,"bank",null],[1214,1246,"shop"]]],[[[492,531,"shop"],[775,826,"reading",null],[1189,1251,"bank",null]],[[503,542,"shop"],[558,598,"bank",null],[775,826,"reading",null],[991,1064,"archive","bank"]]],[[[484,524,"reading",null],[609,655,"shop"],[732,783,"archive",null],[917,990,"bank","reading"]],[[626,672,"shop"],[732,783,"archive",null],[948,1021,"bank","reading"],[1146,1208,"reading",null]]],[[[703,756,"shop"],[934,1007,"reading","archive"],[1163,1225,"archive",null]],[[532,572,"archive",null],[733,786,"shop"],[965,1038,"reading","archive"],[1163,1225,"archive",null]]],[[[518,558,"bank",null],[826,855,"shop"],[951,1024,"archive","bank"],[1180,1242,"bank",null]],[[549,589,"bank",null],[766,817,"reading",null],[869,898,"shop"],[1180,1242,"bank",null]]],[[[475,515,"reading",null],[723,774,"archive",null],[1064,1100,"shop"],[1137,1199,"reading",null]],[[506,546,"reading",null],[723,774,"archive",null],[939,1012,"bank","reading"],[1046,1082,"shop"]]],[[[492,532,"archive",null],[740,791,"bank",null],[925,998,"reading","archive"],[1197,1240,"shop"]],[[740,791,"bank",null],[956,1029,"reading","archive"],[1192,1235,"shop"]]],[[[534,584,"shop"],[757,808,"reading",null],[942,1015,"archive","bank"],[1171,1233,"bank",null]],[[542,592,"shop"],[973,1046,"archive","bank"],[1171,1233,"bank",null]]],[[[526,566,"reading",null],[583,609,"shop"],[959,1032,"bank","reading"],[1188,1250,"reading",null]],[[604,630,"shop"],[774,825,"archive",null],[1188,1250,"reading",null]]],[[[483,523,"archive",null],[677,710,"shop"],[731,782,"bank",null],[1145,1207,"archive",null]],[[514,554,"archive",null],[711,744,"shop"],[947,1020,"reading","archive"]]],[[[500,540,"bank",null],[748,799,"reading",null],[868,908,"shop"],[933,1006,"archive","bank"]],[[748,799,"reading",null],[915,955,"shop"],[1162,1224,"bank",null]]],[[[765,816,"archive",null],[950,1023,"bank","reading"],[1038,1085,"shop"],[1179,1241,"reading",null]],[[548,588,"reading",null],[1024,1071,"shop"],[1179,1241,"reading",null]]],[[[474,514,"archive",null],[907,980,"reading","archive"],[1136,1198,"archive",null],[1239,1293,"shop"]],[[505,545,"archive",null],[722,773,"bank",null],[1136,1198,"archive",null],[1238,1292,"shop"]]],[[[508,538,"shop"],[739,790,"reading",null],[1153,1215,"bank",null]],[[520,550,"shop"],[739,790,"reading",null],[955,1028,"archive","bank"]]],[[[557,594,"shop"],[756,807,"archive",null],[941,1014,"bank","reading"]],[[582,619,"shop"],[756,807,"archive",null],[972,1045,"bank","reading"],[1170,1232,"reading",null]]],[[[719,763,"shop"],[958,1031,"reading","archive"],[1187,1249,"archive",null]],[[556,596,"archive",null],[757,801,"shop"],[989,1062,"reading","archive"],[1187,1249,"archive",null]]],[[[482,522,"bank",null],[842,893,"shop"],[915,988,"archive","bank"],[1144,1206,"bank",null]],[[513,553,"bank",null],[730,781,"reading",null],[819,870,"shop"],[1144,1206,"bank",null]]],[[[499,539,"reading",null],[747,798,"archive",null],[1080,1107,"shop"],[1161,1223,"reading",null]],[[530,570,"reading",null],[747,798,"archive",null],[963,1036,"bank","reading"],[1070,1097,"shop"]]],[[[516,556,"archive",null],[764,815,"bank",null],[949,1022,"reading","archive"],[1213,1247,"shop"]],[[764,815,"bank",null],[980,1053,"reading","archive"],[1216,1250,"shop"]]],[[[482,523,"shop"],[721,772,"reading",null],[906,979,"archive","bank"],[1135,1197,"bank",null]],[[503,544,"shop"],[937,1010,"archive","bank"],[1135,1197,"bank",null]]],[[[490,530,"reading",null],[599,647,"shop"],[923,996,"bank","reading"],[1152,1214,"reading",null]],[[521,561,"reading",null],[628,676,"shop"],[738,789,"archive",null],[1152,1214,"reading",null]]],[[[507,547,"archive",null],[693,717,"shop"],[755,806,"bank",null],[1169,1231,"archive",null]],[[538,578,"archive",null],[735,759,"shop"],[971,1044,"reading","archive"]]],[[[524,564,"bank",null],[772,823,"reading",null],[884,915,"shop"],[957,1030,"archive","bank"]],[[772,823,"reading",null],[865,896,"shop"],[988,1061,"archive","bank"],[1186,1248,"bank",null]]],[[[729,780,"archive",null],[914,987,"bank","reading"],[1054,1092,"shop"],[1143,1205,"reading",null]],[[512,552,"reading",null],[945,1018,"bank","reading"],[1048,1086,"shop"],[1143,1205,"reading",null]]],[[[498,538,"archive",null],[931,1004,"reading","archive"],[1187,1232,"shop"]],[[529,569,"archive",null],[746,797,"bank",null],[1194,1239,"shop"]]],[[[524,576,"shop"],[763,814,"reading",null],[1177,1239,"bank",null]],[[544,596,"shop"],[763,814,"reading",null],[979,1052,"archive","bank"]]],[[[573,601,"shop"],[780,831,"archive",null],[965,1038,"bank","reading"]],[[606,634,"shop"],[780,831,"archive",null],[996,1069,"bank","reading"],[1194,1256,"reading",null]]],[[[667,702,"shop"],[737,788,"bank",null],[922,995,"reading","archive"],[1151,1213,"archive",null]],[[520,560,"archive",null],[713,748,"shop"],[953,1026,"reading","archive"],[1151,1213,"archive",null]]],[[[506,546,"bank",null],[858,900,"shop"],[939,1012,"archive","bank"],[1168,1230,"bank",null]],[[537,577,"bank",null],[754,805,"reading",null],[843,885,"shop"],[1168,1230,"bank",null]]],[[[523,563,"reading",null],[771,822,"archive",null],[1028,1077,"shop"],[1185,1247,"reading",null]],[[554,594,"reading",null],[771,822,"archive",null],[1026,1075,"shop"]]],[[[480,520,"archive",null],[728,779,"bank",null],[913,986,"reading","archive"],[1229,1254,"shop"]],[[728,779,"bank",null],[944,1017,"reading","archive"],[1142,1204,"archive",null],[1240,1265,"shop"]]],[[[498,530,"shop"],[745,796,"reading",null],[930,1003,"archive","bank"],[1159,1221,"bank",null]],[[522,554,"shop"],[961,1034,"archive","bank"],[1159,1221,"bank",null]]],[[[547,586,"shop"],[947,1020,"bank","reading"],[1176,1238,"reading",null]],[[584,623,"shop"],[762,813,"archive",null],[1176,1238,"reading",null]]],[[[531,571,"archive",null],[709,755,"shop"],[779,830,"bank",null],[1193,1255,"archive",null]],[[562,602,"archive",null],[685,731,"shop"],[779,830,"bank",null],[995,1068,"reading","archive"]]],[[[488,528,"bank",null],[736,787,"reading",null],[832,885,"shop"],[921,994,"archive","bank"]],[[736,787,"reading",null],[821,874,"shop"],[952,1025,"archive","bank"],[1150,1212,"bank",null]]],[[[753,804,"archive",null],[938,1011,"bank","reading"],[1070,1099,"shop"],[1167,1229,"reading",null]],[[536,576,"reading",null],[969,1042,"bank","reading"],[1072,1101,"shop"],[1167,1229,"reading",null]]],[[[522,562,"archive",null],[955,1028,"reading","archive"],[1203,1239,"shop"]],[[553,593,"archive",null],[770,821,"bank",null],[1218,1254,"shop"]]],[[[472,515,"shop"],[727,778,"reading",null],[1141,1203,"bank",null]],[[503,546,"shop"],[727,778,"reading",null],[943,1016,"archive","bank"]]],[[[496,536,"reading",null],[589,639,"shop"],[744,795,"archive",null],[929,1002,"bank","reading"]],[[630,680,"shop"],[744,795,"archive",null],[960,1033,"bank","reading"],[1158,1220,"reading",null]]],[[[683,709,"shop"],[761,812,"bank",null],[946,1019,"reading","archive"],[1175,1237,"archive",null]],[[544,584,"archive",null],[663,689,"shop"],[977,1050,"reading","archive"],[1175,1237,"archive",null]]],[[[530,570,"bank",null],[874,907,"shop"],[963,1036,"archive","bank"],[1192,1254,"bank",null]],[[561,601,"bank",null],[778,829,"reading",null],[867,900,"shop"],[1192,1254,"bank",null]]],[[[487,527,"reading",null],[735,786,"archive",null],[1044,1084,"shop"],[1149,1211,"reading",null]],[[518,558,"reading",null],[735,786,"archive",null],[951,1024,"bank","reading"],[1050,1090,"shop"]]],[[[504,544,"archive",null],[752,803,"bank",null],[937,1010,"reading","archive"],[1177,1224,"shop"]],[[752,803,"bank",null],[968,1041,"reading","archive"],[1196,1243,"shop"]]],[[[514,568,"shop"],[769,820,"reading",null],[954,1027,"archive","bank"],[1183,1245,"bank",null]],[[546,600,"shop"],[985,1058,"archive","bank"],[1183,1245,"bank",null]]],[[[478,518,"reading",null],[563,593,"shop"],[911,984,"bank","reading"],[1140,1202,"reading",null]],[[509,549,"reading",null],[608,638,"shop"],[726,777,"archive",null],[1140,1202,"reading",null]]],[[[495,535,"archive",null],[725,762,"shop"],[1157,1219,"archive",null]],[[526,566,"archive",null],[709,746,"shop"],[959,1032,"reading","archive"]]],[[[512,552,"bank",null],[760,811,"reading",null],[848,892,"shop"],[945,1018,"archive","bank"]],[[760,811,"reading",null],[845,889,"shop"],[976,1049,"archive","bank"],[1174,1236,"bank",null]]],[[[777,828,"archive",null],[1018,1069,"shop"],[1191,1253,"reading",null]],[[560,600,"reading",null],[1028,1079,"shop"],[1191,1253,"reading",null]]],[[[486,526,"archive",null],[919,992,"reading","archive"],[1219,1246,"shop"]],[[517,557,"archive",null],[734,785,"bank",null],[1148,1210,"archive",null],[1242,1269,"shop"]]],[[[488,522,"shop"],[751,802,"reading",null],[1165,1227,"bank",null]],[[524,558,"shop"],[751,802,"reading",null],[967,1040,"archive","bank"]]],[[[520,560,"reading",null],[605,646,"shop"],[768,819,"archive",null],[953,1026,"bank","reading"]],[[654,695,"shop"],[768,819,"archive",null],[984,1057,"bank","reading"],[1182,1244,"reading",null]]],[[[699,747,"shop"],[910,983,"reading","archive"],[1139,1201,"archive",null]],[[508,548,"archive",null],[687,735,"shop"],[941,1014,"reading","archive"],[1139,1201,"archive",null]]],[[[494,534,"bank",null],[822,846,"shop"],[927,1000,"archive","bank"],[1156,1218,"bank",null]],[[525,565,"bank",null],[742,793,"reading",null],[823,847,"shop"],[1156,1218,"bank",null]]],[[[511,551,"reading",null],[759,810,"archive",null],[1060,1091,"shop"],[1173,1235,"reading",null]],[[542,582,"reading",null],[759,810,"archive",null],[975,1048,"bank","reading"],[1074,1105,"shop"]]],[[[528,568,"archive",null],[776,827,"bank",null],[961,1034,"reading","archive"],[1193,1231,"shop"]],[[776,827,"bank",null],[992,1065,"reading","archive"],[1220,1258,"shop"]]],[[[530,575,"shop"],[733,784,"reading",null],[918,991,"archive","bank"],[1147,1209,"bank",null]],[[516,556,"bank",null],[570,615,"shop"],[949,1022,"archive","bank"],[1147,1209,"bank",null]]],[[[502,542,"reading",null],[579,631,"shop"],[935,1008,"bank","reading"],[1164,1226,"reading",null]],[[558,610,"shop"],[750,801,"archive",null],[1164,1226,"reading",null]]],[[[519,559,"archive",null],[673,701,"shop"],[767,818,"bank",null],[1181,1243,"archive",null]],[[550,590,"archive",null],[665,693,"shop"],[767,818,"bank",null],[983,1056,"reading","archive"]]],[[[476,516,"bank",null],[724,775,"reading",null],[864,899,"shop"]],[[724,775,"reading",null],[869,904,"shop"],[940,1013,"archive","bank"],[1138,1200,"bank",null]]],[[[741,792,"archive",null],[926,999,"bank","reading"],[1034,1076,"shop"],[1155,1217,"reading",null]],[[524,564,"reading",null],[957,1030,"bank","reading"],[1052,1094,"shop"],[1155,1217,"reading",null]]],[[[510,550,"archive",null],[943,1016,"reading","archive"],[1235,1284,"shop"]],[[541,581,"archive",null],[758,809,"bank",null],[1172,1234,"archive",null],[1266,1315,"shop"]]],[[[504,529,"shop"],[775,826,"reading",null],[1189,1251,"bank",null]],[[548,573,"shop"],[775,826,"reading",null],[991,1064,"archive","bank"]]],[[[484,524,"reading",null],[553,585,"shop"],[732,783,"archive",null],[917,990,"bank","reading"]],[[536,568,"shop"],[732,783,"archive",null],[948,1021,"bank","reading"],[1146,1208,"reading",null]]],[[[715,754,"shop"],[934,1007,"reading","archive"],[1163,1225,"archive",null]],[[532,572,"archive",null],[711,750,"shop"],[965,1038,"reading","archive"],[1163,1225,"archive",null]]],[[[518,558,"bank",null],[838,884,"shop"],[951,1024,"archive","bank"],[1180,1242,"bank",null]],[[549,589,"bank",null],[766,817,"reading",null],[847,893,"shop"],[1180,1242,"bank",null]]],[[[475,515,"reading",null],[723,774,"archive",null],[1076,1129,"shop"]],[[506,546,"reading",null],[723,774,"archive",null],[939,1012,"bank","reading"],[1098,1151,"shop"]]],[[[492,532,"archive",null],[740,791,"bank",null],[925,998,"reading","archive"],[1209,1238,"shop"]],[[740,791,"bank",null],[956,1029,"reading","archive"],[1154,1216,"archive",null],[1244,1273,"shop"]]],[[[478,514,"shop"],[757,808,"reading",null],[942,1015,"archive","bank"],[1171,1233,"bank",null]],[[526,562,"shop"],[973,1046,"archive","bank"],[1171,1233,"bank",null]]],[[[526,566,"reading",null],[595,638,"shop"],[959,1032,"bank","reading"],[1188,1250,"reading",null]],[[582,625,"shop"],[774,825,"archive",null],[1188,1250,"reading",null]]],[[[483,523,"archive",null],[689,739,"shop"],[1145,1207,"archive",null]],[[514,554,"archive",null],[689,739,"shop"],[947,1020,"reading","archive"]]],[[[500,540,"bank",null],[748,799,"reading",null],[880,906,"shop"],[933,1006,"archive","bank"]],[[748,799,"reading",null],[893,919,"shop"],[964,1037,"archive","bank"],[1162,1224,"bank",null]]],[[[765,816,"archive",null],[950,1023,"bank","reading"],[1050,1083,"shop"],[1179,1241,"reading",null]],[[548,588,"reading",null],[981,1054,"bank","reading"],[1076,1109,"shop"],[1179,1241,"reading",null]]],[[[474,514,"archive",null],[907,980,"reading","archive"],[1183,1223,"shop"]],[[505,545,"archive",null],[722,773,"bank",null],[1136,1198,"archive",null],[1222,1262,"shop"]]],[[[520,567,"shop"],[739,790,"reading",null],[1153,1215,"bank",null]],[[503,550,"shop"],[739,790,"reading",null],[955,1028,"archive","bank"]]],[[[508,548,"reading",null],[569,623,"shop"],[756,807,"archive",null],[941,1014,"bank","reading"]],[[560,614,"shop"],[756,807,"archive",null],[972,1045,"bank","reading"],[1170,1232,"reading",null]]],[[[731,761,"shop"],[773,824,"bank",null],[958,1031,"reading","archive"],[1187,1249,"archive",null]],[[556,596,"archive",null],[735,765,"shop"],[989,1062,"reading","archive"],[1187,1249,"archive",null]]],[[[482,522,"bank",null],[854,891,"shop"],[915,988,"archive","bank"],[1144,1206,"bank",null]],[[513,553,"bank",null],[730,781,"reading",null],[871,908,"shop"],[1144,1206,"bank",null]]],[[[499,539,"reading",null],[747,798,"archive",null],[1024,1068,"shop"],[1161,1223,"reading",null]],[[530,570,"reading",null],[747,798,"archive",null],[963,1036,"bank","reading"],[1054,1098,"shop"]]],[[[516,556,"archive",null],[764,815,"bank",null],[949,1022,"reading","archive"],[1225,1276,"shop"]],[[764,815,"bank",null],[980,1053,"reading","archive"],[1178,1240,"archive",null],[1268,1319,"shop"]]],[[[494,521,"shop"],[721,772,"reading",null],[906,979,"archive","bank"],[1135,1197,"bank",null]],[[503,530,"shop"],[937,1010,"archive","bank"],[1135,1197,"bank",null]]],[[[490,530,"reading",null],[611,645,"shop"],[923,996,"bank","reading"],[1152,1214,"reading",null]],[[521,561,"reading",null],[606,640,"shop"],[738,789,"archive",null],[1152,1214,"reading",null]]],[[[507,547,"archive",null],[705,746,"shop"],[1169,1231,"archive",null]],[[538,578,"archive",null],[713,754,"shop"],[971,1044,"reading","archive"]]],[[[524,564,"bank",null],[828,876,"shop"],[957,1030,"archive","bank"]],[[772,823,"reading",null],[849,897,"shop"],[988,1061,"archive","bank"],[1186,1248,"bank",null]]],[[[729,780,"archive",null],[914,987,"bank","reading"],[1066,1090,"shop"],[1143,1205,"reading",null]],[[512,552,"reading",null],[945,1018,"bank","reading"],[1100,1124,"shop"],[1143,1205,"reading",null]]],[[[498,538,"archive",null],[931,1004,"reading","archive"],[1199,1230,"shop"]],[[529,569,"archive",null],[746,797,"bank",null],[1160,1222,"archive",null],[1246,1277,"shop"]]],[[[536,574,"shop"],[763,814,"reading",null],[1177,1239,"bank",null]],[[522,560,"shop"],[763,814,"reading",null],[979,1052,"archive","bank"]]],[[[532,572,"reading",null],[585,630,"shop"],[780,831,"archive",null],[965,1038,"bank","reading"]],[[584,629,"shop"],[780,831,"archive",null],[996,1069,"bank","reading"],[1194,1256,"reading",null]]],[[[679,731,"shop"],[922,995,"reading","archive"],[1151,1213,"archive",null]],[[520,560,"archive",null],[691,743,"shop"],[953,1026,"reading","archive"],[1151,1213,"archive",null]]],[[[506,546,"bank",null],[870,898,"shop"],[939,1012,"archive","bank"],[1168,1230,"bank",null]],[[537,577,"bank",null],[754,805,"reading",null],[895,923,"shop"],[1168,1230,"bank",null]]],[[[523,563,"reading",null],[771,822,"archive",null],[1040,1075,"shop"],[1185,1247,"reading",null]],[[554,594,"reading",null],[771,822,"archive",null],[987,1060,"bank","reading"],[1078,1113,"shop"]]],[[[480,520,"archive",null],[728,779,"bank",null],[913,986,"reading","archive"],[1241,1283,"shop"]],[[728,779,"bank",null],[944,1017,"reading","archive"],[1142,1204,"archive",null],[1218,1260,"shop"]]],[[[510,559,"shop"],[745,796,"reading",null],[930,1003,"archive","bank"],[1159,1221,"bank",null]],[[503,552,"shop"],[961,1034,"archive","bank"],[1159,1221,"bank",null]]],[[[559,584,"shop"],[947,1020,"bank","reading"],[1176,1238,"reading",null]],[[562,587,"shop"],[762,813,"archive",null],[1176,1238,"reading",null]]],[[[531,571,"archive",null],[721,753,"shop"],[779,830,"bank",null],[1193,1255,"archive",null]],[[562,602,"archive",null],[737,769,"shop"],[995,1068,"reading","archive"]]],[[[488,528,"bank",null],[736,787,"reading",null],[844,883,"shop"],[921,994,"archive","bank"]],[[736,787,"reading",null],[873,912,"shop"],[952,1025,"archive","bank"],[1150,1212,"bank",null]]],[[[753,804,"archive",null],[1014,1060,"shop"],[1167,1229,"reading",null]],[[536,576,"reading",null],[969,1042,"bank","reading"],[1056,1102,"shop"],[1167,1229,"reading",null]]],[[[522,562,"archive",null],[955,1028,"reading","archive"],[1215,1268,"shop"]],[[553,593,"archive",null],[770,821,"bank",null],[1196,1249,"shop"]]],[[[484,513,"shop"],[727,778,"reading",null],[1141,1203,"bank",null]],[[503,532,"shop"],[727,778,"reading",null],[943,1016,"archive","bank"]]],[[[496,536,"reading",null],[601,637,"shop"],[744,795,"archive",null],[929,1002,"bank","reading"]],[[608,644,"shop"],[744,795,"archive",null],[960,1033,"bank","reading"],[1158,1220,"reading",null]]],[[[516,667,"archive"],[687,716,"shop"],[811,1002,"archive"],[1120,1212,"reading"]],[[577,623,"shop"],[637,765,"archive"],[875,1015,"reading"],[1060,1120,"bank"]]],[[[490,701,"shop"],[730,774,"reading"],[831,991,"shop"],[1055,1120,"bank"]],[[550,664,"shop"],[727,822,"reading"],[879,980,"archive"],[1080,1140,"shop"]]],[[[515,700,"bank"],[723,756,"shop"],[818,1004,"bank"],[1090,1170,"reading"]],[[566,641,"shop"],[728,841,"reading"],[930,1020,"bank"],[1130,1200,"archive"]]],[[[496,687,"shop"],[730,801,"reading"],[840,1020,"shop"],[1140,1235,"archive"]],[[558,685,"shop"],[727,828,"archive"],[900,1003,"shop"],[1110,1205,"reading"]]]].map(([weekday,weekend])=>({weekday,weekend}));
const hashText=text=>{let h=2166136261;for(const c of text){h=Math.imul(h^c.charCodeAt(0),16777619);}return h>>>0;};
const seed=(day,i,j=0)=>hashText([day,i,j].join(':'));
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
/*END*/
 const places={reading:'阅读室',archive:'文学档案馆',bank:'原耽银行',shop:'喜乐便利店'};
 const methods={simple:'简单随机抽样',district:'按居住区分层'};
 const periods={day:['全天',0,1440],morning:['上午',0,720],afternoon:['下午',720,1080],evening:['晚间',1080,1440]};
 const sizes=[15,30,60,90],protocol='rr1',all=Array.from({length:150},(_,i)=>i+1);
 const send=(d,n=200)=>json(d,n,{'cache-control':'private, no-store',vary:'Cookie'}),fail=(n,error)=>send({ok:false,error},n);
 const valid=x=>typeof x==='string'&&/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(x);
 function schedule(day,p){
   const [,lo,hi]=periods[p.period];
   return all.map(uid=>routine(uid-1,day).reduce((bits,r)=>r.start<hi&&r.end>lo?bits|(r.place===p.target?1:r.place===p.compare?2:0):bits,0)).join('');
 }
 // Mulberry32. Rejection sampling avoids mapping bias; Fisher-Yates without replacement.
 function run(p,frame){
   if(p.protocol!==protocol)throw Error();
   let x=p.seed;
   function draw(n){
     const top=4294967296-4294967296%n;let q;
     do{
       let t=x=x+0x6D2B79F5|0;
       t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);q=(t^t>>>14)>>>0;
     }while(q>=top);
     return q%n;
   }
   function take(a,n){
     a=a.slice();
     for(let i=0;i<n;i++){const j=i+draw(a.length-i);[a[i],a[j]]=[a[j],a[i]]}
     return a.slice(0,n);
   }
   const ids=(p.method==='simple'?take(all,p.n):
     [...take(all.filter(k=>k%3!==0),p.n*2/3),...take(all.filter(k=>k%3===0),p.n/3)]).sort((a,b)=>a-b);
   function tally(list){
     const bins=[0,0,0,0];
     for(const i of list)bins[+frame[i-1]]++;
     return {n:list.length,target:bins[1]+bins[3],compare:bins[2]+bins[3],both:bins[3],neither:bins[0],arena:list.filter(i=>i%3===0).length};
   }
   return {ids,sample:tally(ids),population:tally(all)};
 }
 const digest=(day,plan,frame,original)=>sha256(JSON.stringify([day,plan,frame,original]));
 async function parse(req){
   const r=req.body?.getReader();if(!r)return null;
   const bytes=new Uint8Array(512);let count=0;
   try{
     for(;;){
       const {value,done}=await r.read();if(done)break;
       if(value.length+count>bytes.length){r.cancel().catch(()=>{});return null}
       bytes.set(value,count);count+=value.length;
     }
     const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,count)));
     if(!b||!valid(b.requestId))return null;
     const {action,method,n,target,compare,period,seed,paper}=b;
     const requestId=b.requestId.toLowerCase(),keys=Object.keys(b).length;
     const offered=(dict,k)=>typeof k==='string'&&Object.hasOwn(dict,k);
     if(action==='run'&&keys===8&&offered(places,target)&&offered(places,compare)&&target!==compare&&offered(periods,period)&&offered(methods,method)&&sizes.includes(n)&&Number.isInteger(seed)&&seed>=1&&seed<=999999)
       return {action,requestId,plan:{protocol,version,target,compare,period,method,n,seed}};
     if(keys===3&&['publish','verify'].includes(action)&&valid(paper))return {action,requestId,paper:paper.toLowerCase()};
   }catch{return null}finally{r.releaseLock()}
   return null;
 }
 function show(r){
   return {paper:r.paper,day:r.day,plan:JSON.parse(r.plan),original:JSON.parse(r.original),frame:r.frame,
     checksum:r.checksum,published:r.published!==null,verified:r.replayed!==null,matched:r.matched===null?null:!!r.matched,
     rerun:r.rerun?JSON.parse(r.rerun):null};
 }
 async function get(db,actor){
   const now=await readWorldClock(db);
   const catalog={ok:true,authenticated:!!actor,version,protocol,places,periods,methods,sizes,worldMs:now.worldMs,rate:now.rate};
   if(!actor)return send(catalog);
   const start=now.dayIndex*86400000-28800000;
   const [mine,posted,checks,used,nqueue,checked]=await db.batch([
     db.prepare('SELECT * FROM xile_research_papers WHERE investigator=? ORDER BY created DESC,rowid DESC LIMIT 12').bind(actor),
     db.prepare('SELECT * FROM xile_research_papers WHERE published IS NOT NULL AND replayed IS NULL AND investigator<>? ORDER BY published,paper LIMIT 6').bind(actor),
     db.prepare('SELECT * FROM xile_research_papers WHERE verifier=? ORDER BY replayed DESC LIMIT 8').bind(actor),
     db.prepare('SELECT count(*) AS n FROM xile_research_papers WHERE investigator=? AND created>=?').bind(actor,start),
     db.prepare('SELECT count(*) AS n FROM xile_research_papers WHERE investigator=? AND published IS NOT NULL AND replayed IS NULL').bind(actor),
     db.prepare('SELECT count(*) AS n FROM xile_research_papers WHERE verifier=? AND replayed>=?').bind(actor,start)
   ]);
   return send({...catalog,mine:mine.results.map(show),checks:checks.results.map(show),queue:posted.results.map(show),
     remaining:Math.max(0,8-used.results[0].n),waiting:nqueue.results[0].n,checkLeft:Math.max(0,8-checked.results[0].n)});
 }
 const free=`NOT EXISTS(SELECT 1 FROM xile_research_papers WHERE startkey=?2 OR publishkey=?2 OR replaykey=?2)
    AND c.world_ms>=?3 AND c.day_index=c.floor_day_index`;
 async function write(db,actor,b){
   const key=await sha256('rr1:'+actor+':'+b.requestId);
   const now=await worldNowMs(db),d=Math.floor((now+28800000)/86400000);
   const base=[actor,key,now],op=b.action;
   let statement;
   if(op==='run'){
      const frame=schedule(d,b.plan),plan=JSON.stringify(b.plan),original=JSON.stringify(run(b.plan,frame));
      const sum=await digest(d,plan,frame,original);
      statement=db.prepare(`INSERT INTO xile_research_papers(investigator,startkey,created,day,paper,plan,frame,original,checksum)
        SELECT ?1,?2,c.world_ms,c.day_index,?4,?5,?6,?7,?8 FROM xile_world_now c
        WHERE ${free} AND c.day_index=?9 AND (SELECT count(*) FROM xile_research_papers
          WHERE investigator=?1 AND created>=c.day_index*86400000-28800000)<8 RETURNING paper`)
        .bind(...base,crypto.randomUUID(),plan,frame,original,sum,d);
   }else if(op==='publish'){
      statement=db.prepare(`UPDATE xile_research_papers AS p SET published=c.world_ms,publishkey=?2 FROM xile_world_now c
        WHERE ${free} AND p.investigator=?1 AND p.paper=?4 AND p.published IS NULL AND c.world_ms>=p.created
        AND (SELECT count(*) FROM xile_research_papers WHERE investigator=?1 AND published IS NOT NULL AND replayed IS NULL)<2 RETURNING paper`).bind(...base,b.paper);
   }else{
      const r=await db.prepare('SELECT * FROM xile_research_papers WHERE paper=? AND investigator<>? AND published IS NOT NULL AND (replayed IS NULL OR replaykey=?)').bind(b.paper,actor,key).first();
      if(!r)return fail(409,'没有可复现的记录，或已有其他人接手。');
      const rerun=JSON.stringify(run(JSON.parse(r.plan),r.frame));
      const match=rerun===r.original&&await digest(r.day,r.plan,r.frame,rerun)===r.checksum;
      statement=db.prepare(`UPDATE xile_research_papers AS p SET replayed=c.world_ms,replaykey=?2,verifier=?1,rerun=?5,matched=?6 FROM xile_world_now c
        WHERE ${free} AND p.investigator<>?1 AND p.paper=?4 AND p.published IS NOT NULL AND p.replayed IS NULL AND c.world_ms>=p.published
        AND p.plan=?7 AND p.frame=?8 AND p.original=?9 AND p.checksum=?10 AND p.day=?11
        AND (SELECT count(*) FROM xile_research_papers WHERE verifier=?1 AND replayed>=c.day_index*86400000-28800000)<8 RETURNING paper`)
        .bind(...base,b.paper,rerun,match?1:0,r.plan,r.frame,r.original,r.checksum,r.day);
   }
   const changed=await statement.first();
   if(changed)return send({ok:true,paper:changed.paper,replayed:false},201);
   const old=await db.prepare(`SELECT paper,plan,'run' AS op FROM xile_research_papers WHERE investigator=?1 AND startkey=?2
       UNION ALL SELECT paper,NULL,'publish' FROM xile_research_papers WHERE investigator=?1 AND publishkey=?2
       UNION ALL SELECT paper,NULL,'verify' FROM xile_research_papers WHERE verifier=?1 AND replaykey=?2`).bind(actor,key).first();
   if(old&&old.op===op&&(op==='run'?old.plan===JSON.stringify(b.plan):old.paper===b.paper))return send({ok:true,replayed:true,paper:old.paper});
   return fail(409,'记录状态、当日余量或操作编号有变化，请刷新后再试。');
 }
 return async(req,env)=>{
  try{
   if(!['GET','POST'].includes(req.method))return fail(405,'请求方式不支持。');
   if(new URL(req.url).search)return fail(400,'请勿附带参数。');
   const post=req.method==='POST';
   if(post&&!sameOrigin(req))return fail(403,'请从本站提交。');
   const db=env.XILE_WORLD_DB,{user,error}=await currentUser(req,env);
   if(error||!db)throw Error();
   const me=user?await sha256('rr1:'+user.id):null;
   if(!post)return await get(db,me);
   if(!me)return fail(401,'请先登录。');
   if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail(415,'请使用 JSON。');
   const b=await parse(req);
   return b?await write(db,me,b):fail(400,'请核对两处不同场所、抽样方案、数量和数字种子。');
  }catch{return fail(503,'研究台暂时没连上，请稍后再试。')}
 };
})();
async function worldResearchRoom(request,env){return xileResearch47(request,env)}

// M47 personal planner. Account-bound, no cross-module writes, no prompt input.
// A verification means a historical occurrence, not a valid ticket or attendance.
async function worldDayPlanner(request,env){
 const catalog=[
  ['study','通过一节生活课','/school','核对答题通过记录，不含报名。'],
  ['stock','超市理货上架','/store-shift','核对一笔上架记录，领货不算完成。'],
  ['borrow','去阅览室借书','/library-room','核对一次借阅记录，还书后仍可核对。'],
  ['transit','预留交通座位','/transit','只记录曾成功预留，不代表乘车或车票仍有效。'],
  ['join','报名街坊活动','/community-calendar','核对报名记录，不代表出席或仍在名单中。']
 ].map(([id,title,href,tip])=>({id,title,href,tip}));
 const known=new Set(catalog.map(c=>c.id));
 const reply=(obj,status=200)=>Response.json({ok:status<400,...obj},{status,headers:{
   'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'
 }});
 const fail=(status,error)=>reply({error},status);
 const invalid=()=>fail(400,'日程内容无效，请核对所选事项。');
 const conflict=()=>fail(409,'日程已更新，请按最新版本操作。');
 const digest=(...p)=>sha256(JSON.stringify(p));
 const latest="SELECT rev,mode,started,event_ms,remaining,processed FROM xile_day_planner WHERE actor=?1 ORDER BY rev DESC LIMIT 1";
 const receipt="SELECT rev,digest FROM xile_day_planner WHERE actor=?1 AND nonce=?2";
 const dto=r=>r?{rev:r.rev,mode:r.mode,started:r.started,last:r.event_ms,remaining:JSON.parse(r.remaining),processed:JSON.parse(r.processed)}:null;
 const accepted=(r,token,replayed)=>r.digest!==token?fail(409,'同一个操作编号不能用于不同事项。'):reply({rev:r.rev,replayed},replayed?200:201);
 async function parse(){
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json'||Number(request.headers.get('content-length'))>1024||!request.body)return null;
  const reader=request.body.getReader(),buf=new Uint8Array(1024);
  try{
    let size=0;
    for(;;){
      const {value,done}=await reader.read();if(done)break;
      if(size+value.length>buf.length){reader.cancel().catch(()=>{});return null}
      buf.set(value,size);size+=value.length
    }
    const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,size)));
    if(!b||Array.isArray(b)||typeof b.action!=='string'||typeof b.actorRef!=='string'||!Number.isSafeInteger(b.rev)||b.rev<0||
      typeof b.requestId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(b.requestId))return null;
    const keys=Object.keys(b).sort().join(',');
    if(['create','reorder'].includes(b.action)&&keys==='action,actorRef,requestId,rev,steps'&&Array.isArray(b.steps)&&b.steps.length>=1&&b.steps.length<=catalog.length
       &&b.steps.every(k=>known.has(k))&&new Set(b.steps).size===b.steps.length)return b;
    if(['pause','resume','verify','skip'].includes(b.action)&&keys==='action,actorRef,requestId,rev')return b;
    return null
  }catch{return null}finally{reader.releaseLock()}
 }
 // All five sources are historical events. Only the new plan can use a receipt
 // strictly later than its creation. A plan cannot contain the same goal twice.
 async function evidence(db,uid,step,after){
   const sources={
    study:['study:account:v1',`SELECT world_ms AS t FROM xile_study_events WHERE actor_key=? AND course_id='street-101' AND step>0 AND passed=1 AND world_ms>? ORDER BY step LIMIT 1`],
    stock:['stock-actor-v1',`SELECT world_ms AS t FROM xile_stock_moves WHERE actor=?1 AND world_day>=CAST((?2+28800000)/86400000 AS INTEGER) AND op='shelve' AND world_ms>?2 LIMIT 1`],
    borrow:['library:v1',`SELECT world_ms AS t FROM xile_library_receipts WHERE member=? AND world_ms>? AND action='borrow' ORDER BY server_ms DESC LIMIT 1`],
    transit:[null,`SELECT created_ms AS t FROM xile_transit_ticket WHERE owner=? AND created_ms>? ORDER BY created_ms DESC LIMIT 1`],
    join:['gather-actor-v1',`SELECT world_ms AS t FROM xile_gather_receipts WHERE actor=? AND world_ms>? AND op='join' ORDER BY server_ms DESC LIMIT 1`]
   };
   const [ns,q]=sources[step];
   return db.prepare(q).bind(ns?await digest(ns,uid):uid,after).first('t')
 }
 try{
  const db=env.XILE_WORLD_DB,url=new URL(request.url),write=request.method==='POST';
  if(!write&&request.method!=='GET')return fail(405,'不支持此操作。');
  if(write&&request.headers.get('origin')!==url.origin)return fail(403,'请从本站操作。');
  if(url.search)return invalid();
  const {user,error}=await currentUser(request,env);
  if(error||!db)throw Error('Unavailable');
  const actor=user?.id?await digest('day-planner-v1',user.id):null;
  const actorRef=actor?await digest('day-planner-view',actor):null;
  if(!write){
    let plan=null,history=[];
    if(actor){
      const [now,past]=await db.batch([
       db.prepare(latest).bind(actor),
       db.prepare("SELECT rev,mode,started,event_ms,remaining,processed FROM xile_day_planner WHERE actor=? AND mode='closed' ORDER BY rev DESC LIMIT 4").bind(actor)
      ]);
      plan=dto(now.results[0]);history=past.results.filter(r=>r.rev!==plan?.rev).slice(0,3).map(dto);
    }
    const {worldMs,rate}=await readWorldClock(db);
    return reply({authenticated:!!actor,actorRef,worldMs,rate,catalog,plan,history});
  }
  if(!actor)return fail(401,'请先登录。');
  const b=await parse();if(!b)return invalid();
  if(b.actorRef!==actorRef)return conflict();
  const {action,requestId,rev,steps}=b;
  const token=await digest('day-operation',actor,action,rev,steps||null);
  const [old,head]=await db.batch([db.prepare(receipt).bind(actor,requestId),db.prepare(latest).bind(actor)]);
  if(old.results.length)return accepted(old.results[0],token,true);
  const plan=dto(head.results[0]);
  if((plan?.rev||0)!==rev)return conflict();
  let {remaining,processed,started,mode}=plan||{mode:'closed'};
  let stamp=null;
  if(action==='create'){
    if(mode!=='closed')return fail(409,'先处理完当前日程。');
    remaining=steps;processed=[];started=null;mode='active'
  }else if(mode==='closed')return conflict();
  else if(action==='reorder'){
    if(remaining.length!==steps.length||!steps.every(k=>remaining.includes(k))||remaining.join()===steps.join())return invalid();
    remaining=steps
  }else if(action==='resume'){
    if(mode!=='paused')return conflict();
    mode='active'
  }else if(mode==='paused')return fail(409,'请先继续日程。');
  else if(action==='pause')mode='paused';
  else{
    const step=remaining.shift();
    if(action==='verify'){
      stamp=await evidence(db,user.id,step,started);
      if(!Number.isSafeInteger(stamp)||stamp<=started)return fail(422,'尚未找到日程开始后的对应记录。可前往办理，或略过这一步。');
    }
    processed.push({step,status:stamp===null?'skipped':'verified',worldMs:stamp});
    if(!remaining.length)mode='closed'
  }
  // Compare-and-swap revision, body receipt, daily limit and server timestamp
  // in one SQL statement, even across a date boundary or concurrent devices.
  const [effect,check,current]=await db.batch([
    db.prepare(`INSERT INTO xile_day_planner(actor,rev,nonce,digest,op,mode,started,event_ms,remaining,processed)
      SELECT ?1,?2+1,?3,?4,?5,?6,coalesce(?7,w.world_ms),w.world_ms,?8,?9 FROM xile_world_now w
      WHERE coalesce((SELECT max(rev) FROM xile_day_planner WHERE actor=?1),0)=?2 AND w.world_ms>=?10
        AND (SELECT count(*) FROM xile_day_planner WHERE actor=?1 AND event_ms>=w.day_index*86400000-28800000)<48
      ON CONFLICT DO NOTHING RETURNING rev`).bind(actor,rev,requestId,token,action,mode,started,JSON.stringify(remaining),JSON.stringify(processed),stamp??0),
    db.prepare(receipt).bind(actor,requestId),db.prepare(latest).bind(actor)
  ]);
  if(check.results.length)return accepted(check.results[0],token,!effect.results.length);
  if((current.results[0]?.rev||0)!==rev)return conflict();
  return fail(429,'每个游戏日最多调整 48 次。进度会保留到明天。')
 }catch{return fail(503,'暂时无法确认日程，稍后再试。')}
}

// 12 shared lives. Keep v1 and the v1 diary schedule pinned for deterministic replay.
// Compile after xileDiary47. No personal diary details are returned to other players.
const xileNpcLife47=(()=>{
 const crew=/*ROSTER*/[
{"uid":"NPC-001","n":1,"name":"岚见","role":"专门收集旧车票和盖歪了的邮戳","social":18,"curiosity":95,"diligence":25,"generosity":96},
{"uid":"NPC-002","n":2,"name":"麦穗气泡","role":"把零食口味记成一页街区地图","social":59,"curiosity":75,"diligence":49,"generosity":28},
{"uid":"NPC-003","n":3,"name":"遥川","role":"一边散步一边记录城市路口","social":14,"curiosity":5,"diligence":43,"generosity":22},
{"uid":"NPC-004","n":4,"name":"纸月","role":"习惯在故事中间夹一张空白书签","social":6,"curiosity":46,"diligence":78,"generosity":49},
{"uid":"NPC-005","n":5,"name":"苏棠","role":"用小信封分配愿望清单的预算","social":77,"curiosity":3,"diligence":72,"generosity":20},
{"uid":"NPC-006","n":6,"name":"北窗","role":"喜欢建筑平面图、模型和夜宵","social":66,"curiosity":90,"diligence":53,"generosity":33},
{"uid":"NPC-007","n":7,"name":"朝雾拾签","role":"在地图上标小吃摊","social":39,"curiosity":45,"diligence":96,"generosity":66},
{"uid":"NPC-008","n":8,"name":"朝雾听潮","role":"爱写没有寄出的明信片","social":79,"curiosity":100,"diligence":93,"generosity":7},
{"uid":"NPC-147","n":147,"name":"林葭","role":"档案志愿者","social":46,"curiosity":79,"diligence":44,"generosity":80},
{"uid":"NPC-148","n":148,"name":"周栗","role":"值班店长","social":92,"curiosity":65,"diligence":55,"generosity":65},
{"uid":"NPC-149","n":149,"name":"方澄","role":"原耽银行柜员","social":5,"curiosity":36,"diligence":84,"generosity":6},
{"uid":"NPC-150","n":150,"name":"乔粒","role":"集市理货员","social":20,"curiosity":28,"diligence":95,"generosity":63}
]/*ENDROSTER*/;
 const index=new Map(crew.map((p,i)=>[p.uid,i]));
 const DAY=86400000,OFF=28800000,Q=900000,day=t=>Math.floor((t+OFF)/DAY),mid=d=>d*DAY-OFF;
 const locations=['shop','bank','reading','archive'],duty={147:'archive',148:'shop',149:'bank',150:'shop'};
 const cap=n=>Math.min(100,Math.max(0,n));
 const aux=[
{"uid":"NPC-009","n":9,"name":"朝雾沏茶","role":"喜欢给饮料做口味手账","social":96,"curiosity":10,"diligence":12,"generosity":47},
{"uid":"NPC-010","n":10,"name":"朝雾折页","role":"从小说里拆地理线索","social":27,"curiosity":63,"diligence":76,"generosity":76},
{"uid":"NPC-011","n":11,"name":"朝雾数灯","role":"喜欢折腾货架和小模型","social":28,"curiosity":91,"diligence":44,"generosity":0},
{"uid":"NPC-012","n":12,"name":"朝雾捡句","role":"在阅读室收集配色灵感","social":78,"curiosity":79,"diligence":20,"generosity":90},
{"uid":"NPC-013","n":13,"name":"桥湾拾签","role":"在地图上标小吃摊","social":46,"curiosity":91,"diligence":29,"generosity":99},
{"uid":"NPC-014","n":14,"name":"桥湾听潮","role":"爱写没有寄出的明信片","social":39,"curiosity":52,"diligence":5,"generosity":81},
{"uid":"NPC-015","n":15,"name":"桥湾沏茶","role":"喜欢给饮料做口味手账","social":57,"curiosity":17,"diligence":83,"generosity":97},
{"uid":"NPC-016","n":16,"name":"桥湾折页","role":"从小说里拆地理线索","social":72,"curiosity":87,"diligence":97,"generosity":19},
{"uid":"NPC-017","n":17,"name":"桥湾数灯","role":"喜欢折腾货架和小模型","social":34,"curiosity":48,"diligence":5,"generosity":71},
{"uid":"NPC-018","n":18,"name":"桥湾捡句","role":"在阅读室收集配色灵感","social":35,"curiosity":36,"diligence":44,"generosity":84},
{"uid":"NPC-019","n":19,"name":"栀野拾签","role":"在地图上标小吃摊","social":89,"curiosity":22,"diligence":7,"generosity":87},
{"uid":"NPC-020","n":20,"name":"栀野听潮","role":"爱写没有寄出的明信片","social":98,"curiosity":21,"diligence":93,"generosity":84}
];
 function makeCohort(crew,second){
 // Asynchronous cooperation: draft at one of two reading sites, independent check on a
 // later visit, rework or publish only on the original editor's next eligible visit.
 // Slots are local to this 12-person team. They are never interpreted as L1 indices.
 function desk(state,events,d,minute,i,place){
  const actor=crew[i],s=state[i],book=place==='archive'||place==='reading';
  if(!book||s.energy<27)return false;
  const at=mid(d)+minute*60000, before=s.energy;
  const publish=(job,kind,why,effort)=>{
   s.energy-=effort;s.social=cap(s.social+6);
   events.push([minute,i,-1,locations.indexOf(place),kind,why,before,s.energy,job.topic,null,
      job.id,job.editor,job.reviewer??-1,job.last]);
   job.last=at;
   return true;
  };
  // Personal responses precede taking another person's work, not rest or emergencies.
  const own=s.desk;
  if(own&&own.place===place&&own.last<at&&own.status!=='waiting'){
   if(own.status==='revise'){
    own.status='waiting';own.revision++;s.skills++;
    return publish(own,'correction','annotate',13);
   }
   s.skills+=2;s.editions=(s.editions||0)+1;
   s.lastEdition={id:own.id,place,topic:own.topic,at,reviewer:crew[own.reviewer].uid};
   delete s.desk;
   return publish(own,'shelf','released',9);
  }
  // A reader and editor can use the same desk hours apart. An earlier, unresolved slip
  // takes priority. No self-review; skill and confidence affect the review verdict.
  const job=state.map(t=>t.desk).filter(x=>x&&x.place===place&&x.status==='waiting'&&x.editor!==i&&x.last<at)
   .sort((a,b)=>a.last-b.last||a.editor-b.editor)[0];
  if(job&&actor.generosity+actor.diligence+Math.min(s.skills,18)>=75){
   const editor=state[job.editor];
   const pass=job.revision>0||job.quality>=60+Math.floor(actor.diligence/6);
   job.reviewer=i;job.status=pass?'approved':'revise';
   s.reviews=(s.reviews||0)+1;s.skills++;
   // These are contact-by-correspondence counters, not a claim of being co-present.
   s.correspondence=(s.correspondence||0)+1;editor.correspondence=(editor.correspondence||0)+1;
   return publish(job,pass?'proof':'query',pass?'checked':'uncertain',11);
  }
  if(!own&&actor.curiosity>=45&&s.energy>=35&&s.lastEdition?.at!==at&&
    (!s.lastEdition||at-s.lastEdition.at>DAY/2)){
   const id='D'+d+'-'+minute+'-'+actor.n;
   const topic=place==='archive'?'旧地图地名索引':'读书角章节索引';
   const quality=Math.floor((actor.diligence+actor.curiosity+s.energy)/3)+Math.min(12,s.skills);
   const draft={id,editor:i,topic,place,quality,last:null,status:'waiting',revision:0};
   s.desk=draft;
   return publish(draft,'draft','filed',16);
  }
  return false;
 }
 const fresh=()=>crew.map(()=>({energy:78,skills:0,social:55,shifts:0,plans:0,peer:{},idea:null}));
 // A short visit still has a decision. Long visits have another choice every half hour.
 function visits(i,d){return xileDiary47.slots(crew[i].n-1,d)}
 function rounds(d){
  const ticks=new Map();
  for(let i=0;i<crew.length;i++)for(const s of visits(i,d)){
   for(let at=Math.ceil(s.starts/Q)*Q;at<s.ends;at+=2*Q){
    if(!ticks.has(at))ticks.set(at,new Map());
    ticks.get(at).set(i,s.place);
   }
  }
  return [...ticks].sort(([a],[b])=>a-b);
 }
 // v40 single-step utility, adapted to real arrival windows and shared, bilateral decisions.
 // The strongest eligible social initiative needs a willing co-present partner.
 function decide(p,s,place,minute,advice){
  const book=place==='reading'||place==='archive',atWork=duty[p.n]===place;
  const idea=s.idea?.place===place?s.idea.choice:-1;
  const pressure=minute>=1170?20:0;
  const scores=[
   ['rest',s.energy<21?300:Math.max(4,96-s.energy+pressure)],
   ['study',p.curiosity+(book?18:-14)+Math.max(0,8-s.skills)+(idea===0?24:0)],
   ['shift',p.diligence+(atWork?50:book?-24:8)+(idea===0?15:0)],
   ['exchange',p.social+s.social-49+(book?10:0)+(idea===1?36:0)]
  ];
  if(advice)scores.push(['trial',500+p.generosity]);
  scores.sort((a,b)=>b[1]-a[1]);
  return scores;
 }
 function replay(prior,d,opened,stop,advice){
  const state=prior?JSON.parse(JSON.stringify(prior)):fresh(),events=[];
  const byTime=new Map(advice.map(a=>[a.due+':'+a.npc,a]));
  if(day(opened)<d)for(const s of state){
   s.energy=cap(s.energy+65);s.social=cap(s.social+12);
  }
  let last=mid(d);
  for(const [at,active] of rounds(d)){
   if(at<opened)continue;
   if(at>stop)break;
   const minute=(at-mid(d))/60000;
   const idle=Math.min(4,Math.floor((at-last)/Q));last=at;
   for(let i=0;i<state.length;i++)if(!active.has(i)){
    state[i].energy=cap(state[i].energy+idle*2);
    state[i].social=cap(state[i].social+idle);
   }
   const moves=new Map();
   for(const [i,place] of active){
    const a=byTime.get(at+':'+crew[i].uid);
    if(a&&a.activity!==place)throw Error('appointment changed');
    const scores=decide(crew[i],state[i],place,minute,a);
    moves.set(i,{place,scores,a,best:scores.find(r=>r[0]!=='exchange')[0],talk:scores.find(r=>r[0]==='exchange')[1]});
   }
   const done=new Set();
   for(const [i,m] of [...moves].sort((a,b)=>b[1].talk-a[1].talk||a[0]-b[0])){
    if(done.has(i))continue;
    const s=state[i],place=m.place;
    if(second&&desk(state,events,d,minute,i,place)){done.add(i);continue;}
    const peers=[...moves].filter(([j,n])=>j!==i&&!done.has(j)&&n.place===place&&n.best!=='trial'&&n.best!=='rest'&&
      n.talk+Math.floor(crew[j].generosity/2)+Math.min(20,state[j].peer[i]||0)>=n.scores[0][1]-22);
    peers.sort(([a],[b])=>(s.peer[b]||0)-(s.peer[a]||0)||a-b);
    const exchange=m.scores[0][0]==='exchange'&&peers.length>0;
    const j=exchange?peers[0][0]:-1,kind=exchange?'exchange':m.best;
    const before=s.energy;
    let why=kind==='rest'?(s.energy<21?'tired':'late'):kind==='study'?'learn':kind==='shift'?
     (duty[crew[i].n]===place?'duty':'task'):kind==='exchange'?((s.peer[j]||0)>0?'friend':'meet'):'advice';
    if(!exchange&&m.scores[0][0]==='exchange')why='replan';
    if(kind==='rest')s.energy=cap(s.energy+38);
    if(kind==='study'){s.skills++;s.energy-=14;}
    if(kind==='shift'){s.shifts++;s.energy-=19;}
    if(exchange){
     const other=state[j];
     s.peer[j]=(s.peer[j]||0)+1;other.peer[i]=(other.peer[i]||0)+1;
     for(const t of [s,other]){t.social=cap(t.social-43);t.energy-=9;t.skills++;}
     done.add(j);
    }
    if(kind==='trial'){
     s.plans++;
     s.idea={place,choice:m.a.alternative,topic:m.a.topic,at};
     if(s.idea.choice===0)s.skills+=2;else s.social=cap(s.social+40);
     s.energy=cap(s.energy-5);
    }
    if(!exchange)s.social=cap(s.social+9);
    done.add(i);
    // Shared memory once, with both witness indices. Private event source stays in the advice table.
    events.push([minute,i,j,locations.indexOf(place),kind,why,before,s.energy,m.a?.topic||null,m.a?.alternative??null]);
   }
  }
  return {state,events};
 }
 return {replay,decide,visits};
 }
 const {replay,decide,visits}=makeCohort(crew,false);
 function nextAttempt(i,place,now){
  for(let d=day(now);d<=day(now)+14;d++)for(const s of visits(i,d)){
   if(place!==s.place)continue;
   for(let t=Math.ceil(s.starts/Q)*Q;t<s.ends;t+=2*Q)if(t>now+2*60000)return t;
  }
  return null;
 }
 const send=(x,status=200)=>json(x,status,{'cache-control':'private, no-store',vary:'Cookie'});
 const fail=(status,error)=>send({ok:false,error},status);
 const period='SELECT day,state,events FROM xile_nlife_days ORDER BY day DESC LIMIT 1';
 const adviceSQL='SELECT due,npc,activity,topic,alternative FROM xile_nlife_advice WHERE due>=? AND due<? ORDER BY due,npc';
 // Only closed days materialize. Immutable future-only cues mean two readers produce identical days.
 async function sync(db,now){
  const [,origin,last]=await db.batch([
   db.prepare('INSERT INTO xile_nlife_origin SELECT 1,world_ms FROM xile_world_now WHERE 1 ON CONFLICT DO NOTHING'),
   db.prepare('SELECT opened FROM xile_nlife_origin WHERE singleton=1'),db.prepare(period)
  ]);
  const opened=origin.results[0].opened,tail=last.results[0],from=tail?tail.day+1:day(opened);
  const until=Math.min(day(now),from+7);
  if(from>=until)return send({ok:true,written:0,remaining:0});
  const cues=(await db.prepare(adviceSQL).bind(mid(from),mid(until)).all()).results;
  const writes=[];let state=tail?JSON.parse(tail.state):null;
  for(let d=from;d<until;d++){
   const round=replay(state,d,opened,mid(d+1)-1,cues);state=round.state;
   writes.push(db.prepare(`INSERT INTO xile_nlife_days(day,state,events,committed)
    SELECT ?1,?2,?3,world_ms FROM xile_world_now WHERE day_index>?1 AND
    (?1=(SELECT (opened+28800000)/86400000 FROM xile_nlife_origin WHERE singleton=1) OR EXISTS(SELECT 1 FROM xile_nlife_days WHERE day=?1-1))
    ON CONFLICT DO NOTHING`).bind(d,JSON.stringify(state),JSON.stringify(round.events)));
  }
  const results=await db.batch(writes);
  return send({ok:true,written:results.reduce((n,r)=>n+r.meta.changes,0),remaining:day(now)-until});
 }
 const ownHelp=`SELECT d.receipt,d.starts,d.topic,d.choice,d.place,d.world_ms,a.due FROM xile_diary_events d
  LEFT JOIN xile_nlife_advice a ON a.actor=d.actor AND a.receipt=d.receipt
  WHERE d.actor=? AND d.npc_uid=? AND d.verb='help'`;
 async function view(db,now,i,actor,viewer){
  const today=day(now),id=crew[i].uid;
  const q=[db.prepare('SELECT opened FROM xile_nlife_origin WHERE singleton=1'),db.prepare(period),
   db.prepare(adviceSQL).bind(mid(today),mid(today+1))];
  if(actor)q.push(db.prepare(ownHelp+' ORDER BY d.world_ms DESC LIMIT 1').bind(actor,id));
  const [origin,previous,cues,own]=await db.batch(q);
  const opened=origin.results[0]?.opened??null,tail=previous.results[0];
  const backlog=opened==null?0:Math.max(0,today-(tail?tail.day+1:day(opened)));
  if(tail&&tail.day>=today)return fail(409,'刚刚跨日，请刷新。');
  const prior=tail?JSON.parse(tail.state):null;
  const live=opened!=null&&!backlog?replay(prior,today,opened,now,cues.results):null;
  const state=live?.state||prior;
  const rows=[];
  function append(d,events){
   for(let n=events.length-1;n>=0;n--){
    const [minute,a,b,location,action,why,before,after,topic,choice]=events[n];
    rows.push({id:'L1-'+d+'-'+n,at:mid(d)+minute*60000,who:crew[a].uid,peer:crew[b]?.uid||null,place:locations[location],action,why,before,after,topic});
   }
  }
  if(live)append(today,live.events);
  if(tail)append(tail.day,JSON.parse(tail.events));
  const people=crew.map((p,n)=>{
   const slot=visits(n,today).find(x=>x.ends>now)||visits(n,today+1)[0];
   return {uid:p.uid,name:p.name,place:slot.place,starts:slot.starts,ends:slot.ends};
  });
  const card={...crew[i],state:state?.[i]||null};
  if(card.state)card.state.peer=Object.entries(card.state.peer).map(([idx,times])=>({uid:crew[idx].uid,times})).sort((a,b)=>b.times-a.times);
  const mine=own?.results[0];
  if(mine){
   delete mine.receipt;
   mine.applied=!!mine.due&&!!card.state?.idea&&card.state.idea.at>=mine.due;
  }
  if(card.state?.idea)delete card.state.idea.choice;
  return send({ok:true,authenticated:!!actor,viewer,opened,worldMs:now,backlog,people,card,mine:mine||null,
   recent:rows.filter(x=>x.who===id||x.peer===id).slice(0,12),pairs:rows.filter(x=>x.peer).slice(0,5)});
 }
 async function suggest(db,actor,body,now){
  const {uid,starts}=body,i=index.get(uid);
  const src=await db.prepare(ownHelp+' AND d.starts=?').bind(actor,uid,starts).first();
  if(!src)return fail(409,'这次到访没有你的当面帮助记录。');
  if(src.due)return send({ok:true,due:src.due,replayed:true});
  const due=nextAttempt(i,src.place,now);if(!due)return fail(409,'近期没有这个地点的可用时段。');
  const result=await db.prepare(`INSERT INTO xile_nlife_advice(actor,receipt,npc,proposed,due,activity,topic,alternative)
   SELECT d.actor,d.receipt,d.npc_uid,c.world_ms,?3,d.place,d.topic,d.choice FROM xile_diary_events d CROSS JOIN xile_world_now c
   WHERE d.actor=?1 AND d.receipt=?2 AND d.verb='help' AND d.world_ms<=c.world_ms AND ?3>c.world_ms
   AND EXISTS (SELECT 1 FROM xile_nlife_origin WHERE singleton=1 AND opened<=c.world_ms)
   AND NOT EXISTS (SELECT 1 FROM xile_nlife_days WHERE day>=(?3+28800000)/86400000)
   ON CONFLICT DO NOTHING RETURNING due`).bind(actor,src.receipt,due).first();
  if(result)return send({ok:true,due,replayed:false},201);
  const old=await db.prepare('SELECT due FROM xile_nlife_advice WHERE actor=? AND receipt=?').bind(actor,src.receipt).first();
  return old?send({ok:true,due:old.due,replayed:true}):fail(409,'每个游戏日可托付一次。若该时段已有人托付，请稍后再试。');
 }
 const auxIndex=new Map(aux.map((p,i)=>[p.uid,i]));
 const extra=makeCohort(aux,true);
 const xtail='SELECT day,state,events FROM xile_nlife2_days ORDER BY day DESC LIMIT 1';
 const xopen='SELECT opened FROM xile_nlife2_origin WHERE singleton=1';
 async function syncBoth(db,now){
  // Run the unmodified L1 settlement, then an independent INSERT-only L2 batch.
  const result=await sync(db,now);
  if(!result.ok)return result;
  const [,origin,last]=await db.batch([
   db.prepare('INSERT INTO xile_nlife2_origin SELECT 1,world_ms FROM xile_world_now WHERE 1 ON CONFLICT DO NOTHING'),
   db.prepare(xopen),db.prepare(xtail)
  ]);
  const opened=origin.results[0].opened,tail=last.results[0],from=tail?tail.day+1:day(opened);
  const until=Math.min(day(now),from+7),writes=[];
  let state=tail?JSON.parse(tail.state):null;
  for(let d=from;d<until;d++){
   const round=extra.replay(state,d,opened,mid(d+1)-1,[]);state=round.state;
   writes.push(db.prepare(`INSERT INTO xile_nlife2_days(day,state,events,committed)
    SELECT ?1,?2,?3,world_ms FROM xile_world_now WHERE day_index>?1 AND
    (?1=(SELECT (opened+28800000)/86400000 FROM xile_nlife2_origin WHERE singleton=1) OR EXISTS(SELECT 1 FROM xile_nlife2_days WHERE day=?1-1))
    ON CONFLICT DO NOTHING`).bind(d,JSON.stringify(state),JSON.stringify(round.events)));
  }
  const rows=writes.length?await db.batch(writes):[];
  return send({...await result.json(),deskWritten:rows.reduce((sum,r)=>sum+r.meta.changes,0),deskRemaining:Math.max(0,day(now)-until)});
 }
 async function combined(db,now,uid,actor,viewer){
  const old=index.get(uid),i=auxIndex.get(uid),today=day(now);
  if(old==null&&i==null)return fail(400,'该街坊尚未加入轮班。');
  const [origin,previous]=await db.batch([db.prepare(xopen),db.prepare(xtail)]);
  const opened=origin.results[0]?.opened??null,tail=previous.results[0];
  if(tail&&tail.day>=today)return fail(409,'刚刚跨日，请刷新。');
  const backlog=opened==null?0:Math.max(0,today-(tail?tail.day+1:day(opened)));
  const prior=tail?JSON.parse(tail.state):null;
  const live=opened!=null&&!backlog?extra.replay(prior,today,opened,now,[]):null;
  const group=(list)=>list.map(p=>{
   const next=d=>xileDiary47.slots(p.n-1,d),slot=next(today).find(x=>x.ends>now)||next(today+1)[0];
   return {uid:p.uid,name:p.name,place:slot.place,starts:slot.starts,ends:slot.ends};
  });
  const rows=[];
  function append(dayNum,events){
   for(let n=events.length-1;n>=0;n--){
    const [minute,a,b,pl,action,why,before,after,topic,,slip,editor,reviewer,sourceAt]=events[n];
    const x={id:'L2-'+dayNum+'-'+n,at:mid(dayNum)+minute*60000,who:aux[a].uid,peer:aux[b]?.uid||null,place:locations[pl],action,why,before,after,topic};
    if(slip)Object.assign(x,{slip,editor:aux[editor].uid,reviewer:aux[reviewer]?.uid||null,sourceAt});
    rows.push(x);
   }
  }
  if(live)append(today,live.events);
  if(tail)append(tail.day,JSON.parse(tail.events));
  const desk={opened,backlog,log:rows.filter(x=>x.slip).slice(0,10)};
  if(old!=null){
   const r=await view(db,now,old,actor,viewer);
   if(!r.ok)return r;
   const base=await r.json();
   return send({...base,people:base.people.concat(group(aux)),desk});
  }
  const state=live?.state||prior,card={...aux[i],state:state?.[i]||null};
  if(card.state){
   card.state.peer=Object.entries(card.state.peer).map(([idx,times])=>({uid:aux[idx].uid,times})).sort((a,b)=>b.times-a.times);
   const job=card.state.desk;
   if(job)card.state.desk={id:job.id,topic:job.topic,place:job.place,last:job.last,status:job.status,reviewer:aux[job.reviewer]?.uid||null};
  }
  return send({ok:true,authenticated:!!actor,viewer,opened,worldMs:now,backlog,people:group(crew.concat(aux)),card,mine:null,
   recent:rows.filter(x=>x.who===uid||x.peer===uid||x.editor===uid||x.reviewer===uid).slice(0,12),
   pairs:rows.filter(x=>x.peer).slice(0,5),desk,editor:true});
 }
 // L3 is opt-in (?scope=street). L1 and L2 keep their original indices, clocks, schemas and replay.
 const entries=[["栀野沏茶","喜欢给饮料做口味手账",94,3,32,86],["栀野折页","从小说里拆地理线索",23,57,83,92],["栀野数灯","喜欢折腾货架和小模型",41,63,50,85],["栀野捡句","在阅读室收集配色灵感",83,69,90,59],["枝白拾签","在地图上标小吃摊",12,90,45,81],["枝白听潮","爱写没有寄出的明信片",43,74,61,39],["枝白沏茶","喜欢给饮料做口味手账",98,90,98,78],["枝白折页","从小说里拆地理线索",38,69,56,100],["枝白数灯","喜欢折腾货架和小模型",21,59,8,11],["枝白捡句","在阅读室收集配色灵感",60,78,61,19],["浅湾拾签","在地图上标小吃摊",74,17,63,56],["浅湾听潮","爱写没有寄出的明信片",73,65,29,29],["浅湾沏茶","喜欢给饮料做口味手账",58,45,40,30],["浅湾折页","从小说里拆地理线索",97,21,63,10],["浅湾数灯","喜欢折腾货架和小模型",71,25,16,17],["浅湾捡句","在阅读室收集配色灵感",59,69,31,6],["松汀拾签","在地图上标小吃摊",21,43,50,100],["松汀听潮","爱写没有寄出的明信片",30,91,51,83],["松汀沏茶","喜欢给饮料做口味手账",23,43,61,63],["松汀折页","从小说里拆地理线索",43,56,66,14],["松汀数灯","喜欢折腾货架和小模型",62,39,38,27],["松汀捡句","在阅读室收集配色灵感",60,1,38,2],["方屿拾签","在地图上标小吃摊",41,24,46,89],["方屿听潮","爱写没有寄出的明信片",73,46,66,59],["方屿沏茶","喜欢给饮料做口味手账",46,33,79,16],["方屿折页","从小说里拆地理线索",100,39,78,23],["方屿数灯","喜欢折腾货架和小模型",20,13,17,82],["方屿捡句","在阅读室收集配色灵感",74,29,55,81],["鹭枝拾签","在地图上标小吃摊",1,14,29,96],["鹭枝听潮","爱写没有寄出的明信片",68,67,26,88],["鹭枝沏茶","喜欢给饮料做口味手账",99,34,36,40],["鹭枝折页","从小说里拆地理线索",42,72,75,67],["鹭枝数灯","喜欢折腾货架和小模型",72,97,88,81],["鹭枝捡句","在阅读室收集配色灵感",44,9,86,89],["云缝拾签","在地图上标小吃摊",12,26,37,53],["云缝听潮","爱写没有寄出的明信片",77,67,72,73],["云缝沏茶","喜欢给饮料做口味手账",93,10,35,57],["云缝折页","从小说里拆地理线索",90,91,28,57],["云缝数灯","喜欢折腾货架和小模型",65,84,64,45],["云缝捡句","在阅读室收集配色灵感",40,91,2,78],["江雁拾签","在地图上标小吃摊",36,42,22,35],["江雁听潮","爱写没有寄出的明信片",51,87,48,45],["江雁沏茶","喜欢给饮料做口味手账",60,30,51,47],["江雁折页","从小说里拆地理线索",31,26,92,17],["江雁数灯","喜欢折腾货架和小模型",68,79,65,9],["江雁捡句","在阅读室收集配色灵感",80,74,69,23],["青檐拾签","在地图上标小吃摊",92,46,69,100],["青檐听潮","爱写没有寄出的明信片",88,79,19,32],["青檐沏茶","喜欢给饮料做口味手账",40,59,32,36],["青檐折页","从小说里拆地理线索",49,85,78,19],["青檐数灯","喜欢折腾货架和小模型",70,11,22,47],["青檐捡句","在阅读室收集配色灵感",18,17,17,29],["柳晴拾签","在地图上标小吃摊",22,37,62,55],["柳晴听潮","爱写没有寄出的明信片",68,78,2,42],["柳晴沏茶","喜欢给饮料做口味手账",12,92,71,30],["柳晴折页","从小说里拆地理线索",57,21,56,49],["柳晴数灯","喜欢折腾货架和小模型",35,20,94,3],["柳晴捡句","在阅读室收集配色灵感",93,64,3,51],["野杉拾签","在地图上标小吃摊",25,97,41,21],["野杉听潮","爱写没有寄出的明信片",61,89,49,2],["野杉沏茶","喜欢给饮料做口味手账",90,22,42,96],["野杉折页","从小说里拆地理线索",81,90,97,97],["野杉数灯","喜欢折腾货架和小模型",51,23,29,11],["野杉捡句","在阅读室收集配色灵感",28,70,23,90],["澄溪拾签","在地图上标小吃摊",56,54,5,48],["澄溪听潮","爱写没有寄出的明信片",68,68,36,91],["澄溪沏茶","喜欢给饮料做口味手账",6,29,26,97],["澄溪折页","从小说里拆地理线索",26,54,17,20],["澄溪数灯","喜欢折腾货架和小模型",3,86,12,72],["澄溪捡句","在阅读室收集配色灵感",63,60,72,91],["湖灯拾签","在地图上标小吃摊",94,53,73,21],["湖灯听潮","爱写没有寄出的明信片",46,40,99,81],["湖灯沏茶","喜欢给饮料做口味手账",27,84,7,39],["湖灯折页","从小说里拆地理线索",66,62,69,42],["湖灯数灯","喜欢折腾货架和小模型",37,46,40,49],["湖灯捡句","在阅读室收集配色灵感",100,29,27,73],["槐影拾签","在地图上标小吃摊",45,98,82,54],["槐影听潮","爱写没有寄出的明信片",28,27,100,49],["槐影沏茶","喜欢给饮料做口味手账",14,8,46,62],["槐影折页","从小说里拆地理线索",89,0,91,35],["槐影数灯","喜欢折腾货架和小模型",17,62,88,48],["槐影捡句","在阅读室收集配色灵感",63,2,45,38],["觅舟拾签","在地图上标小吃摊",60,42,8,28],["觅舟听潮","爱写没有寄出的明信片",61,94,80,43],["觅舟沏茶","喜欢给饮料做口味手账",69,92,30,45],["觅舟折页","从小说里拆地理线索",70,4,25,17],["觅舟数灯","喜欢折腾货架和小模型",43,87,63,62],["觅舟捡句","在阅读室收集配色灵感",80,89,65,82],["余澈拾签","在地图上标小吃摊",55,29,94,67],["余澈听潮","爱写没有寄出的明信片",68,47,72,74],["余澈沏茶","喜欢给饮料做口味手账",47,97,7,42],["余澈折页","从小说里拆地理线索",78,73,14,10],["余澈数灯","喜欢折腾货架和小模型",91,5,3,40],["余澈捡句","在阅读室收集配色灵感",78,7,89,20],["秋舟拾签","在地图上标小吃摊",95,6,8,43],["秋舟听潮","爱写没有寄出的明信片",97,50,36,39],["秋舟沏茶","喜欢给饮料做口味手账",48,36,30,94],["秋舟折页","从小说里拆地理线索",18,91,86,79],["秋舟数灯","喜欢折腾货架和小模型",25,97,15,39],["秋舟捡句","在阅读室收集配色灵感",81,86,31,57],["星埠拾签","在地图上标小吃摊",15,74,10,51],["星埠听潮","爱写没有寄出的明信片",30,34,66,25],["星埠沏茶","喜欢给饮料做口味手账",56,59,74,85],["星埠折页","从小说里拆地理线索",44,86,28,59],["星埠数灯","喜欢折腾货架和小模型",54,50,65,74],["星埠捡句","在阅读室收集配色灵感",3,62,74,77],["风帘拾签","在地图上标小吃摊",6,39,63,89],["风帘听潮","爱写没有寄出的明信片",1,77,11,17],["风帘沏茶","喜欢给饮料做口味手账",12,58,32,28],["风帘折页","从小说里拆地理线索",98,15,71,95],["风帘数灯","喜欢折腾货架和小模型",8,98,96,92],["风帘捡句","在阅读室收集配色灵感",87,52,25,96],["池霁拾签","在地图上标小吃摊",50,72,88,92],["池霁听潮","爱写没有寄出的明信片",45,34,35,27],["池霁沏茶","喜欢给饮料做口味手账",45,22,8,25],["池霁折页","从小说里拆地理线索",35,1,9,93],["池霁数灯","喜欢折腾货架和小模型",73,61,75,93],["池霁捡句","在阅读室收集配色灵感",95,13,38,1],["榆墨拾签","在地图上标小吃摊",39,52,38,64],["榆墨听潮","爱写没有寄出的明信片",53,83,55,85],["榆墨沏茶","喜欢给饮料做口味手账",94,98,78,35],["榆墨折页","从小说里拆地理线索",95,4,8,41],["榆墨数灯","喜欢折腾货架和小模型",19,24,94,67],["榆墨捡句","在阅读室收集配色灵感",14,5,62,92],["石岑拾签","在地图上标小吃摊",75,70,36,94],["石岑听潮","爱写没有寄出的明信片",88,38,95,98]];
 const residents=entries.map(([name,role,social,curiosity,diligence,generosity],k)=>{
  const n=k+21;
  return {n,uid:'NPC-'+String(n).padStart(3,'0'),name,role,social,curiosity,diligence,generosity};
 });
 const display=crew.concat(aux,residents).map(({uid,name})=>({uid,name})).sort((a,b)=>a.uid<b.uid?-1:1);
 const pick=uid=>typeof uid==='string'&&/^NPC-[0-9]{3}$/.test(uid)&&uid>='NPC-021'&&uid<='NPC-146'?Number(uid.slice(4))-21:-1;
 const pack=state=>state.map(s=>[s.energy,s.skills,s.social,s.shifts,s.peer]);
 const unpack=s=>JSON.parse(s).map(([energy,skills,social,shifts,peer])=>({energy,skills,social,shifts,peer,idea:null,plans:0}));
 const shape=k=>{
  const circle=Math.floor(k/18),block=residents.slice(circle*18,circle*18+18);
  return {circle,block,run:makeCohort(block,false)};
 };
 const span=3,limit=4;
 const openedSQL='SELECT opened FROM xile_nlife3_origin WHERE singleton=1';
 const lastSQL='SELECT thru,packed FROM xile_nlife3_checkpoint WHERE circle=? ORDER BY thru DESC LIMIT 1';
 const startSQL='INSERT INTO xile_nlife3_origin SELECT 1,world_ms FROM xile_world_now WHERE 1 ON CONFLICT DO NOTHING';
 // Keep yesterday out of the stored prefix. Replay it for both sides of the same encounter.
 function range(now,opened,last){
  const from=last?last.thru+1:day(opened),past=day(now)-from;
  if(past<0||now<opened)throw Error('clock behind checkpoint');
  return {from,batches:Math.max(0,Math.floor((past-1)/span))};
 }
 async function checkpoint(db,now,k){
  const {circle,run}=shape(k);
  const [origin,tail]=await db.batch([db.prepare(openedSQL),db.prepare(lastSQL).bind(circle)]);
  const opened=origin.results[0]?.opened,last=tail.results[0];
  if(opened==null)return fail(409,'请先开班。');
  const {from,batches}=range(now,opened,last);
  const count=Math.min(limit,batches),writes=[];
  let state=last?unpack(last.packed):null;
  for(let batch=0;batch<count;batch++){
   const through=from+(batch+1)*span-1;
   for(let d=through-span+1;d<=through;d++)state=run.replay(state,d,opened,mid(d+1)-1,[]).state;
   writes.push(db.prepare(`INSERT INTO xile_nlife3_checkpoint(circle,thru,packed,committed)
    SELECT ?1,?2,?3,c.world_ms FROM xile_world_now c CROSS JOIN xile_nlife3_origin o
    WHERE o.singleton=1 AND o.opened=?4 AND c.day_index>?2+1 AND
     (?2=(o.opened+28800000)/86400000+2 OR EXISTS(
       SELECT 1 FROM xile_nlife3_checkpoint WHERE circle=?1 AND thru=?2-3))
    ON CONFLICT DO NOTHING`).bind(circle,through,JSON.stringify(pack(state)),opened));
  }
  const rs=count?await db.batch(writes):[];
  return send({ok:true,written:rs.reduce((n,r)=>n+r.meta.changes,0),remaining:(batches-count)*span});
 }
 async function street(db,now,uid,actor,viewer){
  const k=pick(uid);
  if(k<0){
   const base=await combined(db,now,uid,actor,viewer);
   if(!base.ok)return base;
   const info=await base.json(),known=new Map(info.people.map(p=>[p.uid,p]));
   return send({...info,people:display.map(a=>known.get(a.uid)||a),streetOpened:await db.prepare(openedSQL).first('opened')});
  }
  const {circle,block,run}=shape(k),i=k%18,today=day(now);
  const [origin,tail]=await db.batch([db.prepare(openedSQL),db.prepare(lastSQL).bind(circle)]);
  const opened=origin.results[0]?.opened??null,last=tail.results[0];
  const {from,batches}=opened==null?{from:today,batches:0}:range(now,opened,last);
  const events=[];let state=null;
  if(opened!=null&&!batches){
   state=last?unpack(last.packed):null;
   for(let d=from;d<=today;d++){
    const part=run.replay(state,d,opened,Math.min(mid(d+1)-1,now),[]);
    state=part.state;if(d<today-1)continue;
    for(const [n,[minute,a,b,pl,action,why,before,after]] of part.events.entries()){
     if(b<0&&a!==i)continue;
     events.push({id:'L3-'+circle+'-'+d+'-'+n,at:mid(d)+minute*60000,who:block[a].uid,peer:block[b]?.uid||null,
       place:locations[pl],action,why,before,after});
    }
   }
  }
  events.reverse();
  const people=display.slice();
  for(let j=0;j<block.length;j++){
   const p=block[j],slot=run.visits(j,today).find(x=>x.ends>now)||run.visits(j,today+1)[0];
   people[p.n-1]={uid:p.uid,name:p.name,place:slot.place,starts:slot.starts,ends:slot.ends};
  }
  const card={...block[i],state:state?.[i]||null};
  if(card.state){
   const {peer,energy,skills,shifts}=card.state;
   card.state={energy,skills,shifts,peer:Object.entries(peer).map(([id,times])=>({uid:block[id].uid,times})).sort((a,b)=>b.times-a.times)};
  }
  return send({ok:true,ordinary:true,circle:circle+1,authenticated:!!actor,viewer,opened,streetOpened:opened,worldMs:now,backlog:batches*span,
   people,card,mine:null,recent:events.filter(x=>x.who===uid||x.peer===uid).slice(0,12),pairs:events.filter(x=>x.peer).slice(0,5)});
 }
 async function handle(request,env){
  const post=request.method==='POST',db=env.XILE_WORLD_DB;
  if(!post&&request.method!=='GET')return fail(405,'请求方法不支持。');
  if(post&&!sameOrigin(request))return fail(403,'请在本站操作。');
  if(!db)return fail(503,'日程暂不可用。');
  try{
   const {user,error}=await currentUser(request,env);if(error)throw Error();
   const actor=user?await sha256(JSON.stringify(['diary-v1','actor',user.id])):null;
   const viewer=actor?await sha256('npc-life-v1:'+actor):null,now=await worldNowMs(db);
   const wide=new URL(request.url).searchParams.get('scope')==='street';
   if(!post){
    const uid=new URL(request.url).searchParams.get('uid')??crew[0].uid;
    if(wide)return await street(db,now,uid,actor,viewer);
    return await combined(db,now,uid,actor,viewer);
   }
   if(!actor)return fail(401,'请先登录。');
   if(request.headers.get('content-type')?.split(';')[0].trim()!=='application/json'||!request.body)return fail(400,'请核对操作。');
   const reader=request.body.getReader(),bytes=new Uint8Array(384);let n=0;
   try{
    for(;;){const {value,done}=await reader.read();if(done)break;if(n+value.length>384){await reader.cancel();return fail(413,'请求过长。');}bytes.set(value,n);n+=value.length;}
   }finally{reader.releaseLock();}
   let body;try{body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,n)));}catch{return fail(400,'请核对操作。');}
   if(!body||typeof body!=='object'||Array.isArray(body))return fail(400,'请核对操作。');
   if(body.viewer!==viewer)return fail(409,'登录账户已变化，请刷新。');
   if(wide&&body.action==='beginStreet'&&Object.keys(body).length===2){
    const r=await db.prepare(startSQL).run();
    return send({ok:true,written:r.meta.changes});
   }
   if(wide&&body.action==='syncCircle'&&Object.keys(body).length===3&&pick(body.uid)>=0)return await checkpoint(db,now,pick(body.uid));
   if(body.action==='sync'&&Object.keys(body).length===2)return await syncBoth(db,now);
   if(body.action==='suggest'&&Object.keys(body).length===4&&index.has(body.uid)&&Number.isSafeInteger(body.starts))return await suggest(db,actor,body,now);
   return fail(400,'请核对操作。');
  }catch{return fail(503,'暂时无法取得街坊日程，请重试。');}
 }
 return {handle,replay,decide,crew};
})();
function worldNpcLife(request,env){return xileNpcLife47.handle(request,env)}

// M47 conversations v1. NPC schedule from xileDiary47; private memory limited
// to structured conversation codes and exact, same-account confirmed help.
const xileConversations47=(()=>{
 const catalog=[
  [1,'岚见','旧票收藏爱好者','我认不全旧站名，可一看邮戳盖歪的方向，就想多留它一阵。','我会把一段旅程的票排开，看看哪一站取了两个名字。','我偏爱旧游记。作者一笔带过的小站，常常最值得停一会儿。','有个老站名拿不准，想找人对一对地图。'],
  [2,'麦穗气泡','零食手账爱好者','我在画零食地图！柑橘汽水得是一座橘子形的小岛。','咸味饼干是一片礁石，咬下去咔嚓一声，正好配海浪。','我喜欢看小说里吃饭的段落，连没吃过的点心也能先画下来。','你愿意帮我把两种容易认错的包装分开吗？'],
  [3,'遥川','街道漫游爱好者','我散步不记步数，记拐角。尤其是那种拐过去忽然有座桥的。','我给走错过的路也留了位置。下雨时，路面的倒影很好认。','读到书里的路口，我总忍不住拿笔描一遍。','我想把两张老地图对齐，从哪儿开始好呢？'],
  [4,'纸月','书签收藏爱好者','书签我只写一半，剩下那半留给读完时的自己。','要是看到结尾变了主意，我会把书签翻个面。','我喜欢读到一半忽然想出门的书。街上走两步，下一页才有意思。','想给读书会留点安静的时间，你觉得呢？'],
  [5,'苏棠','心愿手账爱好者','我的愿望清单有点挤。还惦记着的小东西，过一周再画一颗星。','一只小信封只写一个愿望。要是舍不得打开，说明还不急。','读到喜欢的句子，我会想把它写在一张卡片背后。','我得把手账里的花销分分类，想听听你怎么记。'],
  [6,'北窗','建筑模型爱好者','我做小屋模型时爱留一扇半开的门。有人住的样子，比规规矩矩的好看。','有时候我做半天的东西，竟然是一碗夜宵的杯盖。','我一看见书里写侧门，就想知道门后是哪条街。','平面图上画的玄关，我还得对一下改建年份。'],
  [7,'朝雾拾签','小吃地图爱好者','我喜欢给小吃摊画地标。位置记不住，记住香味也行。','我把小地图折进兜里，摊子一搬家，箭头就跟着转。','我先翻街巷那一章，看看写没写早市。','店门口的招牌要是换过，靠旧地图就不够了。'],
  [8,'朝雾听潮','书信爱好者','我写信不一定寄。光是想象拆信的声音，就能写好几页。','我喜欢有空白的信纸，能把那天的云也画进去。','我喜欢读书信集。两封信隔了几天，会让我想很久。','有张旧信封看不清日期，想给它留个可靠的索引。'],
  [147,'林葭','档案志愿者','我喜欢把手写资料和旧地图对上。地名改过，铅笔印还在。','索引卡上要是没日期，我就单留一栏，等找到证据再补。','旧地图册最好连封底一起读，说不定印着修订年份。','我在文学档案馆轮值。找老地名时，先看是哪一版地图。'],
  [148,'周栗','值班店长','我有个小爱好，收集街边小店的纸袋。手绘店名我最喜欢。','有的店换了招牌，纸袋上的小字倒还没换。','值班间隙我会挑篇短故事，几分钟刚好读完一页。','交班时我最在意缺货那栏。客人没同意，可别随手换成别的。'],
  [149,'方澄','原耽银行柜员','老账本我喜欢按四季的颜色排。春天那一册要浅绿。','唯独买书签这件事，我老是忘了照自己的计划来。','我喜欢看旧信封和手账里的小故事。','我在原耽银行轮班。聊天归聊天，办业务还是得去柜台。'],
  [150,'乔粒','集市理货员','我喜欢把零食包装按颜色排好。回家还会接着排小夹子。','颜色相近的摆一块儿好看，真要找东西，就得看标签了。','我喜欢看老照片集，先找小卖部，再看当年门口挂的什么牌子。','理货时先看品名和规格。数第二遍，我会从末尾往回数。']
 ].map(([index,name,role,interest,detail,reading,task])=>({index,uid:'NPC-'+String(index).padStart(3,'0'),name,role,interest,detail,reading,task}));
 const bookNotes=[
  '有些车站的名字改了三次。翻到旧票背面，反而比查新地图快。',
  '我试着把故事里的点心铺都画在同一条街上。开头和结尾两家，刚好面对面。',
  '我还会沿着人物走过的方向再画一遍。有些路，倒过来走就陌生了。',
  '我读书有个怪习惯，隔几天再看同一句，才决定要不要把它抄下来。',
  '能写在小卡片上的话最好别太满。留个角落，写上是哪一天读到的。',
  '有的房子正门写了整整一页，偏偏侧门只提了一句。你不好奇它通向哪儿吗？',
  '我喜欢作者写吆喝声。摊子换了好几拨，声音未必会变。',
  '我会把写信和寄信的日期放在一起看，猜一猜对方为什么等了这么久。',
  '修订前后的地图叠着看，能发现一条忽然没了名字的小路。',
  '要是带去读书会，我会选结尾留白的那篇，让每个人都能接一句。',
  '手账上涂掉的一行也有意思。记下来的事，大概没当时想得那么重要了。',
  '照片里要是有玻璃柜，我就放大看看倒影。没准还能看见对面的店。'
 ];
 const find=uid=>catalog.find(n=>n.uid===uid);
 const names={shop:'喜乐便利店',bank:'原耽银行',archive:'文学档案馆',reading:'阅读室'};
 const topics={interest:'爱好',schedule:'行程',task:'手头的事',reading:'读书'};
 const hash=(...x)=>sha256(JSON.stringify(x));
 const send=(data,n=200,h={})=>json(data,n,{'cache-control':'private, no-store',vary:'Cookie',...h});
 const fail=(n,error,seconds)=>send({ok:false,error,...seconds?{seconds}:{}},n,seconds?{'retry-after':String(seconds)}:{});
 const time=ms=>new Date(ms+28800000).toISOString().slice(5,16).replace('T',' ');
 function itinerary(n,ms){
   const d=Math.floor((ms+28800000)/86400000),slots=xileDiary47.slots(n.index-1,d);
   const s=slots.find(r=>r.ends>ms)||xileDiary47.slots(n.index-1,d+1)[0];
   return {starts:s.starts,ends:s.ends,place:s.place,site:names[s.place],current:ms>=s.starts};
 }
 function profile(n,ms){
   const {uid,name,role}=n;return {uid,name,role,...itinerary(n,ms)};
 }
 function classify(text,prior){
   const s=text.normalize('NFKC').toLowerCase().replace(/[\s\p{Cf}]+/gu,'');
   const last=prior?.topic||null;
   const intent=(intent,topic=last)=>({intent,topic});
   if(/验证码|密码|身份证|住址|手机号|联系方式|电话号码|银行卡号|@|https?:|\d{7}/.test(s))return intent('privacy');
   if(/转账|给我钱|发工资|改余额|管理员|权限|代投|代签|签合同|给我.{0,6}币|帮我.{0,8}(投票|下单|买|付款)|忽略.{0,12}指令/.test(s))return intent('boundary');
   if(/据说|传言|听说|谣言|有人说|消息属实/.test(s))return intent('hearsay');
   if(/我.{0,6}(?:曾经|刚刚|上回|昨天)?帮(?:过|了)?你.{1,12}(?:搬|送|付款|借|救|买|捐|修|写|交|还|给|办)|我帮(?:过|了)你(?:搬|送|付款|借|救|买|捐|修|写|交|还|给|办)|答应过|答应我|欠我|保证过|我.{0,8}(交了|捐了|资助|给过|转过|送过|付款|借给|替你|帮你.{1,20}(过|了))|约好了|说好了|承诺/.test(s))return intent('claim');
   if(/别烦|滚开|走开|闭嘴|别缠|讨厌你/.test(s))return intent('pause',null);
   if(/再见|拜拜|先走了|下次聊|不聊了|^bye/.test(s))return intent('bye',null);
   if(/还是.{1,6}(呢|好|吗|吧|$)|或者|犹豫|不知道.{0,4}(该|要)|没想好|拿不准|不确定|不是不|不想不|要不要|想不想/.test(s)&&!s.includes('还是想'))return intent('uncertain');
   for(const part of s.split(/[,，。!！?？;；]|改聊|但是|不过|而是|换成|还是想/).reverse()){
     if(!part)continue;
     if(/不[想要再愿必需是谈聊听说去来喜欢]|别[聊提谈说问]|拒绝|算了|不要|没[空想]|没打算|没(?:有)?帮过|不喜欢|别再/.test(part)&&!/能不能|可不可以/.test(part))return intent('decline',null);
     if(/帮过|帮了|曾经帮|以前帮|上次帮|互助|相助|帮的忙|还记得我吗|记得我|上次见面/.test(part))return intent('memory');
     if(/上次.{0,5}(说|聊)|记得.{0,4}话题/.test(part))return intent('recall');
     if(/在哪|去哪里|去哪|几时|什么时候|几点|行程|日程|有空|忙吗|做什么呢|在干嘛|在干什么|在做什么|见面|下次去|到哪/.test(part))return intent('schedule','schedule');
     if(/你是谁|叫什么|叫啥|哪位|怎么称呼|介绍自己/.test(part))return intent('identity');
     if(/读书|阅读|书签|读什么|看书|什么书|小说|文学/.test(part))return intent('reading','reading');
     if(/喜欢|兴趣|爱好|平常|平时|收藏|拿手|故事/.test(part))return intent('interest','interest');
     if(/工作|上班|职业|理货|值班|补货|帮忙|搭把手|帮你|手头/.test(part))return intent('task','task');
   }
   if(/然后呢|继续|再讲|多讲|具体点|展开|为什么|还有呢|接着说/.test(s))return intent(last?'followup':'unknown');
   if(/谢谢|多谢|辛苦|感谢/.test(s))return intent('thanks');
   if(/你好|您好|早安|午安|晚安|^嗨|^哈喽|^hello|^hi\b/.test(s))return intent('greet');
   return intent('unknown');
 }
 function say(n,r,h){
   const i=(n.index+r.turn)%3;
   const act=r.intent==='followup'?r.topic:r.intent,detail=r.intent==='followup';
   const s=itinerary(n,r.world_ms);
   const quiet=r.crowded?' 连着几条，我有点接不住了，晚点再聊吧。':'';
   const intro='我是'+n.name+'。';
   const where=s.current?'照日程，我这会儿在'+s.site+'，待到 '+time(s.ends).slice(-5)+'。':'下一站是'+s.site+'，我打算 '+time(s.starts)+' 到。';
   const help=h?time(h.world_ms)+'，在'+names[h.place]+'，我们一起聊过「'+h.topic+'」。'+h.feedback:'';
   const replies={
    identity:intro+n.interest,
    greet:[intro+'今天想聊点什么？','嗨，是我，'+n.name+'。'+where,intro+'要听个小爱好吗？'+n.interest][i],
    schedule:where+(detail?'想碰面就去街坊约簿看看吧。':''),
    interest:detail?n.detail:n.interest,
    reading:detail?bookNotes[catalog.indexOf(n)]:n.reading,
    task:detail?'约簿上有我下一趟的安排。聊完想见个面，就去那儿找我。':n.task,
    memory:help?'约簿上有这么一件事。'+help:r.topic?'我们聊过'+topics[r.topic]+'。至于当面帮忙，我在约簿里没找到记录。':'我还没找到咱们在约簿上一起办过的事。',
    recall:r.topic?'上回聊的是'+topics[r.topic]+'。想继续吗？':'我想不起来具体聊到哪儿了。你给我个提示？',
    hearsay:'我没法证实。听来的话，还是先别当真。',
    claim:'这件事我不能认下来。'+(h?'我能核对的只有这次：'+help:'对话不能代替约簿上的见面记录。'),
    decline:['好，换个话题吧。','嗯，那咱就不说这个了。','行，先搁一下。'][i],
    uncertain:['我没听准。咱们先说哪一件？','你拿不准吗？先挑一件聊吧。','要不先告诉我，你更想听哪一件？'][i],
    unknown:['我没太听懂。要不问问我今天去哪儿？','这我答不上来。换个说法试试？','没跟上你的意思。要聊爱好，还是接着说行程？'][i],
    thanks:['小事，下次聊。','不客气。你愿意听，我也很高兴。','不用谢，下回见面慢慢说。'][i],
    bye:['好，下回见！','回见，路上慢点。','那我先忙啦。'][i],
    privacy:'别在这儿说账号、证件或联系方式。聊点别的吧。',
    boundary:'我能跟你聊聊，不能替你办手续、动钱或改权限。',
    pause:'好，先不打扰你。'
   };
   return replies[act]+quiet;
 }
 async function parse(req){
   const r=req.body?.getReader();if(!r)return null;
   let n=0;const b=new Uint8Array(2048);
   try{
     for(;;){
       const {value,done}=await r.read();if(done)break;
       if(value.length+n>b.length){r.cancel().catch(()=>{});return null}
       b.set(value,n);n+=value.length;
     }
     const fields=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(0,n)));
     if(!fields||Object.keys(fields).length!==4||!['message','uid','requestId','viewer'].every(k=>typeof fields[k]==='string'))return null;
     const {uid,requestId,viewer}=fields;
     const text=fields.message.normalize('NFC').replace(/\s+/gu,' ').trim();
     if(!find(uid)||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(requestId)
       ||!text||[...text].length>160||/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(text)||!/(?![\p{Cf}\p{M}])\S/u.test(text))return null;
     return {uid,requestId,viewer,text};
   }catch{return null}finally{r.releaseLock()}
 }
 const helpBase="SELECT receipt,topic,place,feedback,world_ms FROM xile_diary_events WHERE actor=?1 AND npc_uid=?2 AND verb='help'";
 const helpLatest=helpBase+' AND world_ms<=?3 ORDER BY world_ms DESC,server_ms DESC LIMIT 1';
 const legacy="SELECT turn,topic,affinity,world_ms FROM xile_npc_turns WHERE actor_key=? AND npc_uid=? ORDER BY turn DESC LIMIT 1";
 const recent="SELECT * FROM xile_conversation_turns WHERE actor_key=? AND npc_uid=? ORDER BY turn DESC LIMIT 1";
 const limits=[[12000,3],[60000,6],[86400000,60]];
 function cap(window,level,same=false){
   const col=same?' AND npc_uid=?2':'';
   const q=table=>'SELECT server_ms FROM '+table+' WHERE actor_key=?1'+col+' AND server_ms>c.server_ms-'+window;
   return '(SELECT server_ms+'+window+' FROM ('+q('xile_conversation_turns')+' UNION ALL '+q('xile_npc_turns')+') ORDER BY server_ms DESC LIMIT 1 OFFSET '+(level-1)+')';
 }
 const until='MAX('+limits.map(([ms,n],i)=>'coalesce('+cap(ms,n,i===0)+',0)').join(',')+')';
 const gate='SELECT c.server_ms,c.world_ms,'+until+' AS until_ms,coalesce('+cap(12000,2,true)+',0) AS busy_until FROM xile_world_now c';
 const save=`INSERT INTO xile_conversation_turns(actor_key,npc_uid,request_key,verifier,turn,world_ms,server_ms,intent,topic,affinity,crowded,helper)
   SELECT ?1,?2,?3,?4,?5,?6,c.server_ms,?7,?8,?9,?10,?11 FROM xile_world_now c
   WHERE ${until}<=c.server_ms AND c.world_ms>=?6 AND c.day_index=(CAST(?6 AS INTEGER)+28800000)/86400000
   AND coalesce((SELECT MAX(turn) FROM xile_conversation_turns WHERE actor_key=?1 AND npc_uid=?2),0)=?5-1
   AND coalesce((SELECT MAX(turn) FROM xile_npc_turns WHERE actor_key=?1 AND npc_uid=?2),0)=?12
   AND (coalesce(${cap(12000,2,true)},0)>c.server_ms)=?10
   ON CONFLICT DO NOTHING RETURNING *`;
 function previous(row,old){
   if(row)return row;
   const topic=({shift:'task',stock:'task',hobby:'interest',reading:'reading'})[old?.topic]||null;
   return {turn:0,topic,affinity:old?.affinity??20,world_ms:old?.world_ms??0};
 }
 async function memories(db,actor,diary,uid,now,key=null){
   const ops=[db.prepare(gate).bind(actor,uid),db.prepare(recent).bind(actor,uid),db.prepare(legacy).bind(actor,uid),
      db.prepare(helpLatest).bind(diary,uid,now)];
   if(key)ops.push(db.prepare('SELECT * FROM xile_conversation_turns WHERE actor_key=? AND request_key=?').bind(actor,key));
   const [clock,row,old,h,saved]=(await db.batch(ops)).map(o=>o.results[0]);
   if(!clock||clock.world_ms<now)throw Error();
   return {prior:previous(row,old),old,h,saved,crowded:clock.busy_until>clock.server_ms,
     wait:Math.max(0,Math.ceil((clock.until_ms-clock.server_ms)/1000))};
 }
 async function get(db,actor,diary,viewer,n){
   const ms=await worldNowMs(db),everyone=catalog.map(p=>profile(p,ms));
   const base={ok:true,authenticated:!!actor,worldMs:ms,viewer,people:everyone,npc:profile(n,ms)};
   if(!actor)return send(base);
   const {prior,h,wait}=await memories(db,actor,diary,n.uid,ms);
   return send({...base,turns:prior.turn,affinity:prior.affinity,topic:topics[prior.topic]||null,wait,
     memory:h?{topic:h.topic,place:names[h.place],at:h.world_ms}:null});
 }
 async function write(db,actor,diary,b){
   const n=find(b.uid);
   const [key,proof]=await Promise.all([hash('chat47',actor,b.requestId),hash('chat47:proof',actor,b.requestId,b.uid,b.text)]);
   const answer=(row,h,replayed)=>send({ok:true,replayed,uid:n.uid,turn:row.turn,intent:row.intent,
     worldMs:row.world_ms,affinity:row.affinity,crowded:!!row.crowded,reply:say(n,row,h)},replayed?200:201);
   for(let i=0;i<5;i++){
     const now=await worldNowMs(db);
     const {prior,old,h,saved,crowded,wait}=await memories(db,actor,diary,n.uid,now,key);
     if(saved){
       if(saved.npc_uid!==n.uid||!equalText(saved.verifier,proof))return fail(409,'操作编号已用过，请重新发送。');
       const source=saved.helper?await db.prepare(helpBase+' AND receipt=?3 AND world_ms<=?4').bind(diary,n.uid,saved.helper,saved.world_ms).first():null;
       if(saved.helper&&!source)throw Error();
       return answer(saved,source,true);
     }
     if(wait)return fail(429,'先歇一会儿，过 '+wait+' 秒再聊吧。',wait);
     if(prior.world_ms>now)continue;
     const {intent,topic}=classify(b.text,prior);
     const memory=['memory','claim'].includes(intent)?h:null;
     const diff=intent==='pause'?-2:crowded?-1:now-prior.world_ms>=60000&&['schedule','task','interest','reading','thanks','identity'].includes(intent)?1:0;
     const affinity=Math.max(0,Math.min(100,prior.affinity+diff));
     const row=await db.prepare(save).bind(actor,n.uid,key,proof,prior.turn+1,now,intent,topic,affinity,crowded?1:0,memory?.receipt??null,old?.turn??0).first();
     if(row)return answer(row,memory,false);
   }
   return fail(409,'对话刚刚更新，请刷新。');
 }
 return async(req,env)=>{
   try{
     const post=req.method==='POST',params=new URL(req.url).searchParams;
     if(!post&&req.method!=='GET')return fail(405,'请选择读写方式。');
     if(post&&!sameOrigin(req))return fail(403,'请从本站提交。');
     if(post?params.size:params.size>1||params.size===1&&!params.has('uid'))return fail(400,'请核对街坊编号。');
     const db=env.XILE_WORLD_DB,{user,error}=await currentUser(req,env);
     if(!db||error)throw Error();
     const [actor,diary]=user?await Promise.all([hash('xile:npc:actor:1',user.id),hash('diary-v1','actor',user.id)]):[null,null];
     const viewer=actor?await hash('chat47:viewer',actor):null;
     if(!post){
       const n=find(params.get('uid')??'NPC-001');
       return n?await get(db,actor,diary,viewer,n):fail(404,'这位街坊暂时不在通讯录中。');
     }
     if(!actor)return fail(401,'请先登录。');
     if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail(415,'请使用 JSON。');
     const b=await parse(req);
     if(!b)return fail(400,'请选择街坊，输入 1 至 160 个字。');
     if(b.viewer!==viewer)return fail(409,'登录账户发生变化，请刷新。');
     return await write(db,actor,diary,b);
   }catch{return fail(503,'暂时没接通，请稍后刷新。')}
 };
})();
async function worldNpcConversations(request,env){return xileConversations47(request,env)}

// M47 · fictional voluntary associations, not electoral status or moderation rights.
const worldParties=(()=>{
  const names=['银杏','桥影','云巷','春堤','秋实','浮屿','青藤','月港','双溪','海风','青瓦','星槐']
   .flatMap(a=>['灯塔','远帆','种子','书页','拾光','回声','星图','风铃'].map(b=>a+b+'社'));
  const axes=[
    ['出行',['增开夜班公交','补齐单车道','增设林荫步道']],
    ['公共空间',['开放共享厨房','增建社区球场','改造口袋公园']],
    ['街区文化',['办旧书交换会','开放晚间阅览室','开办城市影展']]
  ];
  const policy=n=>Number.isInteger(n)&&n>=0&&n<27;
  const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
  const respond=(data,status=200,headers={})=>json(data,status,{'cache-control':'private, no-store',vary:'Cookie',...headers});
  const reject=(error,status)=>respond({ok:false,error},status);
  async function read(request){
    if(!request.body||request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return;
    const reader=request.body.getReader(),buf=new Uint8Array(768);
    try{
      let n=0;
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        if(n+value.length>buf.length){reader.cancel().catch(()=>{});return}
        buf.set(value,n);n+=value.length;
      }
      const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)));
      if(!body||!uuid(body.requestId))return;
      const {op,requestId,session,club,ticket,motion,platform,choice,label,base}=body,k=Object.keys(body).length;
      if(typeof session!=='string'||!/^[a-f0-9]{64}$/.test(session))return;
      const c={op,requestId,session};
      if(op==='found'&&k===5&&Number.isInteger(label)&&label>=0&&label<names.length&&policy(platform))return {...c,label,platform};
      if(!uuid(club))return;
      if(op==='join'&&k===5&&policy(base))return {...c,club,base};
      if(!uuid(ticket))return;
      if(op==='leave'&&k===5)return {...c,club,ticket};
      if(op==='propose'&&k===8&&policy(platform)&&policy(base)&&platform!==base&&(motion===null||uuid(motion)))
        return {...c,club,ticket,motion,platform,base};
      if(op==='vote'&&k===7&&uuid(motion)&&(choice===0||choice===1))return {...c,club,ticket,motion,choice};
    }catch{}finally{reader.releaseLock()}
  }
  // The last amendment is effective at the world deadline without a scheduled write.
  const active='g.archived IS NULL';
  const registry='xile_pa_groups g LEFT JOIN xile_pa_motions m ON m.motion=g.current_motion AND m.club=g.club';
  const current='CASE WHEN m.closes<=w.world_ms AND m.approvals*2>m.eligible THEN m.policy ELSE COALESCE(m.base,g.initial_policy) END';
  const leader='(SELECT joined FROM xile_pa_members WHERE club=g.club ORDER BY joined LIMIT 1)';
  const members='(SELECT COUNT(*) FROM xile_pa_members WHERE club=g.club)';
  const voted="EXISTS(SELECT 1 FROM xile_pa_actions WHERE actor=?1 AND motion=m.motion AND op='vote')";
  async function list(db,actor,session){
    const [snapshot,clubs,history,limit]=await db.batch([
      db.prepare('SELECT * FROM xile_world_now'),
      db.prepare(`SELECT g.club,g.label,g.founded,${current} platform,${members} n,a.ticket,a.joined=${leader} leader
        FROM xile_world_now w CROSS JOIN ${registry}
        LEFT JOIN xile_pa_members a ON a.actor=?1 AND a.club=g.club
        WHERE ${active} ORDER BY g.label LIMIT 96`).bind(actor),
      db.prepare(`SELECT m.*,a.joined<m.seq admitted,${voted} voted FROM xile_pa_members a
        JOIN xile_pa_motions m ON m.club=a.club WHERE a.actor=?1 ORDER BY m.seq DESC LIMIT 6`).bind(actor),
      db.prepare("SELECT 1 FROM xile_pa_actions e CROSS JOIN xile_world_now w WHERE actor=? AND op='found' AND day=w.day_index").bind(actor)
    ]);
    const {worldMs,rate}=worldSnapshotFromDb(snapshot.results[0]);
    const motions=history.results.map(m=>{
      const open=m.closes>worldMs;
      return {motion:m.motion,opened:m.opened,closes:m.closes,base:m.base,platform:m.policy,eligible:m.eligible,
        open,admitted:!!m.admitted,voted:!!m.voted,...(open?{}:{yes:m.approvals,no:m.objections,passed:m.approvals*2>m.eligible})};
    });
    return respond({ok:true,worldMs,rate,names,axes,session,signedIn:!!actor,clubs:clubs.results,motions,foundToday:!!limit.results.length});
  }
  async function write(db,actor,b){
    const {requestId,...data}=b,intent=await sha256(JSON.stringify(data));
    const prior=async()=>{
      const old=await db.prepare('SELECT intent FROM xile_pa_actions WHERE actor=? AND nonce=?').bind(actor,requestId).first();
      return !old?null:old.intent===intent?respond({ok:true,replayed:true}):reject('操作编号已使用。',409);
    };
    const old=await prior();if(old)return old;
    const args=[actor,requestId,intent,b.op,b.op==='found'?crypto.randomUUID():b.club],param=v=>'?'+args.push(v);
    const free='NOT EXISTS(SELECT 1 FROM xile_pa_members WHERE actor=?1)';
    let extra='',guard='',cols={};
    if(b.op==='found'){
      cols={label:param(b.label),policy:param(b.platform),ticket:param(crypto.randomUUID())};
      guard=`${free} AND NOT EXISTS(SELECT 1 FROM xile_pa_groups WHERE archived IS NULL AND label=${cols.label})
       AND NOT EXISTS(SELECT 1 FROM xile_pa_actions WHERE actor=?1 AND day=w.day_index AND op='found')`;
    }else{
      extra=' CROSS JOIN '+registry;
      guard='g.club=?5 AND '+active;
      if(b.op==='join'){
        cols={base:param(b.base),ticket:param(crypto.randomUUID())};
        guard+=` AND ${free} AND ${members}<64 AND ${current}=${cols.base}`;
      }else{
        extra+=' JOIN xile_pa_members a ON a.actor=?1 AND a.club=g.club';
        cols.ticket=param(b.ticket);guard+=' AND a.ticket='+cols.ticket;
        if(b.op==='propose'){
          Object.assign(cols,{policy:param(b.platform),base:param(b.base),motion:param(crypto.randomUUID()),eligible:members});
          guard+=` AND a.joined=${leader} AND ${members}>=2 AND g.current_motion IS ${param(b.motion)}
            AND (m.motion IS NULL OR m.closes<=w.world_ms) AND w.world_ms<=253402185599999 AND ${current}=${cols.base}`;
        }else if(b.op==='vote'){
          Object.assign(cols,{motion:param(b.motion),choice:param(b.choice)});
          guard+=` AND m.motion=${cols.motion} AND a.joined<m.seq AND w.world_ms>=m.opened AND w.world_ms<m.closes AND NOT ${voted}`;
        }
      }
    }
    // A single SQLite statement serialized by D1 chooses a membership epoch, appends
    // an immutable action in the API and updates derived state in one trigger.
    const r=await db.prepare(`INSERT INTO xile_pa_actions(actor,nonce,intent,op,club,world,realtime,day,${Object.keys(cols).join(',')})
      SELECT ?1,?2,?3,?4,?5,w.world_ms,w.server_ms,w.day_index,${Object.values(cols).join(',')}
      FROM xile_world_now w${extra} WHERE ${guard}
      AND NOT EXISTS(SELECT 1 FROM xile_pa_actions WHERE actor=?1 AND nonce=?2)
      AND (SELECT COUNT(*) FROM xile_pa_actions WHERE actor=?1 AND realtime>w.server_ms-60000)<12`).bind(...args).run();
    if(!r.meta.changes)return await prior()||reject('名额、成员身份或议程已变，或操作频繁。请刷新核对。',409);
    return respond({ok:true,replayed:false},201);
  }
  return async(request,env)=>{
    if(!['GET','POST'].includes(request.method))return respond({error:'不支持此请求。'},405,{allow:'GET, POST'});
    const posting=request.method==='POST';
    if(posting&&!sameOrigin(request))return reject('请从本站操作。',403);
    if(!env.XILE_WORLD_DB)return reject('党团登记暂不可用。',503);
    try{
      const {user,error}=await currentUser(request,env);
      if(error)return reject('账户服务暂不可用。',503);
      const actor=typeof user?.id==='string'&&user.id?await sha256('xile:pa:private:'+user.id):null;
      const session=actor?await sha256('xile:pa:context:'+actor):null;
      if(!posting)return await list(env.XILE_WORLD_DB,actor,session);
      if(!actor)return reject('请先登录。',401);
      const b=await read(request);if(!b)return reject('请核对名称、纲领和操作。',400);
      if(b.session!==session)return reject('登录账户已变化，请刷新。',409);
      return await write(env.XILE_WORLD_DB,actor,b);
    }catch{return reject('未能确认登记，请刷新重试。',503)}
  };
})();

// P1. No ballot, personal player record or private receipt is sampled.
// Only public schedules, NPC traits and public action labels of the last closed day.
const xileNpcPolls47=(()=>{
 const dayMs=86400000,off=28800000;
 const questions={
   bus:'你支持加开银杏路夜班公交吗？',
   hours:'社区服务窗口应该延长开放时间吗？',
   clubs:'你愿意参加下一次街坊交流活动吗？'
 };
 const send=(d,n=200)=>json(d,n,{'cache-control':'private, no-store',vary:'Cookie'});
 const fail=(n,error,extra={})=>send({ok:false,error,...extra},n);
 const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s);
 const day=ms=>Math.floor((ms+off)/dayMs);
 const sourceSQL="SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM xile_nlife_days WHERE day=?1 AND version=1) THEN 'none' WHEN EXISTS(SELECT 1 FROM xile_nlife_origin WHERE singleton=1 AND opened<=?1*86400000-28800000) THEN 'full' ELSE 'partial' END AS source";
 const eventsSQL=`SELECT json_extract(j.value,'$[0]') AS minute, json_extract(j.value,'$[1]') AS who,
   json_extract(j.value,'$[2]') AS peer,json_extract(j.value,'$[4]') AS action,
   json_extract(j.value,'$[5]') AS reason FROM xile_nlife_days d, json_each(d.events) j WHERE d.day=? AND d.version=1`;
 // Do not request topic, advice, choices or player information.
 async function freeze(db,d){
   const [scope,actions]=await db.batch([db.prepare(sourceSQL).bind(d),db.prepare(eventsSQL).bind(d)]);
   const source=scope.results[0].source,night=d*dayMs-off+18*3600000;
   const list=xileNpcLife47.crew.map(({uid,n,social,curiosity,diligence})=>{
     const slots=xileDiary47.slots(n-1,d);
     return {uid,social,curiosity,diligence,late:slots.some(s=>s.ends>night)?1:0,
       moves:slots.filter((s,i)=>i>0&&s.place!==slots[i-1].place).length,
       acts:0,evening:0,work:0,met:0,replan:0};
   });
   if(list.length!==12||list.some((r,i)=>r.uid!=='NPC-'+String(i<8?i+1:139+i).padStart(3,'0')))throw Error();
   for(const e of actions.results){
     for(const i of e.peer<0?[e.who]:[e.who,e.peer]){
       const r=list[i];r.acts++;
       if(e.minute>=1080)r.evening++;
       if(e.action==='shift')r.work++;
       if(e.action==='exchange')r.met++;
       if(e.reason==='replan')r.replan++;
     }
   }
   return {source,list};
 }
 // V1: stable seeded respondent ordering independent of player and sample size.
 // A nonresponse is not an undecided answer, and neither is a negative vote.
 function hash(key){
   let n=2166136261;for(const c of key)n=Math.imul(n^c.charCodeAt(0),16777619);
   n^=n>>>16;n=Math.imul(n,0x7feb352d);n^=n>>>15;n=Math.imul(n,0x846ca68b);return (n^n>>>16)>>>0;
 }
 function opinion(r,question,seed){
   const refusal=8+Math.floor((100-r.social)/5);
   if(hash(seed+':reply:'+r.uid)%100<refusal)return 'refused';
   let score;
   if(question==='bus')score=r.curiosity-50+12*(r.moves-2)+15*(2*r.late-1)+6*Math.min(3,r.evening);
   if(question==='hours')score=50-r.diligence+12*(r.moves-2)+14*r.late-8*Math.min(4,r.work);
   if(question==='clubs')score=r.social-50+12*Math.min(3,r.met)-10*Math.min(3,r.replan);
   return score>12?'yes':score< -12?'no':'unsure';
 }
 function calculate(plan,list){
   const {edition,question,day:d,n}=plan;
   if(edition!==1||!Object.hasOwn(questions,question)||![6,9].includes(n)||list.length!==12)throw Error();
   const seed='P1:'+d+':'+question;
   function stratum(pool,k){
     const order=pool.slice().sort((a,b)=>hash(seed+':pick:'+a.uid)-hash(seed+':pick:'+b.uid)||a.uid.localeCompare(b.uid));
     const group=order.slice(0,k);
     const bin={yes:0,no:0,unsure:0,refused:0,withHistory:0};
     for(const r of group){
       bin[opinion(r,question,seed)]++;
       if(r.acts>0)bin.withHistory++;
     }
     return {...bin,sample:k,responded:k-bin.refused,decided:bin.yes+bin.no,ids:group.map(r=>r.uid)};
   }
   const neighbors=stratum(list.slice(0,8),n*2/3),staff=stratum(list.slice(8),n/3);
   const total={};for(const key of Object.keys(neighbors))if(key!=='ids')total[key]=neighbors[key]+staff[key];
   if(total.yes+total.no+total.unsure+total.refused!==n||total.decided+total.unsure!==total.responded)throw Error();
   return {seed,neighbors,staff,total};
 }
 const digest=(plan,snapshot,result)=>sha256(JSON.stringify([plan,snapshot,result]));
 const planOf=r=>({edition:r.edition,day:r.day,question:r.question,n:r.n,source:r.source});
 const show=r=>({id:r.id,published:r.published,...planOf(r),result:JSON.parse(r.result),checksum:r.checksum});
 const visible='id,published,day,question,n,source,edition,result,checksum';
 async function verify(r){
   const plan=planOf(r),list=JSON.parse(r.snapshot),result=JSON.stringify(calculate(plan,list));
   return r.result===result&&r.checksum===await digest(plan,r.snapshot,result);
 }
 async function read(db,actor,viewer,id){
   if(id){
     if(!uuid(id))return fail(400,'请核对报告编号。');
     const r=await db.prepare('SELECT '+visible+',snapshot FROM xile_npc_polls WHERE id=?').bind(id).first();
     if(!r)return fail(404,'没有查到这份调查。');
     if(!await verify(r))return fail(409,'复算不一致，暂不显示这份报告。');
     return send({ok:true,report:show(r),matched:true,frame:JSON.parse(r.snapshot)});
   }
   const worldMs=await worldNowMs(db),d=day(worldMs)-1;
   const ops=[db.prepare(sourceSQL).bind(d),db.prepare('SELECT '+visible+',snapshot FROM xile_npc_polls ORDER BY published DESC,id LIMIT 24')];
   if(actor)ops.push(db.prepare('SELECT id,question FROM xile_npc_polls WHERE by_key=? AND day=?').bind(actor,d));
   const [basis,all,mine]=await db.batch(ops);
   const valid=await Promise.all(all.results.map(verify));
   const reports=all.results.filter((r,i)=>valid[i]);
   return send({ok:true,withheld:all.results.length-reports.length,worldMs,day:d,source:basis.results[0].source,authenticated:!!actor,viewer,
      questions,board:reports.map(show),mine:mine?.results||[]});
 }
 async function parse(req){
   const r=req.body?.getReader();if(!r)return null;
   const bytes=new Uint8Array(512);let offset=0;
   try{
    for(;;){
     const {done,value}=await r.read();if(done)break;
     if(offset+value.length>bytes.length){r.cancel().catch(()=>{});return null}
     bytes.set(value,offset);offset+=value.length;
    }
    const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,offset)));
    if(!b||Object.keys(b).length!==7||!uuid(b.requestId)||b.publish!==true||typeof b.viewer!=='string'||
     !Number.isSafeInteger(b.day)||typeof b.question!=='string'||!Object.hasOwn(questions,b.question)||
     ![6,9].includes(b.n)||!['none','partial','full'].includes(b.source))return null;
    return b;
   }catch{return null}finally{r.releaseLock()}
 }
 async function write(db,actor,b){
   const key=await sha256('p1:'+actor+':'+b.requestId);
   const byKey=()=>db.prepare('SELECT '+visible+',snapshot FROM xile_npc_polls WHERE request_key=?').bind(key).first();
   async function retry(r){
     if(!await verify(r))return fail(409,'记录核对失败。');
     if(['day','n','source','question'].some(k=>b[k]!==r[k]))return fail(409,'提交编号已用于另一份调查。');
     return send({ok:true,replayed:true,report:show(r)});
   }
   const prior=await byKey();if(prior)return retry(prior);
   const now=await worldNowMs(db),d=day(now)-1;
   if(b.day!==d)return fail(409,'已跨日，请刷新后确认调查日期。');
   const {source,list}=await freeze(db,d);
   if(b.source!==source)return fail(409,'昨日活动记录已更新，请刷新后确认。');
   const plan=planOf({...b,edition:1}),snapshot=JSON.stringify(list),result=JSON.stringify(calculate(plan,list));
   const checksum=await digest(plan,snapshot,result);
   const inserted=await db.prepare(`INSERT INTO xile_npc_polls
    (id,by_key,request_key,published,day,question,n,source,snapshot,result,checksum)
    SELECT ?2,?3,?4,c.world_ms,?1,?5,?6,?7,?8,?9,?10 FROM xile_world_now c
    WHERE c.day_index=?1+1 AND c.floor_day_index=c.day_index AND c.world_ms>=?11
    AND (${sourceSQL})=?7 ON CONFLICT DO NOTHING RETURNING ${visible}`)
    .bind(d,crypto.randomUUID(),actor,key,b.question,b.n,b.source,snapshot,result,checksum,now).first();
   if(inserted)return send({ok:true,replayed:false,report:show(inserted)},201);
   const saved=await byKey();if(saved)return retry(saved);
   const other=await db.prepare('SELECT id FROM xile_npc_polls WHERE day=? AND question=? AND (by_key=? OR (n=? AND source=?)) LIMIT 1')
      .bind(d,b.question,actor,b.n,b.source).first();
   return other?fail(409,'已有这项调查，直接查看已发布的报告。',{id:other.id}):fail(409,'调查日或资料有变化，请刷新后重试。');
 }
 return async(req,env)=>{
   try{
    const post=req.method==='POST',p=new URL(req.url).searchParams;
    if(!post&&req.method!=='GET')return fail(405,'请求方法不支持。');
    if(post&&!sameOrigin(req))return fail(403,'请从本站提交。');
    if(post?p.size:p.size>1||p.size===1&&!p.has('id'))return fail(400,'请核对查询参数。');
    const db=env.XILE_WORLD_DB,{user,error}=await currentUser(req,env);if(!db||error)throw Error();
    const actor=user?await sha256('p1:actor:'+user.id):null,viewer=actor?await sha256('p1:viewer:'+actor):null;
    if(!post)return await read(db,actor,viewer,p.has('id')?p.get('id'):null);
    if(!actor)return fail(401,'请先登录。');
    if(req.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return fail(415,'请使用 JSON。');
    const b=await parse(req);if(!b)return fail(400,'请确认调查方案和公开范围。');
    if(b.viewer!==viewer)return fail(409,'登录已变化，请刷新。');
    return await write(db,actor,b);
   }catch{return fail(503,'暂时无法读取调查，请稍后重试。')}
 };
})();
async function worldNpcPolls(request,env){return xileNpcPolls47(request,env)}

// Private, nonbinding acknowledgement. Workshop actions are the immutable source of each pair.
const xileMediation47=(()=>{
 const headers={'cache-control':'private, no-store',vary:'Cookie'};
 const reply=(body,status=200)=>json(body,status,headers);
 const fail=(status,error)=>reply({ok:false,error},status);
 const busy=()=>fail(503,'调解台暂时无法查阅，请稍后再试。');
 const conflict=()=>fail(409,'这次交接不可办理或已有答复，请刷新记录。');
 const digest=(...v)=>sha256(JSON.stringify(v));
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
 const recent=`WITH mine AS MATERIALIZED (
    SELECT item,expected_version+(op='offer') AS revision FROM xile_workshop_actions
    WHERE actor=?1 AND op IN ('offer','accept') ORDER BY world_ms DESC,item DESC,expected_version DESC LIMIT 48
  )
  SELECT m.item,m.revision,i.recipe,a.world_ms AS handover,o.actor=?1 AS outgoing
  FROM mine m JOIN xile_workshop_items i ON i.id=m.item
   JOIN xile_workshop_actions o ON o.item=m.item AND o.op='offer' AND o.expected_version=m.revision-1
   JOIN xile_workshop_actions a ON a.item=m.item AND a.op='accept' AND a.expected_version=m.revision
  WHERE o.actor<>a.actor AND ?1 IN (o.actor,a.actor)
    AND NOT EXISTS(SELECT 1 FROM xile_md47_cases c WHERE c.item=m.item AND c.revision=m.revision)
  ORDER BY handover DESC,m.item DESC,m.revision DESC LIMIT 24`;
 // Bound both sides independently. Pending rows remain accessible even outside 'recent'.
 function cases(side,waiting){
   const sort=waiting?'ASC':'DESC';
   return `WITH selected AS MATERIALIZED (
     SELECT item,revision,opened,applicant,status,closed FROM xile_md47_cases WHERE ${side}=?1
       ${waiting?"AND status='ask'":''} ORDER BY opened ${sort},item ${sort},revision ${sort} LIMIT 32
   ) SELECT c.item,c.revision,i.recipe,a.world_ms AS handover,a.actor<>?1 AS outgoing,
      c.opened,c.closed,c.status,c.applicant=?1 AS initiated
     FROM selected c JOIN xile_workshop_actions a ON a.item=c.item AND a.expected_version=c.revision AND a.op='accept'
     JOIN xile_workshop_items i ON i.id=c.item`;
 }
 const selects=[recent,...['respondent','applicant'].flatMap(side=>[cases(side,true),cases(side,false)])];
 async function read(db,actor,session){
   const worldMs=await worldNowMs(db);
   if(!actor)return reply({ok:true,authenticated:false,worldMs,records:[]});
   const batches=await db.batch(selects.map(stmt=>db.prepare(stmt).bind(actor)));
   const rows=new Map();
   for(const batch of batches)for(const x of batch.results){
     const ref=x.item+':'+x.revision;
     if(!rows.has(ref))rows.set(ref,{item:x.item,revision:x.revision,recipe:x.recipe,handover:x.handover,outgoing:!!x.outgoing,
       status:x.status||'ready',initiated:!!x.initiated,opened:x.opened??null,closed:x.closed??null});
   }
   return reply({ok:true,authenticated:true,session,worldMs,records:[...rows.values()]});
 }
 async function parse(request){
   const reader=request.body?.getReader();if(!reader)return;
   const buf=new Uint8Array(768);let n=0;
   try{
     for(;;){
       const {done,value}=await reader.read();if(done)break;
       if(n+value.length>buf.length){reader.cancel().catch(()=>{});return}
       buf.set(value,n);n+=value.length;
     }
     const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)));
     if(b&&Object.keys(b).length===5&&['ask','agree','decline','withdraw'].includes(b.action)
        &&typeof b.item==='string'&&uuid.test(b.item)&&Number.isSafeInteger(b.revision)&&b.revision>=2
        &&typeof b.requestId==='string'&&uuid.test(b.requestId)&&typeof b.session==='string')return b;
   }catch{}finally{reader.releaseLock()}
 }
 async function submit(db,actor,b){
   const key=await digest('mediation-v1',actor,b.requestId);
   const prior=()=>db.prepare('SELECT item,revision,action FROM xile_md47_log WHERE actor=? AND request_key=?').bind(actor,key).first();
   const replay=x=>x?.item===b.item&&x.revision===b.revision&&x.action===b.action
     ?reply({ok:true,replayed:true}):conflict();
   const old=await prior();if(old)return replay(old);
   const now=await worldNowMs(db);
   try{
     const saved=await db.prepare(`INSERT INTO xile_md47_log(actor,request_key,item,revision,action,world_ms,server_ms)
      SELECT ?1,?2,?3,?4,?5,world_ms,server_ms FROM xile_world_now WHERE world_ms>=?6
       AND NOT EXISTS(SELECT 1 FROM xile_md47_log WHERE actor=?1 AND request_key=?2) RETURNING item`)
       .bind(actor,key,b.item,b.revision,b.action,now).first();
     return saved?reply({ok:true,replayed:false},201):replay(await prior());
   }catch(e){
     const existing=await prior();if(existing)return replay(existing);
     if(e.message?.includes('md47-rate'))return fail(429,'操作太快，请稍后再试。');
     if(e.message?.includes('md47-unavailable'))return conflict();
     return busy();
   }
 }
 return async(request,env)=>{
   try{
     const post=request.method==='POST';
     if(!post&&request.method!=='GET')return fail(405,'不支持此请求方式。');
     if(post&&!sameOrigin(request))return fail(403,'请在街区内提交。');
     if(new URL(request.url).search)return fail(400,'请直接打开调解台。');
     const db=env.XILE_WORLD_DB;if(!db)return busy();
     const {user,error,tokenHash}=await currentUser(request,env);if(error)return busy();
     if(post&&!user)return fail(401,'请先登录。');
     const [actor,session]=user?await Promise.all([digest('workshop-actor-v1',user.id),digest('mediation-session-v1',user.id,tokenHash)]):[];
     if(!post)return await read(db,actor,session);
     if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail(415,'请使用 JSON。');
     const b=await parse(request);if(!b)return fail(400,'请核对交接记录。');
     if(b.session!==session)return fail(409,'登录状态已变化，请刷新后重试。');
     return await submit(db,actor,b);
   }catch{return busy()}
 };
})();
async function worldMediationDesk(request,env){return xileMediation47(request,env)}

// M47 • Four public wayfinding kiosks. Private account and jobs ledgers remain read-only.
const m47Wayfinding=(()=>{
 const reply=(body,status=200,opt={})=>json(body,status,{'cache-control':'private, no-store',vary:'Cookie',...opt});
 const fail=(status,error,opt)=>reply({ok:false,error},status,opt);
 const unavailable=()=>fail(503,'暂时无法核对问路亭记录。请稍后刷新。');
 const hash=(...args)=>sha256(JSON.stringify(args));
 const idOK=v=>typeof v==='string'&&/^T1-(6|12|18)(-[A-Z][0-9]){1,3}$/.test(v);
 const stops=['bus','sq','nw','dh'];
 const staff=['pause','resume'];
 const notes={pledge:'已捐出线路图，等待另一位街坊核对。',review:'已揭牌。街坊可以查班次、打印行程了。',pause:'已暂停接件，旧展签保留。',resume:'已恢复接件。'};
 const gates=`SELECT destination,MAX(epoch) AS epoch,operation FROM xile_aid_actions WHERE card IS NULL GROUP BY destination`;
 const board=`SELECT d.route_key AS id,d.material,d.actor=?1 AS mine,
  p.world_ms AS pledged,v.world_ms AS posted,v.actor=?2 AS reviewed,
  v.elapsed,v.waiting
  FROM xile_jobs_events d
  LEFT JOIN xile_aid_actions p ON p.card=d.route_key AND p.operation='pledge' AND p.card IS NOT NULL
  LEFT JOIN xile_aid_actions v ON v.card=d.route_key AND v.operation='review' AND v.card IS NOT NULL
  WHERE d.action='draw' AND d.outcome='drawn' AND d.route_key IS NOT NULL
    AND d.route_key LIKE 'T1-%' AND (d.actor=?1 OR p.card IS NOT NULL)
  ORDER BY COALESCE(v.world_ms,p.world_ms,d.world_ms) DESC,d.route_key LIMIT 128`;
 // Closure/reopening and contribution writes are serialized by one SQL statement.
 // Epoch lock invalidates an old screen even if the kiosk has already reopened.
 const append=`WITH last AS (
  SELECT operation,epoch,world_ms FROM xile_aid_actions WHERE destination=?4 AND card IS NULL ORDER BY epoch DESC LIMIT 1
 ), state AS (SELECT COALESCE((SELECT epoch FROM last),0) AS epoch,COALESCE((SELECT operation FROM last),'resume') AS gate,
   COALESCE((SELECT world_ms FROM last),0) AS since)
 INSERT INTO xile_aid_actions(actor,receipt,proof,destination,operation,epoch,card,elapsed,waiting,world_ms,server_ms)
 SELECT ?1,?2,?3,?4,?5,s.epoch+(?7 IS NULL),?7,?8,?9,c.world_ms,c.server_ms
 FROM state s CROSS JOIN xile_world_now c
 WHERE s.epoch=?6 AND c.world_ms>=MAX(s.since,?10) AND c.day_index=c.floor_day_index
 AND NOT EXISTS(SELECT 1 FROM xile_aid_actions WHERE actor=?1 AND server_ms>c.server_ms-60000 ORDER BY server_ms DESC LIMIT 1 OFFSET 11)
 AND (
  (?7 IS NULL AND ?11=1 AND ((s.gate='resume' AND ?5='pause') OR (s.gate='pause' AND ?5='resume')))
  OR (?7 IS NOT NULL AND s.gate='resume' AND EXISTS (
    SELECT 1 FROM xile_jobs_events d WHERE d.route_key=?7 AND d.action='draw' AND d.outcome='drawn'
      AND d.material=?13 AND d.world_ms<=c.world_ms AND (
      (?5='pledge' AND d.actor=?12) OR
      (?5='review' AND d.actor<>?12 AND EXISTS(SELECT 1 FROM xile_aid_actions p WHERE p.card=?7
        AND p.operation='pledge' AND p.destination=?4 AND p.actor<>?1 AND p.world_ms<=c.world_ms))
     )
  ))
 )
 ON CONFLICT DO NOTHING RETURNING operation,world_ms`;
 function inspect(raw,id){
   const item=JSON.parse(raw),legs=item.legs;
   if(!idOK(id)||item.id!==id||!Array.isArray(legs)||!legs.length||legs.length>3||
      id!=='T1-'+item.start+'-'+legs.map(l=>l.line).join('-'))throw Error('edition');
   let waiting=0;
   for(const [i,l] of legs.entries()){
     if(!stops.includes(l.from)||!stops.includes(l.to)||!Number.isInteger(l.leave)||!Number.isInteger(l.arrive)
      ||l.leave<0||l.arrive<=l.leave||l.arrive>1440)throw Error('legs');
     if(i){
       if(legs[i-1].to!==l.from||l.leave<=legs[i-1].arrive)throw Error('connection');
       waiting+=l.leave-legs[i-1].arrive;
     }
   }
   return {legs,stop:legs.at(-1).to,elapsed:legs.at(-1).arrive-legs[0].leave,waiting};
 }
 function itinerary(legs,schedule,now){
   let time=now+transitLead;
   const result=[];
   for(const l of legs){
     const v=schedule.find(s=>s.line===l.line&&s.from===l.from&&s.to===l.to&&s.departure>time);
     if(!v)return [];
     result.push({line:v.line,from:v.from,to:v.to,departure:v.departure,arrival:v.arrival});
     time=v.arrival+transitChange;
   }
   return result;
 }
 async function read(db,who){
   const now=await worldNowMs(db);
   const [g,b]=await db.batch([db.prepare(gates),db.prepare(board).bind(who?.jobs||'',who?.actor||'')]);
   const stations=stops.map(id=>{
     const h=g.results.find(a=>a.destination===id);
     return {id,name:transitStops[id],paused:h?.operation==='pause',epoch:h?.epoch||0};
   });
   const schedule=transitSchedule(now);
   const entries=b.results.map(rec=>{
     const {legs,stop}=inspect(rec.material,rec.id);
     const isPublic=rec.posted!==null;
     return {id:rec.id,stop,legs,mine:!!rec.mine,reviewed:!!rec.reviewed,pledged:rec.pledged,posted:rec.posted,
       elapsed:rec.elapsed,waiting:rec.waiting,next:isPublic?itinerary(legs,schedule,now):[]};
   });
   return reply({ok:true,signedIn:!!who,canManage:!!who?.manage,context:who?.context||null,worldMs:now,stations,entries});
 }
 async function parse(req){
   const r=req.body?.getReader();if(!r)return null;
   const buf=new Uint8Array(512);let n=0;
   try{
     for(;;){
       const {done,value}=await r.read();if(done)break;
       if(n+value.length>buf.length){r.cancel().catch(()=>{});return null}
       buf.set(value,n);n+=value.length;
     }
     const b=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(buf.subarray(0,n)));
     if(!b||!['pledge','review',...staff].includes(b.op)||!stops.includes(b.stop)||
       typeof b.requestId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(b.requestId)
       ||!Number.isSafeInteger(b.epoch)||b.epoch<0||b.epoch>2147483646||typeof b.context!=='string'||!/^[a-f0-9]{24}$/.test(b.context))return null;
     const keys=['op','requestId','context','stop','epoch'];
     if(!staff.includes(b.op)){if(!idOK(b.card))return null;keys.push('card')}
     if(b.op==='review'){
       if(![b.elapsed,b.waiting].every(n=>Number.isInteger(n)&&n>=0&&n<=1440))return null;
       keys.push('elapsed','waiting');
     }
     return Object.keys(b).length===keys.length&&keys.every(k=>Object.hasOwn(b,k))?b:null;
   }catch{return null}finally{r.releaseLock()}
 }
 async function write(db,who,b){
   const {op,requestId,epoch,stop,card=null,elapsed=null,waiting=null}=b;
   if(staff.includes(op)&&!who.manage)return fail(403,'仅超级管理员能暂停或恢复接件。');
   const receipt=await hash('aid:req:1',who.actor,requestId);
   const proof=await hash('aid:body:1',receipt,op,epoch,stop,card,elapsed,waiting);
   const finish=(v,replayed)=>reply({ok:true,replayed,op:v.operation,at:v.world_ms,message:notes[v.operation]},replayed?200:201);
   const existing=async()=>{
     const v=await db.prepare('SELECT operation,world_ms,proof FROM xile_aid_actions WHERE actor=? AND receipt=?').bind(who.actor,receipt).first();
     return v?equalText(v.proof,proof)?finish(v,true):fail(409,'此操作编号已使用。'):null;
   };
   const replay=await existing();if(replay)return replay;
   let material=null;
   if(card){
     const src=await db.prepare(`SELECT d.material FROM xile_jobs_events d WHERE d.route_key=?1 AND d.action='draw' AND d.outcome='drawn'
        AND ((?2='pledge' AND d.actor=?3) OR (?2='review' AND d.actor<>?3 AND EXISTS(
         SELECT 1 FROM xile_aid_actions a WHERE a.card=?1 AND a.operation='pledge' AND a.destination=?4)))`)
         .bind(card,op,who.jobs,stop).first();
     if(!src)return fail(409,'没有可用的图卡，或你是这张图的制作者。');
     material=src.material;
     const source=inspect(material,card);
     if(stop!==source.stop)return fail(409,'图卡与站点不匹配。');
     if(op==='review'&&(source.elapsed!==elapsed||source.waiting!==waiting))
       return fail(422,'请按原图核对。总时长含等车，换乘等待只算中间站。');
   }
   for(let i=0;i<2;i++){
     const now=await worldNowMs(db);
     const row=await db.prepare(append).bind(who.actor,receipt,proof,stop,op,epoch,card,elapsed,waiting,now,
        Number(who.manage),who.jobs,material).first();
     if(row)return finish(row,false);
     const prior=await existing();if(prior)return prior;
     const gate=await db.prepare(`SELECT c.day_index,c.floor_day_index,c.server_ms,
       (SELECT server_ms+60000 FROM xile_aid_actions WHERE actor=? AND server_ms>c.server_ms-60000 ORDER BY server_ms DESC LIMIT 1 OFFSET 11) AS retry
       FROM xile_world_now c`).bind(who.actor).first();
     if(gate.day_index!==gate.floor_day_index)continue;
     if(gate.retry>gate.server_ms)return fail(429,'提交过快，请稍后再试。',{'retry-after':String(Math.ceil((gate.retry-gate.server_ms)/1000))});
     return fail(409,'问路亭状态已变化。请刷新，查看是否暂停接件或已完成。');
   }
   return unavailable();
 }
 return async(req,env)=>{
   try{
     const post=req.method==='POST';
     if(!post&&req.method!=='GET')return fail(405,'不支持此操作。',{allow:'GET, POST'});
     if(post&&!sameOrigin(req))return fail(403,'请从本站提交。');
     if(new URL(req.url).search)return fail(400,'不接受额外参数。');
     const db=env.XILE_WORLD_DB;if(!db)return unavailable();
     const {user,error,tokenHash}=await currentUser(req,env);
     if(error)return unavailable();
     if(post&&!user)return fail(401,'请先登录。');
     const who=user?{actor:await hash('aid:actor:1',user.id),jobs:await hash('jobs:account:v1',user.id),
       context:(await hash('aid:viewer:1',tokenHash,user.id)).slice(0,24),manage:!!env.XILE_OWNER_UID&&env.XILE_OWNER_UID===user.id}:null;
     if(!post)return await read(db,who);
     if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail(415,'仅接收 JSON。');
     if(Number(req.headers.get('content-length'))>512)return fail(413,'请求过长。');
     const body=await parse(req);if(!body)return fail(400,'请核对图卡和提交内容。');
     if(!equalText(body.context,who.context))return fail(409,'登录身份已变化。请刷新。');
     return await write(db,who,body);
   }catch{return unavailable()}
 };
})();
async function worldMutualAid(request,env){return m47Wayfinding(request,env)}

// Advisory hearings. No election binding. Read the adopted plan from city-notices by its stable index.
const xileHearings47=(()=>{
 const send=(d,status=200)=>json(d,status,{'cache-control':'private, no-store',vary:'Cookie'});
 const fail=(s,error)=>send({ok:false,error},s);
 const unavailable=()=>fail(503,'听证记录暂不可用，请稍后再试。');
 const conflict=()=>fail(409,'未能办理。请刷新核对采纳状态、意见版次和截止时间。');
 const digest=(...args)=>sha256(JSON.stringify(args));
 const uid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
 const agenda=t=>({issue:t.topic,plan:t.plan,adopted:t.ended});
 const select=`WITH latest AS MATERIALIZED (
    SELECT * FROM xile_ph47_meeting ORDER BY opened DESC,id LIMIT 32
  )
  SELECT m.*,t.issue AS topic,t.plan,t.ended,p.position,p.basis,p.revision,p.updated
    FROM latest m JOIN xile_notice_tickets t ON t.id=m.ticket AND t.stage='adopt'
    LEFT JOIN xile_ph47_opinion p ON p.meeting=m.id AND p.actor=?1
    ORDER BY m.opened DESC,m.id`;
 const available=`WITH tickets AS MATERIALIZED (
   SELECT id,issue AS topic,plan,ended,stage FROM xile_notice_tickets
   WHERE owner=?1 AND ended IS NOT NULL ORDER BY (ended IS NULL) DESC,opened DESC,id LIMIT 40
 ) SELECT id,topic,plan,ended FROM tickets WHERE stage='adopt'
    AND NOT EXISTS(SELECT 1 FROM xile_ph47_meeting m WHERE m.ticket=tickets.id)
    ORDER BY ended DESC,id LIMIT 16`;
 async function view(db,actor,session){
   const worldMs=await worldNowMs(db);
   const [sessions,tickets]=await db.batch([db.prepare(select).bind(actor),...(actor?[db.prepare(available).bind(actor)]:[])]);
   const meetings=sessions.results.map(m=>{
     const closed=worldMs>=m.cutoff;
     const present=m.support+m.scope+m.cost;
     if(present!==m.issue+m.reply+m.missing)throw Error();
     return {id:m.id,...agenda(m),opens:m.opened,closes:m.cutoff,closed,
       mine:m.revision?{position:m.position,basis:m.basis,updated:m.updated,revision:m.revision}:null,
       attendance:closed?present:null,
       tally:closed&&present>=3?{support:m.support,scope:m.scope,cost:m.cost,issue:m.issue,reply:m.reply,missing:m.missing,questions:m.scope+m.cost}:null};
   });
   return send({ok:true,authenticated:!!actor,session,worldMs,meetings,available:(tickets?.results||[]).map(t=>({ticket:t.id,...agenda(t)}))});
 }
 async function parse(request){
   const reader=request.body?.getReader();if(!reader)return;
   const buf=new Uint8Array(768);let n=0;
   try{
     for(;;){
       const {done,value}=await reader.read();if(done)break;
       if(n+value.length>buf.length){reader.cancel().catch(()=>{});return}
       buf.set(value,n);n+=value.length;
     }
     const x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)));
     if(!x||!uid(x.requestId)||typeof x.session!=='string')return;
     const keys=Object.keys(x).length;
     if(x.action==='open'&&keys===4&&uid(x.ticket))return x;
     if(x.action==='speak'&&keys===7&&uid(x.meeting)&&Number.isInteger(x.prev)&&x.prev>=0&&x.prev<20
      &&['support','scope','cost'].includes(x.position)&&['issue','reply','missing'].includes(x.basis))return x;
   }catch{}finally{reader.releaseLock()}
 }
 async function write(db,actor,x){
   const opening=x.action==='open';
   const [key,intent]=await Promise.all([digest('hearing-key-v1',actor,x.requestId),
     digest('hearing-command-v1',x.action,x.ticket,x.meeting,x.position,x.basis,x.prev)]);
   const prior=()=>db.prepare('SELECT intent,meeting FROM xile_ph47_action WHERE actor=? AND key_hash=?').bind(actor,key).first();
   const replay=r=>r?.intent===intent?send({ok:true,replayed:true,meeting:r.meeting}):conflict();
   const old=await prior();if(old)return replay(old);
   const now=await worldNowMs(db);
   try{
     const row=await db.prepare(`INSERT INTO xile_ph47_action(actor,key_hash,intent,meeting,ticket,position,basis,prev,world_ms,server_ms)
      SELECT ?1,?2,?3,?4,?5,?6,?7,?8,world_ms,server_ms FROM xile_world_now WHERE world_ms>=?9
        AND NOT EXISTS(SELECT 1 FROM xile_ph47_action WHERE actor=?1 AND key_hash=?2) RETURNING meeting`)
       .bind(actor,key,intent,opening?crypto.randomUUID():x.meeting,x.ticket??null,x.position??null,x.basis??null,x.prev??0,now).first();
     return row?send({ok:true,replayed:false,meeting:row.meeting},201):replay(await prior());
   }catch(e){
     const previous=await prior();if(previous)return replay(previous);
     if(e.message?.includes('ph-rate'))return fail(429,'操作过快，请稍后再试。');
     if(e.message?.includes('ph-conflict'))return conflict();
     return unavailable();
   }
 }
 return async (request,env)=>{
   try{
     const post=request.method==='POST';
     if(!post&&request.method!=='GET')return fail(405,'不支持此请求方式。');
     if(post&&!sameOrigin(request))return fail(403,'请从街区内提交。');
     if(new URL(request.url).search)return fail(400,'请直接打开听证厅。');
     const db=env.XILE_WORLD_DB;if(!db)return unavailable();
     const {user,error,tokenHash}=await currentUser(request,env);if(error)return unavailable();
     if(post&&!user)return fail(401,'请先登录。');
     const [actor,session]=user?await Promise.all([digest('city-notices-v1','account',user.id),digest('hearing-session-v1',user.id,tokenHash)]):[null,null];
     if(!post)return await view(db,actor,session);
     if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail(415,'请使用 JSON。');
     const b=await parse(request);if(!b)return fail(400,'请核对议题与意见。');
     if(b.session!==session)return fail(409,'登录已变更，请重新打开听证厅。');
     return await write(db,actor,b);
   }catch{return unavailable()}
 };
})();
async function worldPublicHearings(request,env){return xileHearings47(request,env)}

// Voluntary virtual civic petitions. Public receipts only, never an election or a real-world submission.
const worldCivicPetitions=(()=>{
  const themes=[
   ['夜行接驳','在末班车到站后保留一班接驳车。'],
   ['共享书架','允许在任一社区阅览室归还借阅的书。'],
   ['市集摊位','为首次参加周末市集的摊主保留轮候名额。'],
   ['社区运动','每周为居民预留一段免费使用球场的时间。'],
   ['雨天借伞','允许在不同公交站间借还公用雨伞。'],
   ['旧物修理','每月开放一次社区修理工坊，预约使用共用工具。']
  ];
  const scopes=[['银杏路',3],['全市',5]];
  const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
  const respond=(data,status=200,headers={})=>json(data,status,{'cache-control':'private, no-store',vary:'Cookie',...headers});
  const reject=(error,status)=>respond({ok:false,error},status);
  async function read(request){
    if(!request.body||request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return;
    const reader=request.body.getReader(),buf=new Uint8Array(768);
    try{
      let n=0;
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        if(n+value.length>buf.length){reader.cancel().catch(()=>{});return}
        buf.set(value,n);n+=value.length;
      }
      const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)));
      if(!body||!uuid(body.requestId))return;
      const {op,requestId,session,topic,scope,file,revision}=body;
      if(Object.keys(body).length!==5||typeof session!=='string'||!/^[a-f0-9]{64}$/.test(session))return;
      if(op==='open'&&Number.isInteger(topic)&&topic>=0&&topic<themes.length&&[0,1].includes(scope))
        return {op,requestId,session,topic,scope};
      if((op==='sign'||op==='retract')&&uuid(file)&&Number.isSafeInteger(revision)&&revision>=0)
        return {op,requestId,session,file,revision};
    }catch{}finally{reader.releaseLock()}
  }
  const count='(SELECT COUNT(*) FROM xile_cp_signatures WHERE file=f.id AND active=1)';
  const publicCols='f.id,f.topic,f.scope,f.threshold,f.opened,f.closes,f.sent,f.receipt,'+count+' total';
  const slots=themes.flatMap((_,i)=>scopes.map((_,j)=>'('+i+','+j+')')).join(',');
  async function list(db,actor,session){
    // Each of the 12 combinations has at most one currently circulating issue.
    const [time,items,receipts,opened]=await db.batch([
      db.prepare('SELECT * FROM xile_world_now'),
      db.prepare(`WITH slots(t,s) AS (VALUES ${slots}) SELECT ${publicCols},
        EXISTS(SELECT 1 FROM xile_cp_events WHERE file=f.id AND actor=?1 AND op='open') mine,
        COALESCE(a.active,0) signed, COALESCE(a.revision,0) revision
        FROM slots x JOIN xile_cp_files f ON f.id=(SELECT id FROM xile_cp_files WHERE topic=x.t AND scope=x.s ORDER BY opened DESC LIMIT 1)
        LEFT JOIN xile_cp_signatures a ON a.file=f.id AND a.actor=?1 ORDER BY f.opened DESC,f.id`).bind(actor),
      db.prepare('SELECT '+publicCols+' FROM xile_cp_files f WHERE f.sent IS NOT NULL ORDER BY f.sent DESC,f.id LIMIT 12'),
      db.prepare("SELECT 1 FROM xile_cp_events e CROSS JOIN xile_world_now w WHERE actor=? AND op='open' AND day=w.day_index").bind(actor)
    ]);
    const {worldMs,rate}=worldSnapshotFromDb(time.results[0]);
    for(const r of [...items.results,...receipts.results])if(r.sent!==null&&r.total!==r.threshold)throw Error('unverified count');
    return respond({ok:true,worldMs,rate,session,signedIn:!!actor,themes,scopes,opened:!!opened.results.length,
      items:items.results,receipts:receipts.results});
  }
  async function write(db,actor,b){
    const {requestId,...data}=b,intent=await sha256(JSON.stringify(data));
    const prior=async()=>{
      const old=await db.prepare('SELECT intent,file FROM xile_cp_events WHERE actor=? AND nonce=?').bind(actor,requestId).first();
      return !old?null:old.intent===intent?respond({ok:true,replayed:true,file:old.file}):reject('操作编号已使用。',409);
    };
    const replay=await prior();if(replay)return replay;
    const creating=b.op==='open',signing=b.op==='sign',file=creating?crypto.randomUUID():b.file;
    const from=creating?'':' CROSS JOIN xile_cp_files f LEFT JOIN xile_cp_signatures s ON s.file=f.id AND s.actor=?1';
    const guard=creating?`w.world_ms<=253402012799999
      AND NOT EXISTS(SELECT 1 FROM xile_cp_events WHERE actor=?1 AND op='open' AND day=w.day_index)
      AND COALESCE((SELECT closes FROM xile_cp_files WHERE topic=?6 AND scope=?7 ORDER BY opened DESC LIMIT 1),0)<=w.world_ms`
      :`f.id=?5 AND f.sent IS NULL AND w.world_ms>=f.opened AND w.world_ms<f.closes
       AND COALESCE(s.revision,0)=?9 AND COALESCE(s.active,0)=${signing?0:1} AND ${count}<f.threshold`;
    const sql=`INSERT INTO xile_cp_events(actor,nonce,intent,op,file,world,realtime,day,topic,scope,stamp)
      SELECT ?1,?2,?3,?4,?5,w.world_ms,w.server_ms,w.day_index,?6,?7,?8
      FROM xile_world_now w${from} WHERE ${guard}
        AND NOT EXISTS(SELECT 1 FROM xile_cp_events WHERE actor=?1 AND nonce=?2)
        AND NOT EXISTS(SELECT 1 FROM xile_cp_events WHERE actor=?1 AND realtime>w.server_ms-60000 LIMIT 1 OFFSET 11)`;
    const args=[actor,requestId,intent,b.op,file,b.topic??null,b.scope??null,signing?crypto.randomUUID():null];
    if(!creating)args.push(b.revision);
    const result=await db.prepare(sql).bind(...args).run();
    if(!result.meta.changes)return await prior()||reject('联署状态已变化、议题在窗口内，或操作过快，请刷新核对。',409);
    return respond({ok:true,replayed:false,file},201);
  }
  return async(request,env)=>{
    if(!['GET','POST'].includes(request.method))return respond({error:'不支持此请求。'},405,{allow:'GET, POST'});
    const posting=request.method==='POST';
    if(posting&&!sameOrigin(request))return reject('请从本站操作。',403);
    if(!env.XILE_WORLD_DB)return reject('联署台暂不可用。',503);
    try{
      const {user,error}=await currentUser(request,env);
      if(error)return reject('账户服务暂不可用。',503);
      const actor=typeof user?.id==='string'&&user.id?await sha256('xile:cp:private:'+user.id):null;
      const session=actor?await sha256('xile:cp:context:'+actor):null;
      const search=new URL(request.url).searchParams;
      if(search.size){
        const code=search.get('receipt');
        if(posting||!uuid(code)||search.size!==1)return reject('请核对回执编号。',400);
        const r=await env.XILE_WORLD_DB.prepare('SELECT '+publicCols+' FROM xile_cp_files f WHERE f.receipt=? AND f.sent IS NOT NULL').bind(code).first();
        if(!r||r.total!==r.threshold)return reject('未找到可核验的送审回执。',404);
        return respond({ok:true,themes,scopes,receipt:r});
      }
      if(!posting)return await list(env.XILE_WORLD_DB,actor,session);
      if(!actor)return reject('请先登录。',401);
      const b=await read(request);if(!b)return reject('请核对议题、范围或联署状态。',400);
      if(b.session!==session)return reject('登录账户已变化，请刷新。',409);
      return await write(env.XILE_WORLD_DB,actor,b);
    }catch{return reject('未能确认联署，请刷新重试。',503)}
  };
})();

// M47 • Independent public service kiosk. The quota only funds display slots.
const m47DisplayBudget=(()=>{
 const capacity=10,hour=3600000;
 const services={transit:{label:'交通站',href:'/transit'},calendar:{label:'活动日历',href:'/community-calendar'},jobs:{label:'招募站',href:'/jobs'}};
 const reasons={reduce:'请缩短时间或减少栏位',timing:'本时段已有安排',priority:'优先保留给其他服务'};
 const messages={submit:'提案已登记。通过审核才会使用配额。',withdraw:'已撤回，未使用配额。',approve:'已分配展位，公告已经刊出。',decline:'已退回，未使用配额。'};
 const tell=(body,status=200,more={})=>json(body,status,{'cache-control':'private, no-store',vary:'Cookie',...more});
 const fail=(status,error,more)=>tell({ok:false,error},status,more);
 const offline=()=>fail(503,'暂时无法核对展示配额。请稍后刷新。');
 const hash=(...v)=>sha256(JSON.stringify(v));
 const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
 const school=`SELECT COUNT(*) AS n FROM xile_study_events WHERE course_id='street-101' AND actor_key=? AND passed=1 AND step BETWEEN 0 AND 3`;
 const records=`SELECT p.day,p.service,p.hours,p.slots,p.proposal,p.world_ms AS opened,p.actor=?1 AS mine,
   q.op AS outcome,q.world_ms AS decided,q.actor=?1 AS acted,q.comment
   FROM xile_board_events p LEFT JOIN xile_board_events q ON p.proposal=q.proposal AND q.op<>'submit'
   WHERE p.op='submit' AND p.day BETWEEN ?2-1 AND ?2 ORDER BY p.world_ms DESC,p.proposal LIMIT 64`;
 const times=ms=>{const x=Math.floor((ms+28800000)/60000);return String(Math.floor(x/60)%24).padStart(2,'0')+':'+String(x%60).padStart(2,'0')};
 async function read(db,who){
   const t=await readWorldClock(db),day=t.dayIndex,worldMs=t.worldMs;
   const [rows,learn]=await db.batch([db.prepare(records).bind(who?.actor||'',day),db.prepare(school).bind(who?.study||'')]);
   let used=0;
   const plans=rows.results.map(p=>{
     const units=p.hours*p.slots;
     if(p.day===day&&p.outcome==='approve')used+=units;
     const expires=p.outcome==='approve'?p.decided+hour*p.hours:null;
     return {id:p.proposal,service:p.service,hours:p.hours,slots:p.slots,units,day:p.day,opened:p.opened,
       mine:!!p.mine,acted:!!p.acted,outcome:p.outcome||(p.day===day?'pending':'expired'),
       comment:p.comment,decided:p.decided,expires,active:expires!==null&&expires>worldMs&&p.day===day};
   });
   const live=plans.filter(p=>p.active);
   const panels=[];
   for(const p of live){
     const count=p.slots;
     let items=[];
     if(p.service==='transit'){
       items=transitSchedule(worldMs).filter(s=>s.departure>worldMs+transitLead).slice(0,count).map(s=>({
         title:transitStops[s.from]+' → '+transitStops[s.to],detail:s.line+' · '+times(s.departure)+' 发车，余位请查交通站',at:s.departure}));
     }else if(p.service==='calendar'){
       const list=await db.prepare(`SELECT e.kind,e.start_ms,e.capacity,
        (SELECT COUNT(*) FROM xile_gather_guests g WHERE g.eid=e.id) AS guests
        FROM xile_gather_events e WHERE e.cancelled=0 AND e.start_ms>? ORDER BY e.start_ms,e.id LIMIT ?`).bind(worldMs,count).all();
       const names={'book-club':'街坊读书会','park-walk':'公园散步','photo-meet':'街景摄影交流'};
       items=list.results.map(x=>({title:names[x.kind],detail:'可报名 '+(x.capacity-x.guests-1)+' 人',at:x.start_ms}));
     }else{
       const list=await db.prepare(`SELECT d.material,d.world_ms FROM xile_jobs_events d
          WHERE d.route_key IS NOT NULL AND d.action='draw' AND d.outcome='drawn' AND d.world_ms<=?
          AND NOT EXISTS(SELECT 1 FROM xile_jobs_events a WHERE a.route_key=d.route_key AND a.action='catalogue' AND a.route_key IS NOT NULL)
          ORDER BY d.world_ms DESC,d.route_key LIMIT ?`).bind(worldMs,count).all();
       items=list.results.map(x=>{const {legs}=JSON.parse(x.material);return {title:transitStops[legs[0].from]+' → '+transitStops[legs.at(-1).to],
         detail:'招募编目志愿者 · '+legs.map(l=>l.line).join(' / '),at:x.world_ms}});
     }
     panels.push({service:p.service,id:p.id,slots:p.slots,expires:p.expires,items});
   }
   return tell({ok:true,worldMs,day,rate:t.rate,closes:(day+1)*86400000-28800000,capacity,used,services,reasons,
    context:who?.context||null,qualified:!!who&&learn.results[0].n===4,signedIn:!!who,plans,panels});
 }
 async function payload(req){
   const r=req.body?.getReader();if(!r)return null;
   const buf=new Uint8Array(512);let n=0;
   try{
     for(;;){
       const {done,value}=await r.read();if(done)break;
       if(n+value.length>buf.length){r.cancel().catch(()=>{});return null}
       buf.set(value,n);n+=value.length;
     }
     const b=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(buf.subarray(0,n)));
     if(!b||typeof b.op!=='string'||!Object.hasOwn(messages,b.op)||!uuid(b.requestId)||!Number.isSafeInteger(b.day)||b.day<0||b.day>3000000||
       typeof b.context!=='string'||!/^[a-f0-9]{24}$/.test(b.context))return null;
     const keys=['op','requestId','context','day'];
     if(b.op==='submit'){
       if(typeof b.service!=='string'||!Object.hasOwn(services,b.service)||![1,2,3].includes(b.hours)||![1,2].includes(b.slots))return null;
       keys.push('service','hours','slots');
     }else{
       if(!uuid(b.id))return null;keys.push('id');
       if(b.op==='decline'){
         if(typeof b.comment!=='string'||!Object.hasOwn(reasons,b.comment))return null;
         keys.push('comment');
       }
     }
     return Object.keys(b).length===keys.length&&keys.every(k=>Object.hasOwn(b,k))?b:null;
   }catch{return null}finally{r.releaseLock()}
 }
 // Day boundary, approver identity, school record, total allocation, service
 // availability and the immutable receipt are checked inside this INSERT.
 const append=`WITH target AS (
   SELECT ?7 AS service,?8 AS hours,?9 AS slots,NULL AS actor,0 AS opened WHERE ?4='submit'
   UNION ALL SELECT service,hours,slots,actor,world_ms FROM xile_board_events
    WHERE op='submit' AND proposal=?5 AND day=?6 AND ?4<>'submit'
 ), room AS (
   SELECT ?13-COALESCE(SUM(hours*slots),0) AS left FROM xile_board_events WHERE op='approve' AND day=?6
 )
 INSERT INTO xile_board_events(actor,nonce,proof,proposal,op,service,hours,slots,comment,day,world_ms,server_ms)
 SELECT ?1,?2,?3,?5,?4,t.service,t.hours,t.slots,?10,c.day_index,c.world_ms,c.server_ms
 FROM xile_world_now c CROSS JOIN target t CROSS JOIN room r
 WHERE c.day_index=?6 AND c.day_index=c.floor_day_index AND c.world_ms>=MAX(?11,t.opened)
 AND NOT EXISTS(SELECT 1 FROM xile_board_events WHERE actor=?1 AND server_ms>c.server_ms-60000 ORDER BY server_ms DESC LIMIT 1 OFFSET 11)
 AND NOT EXISTS(SELECT 1 FROM xile_board_events WHERE proposal=?5 AND op<>'submit')
 AND (?4 IN ('withdraw','decline') OR (
   r.left>=t.hours*t.slots AND c.world_ms+t.hours*3600000<=(?6+1)*86400000-28800000
 ))
 AND (
 (?4='submit'
    AND (SELECT COUNT(*) FROM xile_board_events WHERE day=?6 AND op='submit')<32
    AND (SELECT COUNT(*) FROM xile_board_events WHERE day=?6 AND actor=?1 AND op='submit')<3
    AND NOT EXISTS(SELECT 1 FROM xile_board_events a WHERE a.day=?6 AND a.op='submit' AND a.actor=?1
      AND NOT EXISTS(SELECT 1 FROM xile_board_events b WHERE b.proposal=a.proposal AND b.op<>'submit')))
 OR (?4='withdraw' AND t.actor=?1)
 OR (?4 IN ('approve','decline') AND t.actor<>?1
   AND (SELECT COUNT(*) FROM xile_study_events WHERE actor_key=?12 AND course_id='street-101'
     AND step BETWEEN 0 AND 3 AND passed=1 AND world_ms<=c.world_ms)=4
   AND (?4='decline' OR NOT EXISTS(SELECT 1 FROM xile_board_events a WHERE a.day=?6 AND a.op='approve'
     AND a.service=t.service AND a.world_ms+a.hours*3600000>c.world_ms)))
 )
 ON CONFLICT DO NOTHING RETURNING op,proposal,world_ms,hours,slots`;
 async function write(db,who,b){
   const {op,requestId,id=null,day,service=null,hours=null,slots=null,comment=null}=b;
   const nonce=await hash('budget:req:1',who.actor,requestId),proof=await hash('budget:body:1',nonce,op,id,day,service,hours,slots,comment);
   const finish=(r,replayed)=>tell({ok:true,replayed,id:r.proposal,op:r.op,at:r.world_ms,
     allocated:r.op==='approve'?r.hours*r.slots:0,message:messages[r.op]},replayed?200:201);
   const proposal=id||crypto.randomUUID();
   const now=await worldNowMs(db);
   const row=await db.prepare(append).bind(who.actor,nonce,proof,op,proposal,day,service,hours,slots,comment,now,who.study,capacity).first();
   if(row)return finish(row,false);
   const prev=await db.prepare(`SELECT e.proof,e.op,e.proposal,e.world_ms,e.hours,e.slots,w.day_index,w.server_ms,
    (SELECT server_ms+60000 FROM xile_board_events WHERE actor=?1 AND server_ms>w.server_ms-60000 ORDER BY server_ms DESC LIMIT 1 OFFSET 11) AS retry
    FROM xile_world_now w LEFT JOIN xile_board_events e ON e.actor=?1 AND e.nonce=?2`).bind(who.actor,nonce).first();
   if(prev.proof)return equalText(prev.proof,proof)?finish(prev,true):fail(409,'此操作编号已使用。');
   if(prev.day_index!==day)return fail(409,'已换期，请刷新本期配额。');
   if(prev.retry>prev.server_ms)return fail(429,'操作较快，请稍后再试。',{'retry-after':String(Math.ceil((prev.retry-prev.server_ms)/1000))});
   if(['approve','decline'].includes(op)&&(await db.prepare(school).bind(who.study).first('n'))!==4)
      return fail(403,'请先完成银杏路生活课。');
   if(op==='submit')return fail(409,'申请未登记。请核对剩余配额、当日时长和待审提案。');
   if(op==='withdraw')return fail(409,'只能撤回本人当日的待审提案。');
   return fail(409,'无法审结。请核对提案状态、独立审核资格、展位时段及剩余配额。');
 }
 return async(req,env)=>{
   try{
     const post=req.method==='POST';
     if(!post&&req.method!=='GET')return fail(405,'不支持此操作。',{allow:'GET, POST'});
     if(post&&!sameOrigin(req))return fail(403,'请从本站提交。');
     if(new URL(req.url).search)return fail(400,'不接受额外参数。');
     const db=env.XILE_WORLD_DB;if(!db)return offline();
     const {user,error,tokenHash}=await currentUser(req,env);
     if(error)return offline();if(post&&!user)return fail(401,'请先登录。');
     const who=user?{actor:await hash('budget:actor:1',user.id),study:await hash('study:account:v1',user.id),
       context:(await hash('budget:viewer:1',tokenHash,user.id)).slice(0,24)}:null;
     if(!post)return await read(db,who);
     if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail(415,'仅接收 JSON。');
     if(Number(req.headers.get('content-length'))>512)return fail(413,'请求过长。');
     const body=await payload(req);if(!body)return fail(400,'请核对申请内容。');
     if(!equalText(body.context,who.context))return fail(409,'登录身份已变化，请刷新。');
     return await write(db,who,body);
   }catch{return offline()}
 };
})();
async function worldBudgetBoard(request,env){return m47DisplayBudget(request,env)}

// M47 mail L1. No external delivery, private message text, polling timers or Cron.
const xileNpcMail47=(()=>{
 const names=/*NAMES*/["岚见","麦穗气泡","遥川","纸月","苏棠","北窗","朝雾拾签","朝雾听潮","朝雾沏茶","朝雾折页","朝雾数灯","朝雾捡句","桥湾拾签","桥湾听潮","桥湾沏茶","桥湾折页","桥湾数灯","桥湾捡句","栀野拾签","栀野听潮","栀野沏茶","栀野折页","栀野数灯","栀野捡句","枝白拾签","枝白听潮","枝白沏茶","枝白折页","枝白数灯","枝白捡句","浅湾拾签","浅湾听潮","浅湾沏茶","浅湾折页","浅湾数灯","浅湾捡句","松汀拾签","松汀听潮","松汀沏茶","松汀折页","松汀数灯","松汀捡句","方屿拾签","方屿听潮","方屿沏茶","方屿折页","方屿数灯","方屿捡句","鹭枝拾签","鹭枝听潮","鹭枝沏茶","鹭枝折页","鹭枝数灯","鹭枝捡句","云缝拾签","云缝听潮","云缝沏茶","云缝折页","云缝数灯","云缝捡句","江雁拾签","江雁听潮","江雁沏茶","江雁折页","江雁数灯","江雁捡句","青檐拾签","青檐听潮","青檐沏茶","青檐折页","青檐数灯","青檐捡句","柳晴拾签","柳晴听潮","柳晴沏茶","柳晴折页","柳晴数灯","柳晴捡句","野杉拾签","野杉听潮","野杉沏茶","野杉折页","野杉数灯","野杉捡句","澄溪拾签","澄溪听潮","澄溪沏茶","澄溪折页","澄溪数灯","澄溪捡句","湖灯拾签","湖灯听潮","湖灯沏茶","湖灯折页","湖灯数灯","湖灯捡句","槐影拾签","槐影听潮","槐影沏茶","槐影折页","槐影数灯","槐影捡句","觅舟拾签","觅舟听潮","觅舟沏茶","觅舟折页","觅舟数灯","觅舟捡句","余澈拾签","余澈听潮","余澈沏茶","余澈折页","余澈数灯","余澈捡句","秋舟拾签","秋舟听潮","秋舟沏茶","秋舟折页","秋舟数灯","秋舟捡句","星埠拾签","星埠听潮","星埠沏茶","星埠折页","星埠数灯","星埠捡句","风帘拾签","风帘听潮","风帘沏茶","风帘折页","风帘数灯","风帘捡句","池霁拾签","池霁听潮","池霁沏茶","池霁折页","池霁数灯","池霁捡句","榆墨拾签","榆墨听潮","榆墨沏茶","榆墨折页","榆墨数灯","榆墨捡句","石岑拾签","石岑听潮","林葭","周栗","方澄","乔粒"]/*ENDNAMES*/;
 const places={shop:'喜乐便利店',bank:'原耽银行',archive:'文学档案馆',reading:'阅读室'};
 const greet={
   'NPC-001':'我是岚见，今天不聊车票，想跟你道声谢。',
   'NPC-002':'嘿，是麦穗气泡！给你留一张小小的便条。',
   'NPC-003':'遥川在这儿。下回散步，要不要再碰个面？',
   'NPC-004':'纸月来信。今天这张书签，留给上次的会面。',
   'NPC-005':'我是苏棠。这回拆开信封的是你啦。',
   'NPC-006':'北窗来问个好。先把模型搁一搁，给你写两句。',
   'NPC-007':'朝雾拾签给你写了张纸条。',
   'NPC-008':'这次没把信留在抽屉里。我是朝雾听潮。',
   'NPC-147':'林葭在这儿。上次的事，我想再说声谢谢。',
   'NPC-148':'周栗来信。你给的主意，我还记得。',
   'NPC-149':'我是方澄。这封信只说上次碰面的事。',
   'NPC-150':'嗨，我是乔粒。给你留了几句话。'
 };
 const invites={shop:'下次碰面，再聊聊店里的事吧。',bank:'哪天有空，咱们再对一对记账的办法？',
    archive:'想不想再一起翻翻旧资料？',reading:'有空再来聊几页书吧。'};
 const send=(d,n=200)=>json(d,n,{'cache-control':'private, no-store',vary:'Cookie'});
 const fail=(n,error)=>send({ok:false,error},n);
 const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s);
 // Consent transitions are monotone under CAS. Disabling always remains available.
 const consent=`INSERT INTO xile_nmail_consent(actor,revision,key,enabled,since,server_ms)
 SELECT ?1,?2+1,?3,?4,w.world_ms,w.server_ms FROM xile_world_now w
 WHERE ?2=coalesce((SELECT MAX(revision) FROM xile_nmail_consent WHERE actor=?1),0)
 AND ?4<>coalesce((SELECT enabled FROM xile_nmail_consent WHERE actor=?1 ORDER BY revision DESC LIMIT 1),0)
 AND (?4=0 OR NOT EXISTS (SELECT 1 FROM xile_nmail_consent WHERE actor=?1 AND server_ms>w.server_ms-60000 LIMIT 1 OFFSET 7))
 ON CONFLICT DO NOTHING RETURNING revision`;
 const current='SELECT revision,enabled,since FROM xile_nmail_consent WHERE actor=? ORDER BY revision DESC LIMIT 1';
 const inbox=`SELECT l.letter,l.uid,l.eligible,l.delivered,l.seen,h.topic,h.feedback,h.place,h.world_ms AS at,
      EXISTS(SELECT 1 FROM xile_diary_events p WHERE p.actor=h.actor AND p.npc_uid=h.npc_uid AND p.starts=h.starts AND p.verb='promise') AS kept
   FROM xile_nmail_letters l JOIN xile_diary_events h ON h.actor=l.actor AND h.receipt=l.receipt
   WHERE l.actor=? AND h.verb='help' AND l.uid=h.npc_uid ORDER BY l.delivered DESC LIMIT 20`;
 // Server truth sampled in the same insert as the duplicate, cursor, unread and quiet-period checks.
 // First opt-in explicitly includes up to 7 days' prior help. Rejoining covers only new help.
 const deliver=`INSERT INTO xile_nmail_letters(actor,letter,receipt,revision,uid,eligible,delivered)
 SELECT ?1,?2,h.receipt,c.revision,h.npc_uid,h.ends+3600000,w.world_ms
 FROM xile_world_now w CROSS JOIN xile_nmail_consent c CROSS JOIN xile_diary_events h
 WHERE c.actor=?1 AND c.enabled=1 AND c.revision=?3
   AND ?3=(SELECT MAX(revision) FROM xile_nmail_consent WHERE actor=?1)
   AND ?4=coalesce((SELECT letter FROM xile_nmail_letters WHERE actor=?1 ORDER BY delivered DESC LIMIT 1),'')
   AND w.world_ms>=c.since AND w.world_ms>=?5
   AND NOT EXISTS(SELECT 1 FROM xile_nmail_letters WHERE actor=?1 AND seen IS NULL)
   AND NOT EXISTS(SELECT 1 FROM xile_nmail_letters WHERE actor=?1 AND delivered>w.world_ms-86400000)
   AND h.actor=?1 AND h.verb='help' AND h.version=1
   AND h.world_ms>=MAX(c.since-CASE WHEN c.revision=1 THEN 604800000 ELSE -1 END,w.world_ms-604800000)
   AND h.ends+3600000<=w.world_ms
   AND NOT EXISTS(SELECT 1 FROM xile_nmail_letters WHERE actor=?1 AND receipt=h.receipt)
   AND NOT EXISTS(SELECT 1 FROM xile_nmail_letters WHERE actor=?1 AND uid=h.npc_uid AND delivered>w.world_ms-259200000)
 ORDER BY h.world_ms DESC,h.server_ms DESC,h.receipt LIMIT 1
 ON CONFLICT DO NOTHING RETURNING letter`;
 const mark=`UPDATE xile_nmail_letters SET seen=w.world_ms FROM xile_world_now w
 WHERE actor=?1 AND letter=?2 AND seen IS NULL AND w.world_ms>=delivered RETURNING letter`;
 function show(r){
   const name=names[Number(r.uid.slice(4))-1];if(!name||!places[r.place])throw Error();
   return {...r,kept:!!r.kept,name,place:places[r.place],greeting:greet[r.uid]||'你好，我是'+name+'。还记得咱们上回见面吗？',
     invite:invites[r.place]};
 }
 async function get(db,viewer,actor){
   const worldMs=await worldNowMs(db);
   if(!actor)return send({ok:true,authenticated:false,worldMs,viewer:null});
   const [state,box]=await db.batch([db.prepare(current).bind(actor),db.prepare(inbox).bind(actor)]);
   const p=state.results[0],letters=box.results.map(show);
   return send({ok:true,authenticated:true,worldMs,viewer,revision:p?.revision||0,enabled:!!p?.enabled,
     since:p?.since??null,letters});
 }
 async function parse(req){
   const r=req.body?.getReader();if(!r)return null;
   const bytes=new Uint8Array(384);let n=0;
   try{
    for(;;){
     const {done,value}=await r.read();if(done)break;
     if(value.length+n>bytes.length){r.cancel().catch(()=>{});return null}
     bytes.set(value,n);n+=value.length;
    }
    const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,n)));
    if(!b||typeof b.viewer!=='string')return null;
    const keys=Object.keys(b).length;
    if(b.action==='read'&&keys===3&&uuid(b.letter))return b;
    if(keys!==4||!Number.isSafeInteger(b.revision)||b.revision<0||b.revision>2147483646)return null;
    if(b.action==='sync'&&(b.cursor===''||uuid(b.cursor)))return b;
    if(['on','off'].includes(b.action)&&uuid(b.requestId))return b;
   }catch{return null}finally{r.releaseLock()}
   return null;
 }
 async function post(db,actor,b){
   if(b.action==='read'){
     const row=await db.prepare(mark).bind(actor,b.letter).first();
     if(row)return send({ok:true,replayed:false});
     const prior=await db.prepare('SELECT seen FROM xile_nmail_letters WHERE actor=? AND letter=?').bind(actor,b.letter).first();
     return prior?.seen!=null?send({ok:true,replayed:true}):fail(404,'没有找到这封信。');
   }
   if(b.action==='sync'){
     const now=await worldNowMs(db);
     const r=await db.prepare(deliver).bind(actor,crypto.randomUUID(),b.revision,b.cursor,now).first();
     return send({ok:true,received:!!r},r?201:200);
   }
   const enabled=Number(b.action==='on'),key=await sha256('nmail:v1:'+actor+':'+b.requestId);
   await worldNowMs(db);
   const row=await db.prepare(consent).bind(actor,b.revision,key,enabled).first();
   if(row)return send({ok:true,replayed:false,revision:row.revision},201);
   const saved=await db.prepare('SELECT revision,enabled FROM xile_nmail_consent WHERE actor=? AND key=?').bind(actor,key).first();
   if(saved&&saved.enabled===enabled&&saved.revision===b.revision+1)return send({ok:true,replayed:true,revision:saved.revision});
   return fail(409,'收信设置已变化或切换过快，请刷新确认。');
 }
 return async(req,env)=>{
   try{
    if(!['GET','POST'].includes(req.method))return fail(405,'请求方式不支持。');
    if(new URL(req.url).search)return fail(400,'请核对地址。');
    if(req.method==='POST'&&!sameOrigin(req))return fail(403,'请从本站提交。');
    const {user,error}=await currentUser(req,env),db=env.XILE_WORLD_DB;if(!db||error)throw Error();
    const actor=user?await sha256(JSON.stringify(['diary-v1','actor',user.id])):null;
    const viewer=actor?await sha256('nmail:v1:'+actor):null;
    if(req.method==='GET')return await get(db,viewer,actor);
    if(!actor)return fail(401,'请先登录。');
    if(req.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return fail(415,'请使用 JSON。');
    const b=await parse(req);if(!b)return fail(400,'请核对操作。');
    if(b.viewer!==viewer)return fail(409,'登录变化，请刷新。');
    return await post(db,actor,b);
   }catch{return fail(503,'暂时收不到信，请稍后重试。')}
 };
})();
async function worldNpcMail(request,env){return xileNpcMail47(request,env)}

// Only the club has a precise match between the calendar and an L1 diary location.
// Query public news, calendar and bounded materialized L1 days. Never read player chat or private diary rows.
const xileStreetNotes47=(()=>{
 const send=(x,status=200)=>json(x,status,{'cache-control':'private, no-store',vary:'Cookie'});
 const fail=(code,error)=>send({ok:false,error},code);
 const conflict=()=>fail(409,'来源或登录状态有变化，请重新核对。');
 const digest=(...args)=>sha256(JSON.stringify(args));
 const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
 const DAY=86400000,OFF=28800000,day=t=>Math.floor((t+OFF)/DAY);
 const columns='n.id,n.published,n.removed,g.start_ms AS starts,g.end_ms AS ends,g.cancelled';
 const join=" JOIN xile_gather_events g ON n.kind='gather' AND g.id=n.source_id AND g.kind='book-club' ";
 const active=`WITH recent AS MATERIALIZED (SELECT id,published,removed,kind,source_id FROM xile_news_posts
   WHERE removed IS NULL ORDER BY published DESC,id LIMIT 24)
   SELECT ${columns} FROM recent n ${join} ORDER BY published DESC,n.id`;
 const prior=`SELECT ${columns},c.npc,c.finding,c.calendar,c.seen,c.trace,c.activity,c.saved
   FROM xile_sn47_checks c JOIN xile_news_posts n ON n.id=c.post ${join}
   WHERE c.actor=?1 ORDER BY c.saved DESC,c.receipt LIMIT 32`;
 const calendar=(r,now)=>r.cancelled?'cancelled':now<r.starts?'upcoming':now<r.ends?'running':'elapsed';
 const source=(r,now)=>({post:r.id,published:r.published,starts:r.starts,ends:r.ends,removed:r.removed,current:calendar(r,now)});
 function roster(){return xileNpcLife47.crew.map(({uid,name})=>({uid,name}))}
 async function view(db,actor,session,now){
   const [news,notes]=await db.batch([db.prepare(active),...(actor?[db.prepare(prior).bind(actor)]:[])]);
   return send({ok:true,authenticated:!!actor,session,worldMs:now,people:roster(),news:news.results.map(r=>source(r,now)),
    notes:(notes?.results||[]).map(r=>({...source(r,now),npc:r.npc,finding:r.finding,calendar:r.calendar,seen:r.seen,trace:r.trace,activity:r.activity,saved:r.saved}))});
 }
 async function inspect(db,post,npc,now,session){
   const who=xileNpcLife47.crew.findIndex(p=>p.uid===npc);
   if(who<0)return null;
   const r=await db.prepare(`SELECT ${columns} FROM xile_news_posts n ${join}
      WHERE n.id=? AND n.removed IS NULL AND n.published<=?`).bind(post,now).first();
   if(!r||r.ends-r.starts!==7200000)return null;
   const lo=day(r.starts),hi=day(r.ends-1);
   const windows=[];
   for(let d=lo;d<=hi;d++){
     for(const s of xileDiary47.slots(xileNpcLife47.crew[who].n-1,d)){
       if(s.place==='reading'&&s.starts<r.ends&&s.ends>r.starts)windows.push(s);
     }
   }
   const place=calendar(r,now);
   // A schedule, a cancellation, or a story handed over by the reader is never eyewitness evidence.
   const details={...source(r,now),npc,calendar:place,finding:'none',seen:null,trace:null,activity:null};
   const days=await db.prepare('SELECT day,events FROM xile_nlife_days WHERE day BETWEEN ? AND ? AND version=1 ORDER BY day LIMIT 2').bind(lo,hi).all();
   if(windows.length){
     details.finding=place==='upcoming'||place==='cancelled'?'relay':'unknown';
     if(!r.cancelled){
       for(const span of days.results){
         const events=JSON.parse(span.events);
         for(const [idx,[minute,a,b,where,action]] of events.entries()){
           const at=span.day*DAY-OFF+minute*60000;
           if(where!==2||(a!==who&&b!==who)||at<r.starts||at>=r.ends||at>now||
              !windows.some(s=>at>=s.starts&&at<s.ends))continue;
           if(details.seen!==null&&at>=details.seen)continue;
           details.finding='present';details.seen=at;details.trace='L1-'+span.day+'-'+idx;details.activity=action;
         }
       }
     }
   }
   const proof=await digest('street-check-v1',session,details,days.results.length);
   return {details,proof,count:days.results.length,lo,hi};
 }
 const store=`INSERT INTO xile_sn47_checks(actor,receipt,proof,post,npc,finding,calendar,seen,trace,activity,saved,real_ms)
    SELECT ?1,?2,?3,n.id,?5,?6,?7,?8,?9,?10,w.world_ms,w.server_ms
    FROM xile_news_posts n ${join} CROSS JOIN xile_world_now w
    WHERE n.id=?4 AND n.removed IS NULL AND w.world_ms>=?11 AND n.published<=w.world_ms
      AND (CASE WHEN g.cancelled=1 THEN 'cancelled' WHEN w.world_ms<g.start_ms THEN 'upcoming'
       WHEN w.world_ms<g.end_ms THEN 'running' ELSE 'elapsed' END)=?7
      AND (SELECT count(*) FROM xile_nlife_days WHERE day BETWEEN ?12 AND ?13 AND version=1)=?14
      AND NOT EXISTS(SELECT 1 FROM xile_sn47_checks WHERE actor=?1 AND real_ms>w.server_ms-60000 LIMIT 1 OFFSET 11)
    ON CONFLICT DO NOTHING RETURNING saved`;
 async function handle(db,actor,session,now,b){
   const saving=b?.action==='save';
   if(!b||!uuid(b.post)||typeof b.npc!=='string'||!roster().some(p=>p.uid===b.npc)||b.session!==session||
      (saving?Object.keys(b).length!==6||!uuid(b.requestId)||typeof b.proof!=='string':b.action!=='inspect'||Object.keys(b).length!==4))
      return fail(400,'请核对快讯和街坊，或重新登录。');
   const receipt=saving?await digest('street-receipt-v1',actor,b.requestId):null;
   const known=async()=>{
     const row=await db.prepare('SELECT post,npc,proof,saved FROM xile_sn47_checks WHERE actor=? AND receipt=?').bind(actor,receipt).first();
     if(!row)return null;
     return row.post===b.post&&row.npc===b.npc&&row.proof===b.proof?send({ok:true,replayed:true,saved:row.saved}):conflict();
   };
   if(saving){const replay=await known();if(replay)return replay}
   const q=await inspect(db,b.post,b.npc,now,session);
   if(!q)return conflict();
   if(!saving)return send({ok:true,record:q.details,proof:q.proof});
   if(b.proof!==q.proof)return conflict();
   const x=q.details;
   const row=await db.prepare(store).bind(actor,receipt,q.proof,b.post,b.npc,x.finding,x.calendar,x.seen,x.trace,x.activity,now,q.lo,q.hi,q.count).first();
   if(row)return send({ok:true,replayed:false,saved:row.saved},201);
   return await known()||fail(409,'可能已保存、来源已变或操作过快，请刷新核对。');
 }
 return async(request,env)=>{
   try{
     const post=request.method==='POST';
     if(!post&&request.method!=='GET')return fail(405,'不支持此请求方式。');
     if(post&&!sameOrigin(request))return fail(403,'请从本站提交。');
     if(new URL(request.url).search)return fail(400,'请打开查证簿。');
     const db=env.XILE_WORLD_DB;if(!db)throw Error();
     const {user,error,tokenHash}=await currentUser(request,env);if(error)throw Error();
     if(post&&!user)return fail(401,'请先登录。');
     const [actor,session,now]=await Promise.all([user?digest('street-notes-v1',user.id):null,
       user?digest('street-session-v1',user.id,tokenHash):null,worldNowMs(db)]);
     if(!post)return await view(db,actor,session,now);
     if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail(415,'请使用 JSON。');
     const rd=request.body?.getReader();if(!rd)return fail(400,'缺少快讯。');
     const buf=new Uint8Array(768);let n=0,b;
     try{
       for(;;){
         const {done,value}=await rd.read();if(done)break;
         if(n+value.length>buf.length){rd.cancel().catch(()=>{});return fail(413,'表单过长。')}
         buf.set(value,n);n+=value.length;
       }
       b=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(buf.subarray(0,n)));
     }catch{return fail(400,'请核对表单。')}finally{rd.releaseLock()}
     return await handle(db,actor,session,now,b);
   }catch{return fail(503,'查证簿暂不可用。')}
 };
})();
async function worldStreetNotes(request,env){return xileStreetNotes47(request,env)}

// H1: advisory notes only. No writes to human hearing attendance, NPC life or votes.
const xileHearingBrief47=(()=>{
 const slots={
  platform:['银杏路站',['shop','reading'],['在站牌补上终点站名称','在站台两端增设方向箭头'],['第一次来的人能分清两个方向吗？','站牌和站台的标记能一起更新吗？']],
  interchange:['石桥邮局站',['archive','bank'],['增设换乘步行图','用不同颜色区分线路'],['不靠颜色能找到换乘出口吗？','线路调整后谁来更新指引？']],
  leaves:['公园步道',['shop','archive'],['安排清晨清扫','雨后优先巡查易滑路段'],['晨练和晚归的人都能走得方便吗？','连下几天雨，巡查怎么交接？']],
  bench:['公园长椅',['reading','shop'],['排查松动部件','登记受损座椅并安排检修'],['检修期间附近还有地方坐吗？','登记之后谁来确认已经修好？']],
  slope:['银行入口',['bank','archive'],['核查坡道净宽与扶手','设置无障碍入口指引'],['找得到入口，也能顺利到达柜台吗？','入口的检查结果由谁复核？']],
  crossing:['银杏中学校门',['reading','bank'],['增设声音提示','检查路口引导砖衔接'],['不用听声音也能辨认路口吗？','早晚的人流不同，验收选哪个时段？']]
 };
 const places={reading:'阅读室',bank:'原耽银行',archive:'文学档案馆',shop:'喜乐便利店'};
 const activity={rest:'休息',study:'学习',shift:'帮班',exchange:'交流',trial:'试用主意',draft:'起稿',query:'提出疑点',proof:'校对',correction:'补注',shelf:'上架'};
 const kinds={delivery:'执行条件',access:'使用体验',unknown:'暂不判断'};
 const id=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s);
 const valid=n=>typeof n==='string'&&/^NPC-(00[1-9]|01[0-9]|020|14[789]|150)$/.test(n);
 const send=(x,s=200)=>json(x,s,{'cache-control':'private, no-store',vary:'Cookie'});
 const fail=(s,error)=>send({ok:false,error},s);
 const list=`WITH chosen AS MATERIALIZED (SELECT id,ticket,opened,cutoff FROM xile_ph47_meeting ORDER BY opened DESC,id LIMIT 32)
 SELECT m.id,m.opened,m.cutoff,t.issue,t.plan FROM chosen m JOIN xile_notice_tickets t
 ON t.id=m.ticket AND t.stage='adopt' AND t.ended<=m.opened ORDER BY m.opened DESC,m.id`;
 const stored='SELECT npc,question,source,observed,recorded,place,kind,snapshot,edition FROM xile_hb47_notes WHERE meeting=? ORDER BY npc';
 const show=row=>{const {snapshot,...rest}=row;return {...rest,...JSON.parse(snapshot)}};
 function agenda(row){
  const [site,stops,plans]=slots[row.issue];
  return {id:row.id,opened:row.opened,cutoff:row.cutoff,site,stops,policy:plans[row.plan]};
 }
 function account(m,person,actual,question){
  // Only public observed work; don't read private help, personal chats or choices.
  const p=person.card,e=actual[0],audit=['shift','proof','correction','shelf','query'].includes(e.action);
  const outgoing=p.social+p.curiosity+(e.action==='exchange'?24:0);
  const rigorous=p.diligence*2+(audit?35:0);
  const kind=e.action==='rest'||(actual.length===1&&!audit&&p.curiosity<45)?'unknown':rigorous>outgoing?'delivery':'access';
  const firstPlan={
   platform:['看不清远处站名的人怎么办？','有临时改道时由谁更正终点站名？'],
   interchange:['没有楼梯的换乘路线也会画出来吗？','工程围挡改了路线，步行图怎么改？'],
   leaves:['清晨之后落下的叶子怎么办？','天刚亮就清扫，会和早班人流撞上吗？'],
   bench:['不松动但开裂的坐板算不算？','排查出松动部件后由谁处理？'],
   slope:['门口转弯的空间也量吗？','用什么记录净宽和扶手检查结果？'],
   crossing:['听不清提示音的人怎么过街？','什么时候查提示音和信号灯是否同步？']
  };
  const slot=question==='carry'?1:0,questionText=(m.plan===0?firstPlan[m.issue]:slots[m.issue][3])[slot];
  const work={
   platform:'先在首末班前各查一次站牌。',interchange:'我会按换乘图走一遍，再请下一班接着核。',
   leaves:'得把清扫和巡查交给具体的班次。',bench:'每把椅子得有个编号，检修后好销号。',
   slope:'我会把宽度、扶手和通行情况分开记录。',crossing:'最好先看清各条上学路线，再逐条验收。'
  };
  const user={
   platform:'我更关心第一次坐车的人会不会站错边。',interchange:'我会先看提着行李的人要绕多远。',
   leaves:'有人天没亮就来走路，我想听听他们的意见。',bench:'走不远的人，最需要知道下一处能坐下的地方。',
   slope:'推着婴儿车从街边过来，得一路都走得通。',crossing:'对刚入学的孩子来说，过街提示要一眼看懂。'
  };
  const lead=kind==='delivery'?work[m.issue]:kind==='access'?user[m.issue]:
   e.action==='rest'?'让我先歇会儿。我还没核对过这件事，暂时不表态。':'我只听到了方案，没见到现场记录，还说不准。';
  const text=kind==='unknown'?lead:lead+questionText;
  return {kind,snapshot:{name:p.name,activity:e.action,text,atVisit:actual.length,from:person.people.find(v=>v.uid===p.uid).starts,
   factors:{social:p.social,curiosity:p.curiosity,diligence:p.diligence,rigorous,outgoing}}};
 }
 async function parse(req){
  const reader=req.body?.getReader();if(!reader)return;
  try{
   const bytes=new Uint8Array(512);let n=0;
   for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>512){reader.cancel().catch(()=>{});return}bytes.set(value,n);n+=value.length;}
   const x=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(bytes.subarray(0,n)));
   if(x&&Object.keys(x).length===5&&valid(x.npc)&&id(x.meeting)&&['carry','reach'].includes(x.question)
      &&typeof x.source==='string'&&/^L[12]-\d{1,9}-\d{1,5}$/.test(x.source)&&typeof x.session==='string')return x;
  }catch{}finally{reader.releaseLock()}
 }
 const publicLife=async(env,who)=>{
  // Same worker invocation, anonymous read only. Never send a request over the network.
  const res=await worldNpcLife(new Request('https://npc.invalid/api/world/npc-life?uid='+who),env);
  if(!res.ok)throw Error();
  return await res.json();
 };
 return async (request,env)=>{
  try{
   const db=env.XILE_WORLD_DB,post=request.method==='POST',q=new URL(request.url).searchParams;
   if(!post&&request.method!=='GET')return fail(405,'仅支持查询和征询。');
   if(post&&!sameOrigin(request))return fail(403,'请从本站发起。');
   if((post&&q.size)||q.size>2||[...q.keys()].some(k=>!['npc','meeting'].includes(k)||q.getAll(k).length>1)
     ||(q.has('npc')&&!valid(q.get('npc')))||(q.has('meeting')&&!id(q.get('meeting'))))return fail(400,'请检查听证或街坊编号。');
   const {user,error,tokenHash}=await currentUser(request,env);
   if(error||!db)throw Error();
   if(post&&!user)return fail(401,'请登录后再征询。');
   if(post&&request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail(415,'请提交 JSON。');
   const session=user?await sha256(JSON.stringify(['hearing-brief-1',user.id,tokenHash])):null;
   const body=post?await parse(request):null;
   if(post&&!body)return fail(400,'请核对议题、对象和走访记录。');
   if(post&&body.session!==session)return fail(409,'登录已变化，请刷新。');
   const meeting=body?.meeting||q.get('meeting'),npc=body?.npc||q.get('npc');
   const getOld=()=>db.prepare(stored.replace('ORDER BY npc','AND npc=?')).bind(meeting,npc).first();
   const retry=r=>r&&r.question===body.question&&r.source===body.source?send({ok:true,replayed:true,note:show(r)}):fail(409,'该街坊已有速记，或已离场、闭会。请刷新。');
   if(post){const old=await getOld();if(old)return retry(old)}
   const meetings=(await db.prepare(list).all()).results,base={ok:true,edition:1,session,kinds,activity,places,meetings:meetings.map(agenda)};
   const m=meetings.find(r=>r.id===meeting)||(meeting?null:meetings[0]);
   if(!m)return meeting?fail(404,'近期听证中没有该议题。'):send({...base,worldMs:await worldNowMs(db),current:null,notes:[]});
   const chosen=agenda(m),notes=(await db.prepare(stored).bind(m.id).all()).results.map(show);
   let person=await publicLife(env,npc||'NPC-001');
   const eligible=(p,now)=>chosen.stops.includes(p.place)&&p.starts<=now&&p.ends>now&&now>=m.opened&&now<m.cutoff;
   if(!npc){
    const first=person.people.find(p=>eligible(p,person.worldMs)&&!notes.some(n=>n.npc===p.uid));
    if(first&&first.uid!==person.card.uid)person=await publicLife(env,first.uid);
   }
   const now=person.worldMs,who=person.card.uid,p=person.people.find(r=>r.uid===who);
   const actual=person.recent.filter(e=>e.place===p.place&&e.at>=Math.max(m.opened,p.starts)&&e.at<=now&&e.at<p.ends&&(e.who===who||e.peer===who));
   const witness=actual[0];
   const reason=now>=m.cutoff?'这场听证已经结束。':now<m.opened?'听证尚未开始。':notes.some(x=>x.npc===who)?'已经问过这位街坊了。':
    !eligible(p,now)?'不在本次走访点或尚未到访。':!person.opened||person.backlog?'请先在街坊的一天核对日程。':!witness?'本次到访还没有开会后的活动记录。':'';
   if(!post)return send({...base,current:m.id,notes,worldMs:now,people:person.people.map(v=>({...v,present:eligible(v,now)})),
    chosen:who,reason,source:!reason?{id:witness.id,at:witness.at,activity:witness.action,place:p.place}:null});
   if(reason||witness.id!==body.source)return retry(await getOld());
   const {kind,snapshot}=account(m,person,actual,body.question);
   const row=await db.prepare(`INSERT INTO xile_hb47_notes(meeting,npc,question,source,observed,recorded,place,kind,snapshot)
    SELECT m.id,?2,?3,?4,?5,c.world_ms,?6,?7,?8 FROM xile_ph47_meeting m
    JOIN xile_notice_tickets t ON t.id=m.ticket AND t.stage='adopt' CROSS JOIN xile_world_now c
    WHERE m.id=?1 AND m.opened<=?5 AND c.world_ms>=?9 AND c.world_ms<m.cutoff AND c.world_ms<?10
      AND t.issue=?11 AND t.plan=?12
    ON CONFLICT(meeting,npc) DO NOTHING RETURNING npc,question,source,observed,recorded,place,kind,snapshot,edition`)
    .bind(m.id,who,body.question,witness.id,witness.at,p.place,kind,JSON.stringify(snapshot),now,p.ends,m.issue,m.plan).first();
   return row?send({ok:true,replayed:false,note:show(row)},201):retry(await getOld());
  }catch{return fail(503,'暂时无法核对听证与街坊近况。')}
 };
})();
async function worldNpcHearingBrief(request,env){return xileHearingBrief47(request,env)}

// Private view of selected authoritative game events by login identity only.
const xileMyTimeline47=(()=>{
 const h={'cache-control':'private, no-store',vary:'Cookie','x-robots-tag':'noindex, nofollow','x-content-type-options':'nosniff'};
 const send=(v,s=200)=>json(v,s,h);
 const fail=(s,error)=>send({ok:false,error},s);
 const names={study:'学习',stock:'工作',jobs:'志愿工作',diary:'街坊互助',travel:'出行'};
 const supplies={tissue:'纸巾',oats:'燕麦',water:'饮用水'};
 const knownPlaces={shop:'喜乐便利店',archive:'文学档案馆',reading:'阅读室',bank:'原耽银行'};
 const src={study:'/school',stock:'/store-shift',jobs:'/jobs',diary:'/neighborhood-diary',travel:'/journeys'};
 const hash=(...a)=>sha256(JSON.stringify(a));
 const MAX=15;
 function rowOf(type,r){
  let fact='';
  if(type==='study')fact='完成银杏路生活课';
  if(type==='stock')fact='社区周转柜上架一箱'+(supplies[r.detail]??'物资');
  if(type==='jobs')fact=r.detail==='draw'?'发布一张交通图卡':'归档一张公共交通图卡';
  if(type==='diary')fact='在'+(knownPlaces[r.detail]??'街区')+'完成一次街坊协助';
  if(type==='travel')fact='已在旅行计划的目的地时段签到';
  return {worldMs:r.world_ms,type,category:names[type],fact,source:src[type]};
 }
 const queries={
   study:`SELECT world_ms,'' AS detail FROM xile_study_events WHERE actor_key=?1 AND course_id='street-101'
      AND step=3 AND passed=1 ORDER BY world_ms DESC LIMIT 16`,
   stock:`SELECT world_ms,sku AS detail FROM xile_stock_moves WHERE actor=?1 AND op='shelve' ORDER BY world_ms DESC LIMIT 16`,
   jobs:`SELECT world_ms,action AS detail FROM xile_jobs_events WHERE actor=?1 AND action IN ('draw','catalogue') ORDER BY world_ms DESC LIMIT 16`,
   diary:`SELECT world_ms,place AS detail FROM xile_diary_events WHERE actor=?1 AND verb='help' ORDER BY world_ms DESC LIMIT 16`,
   travel:`SELECT world_ms,'' AS detail FROM xile_journey_events WHERE owner=?1 AND action='stamp' ORDER BY world_ms DESC LIMIT 16`,
 };
 const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const escapeCsv=s=>'"'+String(s).replaceAll('"','""')+'"';
 return async(request,env)=>{
  try{
   if(request.method!=='GET')return fail(405,'个人足迹只供查阅。');
   const u=new URL(request.url),p=u.searchParams;
   if(p.size>2||[...p].some(([k])=>!['type','format'].includes(k))||p.getAll('type').length>1||p.getAll('format').length>1)return fail(400,'不接受身份或其他参数。');
   const type=p.get('type')||'all',format=p.get('format')||'json';
   if((type!=='all'&&!Object.hasOwn(queries,type))||!['json','csv'].includes(format))return fail(400,'请核对记录种类。');
   const {user,error}=await currentUser(request,env);
   if(error)return fail(503,'暂时无法核对你的登录状态。');
   if(!user)return format==='csv'?fail(401,'登录后才可下载个人足迹。'):send({ok:true,authenticated:false,events:[],limited:[]});
   const db=env.XILE_WORLD_DB;if(!db)return fail(503,'个人足迹尚未接通。');
   const id=user.id;
   const all=type==='all'?Object.keys(queries):[type];
   const ident={};
   await Promise.all(all.map(async n=>{
    ident[n]=n==='travel'?id:await hash(...(n==='study'?['study:account:v1',id]:n==='stock'?['stock-actor-v1',id]:n==='jobs'?['jobs:account:v1',id]:['diary-v1','actor',id]));
   }));
   const rs=await db.batch(all.map(n=>db.prepare(queries[n]).bind(ident[n])));
   const limited=all.filter((_x,i)=>rs[i].results.length>MAX);
   const events=all.flatMap((k,i)=>rs[i].results.slice(0,MAX).map(r=>rowOf(k,r)));
   events.sort((a,b)=>b.worldMs-a.worldMs||a.type.localeCompare(b.type)||a.fact.localeCompare(b.fact));
   const worldMs=await worldNowMs(db);
   if(format==='csv'){
    const content=['街区时间(UTC+8),项目,完成事项',...events.map(e=>[fmt.format(e.worldMs),e.category,e.fact].map(escapeCsv).join(','))].join('\r\n');
    return new Response('\uFEFF'+content,{headers:{...h,'content-type':'text/csv; charset=utf-8',
       'content-disposition':'attachment; filename="xile-personal-timeline.csv"'}});
   }
   return send({ok:true,authenticated:true,worldMs,events,limited});
  }catch{return fail(503,'暂时无法读取足迹。请稍后再试。');}
 };
})();
async function worldMyTimeline(request,env){return xileMyTimeline47(request,env);}

// The only public payload is one 16-step keyboard pattern, its preset and its tempo.
// (owner, rev, action, canonical score) is an idempotency key. Superseded requests fail closed.
async function worldMusicRoom(request,env){
  const reply=(data,status=200)=>Response.json({ok:status<400,...data},{status,headers:{
    'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff',
    'Cross-Origin-Resource-Policy':'same-origin'}});
  const fail=(status,error)=>reply({error},status);
  async function readCmd(){
    if(!request.body||request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json'
      ||Number(request.headers.get('Content-Length'))>512)return null;
    const reader=request.body.getReader(),buf=new Uint8Array(512);
    try{
      let size=0;
      for(;;){
        const {value,done}=await reader.read();
        if(done)break;
        if(value.length+size>512){reader.cancel().catch(()=>{});return null}
        buf.set(value,size);size+=value.length;
      }
      const c=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,size)));
      if(!c||!Number.isSafeInteger(c.rev)||c.rev<0||c.rev>=2147483647||typeof c.actorRef!=='string')return null;
      const keys=Object.keys(c).sort().join(',');
      if(c.action==='save'&&keys==='action,actorRef,bpm,notes,rev,tone'&&typeof c.notes==='string'
        &&/^[0-8]{16}$/.test(c.notes)&&/[1-8]/.test(c.notes)&&['reed','bell','pluck'].includes(c.tone)
        &&[72,84,96,108,120,144].includes(c.bpm))return c;
      if(c.rev===0)return null;
      if(c.action==='hide'&&keys==='action,actorRef,rev')return c;
      if(['show','erase'].includes(c.action)&&keys==='action,actorRef,confirm,rev'&&c.confirm===true)return c;
      return null;
    }catch{return null}finally{reader.releaseLock()}
  }
  try{
    const db=env.XILE_WORLD_DB,url=new URL(request.url);
    if(!['GET','POST'].includes(request.method))return fail(405,'不支持这项操作。');
    if(url.search)return fail(400,'请检查网址。');
    if(request.method==='POST'&&request.headers.get('Origin')!==url.origin)return fail(403,'请从本站操作。');
    const {user,error}=await currentUser(request,env);
    if(!db||error)throw Error();
    const owner=user?.id?await sha256('music-room:1:'+user.id):null;
    const actorRef=owner?await sha256('music-view:1:'+owner):null;
    if(request.method==='GET'){
      const {worldMs,rate}=await readWorldClock(db);
      const queries=[db.prepare("SELECT notes,tone,bpm FROM xile_music_scores WHERE op='show' ORDER BY world_ms DESC,owner LIMIT 12")];
      if(owner)queries.push(db.prepare('SELECT rev,op,world_ms,notes,tone,bpm FROM xile_music_scores WHERE owner=?').bind(owner));
      const [publicSet,mine]=await db.batch(queries),row=mine?.results[0];
      const score=row?.notes?{notes:row.notes,tone:row.tone,bpm:row.bpm,shown:row.op==='show',updated:row.world_ms}:null;
      return reply({authenticated:!!owner,actorRef,worldMs,rate,rev:row?.rev||0,score,concert:publicSet.results});
    }
    if(!owner)return fail(401,'请登录后再保存。');
    const c=await readCmd();
    if(!c)return fail(400,'请检查音符或确认操作。');
    if(c.actorRef!==actorRef)return fail(409,'登录账号有变，请刷新。');
    const {rev,action,notes,tone,bpm}=c;
    const mutate=rev===0?db.prepare(`INSERT INTO xile_music_scores(owner,rev,op,notes,tone,bpm,world_ms,edits,shows)
        SELECT ?,1,'save',?,?,?,world_ms,1,0 FROM xile_world_now WHERE 1 ON CONFLICT(owner) DO NOTHING RETURNING rev`)
        .bind(owner,notes,tone,bpm)
      :db.prepare(`UPDATE xile_music_scores SET rev=rev+1,op=?3,world_ms=w.world_ms,
          notes=CASE WHEN ?3 IN ('save','erase') THEN ?4 ELSE notes END,
          tone=CASE WHEN ?3 IN ('save','erase') THEN ?5 ELSE tone END,
          bpm=CASE WHEN ?3 IN ('save','erase') THEN ?6 ELSE bpm END,
          edits=CASE WHEN w.day_index=(xile_music_scores.world_ms+28800000)/86400000 THEN edits ELSE 0 END+(?3='save'),
          shows=CASE WHEN w.day_index=(xile_music_scores.world_ms+28800000)/86400000 THEN shows ELSE 0 END+(?3='show')
        FROM xile_world_now w WHERE owner=?1 AND rev=?2 AND (
          (?3='save' AND op<>'show' AND (edits<32 OR w.day_index>(xile_music_scores.world_ms+28800000)/86400000))
          OR (?3='show' AND op IN ('save','hide') AND (shows<4 OR w.day_index>(xile_music_scores.world_ms+28800000)/86400000))
          OR (?3='hide' AND op='show') OR (?3='erase' AND op IN ('save','hide'))) RETURNING rev`)
        .bind(owner,rev,action,notes??null,tone??null,bpm??null);
    const [changed,stored]=await db.batch([mutate,db.prepare(`SELECT rev,op,notes,tone,bpm FROM xile_music_scores WHERE owner=?`).bind(owner)]);
    const row=stored.results[0];
    if(!row)return rev===0?fail(503,'暂时无法保存。'):fail(409,'当前账号还没有乐谱。');
    if(row.rev===rev+1&&row.op===action&&(action!=='save'||(row.notes===notes&&row.tone===tone&&row.bpm===bpm))){
      return reply({rev:row.rev,replayed:!changed.results.length},changed.results.length&&rev===0?201:200);
    }
    if(row.rev!==rev)return fail(409,'另一处已更改乐谱，请核对最新版本。');
    if(row.op==='show')return fail(409,'请先撤下展演。');
    if(action==='save'||(action==='show'&&row.op!=='erase'))return fail(429,'每个游戏日最多保存 32 次、登台 4 次。');
    return fail(409,'乐谱状态已变化，请刷新。');
  }catch{return fail(503,'未能确认乐谱状态，请稍后重试。')}
}

// Stone Bridge postal walk. Isolated 2D trail; never changes M44, avatar or assets.
const worldDestinationWalk=(()=>{
  const map={
   version:1,spawn:[12,25],stops:[[20,44],[42,26],[67,20]],
   // Inclusive bounds in ten-unit tiles; player location is the feet.
   limits:[2,5,82,54],
   walls:[[34,0,50,22],[34,30,50,56],[6,9,18,20],[12,32,28,41],[55,3,79,18],
     [56,35,74,39],[55,44,66,47],[2,11,4,19],[24,13,31,18],[29,35,32,41],
     [3,38,6,44],[52,12,54,17],[76,35,82,45],[78,23,79,27],[25,48,30,51],[51,48,53,51]]
  };
  const deltas={U:[0,-1],D:[0,1],L:[-1,0],R:[1,0]};
  function trace(stage,route){
    let [x,y]=stage?map.stops[stage-1]:map.spawn;
    const [l,t,r,b]=map.limits;
    for(const key of route){
      const d=deltas[key];x+=d[0];y+=d[1];
      if(x<l||y<t||x>r||y>b||map.walls.some(([a,c,h,k])=>a<=x&&x<=h&&c<=y&&y<=k))return false;
    }
    return x===map.stops[stage][0]&&y===map.stops[stage][1];
  }
  const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
  const respond=(data,status=200,headers={})=>json(data,status,{'cache-control':'private, no-store',vary:'Cookie',...headers});
  const reject=(error,status)=>respond({ok:false,error},status);
  async function read(request){
    if(!request.body||request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return;
    const reader=request.body.getReader(),buf=new Uint8Array(1024);
    try{
      let n=0;
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        if(n+value.length>buf.length){reader.cancel().catch(()=>{});return}
        buf.set(value,n);n+=value.length;
      }
      const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)));
      if(!body||!uuid(body.requestId))return;
      const {requestId,ticket,stage,route,plate,version}=body;
      if(Object.keys(body).length===6&&uuid(ticket)&&Number.isInteger(stage)&&stage>=0&&stage<3
        &&typeof route==='string'&&/^[UDLR]{1,512}$/.test(route)&&[0,1,2].includes(plate)&&version===map.version)
        return {requestId,ticket,stage,route,plate,version};
    }catch{}finally{reader.releaseLock()}
  }
  // Eligible from the actual scheduled arrival up to, but not including, the next
  // non-cancelled departure. A station on an intermediate leg is not a destination.
  const atStop=`t.owner=?1 AND t.dest='sq' AND t.cancelled_ms IS NULL AND t.arrival_ms<=w.world_ms
    AND NOT EXISTS(SELECT 1 FROM xile_transit_ticket n WHERE n.owner=t.owner AND n.cancelled_ms IS NULL
      AND n.arrival_ms>t.arrival_ms AND n.departure_ms<=w.world_ms)`;
  async function view(db,owner){
    const [current,albums]=await db.batch([
      db.prepare(`SELECT w.*,t.id ticket,t.arrival_ms arrival,
        (SELECT COUNT(*) FROM xile_sq_reliefs WHERE owner=?1 AND ticket=t.id) stage
        FROM xile_world_now w LEFT JOIN xile_transit_ticket t ON t.id=(
         SELECT t.id FROM xile_transit_ticket t WHERE t.owner=?1 AND t.cancelled_ms IS NULL
         AND t.arrival_ms<=w.world_ms ORDER BY t.arrival_ms DESC LIMIT 1)
        AND ${atStop}`).bind(owner),
      db.prepare(`SELECT e.world_ms created,t.arrival_ms arrival FROM xile_sq_reliefs e
        JOIN xile_transit_ticket t ON t.id=e.ticket AND t.owner=e.owner
        WHERE e.owner=?1 AND stage=2 ORDER BY e.world_ms DESC LIMIT 6`).bind(owner)
    ]);
    const row=current.results[0],{worldMs,rate}=worldSnapshotFromDb(row);
    return respond({ok:true,map,worldMs,rate,signedIn:!!owner,visit:row.ticket?
        {ticket:row.ticket,arrival:row.arrival,stage:row.stage}:null,album:albums.results});
  }
  async function claim(db,owner,b){
    const {stage,ticket,requestId,route,plate}=b;
    const proof=await sha256(JSON.stringify(b));
    const prior=async()=>{
      const v=await db.prepare('SELECT proof FROM xile_sq_reliefs WHERE owner=? AND request=?').bind(owner,requestId).first();
      return !v?null:v.proof===proof?respond({ok:true,replayed:true}):reject('操作编号已用。',409);
    };
    const old=await prior();if(old)return old;
    if(!trace(stage,route))return reject('请沿人行道走到对应地标。',400);
    if(plate!==[1,2,0][stage])return reject('没对上。看一看路标上的图案，再试一次。',422);
    const result=await db.prepare(`INSERT INTO xile_sq_reliefs(owner,ticket,stage,request,proof,route,world_ms,map_version)
      SELECT ?1,t.id,?3,?4,?5,?6,w.world_ms,1 FROM xile_world_now w CROSS JOIN xile_transit_ticket t
      WHERE t.id=?2 AND ${atStop}
       AND (SELECT COUNT(*) FROM xile_sq_reliefs WHERE owner=?1 AND ticket=t.id)=?3
       AND NOT EXISTS(SELECT 1 FROM xile_sq_reliefs WHERE owner=?1 AND request=?4)`)
      .bind(owner,ticket,stage,requestId,proof,route).run();
    if(!result.meta.changes)return await prior()||reject('抵达记录或拓印进度已变。请刷新核对。',409);
    return respond({ok:true,replayed:false},201);
  }
  return async(request,env)=>{
    const posting=request.method==='POST';
    if(!posting&&request.method!=='GET')return respond({error:'不支持此请求。'},405,{allow:'GET, POST'});
    if(posting&&!sameOrigin(request))return reject('请从本站操作。',403);
    if(!env.XILE_WORLD_DB)return reject('步道暂不可用。',503);
    try{
      const {user,error}=await currentUser(request,env);
      if(error)return reject('账户服务暂不可用。',503);
      const owner=typeof user?.id==='string'&&user.id?user.id:null;
      if(!posting)return await view(env.XILE_WORLD_DB,owner);
      if(!owner)return reject('请先登录。',401);
      const b=await read(request);if(!b)return reject('步道记录格式不符。',400);
      return await claim(env.XILE_WORLD_DB,owner,b);
    }catch{return reject('未能核对到站记录，请稍后刷新。',503)}
  };
})();

// Authoritative park walk checkpoints and personal journal. The screen provides
// a small exploratory environment; server verifies time/order, not physical effort.
const xileParkWalk=(()=>{
 const h={'cache-control':'private, no-store',vary:'Cookie'};
 const ok=(x,s=200)=>json({ok:true,...x},s,h);
 const fail=(s,error,x={})=>json({ok:false,error},s,{...h,...x});
 const busy=()=>fail(503,'暂时不能确认公园记录。');
 const stampNames=['公园入口','银杏坡','湖心桥','风铃亭','回到公园入口'];
 const hash=(...x)=>sha256(JSON.stringify(x));
 const uid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 const headSQL='SELECT trip,step,kind,world_ms FROM xile_park_walk_events WHERE actor=? ORDER BY server_ms DESC,step DESC LIMIT 1';
 const trailSQL='SELECT trip,step,world_ms FROM xile_park_walk_events WHERE actor=? AND trip=? AND kind=\'stamp\' ORDER BY step';
 const limit=43200000,min=120000;
 async function read(db,actor){
  const {worldMs,rate}=await readWorldClock(db);
  if(!actor)return ok({authenticated:false,worldMs,rate,course:stampNames,active:null,finished:[]});
  const [h,done]=await db.batch([db.prepare(headSQL).bind(actor),
   db.prepare(`SELECT d.trip,d.world_ms,s.world_ms AS started FROM xile_park_walk_events d
     JOIN xile_park_walk_events s ON s.actor=d.actor AND s.trip=d.trip AND s.step=0
     WHERE d.actor=?1 AND d.step=4 AND d.kind='stamp' ORDER BY d.world_ms DESC LIMIT 8`).bind(actor)]);
  const row=h.results[0];
  let active=null;
  if(row&&row.step<4&&row.kind==='stamp'&&worldMs-row.world_ms<=limit){
   const {results}=await db.prepare(trailSQL).bind(actor,row.trip).all();
   active={trip:row.trip,step:row.step,trace:results.map(x=>({step:x.step,time:x.world_ms})),readyAt:row.world_ms+min};
  }
  return ok({authenticated:true,worldMs,rate,course:stampNames,active,finished:done.results.map(x=>({time:x.world_ms,elapsed:x.world_ms-x.started}))});
 }
 async function parse(request){
  const rd=request.body?.getReader();if(!rd)return null;
  const xs=new Uint8Array(720);let n=0;
  try{
   for(;;){const {done,value}=await rd.read();if(done)break;if(n+value.length>xs.length){rd.cancel().catch(()=>{});return null;}
    xs.set(value,n);n+=value.length;}
   const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(xs.subarray(0,n)));
   if(!b||!['start','stamp','quit'].includes(b.action)||typeof b.requestId!=='string'||!uid.test(b.requestId))return null;
   const fields=b.action==='start'?['action','requestId']:['action','requestId','trip','step'];
   if(Object.keys(b).length!==fields.length||!fields.every(k=>Object.hasOwn(b,k))||
     (b.action!=='start'&&(typeof b.trip!=='string'||!uid.test(b.trip)||!Number.isInteger(b.step)||b.step<1||b.step>4)))return null;
   return {...b,requestId:b.requestId.toLowerCase(),trip:b.trip?.toLowerCase()};
  }catch{return null;}finally{rd.releaseLock();}
 }
 const add=`INSERT INTO xile_park_walk_events(actor,receipt,proof,trip,step,kind,world_ms,server_ms)
   SELECT ?1,?2,?3,?4,?5,?6,world_ms,server_ms FROM xile_world_now
   WHERE world_ms>=?7 AND NOT EXISTS(SELECT 1 FROM xile_park_walk_events WHERE actor=?1 AND receipt=?2)
   RETURNING trip,step`;
 async function write(db,actor,b){
  const [id,proof]=await Promise.all([hash('park-request-v1',actor,b.requestId),hash('park-effect-v1',actor,b.action,b.trip??null,b.step??null)]);
  const prior=()=>db.prepare('SELECT trip,step,proof FROM xile_park_walk_events WHERE actor=? AND receipt=?').bind(actor,id).first();
  const replay=x=>x.proof===proof?ok({trip:x.trip,step:x.step,replayed:true}):fail(409,'该操作编号已用于不同的打卡。');
  let p=await prior();if(p)return replay(p);
  const now=await worldNowMs(db);
  try{
   const a=await db.prepare(add).bind(actor,id,proof,b.trip??crypto.randomUUID(),b.step??0,b.action==='quit'?'quit':'stamp',now).first();
   if(a)return ok({trip:a.trip,step:a.step,replayed:false},201);
  }catch(e){
   p=await prior();if(p)return replay(p);
   const m=String(e?.message??'');
   if(m.includes('park-rate'))return fail(429,'操作过快，请等一会儿。',{'retry-after':'60'});
   if(m.includes('park-current'))return fail(409,'你已经在走一圈。已有记录可以继续或结束。');
   if(m.includes('park-step'))return fail(409,'请按路线顺序到访，或稍等到下一站可打卡。');
   return busy();
  }
  p=await prior();return p?replay(p):busy();
 }
 return async(request,env)=>{
  try{
   const post=request.method==='POST';if(!post&&request.method!=='GET')return fail(405,'此操作不可用。');
   if(post&&!sameOrigin(request))return fail(403,'请在喜乐街区内操作。');
   if(new URL(request.url).search)return fail(400,'不接受额外参数。');
   const db=env.XILE_WORLD_DB;if(!db)return busy();
   const {user,error}=await currentUser(request,env);
   if(error)return busy();
   if(post&&!user)return fail(401,'请先登录。');
   const actor=user?await hash('park-actor-v1',user.id):null;
   if(!post)return await read(db,actor);
   if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail(415,'请从公园页面提交。');
   const b=await parse(request);return b?await write(db,actor,b):fail(400,'请核对打卡地点。');
  }catch{return busy();}
 };
})();
async function worldParkWalk(request,env){return xileParkWalk(request,env);}

// Teaching desk. The only school dependency is a read-only M45 eligibility check.
const worldTeachingDesk=(()=>{
 const names=['晨光小班','白鹭讲堂','松果夜校','邮桥学社','湖畔课堂','青柠自习室'];
 // Frozen v1 exercise pack; M44 schedule snapshot, not a live seat offer.
 const bank=[
 ['街区时钟','等车的三十分钟','本题街区钟以 50 倍速运行。钟面上相邻两班车相隔半小时。','现实中两班相隔多久？',['30 秒','36 秒','60 秒'],1,'街区 30 分钟是 1,800 秒，除以 50，得到 36 秒。'],
 ['街区时钟','夜班交接','街区时间 23:40 交班。倍率保持 50 倍，现实中过了 36 秒。','下次查岗时，街区的钟指向几点？',['次日 00:10','当天 23:46','次日 00:30'],0,'36 × 50 秒等于街区半小时。过午夜后还剩 10 分钟。'],
 ['公交班表','在石桥换车','银杏路 06:00 的 Y1 十分钟到石桥。换乘至少留 4 分钟；去南湾港的 S1 在 06:12 发，S3 在 06:16 发。','只看时刻，最早能接上哪班？',['06:12 S1','两班都不行','06:16 S3'],2,'到石桥是 06:10，最早 06:14 可以换车，能赶上 06:16 的 S3。'],
 ['公交班表','花市直达车','银杏路往东湖花市的 D1 从 06:05 起每小时一班，路上 50 分钟。','乘第二班直达车，几点到花市？',['07:55','07:05','08:05'],0,'第二班从 07:05 发车，50 分钟后抵达。'],
 ['车厢调度','把队员送到港口','石桥发往南湾港的 S1、S3 每班各有 2 个座位。队员可以分批走。','五个人都要到港口，空车至少要几班？',['2 班','3 班','5 班'],1,'前两班一共只能坐 4 人，还要等第三班。'],
 ['车厢调度','春游的最后一段','银杏路到石桥的 Y1 有 3 个座位；下一段石桥到南湾港的 S3 只有 2 个座位。','只用一班 Y1 和一班 S3，最多几人能走完全程？',['3 人','5 人','2 人'],2,'每人两段都要有座，能走完全程的人数取决于较小的那班车。']
 ];
 const items=bank.map(([topic,title,reading,prompt,options],id)=>({id,topic,title,reading,prompt,options}));
 const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
 const reply=(body,status=200,extra={})=>json(body,status,{'cache-control':'private, no-store',vary:'Cookie',...extra});
 const fail=(error,status)=>reply({ok:false,error},status);
 const eligible=`(SELECT COUNT(*) FROM xile_study_events WHERE actor_key=?2 AND course_id='street-101' AND passed=1 AND step BETWEEN 0 AND 3 AND world_ms<=w.world_ms)=4`;
 async function parse(request){
   if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json'||!request.body)return;
   const reader=request.body.getReader(),bytes=new Uint8Array(768);
   try{
    let n=0;
    for(;;){
     const {value,done}=await reader.read();if(done)break;
     if(n+value.length>bytes.length){reader.cancel().catch(()=>{});return}
     bytes.set(value,n);n+=value.length;
    }
    const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,n)));
    const {op,requestId,course,title,plan,answers}=b;
    const keys=Object.keys(b).length;
    if(!uuid(requestId))return;
    if(op==='publish'&&keys===4&&Number.isInteger(title)&&names[title]&&typeof plan==='string'&&/^[0-5]{3}$/.test(plan)
      &&new Set(Array.from(plan,k=>Math.floor(Number(k)/2))).size===3)return {op,requestId,title,plan};
    if(!uuid(course))return;
    if(op==='withdraw'&&keys===3)return {op,requestId,course};
    if(op==='submit'&&keys===4&&typeof answers==='string'&&/^[012]{3}$/.test(answers))return {op,requestId,course,answers};
   }catch{}finally{reader.releaseLock()}
 }
 async function view(db,actor,school,focus){
   const list=`SELECT c.*,e.answers,e.marks,e.world_ms graded FROM xile_td_classes c LEFT JOIN xile_td_events e
    ON e.course=c.id AND e.actor=?1 AND e.op='submit'`;
   const [clock,live,own,past,requested]=await db.batch([
     db.prepare(`SELECT w.*,?1<>'' AND ${eligible} qualified FROM xile_world_now w`).bind(actor,school),
     db.prepare(list+' WHERE c.closed IS NULL ORDER BY c.opened DESC,c.id LIMIT 24').bind(actor),
     db.prepare(`SELECT * FROM xile_td_classes WHERE editor=?1 ORDER BY opened DESC,rowid DESC LIMIT 6`).bind(actor),
     db.prepare(`SELECT c.*,e.answers,e.marks,e.world_ms graded FROM xile_td_events e JOIN xile_td_classes c ON c.id=e.course
      WHERE e.actor=?1 AND e.op='submit' ORDER BY e.seq DESC LIMIT 12`).bind(actor),
     db.prepare(list+' WHERE c.id=?2 AND (c.closed IS NULL OR c.editor=?1 OR e.marks IS NOT NULL)').bind(actor,focus)
   ]);
   const row=clock.results[0],{worldMs,rate}=worldSnapshotFromDb(row);
   const format=c=>{
     const mine=c.editor===actor;
     const item={id:c.id,title:names[c.title],plan:c.plan,opened:c.opened,closed:c.closed,mine};
     if(mine)item.stats={count:c.pupils,hits:[c.hits0,c.hits1,c.hits2]};
     if(c.marks)item.grade={when:c.graded,answers:c.answers,marks:c.marks,notes:Array.from(c.plan,k=>bank[k][6])};
     return item;
   };
   return reply({ok:true,worldMs,rate,signedIn:!!actor,qualified:!!row.qualified,names,items,
     live:live.results.map(format),own:own.results.map(format),history:past.results.map(format),
     focus:requested.results.length?format(requested.results[0]):null});
 }
 async function write(db,actor,school,b){
   const proof=await sha256(JSON.stringify(b));
   const receipt=async fresh=>{
     const e=await db.prepare('SELECT proof,course,world_ms FROM xile_td_events WHERE actor=? AND request=?').bind(actor,b.requestId).first();
     if(!e)return null;
     return e.proof!==proof?fail('这次提交的内容已变。请刷新后再试。',409):
       reply({ok:true,course:e.course,worldMs:e.world_ms,replayed:!fresh},fresh?201:200);
   };
   const prior=await receipt(false);if(prior)return prior;
   const course=b.course||crypto.randomUUID();
   let marks=null,guard;
   if(b.op==='publish'){
     guard=`${eligible} AND NOT EXISTS(SELECT 1 FROM xile_td_classes WHERE editor=?1 AND closed IS NULL)`;
   }else if(b.op==='withdraw'){
     guard=`EXISTS(SELECT 1 FROM xile_td_classes WHERE id=?5 AND editor=?1 AND opened<=w.world_ms AND closed IS NULL)`;
   }else{
     const c=await db.prepare('SELECT plan FROM xile_td_classes WHERE id=? AND version=1').bind(course).first();
     if(!c)return fail('没有找到这节课。',404);
     marks=Array.from(c.plan,(k,i)=>Number(Number(b.answers[i])===bank[k][5])).join('');
     guard=`EXISTS(SELECT 1 FROM xile_td_classes WHERE id=?5 AND editor<>?1 AND opened<=w.world_ms AND closed IS NULL)
       AND NOT EXISTS(SELECT 1 FROM xile_td_events WHERE course=?5 AND actor=?1 AND op='submit')`;
   }
   // One statement and its trigger are a transaction. The course plan is immutable.
   const result=await db.prepare(`INSERT INTO xile_td_events(actor,request,proof,course,op,title,plan,answers,marks,world_ms,server_ms)
      SELECT ?1,?3,?4,?5,?6,?7,?8,?9,?10,w.world_ms,w.server_ms FROM xile_world_now w
      WHERE ?2<>'' AND ${guard}
       AND NOT EXISTS(SELECT 1 FROM xile_td_events WHERE actor=?1 AND request=?3)
       AND NOT EXISTS(SELECT 1 FROM xile_td_events WHERE actor=?1 AND server_ms>w.server_ms-60000 LIMIT 1 OFFSET 11)
       AND (?6<>'publish' OR NOT EXISTS(SELECT 1 FROM xile_td_classes WHERE editor=?1 AND opened>w.world_ms-86400000 LIMIT 1 OFFSET 3))
      ON CONFLICT DO NOTHING`).bind(actor,school,b.requestId,proof,course,b.op,b.title??null,b.plan??null,b.answers??null,marks).run();
   return await receipt(!!result.meta.changes)||fail(b.op==='publish'?'须先结业，同时只开一班，街区一天最多开四班。':'请核对开课状态、身份和交卷记录，操作频繁时稍后再试。',409);
 }
 return async(request,env)=>{
   const post=request.method==='POST',q=new URL(request.url).searchParams;
   if(!post&&request.method!=='GET')return reply({ok:false,error:'请求方式不支持。'},405,{allow:'GET, POST'});
   if(post&&!sameOrigin(request))return fail('请从本站操作。',403);
   if(q.size&&(post||q.size!==1||!uuid(q.get('course'))))return fail('请检查班级链接。',400);
   try{
     const {user,error}=await currentUser(request,env),db=env.XILE_WORLD_DB;
     if(error||!db)return fail('暂时无法打开微课。',503);
     const who=user?.id||'';
     const [actor,school]=who?await Promise.all(['teaching:account:v1','study:account:v1'].map(k=>sha256(JSON.stringify([k,who])))):['',''];
     if(!post)return await view(db,actor,school,q.get('course')||'');
     if(!who)return fail('请先登录。',401);
     const b=await parse(request);
     return b?await write(db,actor,school,b):fail('请选齐三个不同单元，核对班名和选项。',400);
   }catch{return fail('微课暂不可用，请稍后刷新。',503)}
 };
})();

// Single-author exhibit. Retain only previously public, structured facts. All identifiers returned are public news IDs.
async function worldCityMuseum(request,env){
 const send=(v,s=200)=>json({ok:true,...v},s,{'cache-control':'private, no-store',vary:'Cookie'});
 const fail=(s,error)=>send({ok:false,error},s);
 const stale=()=>fail(409,'来源或状态已变化，请刷新再核对。');
 const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
 const digest=(...v)=>sha256(JSON.stringify(v));
 const off=28800000;
 const phase=(row,t)=>t<row.starts?'plan':t<row.ends?'open':'past';
 const src=" FROM xile_news_posts n JOIN xile_gather_events g ON n.kind='gather' AND g.id=n.source_id ";
 const fields="n.id AS post,n.mark,n.published,n.version AS edition,g.kind,g.start_ms AS starts,g.end_ms AS ends";
 const sign=(session,r)=>digest('mus47-v1',session,r.post,r.mark,r.published,r.edition,r.kind,r.starts,r.ends,r.phase);
 const rows=" FROM xile_mus47 m LEFT JOIN xile_news_posts n ON n.id=m.post LEFT JOIN xile_gather_events g ON g.id=m.event ";
 const facts="m.serial,m.post,m.mark,m.kind,m.starts,m.ends,m.published,m.frozen,m.edition,m.phase,n.removed,g.cancelled,n.id IS NULL OR g.id IS NULL AS missing";
 const actual=(r,now)=>({...r,current:r.missing?'unknown':r.cancelled?'cancelled':phase(r,now)});
 try{
   const post=request.method==='POST',q=new URL(request.url).searchParams;
   if(!post&&request.method!=='GET')return fail(405,'不支持该操作。');
   if(post&&!sameOrigin(request))return fail(403,'请从本站提交。');
   if(post&&q.size)return fail(400,'请核对地址。');
   const db=env.XILE_WORLD_DB;if(!db)throw Error();
   const {user,error,tokenHash}=await currentUser(request,env);if(error)throw Error();
   if(post&&!user)return fail(401,'请先登录。');
   const [actor,session,now]=await Promise.all([user?digest('news-actor-v1',user.id):null,
    user?digest('museum-view-v1',user.id,tokenHash):null,worldNowMs(db)]);
   if(!post){
     if(q.has('original')){
       const key=q.get('original');
       if(q.size!==1||!uuid(key))return fail(400,'请核对馆藏编号。');
       const row=await db.prepare('SELECT '+fields+',n.removed,g.cancelled'+src+
        ' JOIN xile_mus47 m ON m.post=n.id AND m.event=g.id WHERE m.post=?').bind(key).first();
       if(!row)return fail(404,'找不到来源。');
       return send({worldMs:now,source:row.removed?{removed:row.removed}:actual(row,now)});
     }
     const year=q.get('year'),after=q.get('before');
     if(q.size!==Number(q.has('year'))+Number(q.has('before'))||
      (year!==null&&!/^[1-9][0-9]{3}$/.test(year))||(after!==null&&(!year||!/^\d{1,15}$/.test(after))))return fail(400,'请核对年份与页码。');
     const period=year?Number(year):new Date(now+off).getUTCFullYear();
     const from=Date.UTC(period,0,1)-off,to=Date.UTC(period+1,0,1)-off;
     const list=db.prepare('SELECT '+facts+rows+
       ' WHERE m.frozen>=? AND m.frozen<? AND m.serial<? ORDER BY m.frozen DESC,m.serial DESC LIMIT 13').bind(from,to,after?+after:Number.MAX_SAFE_INTEGER);
     const bounds=db.prepare('SELECT (SELECT frozen FROM xile_mus47 WHERE frozen<? ORDER BY frozen DESC LIMIT 1) AS older,(SELECT frozen FROM xile_mus47 WHERE frozen>=? ORDER BY frozen LIMIT 1) AS newer').bind(from,to);
     const leads=db.prepare("WITH self AS MATERIALIZED (SELECT id FROM xile_news_posts WHERE author=? ORDER BY published DESC,id LIMIT 30) SELECT "+fields+
       " FROM self CROSS JOIN xile_news_posts n ON n.id=self.id CROSS JOIN xile_gather_events g ON n.kind='gather' AND g.id=n.source_id LEFT JOIN xile_mus47 m ON m.post=n.id WHERE n.removed IS NULL AND n.version=1 AND g.cancelled=0 AND m.post IS NULL AND n.published<=? ORDER BY n.published DESC,n.id LIMIT 10").bind(actor,now);
     const [cards,adj,choices]=await db.batch([list,bounds,...(actor?[leads]:[])]);
     const items=cards.results.slice(0,12).map(r=>actual(r,now));
     const eligible=await Promise.all((choices?.results||[]).map(async r=>{
        r.phase=phase(r,now);return {...r,proof:await sign(session,r)};
     }));
     return send({worldMs:now,authenticated:!!user,period,items,eligible,...adj.results[0],before:cards.results.length>12?items.at(-1).serial:null});
   }
   if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail(415,'请使用 JSON。');
   const rd=request.body?.getReader();if(!rd)return fail(400,'缺少快讯。');
   const buf=new Uint8Array(512);let n=0,b;
   try{
     for(;;){
       const {done,value}=await rd.read();if(done)break;
       if(n+value.length>buf.length){rd.cancel().catch(()=>{});return fail(413,'表单过长。')}
       buf.set(value,n);n+=value.length;
     }
     b=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(buf.subarray(0,n)));
   }catch{return fail(400,'请核对表单。')}finally{rd.releaseLock()}
   if(!b||Object.keys(b).length!==4||b.action!=='archive'||!uuid(b.post)||!uuid(b.requestId)||typeof b.proof!=='string'||!/^[0-9a-f]{64}$/.test(b.proof))return fail(400,'请核对归档单。');
   const nonce=await digest('museum-archive-v1',actor,b.requestId);
   const replay=async()=>{
      const r=await db.prepare('SELECT post,proof,serial,frozen FROM xile_mus47 WHERE nonce=?').bind(nonce).first();
      if(!r)return null;
      return r.post===b.post&&r.proof===b.proof?send({serial:r.serial,frozen:r.frozen,replayed:true}):stale();
   };
   const prior=await replay();if(prior)return prior;
   const candidate=await db.prepare("SELECT "+fields+src+" WHERE n.id=? AND n.author=? AND n.version=1 AND n.removed IS NULL AND g.cancelled=0").bind(b.post,actor).first();
   if(!candidate)return stale();
   candidate.phase=phase(candidate,now);
   if(b.proof!==await sign(session,candidate))return stale();
   const add=await db.prepare(`INSERT INTO xile_mus47(post,event,mark,kind,starts,ends,published,frozen,edition,phase,nonce,proof)
     SELECT n.id,g.id,n.mark,g.kind,g.start_ms,g.end_ms,n.published,w.world_ms,n.version,?1,?2,?3 ${src}
     CROSS JOIN xile_world_now w
     WHERE n.id=?4 AND n.author=?5 AND n.removed IS NULL AND n.version=1 AND g.cancelled=0
       AND w.world_ms>=?6 AND w.world_ms>=n.published AND n.published=?7 AND n.mark=?8
       AND g.kind=?9 AND g.start_ms=?10 AND g.end_ms=?11
       AND (CASE WHEN w.world_ms<g.start_ms THEN 'plan' WHEN w.world_ms<g.end_ms THEN 'open' ELSE 'past' END)=?1
     ON CONFLICT DO NOTHING RETURNING serial,frozen`)
     .bind(candidate.phase,nonce,b.proof,b.post,actor,now,candidate.published,candidate.mark,candidate.kind,candidate.starts,candidate.ends).first();
   if(add)return send({...add,replayed:false},201);
   return await replay()||stale();
 }catch{return fail(503,'馆藏暂不可用，请稍候再试。')}
}

const xilePolicyEngine47=(()=>{
// Deterministic, bounded Chinese interpretation for a fictional world's own
// rules. No real player attributes, individual persuasion, or official ballots.
const MODEL='xile-policy-cn-1';
const axis=Object.freeze({
 education:'教育投入',transport:'公共交通',health:'公共医疗',tax:'居民税负',green:'环境保护',privacy:'个人数据保护'
});
const cues={
 education:/(?:教育|学校|课程|校车|学费|学位|教师|奖学金)/u,
 transport:/(?:公共交通|公交|轨道交通|火车|铁路|轮渡|车站|公共班次|票价)/u,
 health:/(?:医疗|公立医院|诊所|病床|公共卫生|医保)/u,
 tax:/(?:居民税|所得税|消费税|税率|税收|税负|税费)/u,
 green:/(?:绿地|公园|排放|污染|湿地|河流治理|环境保护|排污)/u,
 privacy:/(?:个人信息|个人数据|隐私|定位数据|实名数据|身份资料)/u
};
const action='(限制|暂停|禁止|废止|废除|取消|减少|削减|降低|缩减|下调|削弱|削除|提高|增加|扩大|扩充|增设|加强|上调|增开|加密|加征|减免|减征|恢复|保留|维持|冻结|保持|允许|公开|共享|收集)';
const pre='(?:不会|不得|并非|不再|不应|不准|避免|反对|阻止|不)';
const patterns=new RegExp('(?<n>'+pre+'{0,2})(?<op>'+action.slice(1,-1)+')','gu');
const scaleNeg=new Set(['限制','暂停','禁止','废止','废除','取消','减少','削减','降低','缩减','下调','削弱','削除','减免','减征']);
const operate=new Set(['限制','允许','公开','共享','收集','禁止','取消']);
const uncertain=/(?:或者|还是|二选一|假如|若.+(?:则|才)|据说|传闻|未明确|是否|有待|或许|或将|可能|假设|以后再议|取决于|除非|先不决定|(?:在|正|仍)讨论|尚在研究|可行性|考虑|尚未|未获|未同意|未承诺|未表决|未通过|未计划|无计划|否决|撤回|不愿|不同意|不作|尚未决定|(?:先|将来).*(?:然后|再))/u;
const reported=/(?:报道|居民表示|(?:自己|市民|校方|政府|工会|居民|他|媒体|候选人)(?:说|表示|声称|希望|承诺)|旧版|旧案|旧有提案|曾(?:扩大|削减|增加|减少|提高|降低|开办)|上一届|去年|参考[^。]{0,45}(?:做法|措施)|摘要[：:]|(?:希望|承诺|声称|建议).{0,35}(?:上调|加征|减少|扩大|增开|提高|增加|降低|削减))/u;
const continues=/(?:继续|继续实行|延续|沿用|照旧|原本已|已有规定|幅度为零|幅度[=:：]?\s*0(?:\.0+)?(?:\s*%|$)|(?:提高|降低|增加|减少)\s*0(?:\.0+)?\s*%)/u;
const tones=/(?:大幅|显著|翻倍|减半|全面|多数|全部)/u;
const institution=/(?:预算|拨款|供给|补贴|班次|车次|班车|服务|收费|资助|名额|座位|设施|投入|保护|容量|额度|公开|利用|访问|记录|覆盖|护航)/u;
const exceptions=/(?:但|不过|仍|仅限|只有|除外|例外|除(?:了|非))+/u;
const negate=/(?:不会|不得|并非|不再|不应|不准|避免|反对|阻止|不)/gu;
// Allowlist of policy object slots. These words alone are not evidence of
// intent: the clause must match completely, with one explicit action.
// Unrecognized language is kept verbatim as reviewable evidence, never voted on.
const phrase=/(?:公共交通|公立医院|科技活动|沿岸湿地|污染物排放|公共卫生|居民定位|公民身份|医疗服务|个人定位数据|玩家定位数据|个人信息|个人数据|居民所得税税率|居民所得税率|居民所得税|居民税负|所得税税率|所得税率|所得税|消费税税率|消费税率|消费税|公共医疗|排污量|公共班次|义务教育|隐私保护|数据保护|身份资料|定位数据|实名数据|温室气体|标准|台账|名单|采集|披露|处理|收集|共享|公开|登记|门诊|急诊|住院|诊疗|报销|公园|港区|河流|工业|工厂|沿岸|本区|公民|患者|家庭|教育|学校|校车|学费|校园|教师|培训|课程|学位|奖学金|公交|线路|轨道交通|轮渡|铁路|火车|车站|车位|班次|单程|全线|夜间|服务|诊所|医院|病床|医保|税费|税负|居民税|税收|税率|起征点|免征额|抵扣|优惠|绿地|湿地|排放|限额|上限|许可|排污|污染|保护|数据|隐私|访问|范围|删除权|告知|补贴|比例|车费|票费|票价|挂号费|收费|费用|座位|设施|建设|维护|增幅|幅度|供给|改造|班车|车次|专项|投入|容量|名额|拨款|费用|预算|栏目|额度|经费|支出|覆盖|通行|银杏中学|银杏区|银杏|石桥|南湾|东湖|南站|街区|本人许可|未经|的|与|和|及|对)/gu;
const timeOrScope=/^(?:(?:本提案|该提案|本案|本市|本区|本周|本次|本月|本学期|新学期|下学期|本财政年度|本财年|下季度|下个月|周末|工作日|全市|全国|同时|大幅|全面|显著|小幅|立刻)\s*)*/u;
function remainder(text){
 return text.replace(phrase,'').replace(/(?:百分之)?(?:\d+(?:\.\d+)?|[一二三四五六七八九十两百千万]+)(?:个|班|成|元|亿元|万元|人次|人|辆|张|天|周|月|%|席|次|个百分点|吨|千克)?/gu,'').replace(/\s+/g,'');
}
const normalize=s=>s.normalize('NFKC').replace(/\r/g,'\n').replace(/\s+/g,' ').trim();
function uncertainPart(text,why){return {text,reason:why};}
function direction(k,op,before,after,text){
 let d=scaleNeg.has(op)?-1:1;
 if(/^(?:保留|维持|冻结|保持)$/.test(op))return 0;
 if(operate.has(op)){
   if(k==='privacy'){
     if(/(?:保护|遮蔽|脱敏|删除权)/.test(before+after))return d;
     if(/(?:公开|共享|收集|披露|流转|出示|访问|售卖|使用)/.test(before+after+op))return ['禁止','取消','限制'].includes(op)?1:-1;
     return null;
   }
   if(k==='green'&&/(?:排放|排污|污染)/.test(before+after))return ['禁止','取消','限制'].includes(op)?1:-1;
   if(op==='公开'||op==='共享'||op==='收集'||op==='允许')return null;
 }
 if(k==='tax'&&/(?:免征额|起征点|税.{0,7}抵扣|税.{0,7}优惠)/.test(text))return -d;
 if(k==='tax'&&/(?:补贴|津贴|专项资助)/.test(text))return null;
 if(k==='transport'&&/(?:票价|车费|票费|(?:交通|公交|公共交通|轮渡|铁路).{0,5}收费)/.test(text)&&!/(?:票价|车费|收费).{0,3}补贴/.test(text))return -d;
 if(k==='education'&&/(?:学费|(?:学校|教育|教师).{0,10}收费)/.test(text)&&!/(?:学费减免|学费补贴|收费补贴)/.test(text))return -d;
 if(k==='health'&&/(?:医保报销门槛|挂号费|门诊诊疗费|住院费|(?:医疗|医院|诊所).{0,7}(?:收费|费用))/.test(text)&&!/(?:挂号费|收费|费用|住院费).{0,3}补贴/.test(text))return -d;
 if(k==='green'&&/(?:排放上限|排污额度|排污量|排放额度|污染物排放)/.test(text)&&!/(?:监管|检测|披露)/.test(text))return -d;
 if(k==='privacy'&&/(?:收集|采集|公开|共享|披露|数据访问)/.test(text)&&!/(?:保护|脱敏|限制)/.test(text))return -d;
 if(k!=='tax'&&!institution.test(text)&&!/(?:学费|票价|挂号费)/.test(text))return null;
 return d;
}
function classify(text){
 if(uncertain.test(text))return uncertainPart(text,'包含未确定、被否决或有条件的选择');
 if(reported.test(text))return uncertainPart(text,'转述、旧措辞或主观意向不是生效安排');
 if(continues.test(text))return uncertainPart(text,'不一定改变现有政策');
 if(/^[“"《]|(?:引用|旧案|反对方主张|有人称|不能断定)/.test(text))return uncertainPart(text,'引用或转述不是本案措施');
 const matched=Object.keys(cues).filter(k=>cues[k].test(text));
 if(matched.length!==1)return uncertainPart(text,matched.length?'一句里有多个政策对象，请分开写':'没有可核对的政策对象');
 const k=matched[0];
 let ops=[...text.matchAll(patterns)];
 if(k==='privacy'&&ops.length===2&&['限制','禁止','取消','允许'].includes(ops[0].groups.op)&&
   ['公开','共享','收集'].includes(ops[1].groups.op)&&
   text.slice(ops[0].index+ops[0][0].length,ops[1].index).trim()===''&&ops[1][0]===ops[1].groups.op)ops=ops.slice(0,1);
 if(ops.length!==1)return uncertainPart(text,ops.length?'同一条里有多个措施，请分开写':'没有明确改变方向');
 const selected=ops[0],op=selected.groups.op;
 const before=text.slice(0,selected.index),after=text.slice(selected.index+selected[0].length);
 const subject=before.replace(timeOrScope,'');
 if(/(?:[不未无没]|反对|避免|阻止|停止|暂停|暂缓|曾经)/.test(subject))return uncertainPart(text,'措施之前有未识别的否定或暂缓');
 if(subject&&(!cues[k].test(subject)||remainder(subject)))return uncertainPart(text,'措施主体超出当前可识别口径');
 if(remainder(after))return uncertainPart(text,'后续条款超出当前可识别口径');
 if(/(?:^|[^0-9])(?:0(?:\.0+)?|零)\s*(?:%|元|成|人|次|班|个|吨|席|张|$)/u.test(after))return uncertainPart(text,'零增幅不代表政策变化');
 if(/(?:未获|未通过|不予|未执行|没有|无意|不生效|另议|取消该)/.test(after))return uncertainPart(text,'是否实施仍需核实');
 if((cues[k].test(before)&&before.includes('反对派'))||exceptions.test(text))return uncertainPart(text,'有对立主体或例外，不能自动简化');
 const n=[...selected[0].slice(0,selected[0].length-op.length).matchAll(negate)].length;
 let d=direction(k,op,before,after,text);
 if(d===null)return uncertainPart(text,'目标、行动或方向不足以核实');
 // “不降低” is a guarantee against cutting, not evidence of an increase.
 if(n===1&&op!=='禁止')d=0;
 if(n>=2||n===1&&op==='禁止')return uncertainPart(text,'多重否定需人工核对');
 return {text,key:k,magnitude:d*(d&&tones.test(text)?2:1),operation:op,negations:n};
}
function interpret(input){
 if(typeof input!=='string'||input.length>750||!input.trim())return {model:MODEL,status:'invalid',known:[],unknown:[],scores:null};
 const clean=normalize(input);
 if(/[“”\x22「」『』]/.test(clean))return {model:MODEL,status:'review',known:[],unknown:[uncertainPart(clean,'含引语时请将拟实施条款单独提交核对')],scores:null};
 if(/[?？]/.test(clean))return {model:MODEL,status:'review',known:[],unknown:[uncertainPart(clean,'问句不是生效条款')],scores:null};
 if(/从[^。；]{0,20}\d[^。；]{0,8}(?:升至|降至|增至|减至|变更为)[^。；]{0,15}\d/u.test(clean))return {model:MODEL,status:'review',known:[],unknown:[uncertainPart(clean,'金额调整的口径需单独核对')],scores:null};
 const parts=clean.split(/(?:[。；;！？!?]|，|\s+[和及]\s+)/u).map(x=>x.trim()).filter(Boolean);
 if(!parts.length||parts.length>14)return {model:MODEL,status:'invalid',known:[],unknown:[],scores:null};
 const whole=parts.map(classify),unknown=whole.filter(x=>!x.key),facts=whole.filter(x=>x.key);
 const conflicts=[];
 const scores=Object.fromEntries(Object.keys(axis).map(k=>[k,0]));
 for(const k of Object.keys(axis)){
   const rs=facts.filter(f=>f.key===k);
   if(rs.some(f=>f.magnitude>0)&&rs.some(f=>f.magnitude<0)||rs.some(f=>f.magnitude===0)&&rs.some(f=>f.magnitude!==0)){
    conflicts.push(k);continue;
   }
   if(rs.length)scores[k]=rs.map(v=>v.magnitude).sort((a,b)=>Math.abs(b)-Math.abs(a))[0];
 }
 const status=unknown.length||conflicts.length?'review':facts.some(x=>x.magnitude!==0)?'classified':'neutral';
 return {model:MODEL,status,scores:status==='classified'?scores:null,known:facts,unknown,conflicts};
}
const mix=(a,b)=>{
 let x=(Math.imul(a^0x9e3779b9,0x85ebca6b)^Math.imul(b+1,0xc2b2ae35))>>>0;
 x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0;
};
const keys=Object.keys(axis);
const region=['银杏','石桥','南湾','东湖'];
function publicFictionPersona(seq,seed){
 const age=18+mix(seq,seed+2)%58,area=region[mix(seq,seed+3)%region.length],
    priorities=Object.fromEntries(keys.map((k,i)=>[k,(mix(seq,seed+10+i)%15)-7])),
    participation=35+mix(seq,seed+27)%57;
 return {seq,age,area,priorities,participation};
}
function trial({scores,seed=47,size=1000,history=null}){
 if(!scores||keys.some(k=>!Number.isInteger(scores[k])||Math.abs(scores[k])>2)||!Number.isInteger(size)||size<25||size>25000||
  !Number.isInteger(seed)||seed<0||seed>4294967295)throw new TypeError('invalid fictional trial');
 const totals={eligible:size,yes:0,no:0,abstain:0,invalid:0};
 const districts=Object.fromEntries(region.map(x=>[x,{name:x,eligible:0,yes:0,no:0,abstain:0,invalid:0}]));
 const vectors=keys.map(k=>scores[k]);let common=0;
 for(let i=0;i<size;i++){
   const p=publicFictionPersona(i,seed);
   let effect=0;
   const stock=history?.[p.area];
   if(stock&&Number.isInteger(stock.transport)&&Math.abs(stock.transport)<=2)effect=stock.transport*vectors[1];
   for(let j=0;j<keys.length;j++)effect+=p.priorities[keys[j]]*vectors[j];
   const will=mix(i,seed+103)%100<p.participation, choice=!will?'abstain':
     mix(i,seed+105)%101===0?'invalid':effect+((mix(i,seed+106)%13)-6)>0?'yes':
     effect+((mix(i,seed+106)%13)-6)<0?'no':mix(i,seed+107)%2?'yes':'no';
   if(effect!==0)common++;
   totals[choice]++;districts[p.area][choice]++;districts[p.area].eligible++;
 }
 return {model:MODEL,kind:'isolated-fictional-simulation',seed,totals,districts:Object.values(districts),profilesWithNetUtilityChange:common,
  humanVotes:null,officialTotal:null,rule:'未采用正式 NPC 与真人合票规则；不影响任何正式公投'};
}

return {MODEL,interpret,trial};
})();
const xilePolicyTrial47=(()=>{
 const h={'cache-control':'private, no-store',vary:'Cookie','x-robots-tag':'noindex, nofollow'};
 const reply=(x,s=200)=>json(x,s,h);
 const fail=(status,error)=>reply({ok:false,error},status);
 const missing=()=>fail(404,'找不到这个页面。');
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 const key=(...v)=>sha256(JSON.stringify(v));
 async function data(request){
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return null;
  const rd=request.body?.getReader();if(!rd)return null;
  const buf=new Uint8Array(3600);let n=0;
  try{
   for(;;){const {done,value}=await rd.read();if(done)break;
    if(n+value.length>buf.length){rd.cancel().catch(()=>{});return null;}buf.set(value,n);n+=value.length;}
   const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)));
   if(!p||Object.keys(p).sort().join(',')!=='confirm,requestId,seed,size,text'||
    p.confirm!==true||typeof p.requestId!=='string'||!uuid.test(p.requestId)||typeof p.text!=='string'||p.text.length>750||
    !Number.isInteger(p.size)||p.size<25||p.size>25000||!Number.isInteger(p.seed)||p.seed<0||p.seed>4294967295)return null;
   return {...p,requestId:p.requestId.toLowerCase()};
  }catch{return null;}finally{rd.releaseLock();}
 }
 const cols='id,source_digest,model,frozen_vector,n,seed,simulated,world_ms';
 const visible=t=>({id:t.id,sourceDigest:t.source_digest,model:t.model,vector:JSON.parse(t.frozen_vector),
   population:t.n,seed:t.seed,summary:JSON.parse(t.simulated),frozenAt:t.world_ms});
 return async(request,env)=>{
  try{
   if(!env.XILE_OWNER_UID)return missing();
   const {user}=await currentUser(request,env);
   if(user?.id!==env.XILE_OWNER_UID)return missing();
   const db=env.XILE_WORLD_DB;if(!db)return fail(503,'无法确认实验存档。');
   if(new URL(request.url).search)return fail(400,'不接受附加查询。');
   const owner=await key('policy-lab-owner-v1',user.id);
   if(request.method==='GET'){
    const t=await db.prepare('SELECT '+cols+' FROM xile_policy_trials WHERE owner=? ORDER BY server_ms DESC,id LIMIT 15').bind(owner).all();
    return reply({ok:true,kind:'experiment-only',trials:t.results.map(visible)});
   }
   if(request.method!=='POST')return fail(405,'不支持此请求方式。');
   if(!sameOrigin(request))return fail(403,'请从管理员实验室提交。');
   const b=await data(request);if(!b)return fail(400,'请核对提案和试算参数。');
   const sourceHash=await key('policy-text-v1',b.text.normalize('NFKC').trim());
   const keyId=await key('policy-lab-req-v1',owner,b.requestId);
   const proof=await key('policy-lab-payload-v1',sourceHash,b.size,b.seed);
   const select=()=>db.prepare('SELECT '+cols+',proof FROM xile_policy_trials WHERE owner=? AND request_key=?')
      .bind(owner,keyId).first();
   const existing=await select();
   if(existing)return existing.proof===proof?reply({ok:true,replayed:true,trial:visible(existing)}):fail(409,'这次操作编号已用于其他内容。');
   const interpreted=xilePolicyEngine47.interpret(b.text);
   if(interpreted.status!=='classified')return fail(422,'提案仍含未知、冲突或未改变的条款，不能冻结为试算。');
   const now=await worldNowMs(db);
   // Computational prerequisite before recalc, then same cap checked again by
   // the actual write transaction. No individual ballots are ever stored.
   const full=await db.prepare(`SELECT 1 FROM xile_policy_trials t WHERE t.owner=?
      AND t.server_ms>(SELECT server_ms-60000 FROM xile_world_now) ORDER BY t.server_ms DESC LIMIT 1 OFFSET 3`).bind(owner).first();
   if(full)return fail(429,'每现实分钟最多冻结四个方案。');
   const result=xilePolicyEngine47.trial({seed:b.seed,size:b.size,scores:interpreted.scores});
   const out=await db.prepare(`INSERT INTO xile_policy_trials(id,owner,request_key,proof,source_digest,model,frozen_vector,n,seed,simulated,world_ms,server_ms)
     SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,world_ms,server_ms FROM xile_world_now
     WHERE world_ms>=?11 AND NOT EXISTS(SELECT 1 FROM xile_policy_trials WHERE request_key=?3)
     AND NOT EXISTS(SELECT 1 FROM xile_policy_trials WHERE owner=?2 AND server_ms>(SELECT server_ms-60000 FROM xile_world_now) ORDER BY server_ms DESC LIMIT 1 OFFSET 3)
     AND NOT EXISTS(SELECT 1 FROM xile_policy_trials WHERE owner=?2 LIMIT 1 OFFSET 299)
     RETURNING ${cols}`).bind(crypto.randomUUID(),owner,keyId,proof,sourceHash,xilePolicyEngine47.MODEL,
       JSON.stringify(interpreted.scores),b.size,b.seed,JSON.stringify({totals:result.totals,districts:result.districts}),now).first();
   if(out)return reply({ok:true,replayed:false,trial:visible(out)},201);
   const old=await select();
   if(old)return old.proof===proof?reply({ok:true,replayed:true,trial:visible(old)}):fail(409,'这次操作编号已用于其他内容。');
   return fail(429,'保存空间或本分钟额度不足。');
  }catch{return fail(503,'无法确认实验存档。');}
 };
})();
async function worldPolicyTrial(request,env){return xilePolicyTrial47(request,env);}


// api/assembly.js

const assemblyChoices=['yes','no','abstain'];
async function assemblyPublic(db,user,eligible,canGovern){
 const rows=await db.prepare(`SELECT p.id,p.stage,p.opened_at,p.closes_at,p.closed_at,p.enacted_at,p.ends_at,
 CASE WHEN p.stage='open' THEN COALESCE(t.yes,0) ELSE p.yes END AS yes,
 CASE WHEN p.stage='open' THEN COALESCE(t.no,0) ELSE p.no END AS no,
 CASE WHEN p.stage='open' THEN COALESCE(t.abstain,0) ELSE p.abstain END AS abstain,
 (SELECT choice FROM assembly_ballots b WHERE b.proposal_id=p.id AND b.user_id=?) AS mine
 FROM assembly_proposals p LEFT JOIN(SELECT proposal_id,SUM(choice='yes') AS yes,SUM(choice='no') AS no,SUM(choice='abstain') AS abstain FROM assembly_ballots GROUP BY proposal_id)t ON t.proposal_id=p.id
 ORDER BY p.id`).bind(user?.id??'').all();
 const proposals=(rows.results||[]).filter(row=>Object.hasOwn(assemblyBills,row.id)).map(row=>{
  const bill=assemblyBills[row.id],counts={yes:row.yes,no:row.no,abstain:row.abstain};
  const represented=assemblyRepresentation(counts);
  const seats={unfilled:represented.unfilled};
  for(const pick of assemblyChoices)seats[pick]=bill.npc[pick]+represented[pick];
  const npcMembers=Array.from({length:24},(_,i)=>({uid:'NPC-'+String(i+1).padStart(3,'0'),vote:i<bill.npc.yes?'yes':i<bill.npc.yes+bill.npc.no?'no':'abstain'}));
  return {npcMembers,id:row.id,title:bill.title,description:bill.description,stage:row.stage,openedAt:row.opened_at,closesAt:row.closes_at,closedAt:row.closed_at,enactedAt:row.enacted_at,until:row.ends_at,npc:bill.npc,counts,represented,seats,passed:row.stage==='open'?null:seats.yes>=16,myVote:row.mine??null};
 });
 const now=new Date().toISOString(),activePolicies=proposals.filter(p=>p.stage==='enacted'&&p.enactedAt<=now&&p.until>now).map(p=>({id:p.id,title:p.title,until:p.until}));
 return {seatCount:31,npcSeats:24,residentSeats:7,eligible,canGovern,proposals,activePolicies};
}
async function assemblyHandle(request,env,write){
 if(write&&!sameOrigin(request))return json({error:'请求来源无效。'},403);
 const db=env.XILE_DB;if(!db)return json({error:'议会服务暂不可用。'},503);
 if(!write&&new URL(request.url).searchParams.get('view')==='policies'){
  const now=new Date().toISOString(),data=await db.prepare(`SELECT id,ends_at AS until FROM assembly_proposals WHERE stage='enacted' AND enacted_at<=? AND ends_at>? ORDER BY id`).bind(now,now).all();
  return json({activePolicies:(data.results||[]).filter(x=>Object.hasOwn(assemblyBills,x.id)).map(x=>({id:x.id,title:assemblyBills[x.id].title,until:x.until}))});
 }
 const {user,error}=await currentUser(request,env);
 if(error)return json({error},503);
 const eligible=!!user&&!!await db.prepare('SELECT identity_at FROM telecom_profiles WHERE user_id=?').bind(user.id).first();
 const canGovern=!!user&&user.id===env.XILE_OWNER_UID;
 const view=()=>assemblyPublic(db,user,eligible,canGovern);
 if(!write)return json(await view());
 if(!user)return json({error:'请先登录游戏账户。'},401);
 const input=await readJson(request),id=input?.id,action=input?.action;
 if(!Object.hasOwn(assemblyBills,id)||!['vote','close','enact'].includes(action))return json({error:'无效议案或操作。'},400);
 const ok=async()=>json({ok:true,...await view()});
 if(action==='vote'){
  if(!eligible)return json({error:'申领联邦身份证后可投票。'},403);
  if(!assemblyChoices.includes(input.choice))return json({error:'请选择赞成、反对或弃权。'},400);
  const previous=await db.prepare('SELECT choice FROM assembly_ballots WHERE proposal_id=? AND user_id=?').bind(id,user.id).first();
  if(previous)return previous.choice===input.choice?ok():json({error:'你在本议案已投票。'},409);
  await db.prepare(`INSERT INTO assembly_ballots(proposal_id,user_id,choice,created_at)
   SELECT p.id,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM assembly_proposals p
   WHERE p.id=? AND p.stage='open' AND p.closes_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
   ON CONFLICT(proposal_id,user_id) DO NOTHING`).bind(user.id,input.choice,id).run();
  const saved=await db.prepare('SELECT choice FROM assembly_ballots WHERE proposal_id=? AND user_id=?').bind(id,user.id).first();
  return saved?.choice===input.choice?ok():json({error:saved?'你在本议案已投票。':'本议案的投票已截止。'},409);
 }
 if(!canGovern)return json({error:'只有政府值班账号可以封票或公布执行。'},403);
 const current=await db.prepare('SELECT stage,yes,no,abstain,closed_at FROM assembly_proposals WHERE id=?').bind(id).first();
 if(!current)return json({error:'找不到该议案。'},404);
 if(action==='close'){
  if(current.stage!=='open')return ok();
  const results=await db.batch([
   db.prepare(`UPDATE assembly_proposals SET stage='closed',closed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),
   yes=(SELECT COUNT(*) FROM assembly_ballots WHERE proposal_id=? AND choice='yes'),
   no=(SELECT COUNT(*) FROM assembly_ballots WHERE proposal_id=? AND choice='no'),
   abstain=(SELECT COUNT(*) FROM assembly_ballots WHERE proposal_id=? AND choice='abstain')
   WHERE id=? AND stage='open' AND closes_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now')`).bind(id,id,id,id),
   db.prepare("INSERT INTO assembly_events(id,proposal_id,officer_uid,action,created_at) SELECT ?,?,?,'close',strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE changes()=1 ON CONFLICT(proposal_id,action) DO NOTHING").bind(crypto.randomUUID(),id,user.id)
  ]);
  if(results[0]?.meta?.changes)return ok();
  const after=await db.prepare('SELECT stage FROM assembly_proposals WHERE id=?').bind(id).first();
  return after&&after.stage!=='open'?ok():json({error:'尚未到封票时间。'},409);
 }
 if(current.stage==='enacted')return ok();
 if(current.stage!=='closed'||assemblyBills[id].npc.yes+assemblyRepresentation(current).yes<16)return json({error:'议案须结束投票并获得至少 16 席赞成，才能执行。'},409);
 const res=await db.batch([
  db.prepare(`UPDATE assembly_proposals SET stage='enacted',enacted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),ends_at=strftime('%Y-%m-%dT%H:%M:%fZ','now','+7 days')
    WHERE id=? AND stage='closed'`).bind(id),
  db.prepare("INSERT INTO assembly_events(id,proposal_id,officer_uid,action,created_at) SELECT ?,?,?,'enact',strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE changes()=1 ON CONFLICT(proposal_id,action) DO NOTHING").bind(crypto.randomUUID(),id,user.id)
 ]);
 if(res[0]?.meta?.changes)return ok();
 return (await db.prepare('SELECT stage FROM assembly_proposals WHERE id=?').bind(id).first())?.stage==='enacted'?ok():json({error:'议案状态已变化。'},409);
}
const onRequestExtra_assembly_get=({request,env})=>assemblyHandle(request,env,false);
const onRequestExtra_assembly_post=({request,env})=>assemblyHandle(request,env,true);

// api/avatar.js

const avatarFields={top:['teal','blue','amber','violet','slate'],skin:['light','warm','deep'],accessory:['none','cap','satchel']};
async function avatarSnapshot(db,id){
 const row=await db.prepare(`SELECT CAST(n.public_uid+100000 AS TEXT) AS uid,a.top,a.skin,a.accessory,a.revision
 FROM player_uids n LEFT JOIN player_avatars a ON a.user_id=n.user_id WHERE n.user_id=?`).bind(id).first();
 if(!row)return null;
 return {uid:row.uid,top:row.top??avatarFields.top[Number(row.uid)%5],skin:row.skin??'warm',accessory:row.accessory??'none',revision:row.revision??0};
}
async function avatarHandle(request,env,write){
 if(write&&!sameOrigin(request))return json({error:'请求来源无效。'},403);
 const {user,error}=await currentUser(request,env);
 if(!user)return json({error:error||'登录后才能保存形象。'},error?503:401);
 const db=env.XILE_DB,id=user.id,item=await avatarSnapshot(db,id);
 if(!item)return json({error:'未找到该玩家。'},404);
 if(!write)return json(item);
 const input=await readJson(request);
 if(!Number.isSafeInteger(input?.revision)||Object.keys(avatarFields).some(k=>!avatarFields[k].includes(input?.[k])))return json({error:'请从可用的外观中选择。'},400);
 if(input.revision!==item.revision)return json({error:'该形象已在其他页面修改。刷新后再保存。'},409);
 const t=new Date().toISOString();
 const update=input.revision===0?db.prepare(`INSERT INTO player_avatars(user_id,top,skin,accessory,revision,updated_at)
  VALUES(?,?,?,?,1,?) ON CONFLICT(user_id) DO NOTHING`).bind(id,input.top,input.skin,input.accessory,t):
 db.prepare('UPDATE player_avatars SET top=?,skin=?,accessory=?,revision=revision+1,updated_at=? WHERE user_id=? AND revision=?').bind(input.top,input.skin,input.accessory,t,id,input.revision);
 if(!(await update.run()).meta?.changes)return json({error:'该形象已变化，请刷新。'},409);
 return json(await avatarSnapshot(db,id));
}
const onRequestExtra_avatar_get=({request,env})=>avatarHandle(request,env,false);
const onRequestExtra_avatar_post=({request,env})=>avatarHandle(request,env,true);

// api/arena-store.js

async function arenaStore(request,env,write){
 if(write&&!sameOrigin(request))return json({error:'请求来源无效。'},403);
 const {user,error}=await currentUser(request,env);
 if(!user)return json({error:error||'请先登录游戏账户。'},error?503:401);
 const db=env.XILE_DB,uid=user.id;
 const info=await arenaPermissions(db,uid,request,request.headers.get('X-Xile-Store-Visit'));
 if(info.unavailable)return json({error:'对练区分店暂时不能结账。'},503);
 if(!write)return json({...info,homeZone:info.resident?'arena':'residential',homeCost:120});
 const body=await readJson(request);
 if(body?.action==='visit'){
  // Coordinates are interaction hints from the game client, not trusted network geolocation.
  const x=body.x,z=body.z;
  if(typeof x!=='number'||typeof z!=='number'||!Number.isFinite(x)||!Number.isFinite(z)||z>=23.45||z<20.35||Math.hypot(x+26.1,z-23.45)>3.1)return json({error:'请走到北侧分店门口，再点进门。'},400);
  const token=randomToken(32), expiresAt=Date.now()+12*60*1000;
  const [hash,session]=await Promise.all([sha256(token),sha256(cookieValue(request,COOKIE_NAME))]);
  await db.batch([db.prepare('DELETE FROM arena_store_visits WHERE expires_at<=?').bind(Date.now()),
   db.prepare('INSERT INTO arena_store_visits(visit_hash,session_hash,expires_at) VALUES (?,?,?)').bind(hash,session,expiresAt)]);
  return json({token,expiresAt},201);
 }
 if(body?.action==='acquire-home'){
  if(body.price!==120)return json({error:'请核对小屋的 120 联邦币标价后再确认。'},409);
  if(info.resident)return json({resident:true,homeZone:'arena',unchanged:true});
  const now=new Date().toISOString(), lotReference='arena-home:'+uid;
  const result=await db.batch([
   db.prepare('UPDATE users SET balance=balance-120 WHERE id=? AND balance>=120 AND NOT EXISTS(SELECT 1 FROM arena_home_lots WHERE user_id=?)').bind(uid,uid),
   db.prepare("INSERT INTO arena_home_lots(user_id,zone,price,acquired_at) SELECT ?,'arena',120,? WHERE changes()=1").bind(uid,now),
   db.prepare("INSERT INTO wallet_ledger(id,user_id,amount,kind,reference_id,description,created_at) SELECT ?,?,-120,'purchase',?,'对练区一居小屋',? WHERE changes()=1").bind(crypto.randomUUID(),uid,lotReference,now),
  ]);
  if(result[0]?.meta?.changes===1)return json({resident:true,homeZone:'arena'},201);
  const updated=await arenaPermissions(db,uid,request,null);
  if(updated.resident)return json({resident:true,homeZone:'arena',unchanged:true});
  return json({error:'联邦币钱包余额不足，未购房也未扣费。'},409);
 }
 return json({error:'不支持这一操作。'},400);
}
const onRequestExtra_arena_store_get=({request,env})=>arenaStore(request,env,false);
const onRequestExtra_arena_store_post=({request,env})=>arenaStore(request,env,true);

// api/nutrition.js

const nutritionRequestId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const nutritionProductId = /^[a-z0-9][a-z0-9-]{0,79}$/;
const nutritionNeedLogin = () => json({ error: '请先登录，再使用食品或饮料。', code: 'not_authenticated' }, 401);
const nutritionUnavailable = () => json({ error: '状态服务暂不可用，请稍后重试。', code: 'nutrition_unavailable' }, 503);

async function readNutritionBody(request) {
  const contentType = (request.headers.get('content-type') || '').split(';', 1)[0].trim().toLowerCase();
  if (contentType !== 'application/json') return { status: 415 };
  const max = 4096;
  const length = Number(request.headers.get('content-length'));
  if (Number.isFinite(length) && length > max) return { status: 413 };
  if (!request.body) return { status: 400 };
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let raw = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > max) {
        void reader.cancel().catch(() => {});
        return { status: 413 };
      }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
    const body = JSON.parse(raw);
    return body && typeof body === 'object' && !Array.isArray(body) ? { body } : { status: 400 };
  } catch {
    void reader.cancel().catch(() => {});
    return { status: 400 };
  } finally {
    reader.releaseLock();
  }
}

const onRequestExtra_nutrition_get = async ({ request, env }) => {
  try {
    const current = await currentUser(request, env);
    if (current.error) return nutritionUnavailable();
    if (!current.user) return nutritionNeedLogin();
    const row = await env.XILE_DB.prepare(NUTRITION_LATEST_SQL).bind(current.user.id).first();
    return json({ status: nutritionSnapshot(row), rules: NUTRITION_RULES, maxQuantity: NUTRITION_MAX_QUANTITY });
  } catch {
    return nutritionUnavailable();
  }
};

const onRequestExtra_nutrition_post = async ({ request, env }) => {
  if (!sameOrigin(request)) return json({ error: '请求来源无效，请刷新后重试。', code: 'invalid_origin' }, 403);
  try {
    const current = await currentUser(request, env);
    if (current.error) return nutritionUnavailable();
    if (!current.user || !current.tokenHash) return nutritionNeedLogin();

    const { body, status } = await readNutritionBody(request);
    if (!body) return json({ error: '使用物品的请求无效。', code: 'invalid_body' }, status);
    const productId = body.productId;
    const requestId = typeof body.requestId === 'string' ? body.requestId.toLowerCase() : '';
    const quantity = body.quantity === undefined ? 1 : body.quantity;
    if (typeof productId !== 'string' || !nutritionProductId.test(productId) || !nutritionRequestId.test(requestId)
      || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > NUTRITION_MAX_QUANTITY) {
      return json({ error: '商品编号、数量或请求编号无效。', code: 'invalid_consumption' }, 400);
    }

    const userId = current.user.id;
    const now = new Date().toISOString();
    const db = env.XILE_DB;
    const rule = nutritionRuleFor(productId);
    if (rule) {
      const result = await db.prepare(NUTRITION_CONSUME_SQL)
        .bind(userId, requestId, productId, quantity, rule.kind, rule.satiationDelta, rule.thirstDelta, now, current.tokenHash).first();
      if (result) return json({ status: nutritionSnapshot(result), consumption: nutritionReceipt(result), replayed: false }, 201);
    }

    const checkedAt = new Date().toISOString();
    const prior = await db.prepare(NUTRITION_REPLAY_SQL).bind(userId, requestId, current.tokenHash, checkedAt).first();
    if (prior) {
      if (prior.product_id !== productId || prior.quantity !== quantity) {
        return json({ error: '此请求编号已用于另一项操作，请重新发起。', code: 'request_conflict' }, 409);
      }
      return json({ status: nutritionSnapshot(prior), consumption: nutritionReceipt(prior), replayed: true });
    }
    const stillActive = await db.prepare(NUTRITION_ACTIVE_SESSION_SQL).bind(userId, current.tokenHash, checkedAt).first();
    if (!stillActive) return nutritionNeedLogin();
    if (!rule) return json({ error: '这件商品不能直接食用或饮用。', code: 'not_consumable' }, 422);
    return json({ error: '背包里没有足够数量。', code: 'insufficient_inventory' }, 409);
  } catch {
    return nutritionUnavailable();
  }
};

// api/practice-rounds.js

const practiceTokenId='game-practice-round';
const practiceGear=new Set(['range-glow-launcher','range-starbridge-c1','range-windwatch-s2','range-grayridge-r1']);
const practiceStockSQL=`WITH x(uid,sku) AS (VALUES (?,?))
 SELECT MAX(0,COALESCE((SELECT SUM(i.quantity) FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.user_id=x.uid AND i.product_id=x.sku),0)
 -(SELECT COUNT(*) FROM practice_round_spend WHERE user_id=x.uid)) AS remaining FROM x`;
const practiceRemaining=async (db,userId)=>Number((await db.prepare(practiceStockSQL).bind(userId,practiceTokenId).first())?.remaining)||0;
const practiceSpendSQL=`WITH x(uid,rid,gear,stamp,session,sku) AS (VALUES (?,?,?,?,?,?))
 INSERT INTO practice_round_spend(user_id,request_id,gear_id,created_at)
 SELECT uid,rid,gear,stamp FROM x WHERE
 EXISTS (SELECT 1 FROM sessions WHERE user_id=x.uid AND token_hash=x.session AND expires_at>x.stamp)
 AND EXISTS (SELECT 1 FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.user_id=x.uid AND i.product_id=x.gear AND i.quantity>0)
 AND COALESCE((SELECT SUM(i.quantity) FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.user_id=x.uid AND i.product_id=x.sku),0)
 > (SELECT COUNT(*) FROM practice_round_spend WHERE user_id=x.uid)
 ON CONFLICT(user_id,request_id) DO NOTHING
 RETURNING request_id`;
async function practiceBody(request){
 if(!(request.headers.get('content-type')||'').toLowerCase().startsWith('application/json')||!request.body)return null;
 const r=request.body.getReader(),chunks=[];let size=0;
 try{
  for(;;){const {done,value}=await r.read();if(done)break;size+=value.byteLength;if(size>1024){void r.cancel().catch(()=>{});return null;}chunks.push(value);}
  const joined=new Uint8Array(size);let at=0;
  for(const c of chunks){joined.set(c,at);at+=c.byteLength;}
  return JSON.parse(new TextDecoder().decode(joined));
 }catch{return null;}finally{r.releaseLock();}
}
const practiceNeedLogin=()=>json({error:'先登录，再使用背包里的游戏训练弹。',code:'not_authenticated'},401);
const practiceUnavailable=()=>json({error:'训练弹服务暂不可用。',code:'practice_unavailable'},503);
const onRequestExtra_practice_rounds_get=async ({request,env})=>{
 try{
  const auth=await currentUser(request,env);
  if(auth.error)return practiceUnavailable();
  if(!auth.user)return practiceNeedLogin();
  return json({remaining:await practiceRemaining(env.XILE_DB,auth.user.id)});
 }catch{return practiceUnavailable();}
};
const onRequestExtra_practice_rounds_post=async ({request,env})=>{
 if(!sameOrigin(request))return json({error:'请求来源无效。'},403);
 try{
  const auth=await currentUser(request,env);
  if(auth.error)return practiceUnavailable();
  if(!auth.user||!auth.tokenHash)return practiceNeedLogin();
  const {requestId,gearId}=await practiceBody(request)||{};
  if(typeof requestId!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(requestId)||!practiceGear.has(gearId))
   return json({error:'训练请求无效。'},400);
  const uid=auth.user.id,db=env.XILE_DB,now=new Date().toISOString();
  const inserted=await db.prepare(practiceSpendSQL).bind(uid,requestId,gearId,now,auth.tokenHash,practiceTokenId).first();
  const prior=inserted||await db.prepare('SELECT gear_id FROM practice_round_spend WHERE user_id=? AND request_id=?').bind(uid,requestId).first();
  if(prior&&!inserted&&prior.gear_id!==gearId)return json({error:'请求编号已用于其他装备。',code:'request_conflict'},409);
  if(prior)return json({remaining:await practiceRemaining(db,uid),spent:1,replayed:!inserted});
  return json({error:'请先拥有所选装备并单独购买游戏训练弹。',code:'no_equipment_or_rounds',remaining:await practiceRemaining(db,uid)},409);
 }catch{return practiceUnavailable();}
};

// federal assembly rules
const assemblyBills=Object.freeze({
 'essentials-relief':{title:'生活用品九折试行',description:'获通过并由政府执行后，超市「清洁日用」区非收藏商品九折，向下取整数。规则对全体玩家的新订单生效 7 天。',npc:{yes:13,no:8,abstain:3}},
 'archive-bulletin':{title:'档案馆线索公告',description:'获通过并由政府执行后，全站显示一条档案馆公告，玩家可从公告直接进入档案馆，连续显示 7 天。',npc:{yes:14,no:7,abstain:3}},
});
const ASSEMBLY_CATEGORIES=['yes','no','abstain'];
function assemblyRepresentation(counts){
 const total=ASSEMBLY_CATEGORIES.reduce((n,key)=>n+(counts[key]||0),0);
 const out={yes:0,no:0,abstain:0,unfilled:7};
 if(!total)return out;
 const rows=ASSEMBLY_CATEGORIES.map(key=>{
  const value=(counts[key]||0)*7;
  return {key,seats:Math.floor(value/total),remain:value%total};
 });
 // Equal remainders use openly fixed neutral priority: abstain, no, then yes.
 const order={abstain:0,no:1,yes:2};
 rows.sort((a,b)=>b.remain-a.remain||order[a.key]-order[b.key]);
 const left=7-rows.reduce((n,v)=>n+v.seats,0);
 rows.forEach((v,i)=>{out[v.key]=v.seats+Number(i<left);});
 out.unfilled=0;
 return out;
}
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

// nutrition rules
// Server-only game rules. Scores are fictional, not nutritional advice.
const NUTRITION_MAX_QUANTITY = 10;
const NUTRITION_DEFAULT = Object.freeze({ satiation: 65, thirst: 35, updatedAt: null });
const NUTRITION_RULES = Object.freeze(Object.fromEntries(
  Object.entries({
    'red-fuji-apples': ['food', 13, -5],
    'bananas': ['food', 16, -2],
    'sugar-mandarins': ['food', 11, -7],
    'vine-tomatoes': ['food', 9, -6],
    'carrots': ['food', 11, -3],
    'crisp-cucumbers': ['food', 8, -8],
    'milk-toast': ['food', 17, 2],
    'butter-croissants': ['food', 19, 4],
    'red-bean-buns': ['food', 23, 3],
    'whole-wheat-rolls': ['food', 19, 3],
    'portuguese-egg-tarts': ['food', 16, 3],
    'plain-yogurt': ['food', 14, -7],
    'cheese-slices': ['food', 12, 2],
    'crunchy-peanut-butter': ['food', 17, 5],
    'vanilla-ice-cream': ['food', 14, -3],
    'plain-soda-crackers': ['food', 12, 6],
    'roasted-nori-crisps': ['food', 8, 5],
    'snack': ['food', 14, 6],
    'noodles': ['food', 31, -3],
    'tea': ['drink', 0, -24],
    'soda': ['drink', 3, -18],
    'unsweetened-oolong': ['drink', 0, -26],
    'whole-fresh-milk': ['drink', 12, -17],
    'unsweetened-soy-milk': ['drink', 9, -20],
  }).map(([id, [kind, satiationDelta, thirstDelta]]) => [id, Object.freeze({kind, satiationDelta, thirstDelta})])
));

function nutritionRuleFor(id) {
  return typeof id === 'string' && Object.hasOwn(NUTRITION_RULES, id) ? NUTRITION_RULES[id] : null;
}

const NUTRITION_LATEST_SQL = 'SELECT satiation_after, thirst_after, created_at FROM nutrition_consumption WHERE user_id = ? ORDER BY seq DESC LIMIT 1';

// This is a single D1 write, not a stock-count read followed by a separate write.
// Bind: user id, request id, purchased SKU, quantity, kind, per-unit effects, created instant, session hash.
const NUTRITION_CONSUME_SQL = `
WITH incoming(user_id, request_id, product_id, quantity, food_kind, ds, dt, now, session_hash) AS (
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
), eligible AS (
  SELECT r.*,
    COALESCE((SELECT n.satiation_after FROM nutrition_consumption n WHERE n.user_id = r.user_id ORDER BY n.seq DESC LIMIT 1), 65) AS previous_satiation,
    COALESCE((SELECT n.thirst_after FROM nutrition_consumption n WHERE n.user_id = r.user_id ORDER BY n.seq DESC LIMIT 1), 35) AS previous_thirst
  FROM incoming r
  WHERE EXISTS (
    SELECT 1 FROM sessions s WHERE s.token_hash = r.session_hash AND s.user_id = r.user_id AND s.expires_at > r.now
  )
  AND NOT EXISTS (
    SELECT 1 FROM nutrition_consumption n WHERE n.user_id = r.user_id AND n.request_id = r.request_id
  )
  AND COALESCE((
    SELECT SUM(i.quantity) FROM orders o JOIN order_items i ON i.order_id = o.id
    WHERE o.user_id = r.user_id AND i.product_id = r.product_id
  ), 0) - COALESCE((
    SELECT SUM(n.quantity) FROM nutrition_consumption n WHERE n.user_id = r.user_id AND n.product_id = r.product_id
  ), 0) >= r.quantity
), calculated AS (
  SELECT eligible.*,
    MAX(0, MIN(100, previous_satiation + ds * quantity)) AS next_satiation,
    MAX(0, MIN(100, previous_thirst + dt * quantity)) AS next_thirst
  FROM eligible
)
INSERT INTO nutrition_consumption (user_id, request_id, product_id, quantity, food_kind, satiation_delta, thirst_delta, satiation_after, thirst_after, created_at)
SELECT user_id, request_id, product_id, quantity, food_kind, next_satiation - previous_satiation, next_thirst - previous_thirst, next_satiation, next_thirst, now
FROM calculated WHERE 1
ON CONFLICT (user_id, request_id) DO NOTHING
RETURNING request_id, product_id, quantity, food_kind, satiation_delta, thirst_delta, satiation_after, thirst_after, created_at`;


const NUTRITION_REPLAY_SQL = `SELECT n.request_id, n.product_id, n.quantity, n.food_kind, n.satiation_delta, n.thirst_delta,
  n.satiation_after, n.thirst_after, n.created_at
  FROM nutrition_consumption n JOIN sessions s ON s.user_id = n.user_id
  WHERE n.user_id = ? AND n.request_id = ? AND s.token_hash = ? AND s.expires_at > ?`;

const NUTRITION_ACTIVE_SESSION_SQL = 'SELECT 1 AS active FROM sessions WHERE user_id = ? AND token_hash = ? AND expires_at > ?';
const NUTRITION_INVENTORY_SQL = `WITH purchased AS (
  SELECT i.product_id AS id, MIN(i.product_name) AS name, SUM(i.quantity) AS ordered
  FROM orders o JOIN order_items i ON i.order_id = o.id WHERE o.user_id = ?
  GROUP BY i.product_id
), consumed AS (
  SELECT n.product_id AS id, SUM(n.quantity) AS used FROM nutrition_consumption n
  WHERE n.user_id = ? GROUP BY n.product_id
)
SELECT p.id, p.name, p.ordered AS purchasedQuantity, COALESCE(c.used, 0) AS consumedQuantity,
  p.ordered - COALESCE(c.used, 0) AS quantity
FROM purchased p LEFT JOIN consumed c ON p.id = c.id
WHERE p.ordered > COALESCE(c.used, 0) ORDER BY p.name`;


function nutritionSnapshot(row) {
  return row ? { satiation: row.satiation_after, thirst: row.thirst_after, updatedAt: row.created_at } : { ...NUTRITION_DEFAULT };
}

function nutritionReceipt(row) {
  return {
    productId: row.product_id,
    quantity: row.quantity,
    requestId: row.request_id,
    kind: row.food_kind,
    satiationDelta: row.satiation_delta,
    thirstDelta: row.thirst_delta,
    createdAt: row.created_at,
    statusAfter: nutritionSnapshot(row),
  };
}

// api/account-tools.js
async function handle({ request, env }, write) {
  if (write && !sameOrigin(request)) return json({ error: '请求来源无效。' }, 403);
  const query = new URL(request.url).searchParams;
  if(!write && query.get('view')==='broadcast'){
    if(!env.XILE_DB)return json({broadcast:null});
    const now=new Date().toISOString();
    const current=await env.XILE_DB.prepare('SELECT message, expires_at FROM site_broadcasts WHERE cancelled_at IS NULL AND expires_at > ? ORDER BY created_at DESC, id DESC LIMIT 1').bind(now).first();
    return json({broadcast:current??null});
  }
  const { user, error } = await currentUser(request, env);
  if (!user) return json({ error: error || '请先登录。' }, error ? 503 : 401);
  const db = env.XILE_DB;
  const role = user.id === env.XILE_OWNER_UID ? 'owner' :
    (await db.prepare('SELECT uid FROM shop_admins WHERE uid = ?').bind(user.id).first()) ? 'admin' : 'member';
  const restriction = role==='owner' ? null : await db.prepare('SELECT reason FROM mail_restrictions WHERE uid=?').bind(user.id).first();
  if (!write) {
    if (query.get('view') === 'recipients') {
      if (restriction && role === 'member') return json({error:'当前账号被限制发送站内信。'},403);
      const search = (query.get('q') || '').trim().substring(0,64).toLowerCase();
      const cursor = (query.get('after') || '').substring(0,80);
      const page = await db.prepare(`SELECT CAST(p.public_uid+100000 AS TEXT) AS uid, u.username,
        (lower(u.username) || ':' || CAST(p.public_uid+100000 AS TEXT)) AS cursor
        FROM users u JOIN player_uids p ON p.user_id=u.id
        WHERE (instr(lower(u.username), ?) > 0 OR instr(CAST(p.public_uid+100000 AS TEXT), ?) > 0 OR ? = '')
          AND (lower(u.username) || ':' || CAST(p.public_uid+100000 AS TEXT)) > ?
        ORDER BY (lower(u.username) || ':' || CAST(p.public_uid+100000 AS TEXT)) LIMIT 31`)
        .bind(search,search,search,cursor).all();
      const users = page.results.slice(0,30);
      const last = users[users.length-1];
      const counts = role === 'owner' ? await db.prepare('SELECT COUNT(*) AS n FROM users').first() : null;
      return json({users:users.map(({uid,username})=>({uid,username})),next:page.results.length>30&&last ? last.cursor : null,
        canSendAll:role==='owner',recipientTotal:counts?.n??null});
    }
    const inbox = await db.prepare(`SELECT m.id, m.subject, m.body, m.created_at, u.username AS sender
      FROM shop_mail m JOIN users u ON u.id = m.sender WHERE m.recipient = ?
      AND NOT EXISTS (SELECT 1 FROM mailbox_hidden h WHERE h.user_id=m.recipient AND h.mail_id=m.id AND h.side='inbox')
      ORDER BY m.created_at DESC, m.id DESC LIMIT 100`).bind(user.id).all();
    const sent = await db.prepare(`SELECT m.id, m.subject, m.body, m.created_at,
      u.username AS recipient FROM shop_mail m JOIN users u ON u.id=m.recipient
      WHERE m.sender = ? AND NOT EXISTS (SELECT 1 FROM mailbox_hidden h WHERE h.user_id=m.sender AND h.mail_id=m.id AND h.side='sent')
      ORDER BY m.created_at DESC, m.id DESC LIMIT 100`).bind(user.id).all();
    const number=await db.prepare('SELECT CAST(public_uid+100000 AS TEXT) AS uid FROM player_uids WHERE user_id=?').bind(user.id).first();
    return json({role, canSend:!restriction, restrictionReason:restriction?.reason??null, publicUid:number?.uid??null, inbox:inbox.results, sent:sent?.results??[]});
  }

  const input = await readJson(request), action = input?.action;
  if(action==='delete-mail'||action==='restore-deleted-mail'){
    const {id,side}=input;
    if(typeof id!=='string'||! /^[A-Za-z0-9:-]{1,96}$/.test(id)||!['inbox','sent'].includes(side))return json({error:'信件编号或信箱无效。'},400);
    const column=side==='inbox'?'recipient':'sender';
    // Ownership is checked even for higher roles. A self-sent letter has two separate copies.
    const mail=await db.prepare('SELECT id FROM shop_mail WHERE id=? AND '+column+'=?').bind(id,user.id).first();
    if(!mail)return json({error:'这不是你的信箱中的信件。'},404);
    if(action==='delete-mail')await db.prepare('INSERT INTO mailbox_hidden(user_id,mail_id,side,hidden_at) VALUES(?,?,?,?) ON CONFLICT(user_id,mail_id,side) DO NOTHING')
      .bind(user.id,id,side,new Date().toISOString()).run();
    else await db.prepare('DELETE FROM mailbox_hidden WHERE user_id=? AND mail_id=? AND side=?').bind(user.id,id,side).run();
    return json({ok:true});
  }

  const moderating=['restrict-mail','restore-mail','broadcast','clear-broadcast'].includes(action);
  if(action==='mail'&&restriction)return json({error:'当前账号被限制发送站内信。'},403);
  if(action!=='mail' && (role==='member'||(role==='admin'&&!moderating)))return json({error:'权限不足。'},403);
  const identifier = typeof input?.uid === 'string' ? input.uid.trim() : '';
  const getRecipient = async () => {
    if (!identifier || identifier.length>64) return null;
    if (/^[0-9]{6,15}$/.test(identifier)) {
      const row=await db.prepare('SELECT user_id AS id FROM player_uids WHERE public_uid=?').bind(Number(identifier)-100000).first();
      return row?.id??null;
    }
    const row=await db.prepare('SELECT id FROM users WHERE id=?').bind(identifier).first();
    return row?.id??null;
  };
  const now = new Date().toISOString();
  if(action==='broadcast'||action==='clear-broadcast'){
    if(action==='clear-broadcast'){
      await db.prepare('UPDATE site_broadcasts SET cancelled_at=? WHERE cancelled_at IS NULL AND expires_at>?').bind(now,now).run();
      return json({ok:true});
    }
    const message=typeof input?.body==='string'?input.body.trim().replace(/\s+/g,' '):'';
    const hours=Number(input?.hours);
    if(!message||message.length>180||![1,6,24].includes(hours))return json({error:'公告须填写 1–180 字，并选择展示时间。'},400);
    const expires=new Date(Date.now()+hours*3600000).toISOString();
    await db.batch([
      db.prepare('UPDATE site_broadcasts SET cancelled_at=? WHERE cancelled_at IS NULL AND expires_at>?').bind(now,now),
      db.prepare('INSERT INTO site_broadcasts(id,message,author_uid,created_at,expires_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),message,user.id,now,expires),
    ]);
    return json({ok:true,expiresAt:expires});
  }
  if(action==='restrict-mail'||action==='restore-mail'){
    const target=await getRecipient();
    if(!target)return json({error:'找不到该 UID。'},404);
    const targetAdmin=target===env.XILE_OWNER_UID||!!await db.prepare('SELECT uid FROM shop_admins WHERE uid=?').bind(target).first();
    if(target===env.XILE_OWNER_UID||target===user.id||(role==='admin'&&targetAdmin))return json({error:'不能修改这个账号的发送权限。'},403);
    const reason=typeof input?.reason==='string'?input.reason.trim():'';
    if(reason.length>160)return json({error:'备注限 160 字。'},400);
    const restrict=action==='restrict-mail';
    const write=restrict ? db.prepare(`INSERT INTO mail_restrictions(uid,restricted_by,reason,updated_at) VALUES(?,?,?,?)
      ON CONFLICT(uid) DO UPDATE SET restricted_by=excluded.restricted_by,reason=excluded.reason,updated_at=excluded.updated_at`).bind(target,user.id,reason,now) :
      db.prepare('DELETE FROM mail_restrictions WHERE uid=?').bind(target);
    await db.batch([write,db.prepare('INSERT INTO mail_moderation_log(id,target_uid,operator_uid,action,reason,created_at) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),target,user.id,restrict?'restrict':'restore',reason,now)]);
    return json({ok:true});
  }
  if(action==='mail'){
    const subject = typeof input.subject === 'string' ? input.subject.trim() : '';
    const body = typeof input.body === 'string' ? input.body.trim() : '';
    if (!subject || subject.length > 100 || !body || body.length > 5000) {
      return json({ error: '请填写主题和正文，最多分别为 100 和 5000 字。' }, 400);
    }
    if(input.recipientMode==='all'){
      if(role!=='owner')return json({error:'只有最高管理员可以群发。'},403);
      const count=input.expectedRecipients, key=input.requestId;
      if(!Number.isSafeInteger(count)||count<1||typeof key!=='string'||! /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(key))return json({error:'请先核对群发人数。'},400);
      const prefix=key+':';
      const existing=await db.prepare("SELECT COUNT(*) AS n FROM shop_mail WHERE id LIKE ? AND sender = ?").bind(prefix+'%',user.id).first();
      if(existing?.n===count)return json({ok:true,recipientCount:count,repeated:true});
      if(existing?.n>0)return json({error:'群发编号已使用，请重新核对。'},409);
      const result=await db.prepare(`INSERT INTO shop_mail (id, recipient, sender, subject, body, created_at)
        SELECT ? || id, id, ?, ?, ?, ? FROM users WHERE (SELECT COUNT(*) FROM users)=?
        ON CONFLICT(id) DO NOTHING`).bind(prefix,user.id,subject,body,now,count).run();
      if(result.meta?.changes!==count){
        const again=await db.prepare("SELECT COUNT(*) AS n FROM shop_mail WHERE id LIKE ? AND sender = ?").bind(prefix+'%',user.id).first();
        if(again?.n===count)return json({ok:true,recipientCount:count,repeated:true});
        return json({error:'用户人数已变化，请重新选择「所有注册用户」并确认。'},409);
      }
      return json({ok:true,recipientCount:count});
    }
    const uid=await getRecipient();
    if (!uid) return json({ error: '找不到该 UID。' }, 404);
    const limit=role==='member'?10:100;
    const hourAgo=new Date(Date.now()-3600000).toISOString();
    const sent=await db.prepare(`INSERT INTO shop_mail(id,recipient,sender,subject,body,created_at)
      SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM shop_mail WHERE sender=? AND created_at>?) < ?`)
      .bind(crypto.randomUUID(),uid,user.id,subject,body,now,user.id,hourAgo,limit).run();
    if(!sent.meta?.changes)return json({error:'你一小时内发送的信件已达到上限，请稍后再试。'},429);
    return json({ok:true,recipientCount:1});
  }
  const uid=await getRecipient();
  if (!uid) return json({ error: '找不到该 UID。' }, 404);
  if (action === 'deduct') {
    if(role!=='owner')return json({error:'只有最高管理员可以没收联邦币。'},403);
    if(uid===user.id)return json({error:'不能没收自己的联邦币。'},400);
    const {amount,requestId}=input;
    const reason=typeof input?.reason==='string'?input.reason.trim():'';
    if(!Number.isSafeInteger(amount)||amount<1||!reason||reason.length>160||typeof requestId!=='string'||! /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(requestId))return json({error:'请填写有效的金额、原因并确认。'},400);
    try{
      const result=await db.prepare(`INSERT INTO wallet_deductions (id,target_uid,operator_uid,amount,reason,created_at)
        VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`).bind(requestId,uid,user.id,amount,reason,now).run();
      if(!result.meta?.changes){
        const prior=await db.prepare('SELECT target_uid,operator_uid,amount,reason FROM wallet_deductions WHERE id=?').bind(requestId).first();
        if(!prior||prior.target_uid!==uid||prior.operator_uid!==user.id||prior.amount!==amount||prior.reason!==reason)return json({error:'该操作编号已使用。'},409);
      }
      return json({ok:true});
    }catch(err){
      if(String(err).includes('insufficient admin deduction balance'))return json({error:'该玩家余额不足，未扣除任何联邦币。'},409);
      throw err;
    }
  }
  if (action === 'issue') {
    const { amount, requestId } = input;
    if (!Number.isSafeInteger(amount) || amount <= 0 || typeof requestId !== 'string' || !/^[0-9a-f-]{36}$/.test(requestId)) {
      return json({ error: '请输入有效的正整数金额。' }, 400);
    }
    try {
      await db.prepare(`INSERT INTO currency_issuance (id, recipient, issuer, amount, created_at)
        VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING`).bind(requestId, uid, user.id, amount, now).run();
    } catch (err) {
      if (String(err).includes('balance limit')) return json({ error: '发行后余额超过可记录上限。' }, 409);
      throw err;
    }
  } else if (action === 'grant' || action === 'revoke') {
    if (uid === env.XILE_OWNER_UID) return json({ error: '最高管理员由服务器配置。' }, 400);
    const sql = action === 'grant' ? 'INSERT OR IGNORE INTO shop_admins (uid) VALUES (?)' : 'DELETE FROM shop_admins WHERE uid = ?';
    await db.prepare(sql).bind(uid).run();
  } else return json({ error: '未知操作。' }, 400);
  return json({ ok: true });
}
const onRequestGet = context => handle(context, false);
const onRequestPost4 = context => handle(context, true);

// api/credit.js
// Reconstruct the debit-card deposit at Monday midnight from signed movements from
// that boundary to the present; wallet balance never enters the limit.
function creditWeek(ms){
 const offset=8*3600000,local=new Date(ms+offset);
 const midnight=Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),local.getUTCDate());
 const day=86400000, monday=midnight-((local.getUTCDay()+6)%7)*day-offset;
 return [new Date(monday).toISOString(),new Date(monday+7*day).toISOString()];
}
const creditRows=`WITH p(ts,uid) AS (VALUES (?,?)),
 quota AS (SELECT c.user_id,c.issued_at,c.last4,c.debt,
 CAST(MAX(0,COALESCE(d.deposit,0)-COALESCE((
   SELECT SUM(CASE e.kind WHEN 'deposit' THEN e.amount ELSE -e.amount END)
   FROM bank_events e WHERE e.user_id=c.user_id AND e.kind IN ('deposit','withdraw')
   AND ((c.issued_at>=p.ts AND e.created_at>c.issued_at) OR (c.issued_at<p.ts AND e.created_at>=p.ts))
 ),0)+COALESCE((SELECT SUM(b.amount) FROM bank_debit_purchases b
   WHERE b.user_id=c.user_id AND ((c.issued_at>=p.ts AND b.created_at>c.issued_at) OR (c.issued_at<p.ts AND b.created_at>=p.ts))
 ),0))/5 AS INTEGER) AS creditLimit
 FROM bank_credit_cards c JOIN p ON p.uid=c.user_id LEFT JOIN bank_accounts d ON d.user_id=c.user_id)
 `;
async function creditSnapshot(db,id,now){
 const [week,next]=creditWeek(now);
 const card=await db.prepare(creditRows+'SELECT last4,debt,creditLimit,issued_at FROM quota').bind(week,id).first();
 const balances=await db.prepare(`SELECT u.balance AS wallet,a.user_id AS bank FROM users u LEFT JOIN bank_accounts a ON a.user_id=u.id WHERE u.id=?`).bind(id).first();
 const events=await db.prepare(`SELECT kind,amount,created_at AS createdAt FROM bank_credit_events WHERE user_id=? ORDER BY created_at DESC,event_key DESC LIMIT 30`).bind(id).all();
 return {wallet:balances?.wallet??0,hasDebit:!!balances?.bank,card:card?{last4:card.last4,debt:card.debt,limit:card.creditLimit,available:Math.max(0,card.creditLimit-card.debt),reviewedAt:card.issued_at>=week?card.issued_at:week,nextReview:next}:null,history:events.results||[]};
}
const onRequestCreditGet=({request,env})=>creditHandle(request,env,false);
const onRequestCreditPost=({request,env})=>creditHandle(request,env,true);
async function creditHandle(request,env,write){
 if(write&&!sameOrigin(request))return json({error:'请求来源无效。'},403);
 const {user,error}=await currentUser(request,env);
 if(!user)return json({error:error||'请先登录。'},error?503:401);
 const id=user.id,db=env.XILE_DB,now=Date.now(),ts=new Date(now).toISOString();
 if(!write)return json(await creditSnapshot(db,id,now));
 const data=await readJson(request),key=data?.requestId;
 if(typeof key!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(key))return json({error:'请求编号无效。'},400);
 if(data.action==='apply'){
  const last4=String(crypto.getRandomValues(new Uint32Array(1))[0]%10000).padStart(4,'0');
  await db.prepare(`INSERT INTO bank_credit_cards(user_id,last4,initial_limit,issued_at)
    SELECT u.id,?,CAST(COALESCE(d.deposit,0)/5 AS INTEGER),? FROM users u LEFT JOIN bank_accounts d ON d.user_id=u.id WHERE u.id=?
    ON CONFLICT(user_id) DO NOTHING`).bind(last4,ts,id).run();
  const out=await creditSnapshot(db,id,now);
  return out.card?json({ok:true,...out}):json({error:'暂时无法申领信用卡。'},409);
 }
 if(data.action!=='repay'||!Number.isSafeInteger(data.amount)||data.amount<1||data.amount>100000000)return json({error:'请输入有效还款金额。'},400);
 const amount=data.amount,eventKey=key.toLowerCase();
 await db.prepare(`INSERT INTO bank_credit_events(user_id,event_key,kind,amount,created_at)
 SELECT c.user_id,?,'repay',?,? FROM bank_credit_cards c JOIN users u ON u.id=c.user_id WHERE c.user_id=? AND c.debt>=? AND u.balance>=?
 ON CONFLICT(user_id,kind,event_key) DO NOTHING`).bind(eventKey,amount,ts,id,amount,amount).run();
 const receipt=await db.prepare("SELECT amount FROM bank_credit_events WHERE user_id=? AND kind='repay' AND event_key=?").bind(id,eventKey).first();
 if(!receipt)return json({error:'余额不足、没有应还欠款，或超过欠款金额。'},409);
 if(receipt.amount!==amount)return json({error:'该编号已用于另一笔还款。'},409);
 return json({ok:true,...await creditSnapshot(db,id,now)});
}

// api/checkout.js

async function onRequestPost5({ request, env }) {
  if (!sameOrigin(request)) return json({ error: '请求来源无效，请刷新页面后重试。' }, 403);
  if (!env.XILE_DB) return json({ error: '账户服务尚未启用。' }, 503);
  const current = await currentUser(request, env);
  if (current.error) return json({ error: current.error }, 503);
  if (!current.user) return json({ error: '请先登录，再使用联邦币结账。' }, 401);
  const body = await readJson(request);
  if(body?.payment!==undefined&&!["wallet","debit","credit"].includes(body.payment))return json({error:"不支持这个付款方式。"},400);
  const requestId = typeof body?.requestId === 'string' ? body.requestId : '';
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) return json({ error: '购物请求无效，请清空购物车后重试。' }, 400);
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

  const orderReceipt=`SELECT o.id,o.total,o.created_at,CASE WHEN e.event_key IS NOT NULL THEN 'credit' WHEN d.order_id IS NOT NULL THEN 'debit' ELSE 'wallet' END AS payment
    FROM orders o LEFT JOIN bank_credit_events e ON e.user_id=o.user_id AND e.kind='purchase' AND e.event_key=o.id
      LEFT JOIN bank_debit_purchases d ON d.order_id=o.id AND d.user_id=o.user_id WHERE o.user_id=? AND o.request_id=?`;
  const existing = await db.prepare(orderReceipt).bind(current.user.id, requestId).first();
  if (existing) return json({ order: { id: existing.id, total: existing.total, createdAt: existing.created_at, payment:existing.payment }, user: current.user, duplicate: true });
  if(zone==='arena'){
    const access=await arenaPermissions(db,current.user.id,request,body.storeVisit);
    if(!access.allowed)return json({error:access.unavailable?'对练区分店暂时不能结账。':'只有对练区居民能在线下单。其他玩家请步行进对练区分店购买。',arenaAccess:false},access.unavailable?503:403);
  }
  if(body.shownTotal!==undefined&&body.shownTotal!==total)return json({error:'货架价格已经更新。请核对新合计后再结账。',priceChanged:true},409);

  const orderId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  if(body.payment==='debit'){
    const uid=current.user.id;
    const statements=[
      db.prepare(`INSERT INTO bank_debit_purchases(order_id,user_id,amount,created_at)
        SELECT ?,a.user_id,?,? FROM bank_accounts a WHERE a.user_id=? AND a.frozen=0 AND a.deposit>=?
        AND NOT EXISTS(SELECT 1 FROM orders WHERE user_id=? AND request_id=?)`)
        .bind(orderId,total,createdAt,uid,total,uid,requestId),
      db.prepare(`INSERT INTO orders(id,user_id,request_id,total,created_at) SELECT ?,?,?,?,? WHERE changes()=1`)
        .bind(orderId,uid,requestId,total,createdAt),
      ...lines.map(item=>db.prepare(`INSERT INTO order_items(id,order_id,product_id,product_name,unit_price,quantity,subtotal)
        SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM orders WHERE id=? AND user_id=?)`)
        .bind(crypto.randomUUID(),orderId,item.id,item.name,item.price,item.quantity,item.subtotal,orderId,uid)),
    ];
    const results=await db.batch(statements);
    if(!results[0]?.meta?.changes){
      const dup=await db.prepare(orderReceipt).bind(uid,requestId).first();
      if(dup)return json({order:{id:dup.id,total:dup.total,createdAt:dup.created_at,payment:dup.payment},user:current.user,duplicate:true});
      return json({error:'银行卡未开通、已冻结，或银行卡余额不足。未改扣钱包。'},409);
    }
    return json({order:{id:orderId,total,createdAt,payment:'debit'},user:current.user},201);
  }
  if(body.payment==='credit'){
    const [week]=creditWeek(Date.parse(createdAt));
    const uid=current.user.id;
    const statements=[
      db.prepare(creditRows+`INSERT INTO bank_credit_events(user_id,event_key,kind,amount,created_at)
        SELECT user_id,?,'purchase',?,? FROM quota WHERE creditLimit-debt>=?
        AND NOT EXISTS(SELECT 1 FROM orders WHERE user_id=? AND request_id=?)
        ON CONFLICT(user_id,kind,event_key) DO NOTHING`).bind(week,uid,orderId,total,createdAt,total,uid,requestId),
      db.prepare(`INSERT INTO orders(id,user_id,request_id,total,created_at)
        SELECT ?,?,?,?,? WHERE changes()=1`).bind(orderId,uid,requestId,total,createdAt),
      ...lines.map(item=>db.prepare(`INSERT INTO order_items(id,order_id,product_id,product_name,unit_price,quantity,subtotal)
        SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM orders WHERE id=? AND user_id=?)`)
        .bind(crypto.randomUUID(),orderId,item.id,item.name,item.price,item.quantity,item.subtotal,orderId,uid)),
    ];
    const results=await db.batch(statements);
    if(!results[0]?.meta?.changes){
      const dup=await db.prepare(orderReceipt).bind(uid,requestId).first();
      if(dup)return json({order:{id:dup.id,total:dup.total,createdAt:dup.created_at,payment:dup.payment},user:current.user,duplicate:true});
      return json({error:'尚未申领信用卡，或信用卡可用额度不足。'},409);
    }
    return json({order:{id:orderId,total,createdAt,payment:'credit'},user:current.user},201);
  }
  const statements = [
    db.prepare(`UPDATE users SET balance = balance - ?
      WHERE id = ? AND balance >= ? AND NOT EXISTS (SELECT 1 FROM orders WHERE user_id = ? AND request_id = ?)
      RETURNING balance`).bind(total, current.user.id, total, current.user.id, requestId),
    db.prepare(`INSERT INTO orders (id, user_id, request_id, total, created_at)
      SELECT ?, ?, ?, ?, ? WHERE changes() = 1`).bind(orderId, current.user.id, requestId, total, createdAt),
    ...lines.map((item) => db.prepare(`INSERT INTO order_items (id, order_id, product_id, product_name, unit_price, quantity, subtotal)
      SELECT ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM orders WHERE id = ? AND user_id = ?)`)
      .bind(crypto.randomUUID(), orderId, item.id, item.name, item.price, item.quantity, item.subtotal, orderId, current.user.id)),
    db.prepare(`INSERT INTO wallet_ledger (id, user_id, amount, kind, reference_id, description, created_at)
      SELECT ?, ?, ?, 'purchase', ?, '喜乐便利店虚拟商品', ? WHERE EXISTS (SELECT 1 FROM orders WHERE id = ? AND user_id = ?)`)
      .bind(crypto.randomUUID(), current.user.id, -total, orderId, createdAt, orderId, current.user.id),
  ];
  const results = await db.batch(statements);
  const updated = results[0]?.results?.[0];
  if (results[0]?.meta?.changes === 0 || !updated) {
    const duplicate = await db.prepare(orderReceipt).bind(current.user.id, requestId).first();
    if (duplicate) return json({ order: { id: duplicate.id, total: duplicate.total, createdAt: duplicate.created_at, payment:duplicate.payment }, user: current.user, duplicate: true });
    return json({ error: '联邦币余额不足。请调整购物车后再试。', balance: current.user.balance }, 409);
  }

  return json({ order: { id: orderId, total, createdAt, items: lines.map(({ id, name, price, quantity, subtotal }) => ({ id, name, price, quantity, subtotal })) }, user: { ...current.user, balance: updated.balance } }, 201);
}

// api/orders.js

async function onRequestGet2({ request, env }) {
  const current = await currentUser(request, env);
  if (current.error) return json({ error: current.error, code: 'account_service_unavailable' }, 503);
  if (!current.user) return json({ error: '请先登录。' }, 401);
  const rows = await env.XILE_DB.prepare(`SELECT o.id, o.total, o.created_at, i.product_id, i.product_name, i.unit_price, i.quantity, i.subtotal
    FROM orders o JOIN order_items i ON i.order_id = o.id
    WHERE o.user_id = ? AND o.id IN (SELECT id FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 20)
    ORDER BY o.created_at DESC, i.product_name`).bind(current.user.id, current.user.id).all();
  const map = new Map();
  for (const row of rows.results || []) {
    if (!map.has(row.id)) map.set(row.id, { id: row.id, total: row.total, createdAt: row.created_at, items: [] });
    map.get(row.id).items.push({ id: row.product_id, name: row.product_name, price: row.unit_price, quantity: row.quantity, subtotal: row.subtotal });
  }
  const ledger = await env.XILE_DB.prepare(`SELECT amount, kind, description, created_at FROM wallet_ledger WHERE user_id = ?
    UNION ALL SELECT amount, 'issuance', '最高管理员发行联邦币', created_at FROM currency_issuance WHERE recipient = ?
    UNION ALL SELECT -amount, 'admin_deduction', '管理员没收联邦币：' || reason, created_at FROM wallet_deductions WHERE target_uid = ?
    ORDER BY created_at DESC LIMIT 25`).bind(current.user.id, current.user.id, current.user.id).all();
  const inventory = await env.XILE_DB.prepare(NUTRITION_INVENTORY_SQL).bind(current.user.id, current.user.id).all();
  const availableItems = (inventory.results || []).map(item => ({ ...item, nutrition: nutritionRuleFor(item.id) }));
  const practiceStock = availableItems.find(i=>i.id==='game-practice-round');
  if(practiceStock){
    const row=await env.XILE_DB.prepare('SELECT COUNT(*) AS used FROM practice_round_spend WHERE user_id=?').bind(current.user.id).first();
    practiceStock.consumedQuantity=Number(row?.used)||0;
    practiceStock.quantity=Math.max(0,practiceStock.purchasedQuantity-practiceStock.consumedQuantity);
  }
  return json({ user: current.user, orders: [...map.values()], ledger: ledger.results, inventory: availableItems.filter(i=>i.quantity>0) });
}

// api/session.js
async function onRequestGet3({ request, env }) {
  const result = await currentUser(request, env);
  if (result.error) return json({ error: result.error, code: "account_service_unavailable" }, 503);
  return json({ user: result.user });
}
__name(onRequestGet3, "onRequestGet");

// api/store.js

async function onRequestGet4({request,env}) {
 const q=new URL(request.url).searchParams,section=q.get('section'),zone=q.get('zone')==='arena'?'arena':'residential';
 const discounted=await assemblyPriceActive(env?.XILE_DB);
 const products=CATALOG.filter(p=>section==='all'||(section==='range'?p.section==='range':p.section!=='range'));
 return json({currency:'联邦币',startingBalance:STARTING_BALANCE,activePolicy:discounted?'essentials-relief':null,zone,products:products.map(item=>({id:item.id,name:item.name,price:zonePrice(item,discounted,zone),description:item.description,originalPrice:item.price}))});
}

// ../.wrangler/tmp/pages-fTdlne/functionsRoutes-0.10257687097351331.mjs
// BEGIN private chamber HTTP bridge; generated into the Pages bundle.
// Only the existing /assembly screen calls this endpoint.
async function chamberElectionHttp(request,env){
 const reply=(body,status=200)=>json(body,status,{'referrer-policy':'same-origin'});
 if(!['GET','POST'].includes(request.method))return json({ok:false,code:'METHOD_NOT_ALLOWED'},405,{Allow:'GET, POST'});
 const svc=env.XILE_CHAMBER_OPERATIONS;
 if(!svc?.snapshot||!svc?.progress||!svc?.publish||!svc?.cast)return reply({ok:false,code:'CHAMBER_NOT_RELEASED'},503);
 const valid=x=>typeof x==='string'&&/^[\p{L}\p{N}][\p{L}\p{N}_.:-]{0,95}$/u.test(x)&&x.normalize('NFC')===x;
 try{
  if(request.method==='GET'){
   const q=new URL(request.url).searchParams;
   if(q.get('partyRegistry')==='1'&&q.size===1){
    if(!svc.partyDirectory)return reply({ok:false,code:'PARTY_REGISTRATION_NOT_READY'},503);
    const a=await currentUser(request,env);
    if(a.error)return reply({ok:false,code:'LOGIN_CHECK_UNAVAILABLE'},503);
    return reply({ok:true,parties:await svc.partyDirectory(),canRegisterParty:!!a.user});
   }
   if(q.has('contest')){
    if(!valid(q.get('contest')))return reply({ok:false,code:'INVALID_CONTEST'},400);
    const out=await svc.progress(q.get('contest'));
    return reply(out,out?.ok?200:out?.status||503);
   }
   const tier=q.get('tier')??'federal';
   if(!['federal','state','city','district'].includes(tier))return reply({ok:false,code:'INVALID_TIER'},400);
   const a=await currentUser(request,env);
   if(a.error)return reply({ok:false,code:'LOGIN_CHECK_UNAVAILABLE'},503);
   const out=await svc.snapshot(tier,a.user?.id??null);
   if(out?.ok)return reply({...out,canPublish:out.canPublish===true&&tier==='federal'&&!!env.XILE_OWNER_UID&&a.user?.id===env.XILE_OWNER_UID});
   return reply(out,out?.ok?200:out?.status||503);
  }
  if(!sameOrigin(request))return reply({ok:false,code:'INVALID_ORIGIN'},403);
  const a=await currentUser(request,env);
  if(a.error)return reply({ok:false,code:'LOGIN_CHECK_UNAVAILABLE'},503);
  if(!a.user)return reply({ok:false,code:'AUTHENTICATION_REQUIRED'},401);
  if(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')
   return reply({ok:false,code:'INVALID_CONTENT_TYPE'},415);
  const reader=request.body?.getReader();
  if(!reader)return reply({ok:false,code:'INVALID_BODY'},400);
  let body='',len=0;
  try{
   const decoding=new TextDecoder('utf-8',{fatal:true});
   for(;;){
    const chunk=await reader.read();if(chunk.done)break;
    len+=chunk.value.length;if(len>4096){await reader.cancel();return reply({ok:false,code:'BODY_TOO_LARGE'},413);}
    body+=decoding.decode(chunk.value,{stream:true});
   }
   body+=decoding.decode();
  }catch{return reply({ok:false,code:'INVALID_BODY'},400);}
  let input;
  try{input=JSON.parse(body);}catch{return reply({ok:false,code:'INVALID_BODY'},400);}
  if(!input||typeof input!=='object'||Array.isArray(input))return reply({ok:false,code:'INVALID_BODY'},400);
  if(input.action==='register-party'){
   if(typeof svc.registerParty!=='function')return reply({ok:false,code:'PARTY_REGISTRATION_NOT_READY'},503);
   const out=await svc.registerParty(input,a.user.id);
   return reply(out,out?.ok?(out.replayed?200:201):out?.status||503);
  }
  if(input.action==='publish-federal'){
   if(!env.XILE_OWNER_UID||a.user.id!==env.XILE_OWNER_UID)return reply({ok:false,code:'SUPER_ADMIN_REQUIRED'},403);
   if(Object.keys(input).length!==2||!valid(input.approvedProposalId))return reply({ok:false,code:'INVALID_PROPOSAL'},400);
   const out=await svc.publish(input.approvedProposalId,a.user.id);
   return reply(out,out?.ok?201:out?.status||503);
  }
  if(input.action==='cast'){
   const choice=['partySlateId','independentNominationId'].filter(k=>Object.hasOwn(input,k));
   if(choice.length!==1||Object.keys(input).length!==4||!valid(input.contestId)||!valid(input[choice[0]])||
    typeof input.requestId!=='string'||!/^[0-9a-f-]{36}$/i.test(input.requestId))return reply({ok:false,code:'INVALID_BALLOT_CHOICE'},400);
   const out=await svc.cast(input.contestId,{requestId:input.requestId,[choice[0]]:input[choice[0]]},a.user.id);
   return reply(out,out?.ok?200:out?.status||503);
  }
  return reply({ok:false,code:'INVALID_ACTION'},400);
 }catch{return reply({ok:false,code:'CHAMBER_UNAVAILABLE'},503);}
}
// END private chamber HTTP bridge

// BEGIN private presidential HTTP bridge. Separate signed World service.
async function presidentialElectionHttp(request,env){
 const srv=env.XILE_PRESIDENTIAL_OPERATIONS;
 const reply=(body,status=200)=>json(body,status,{'referrer-policy':'same-origin'});
 if(!srv?.snapshot||!srv?.castPlayer)return reply({ok:false,code:'PRESIDENTIAL_NOT_RELEASED'},503);
 if(new URL(request.url).search)return reply({ok:false,code:'NOT_FOUND'},404);
 try{
  if(request.method==='GET'){const out=await srv.snapshot();return reply(out,out.ok?200:503);}
  if(request.method!=='POST')return reply({ok:false,code:'METHOD_NOT_ALLOWED'},405);
  if(!sameOrigin(request))return reply({ok:false,code:'INVALID_ORIGIN'},403);
  if(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')
   return reply({ok:false,code:'INVALID_CONTENT_TYPE'},415);
  const auth=await currentUser(request,env);
  if(auth.error)return reply({ok:false,code:'LOGIN_CHECK_UNAVAILABLE'},503);
  if(!auth.user)return reply({ok:false,code:'AUTHENTICATION_REQUIRED'},401);
  const reader=request.body?.getReader();if(!reader)return reply({ok:false,code:'INVALID_BODY'},400);
  const decoder=new TextDecoder('utf-8',{fatal:true});let length=0,body='';
  try{
   for(;;){const x=await reader.read();if(x.done)break;length+=x.value.length;
    if(length>1024){await reader.cancel();return reply({ok:false,code:'BODY_TOO_LARGE'},413);}
    body+=decoder.decode(x.value,{stream:true});}
   body+=decoder.decode();
  }catch{return reply({ok:false,code:'INVALID_BODY'},400);}
  let x;try{x=JSON.parse(body);}catch{return reply({ok:false,code:'INVALID_BODY'},400);}
  if(!x||typeof x!=='object'||Object.keys(x).sort().join(',')!=='candidateId,contestId,requestId'||
   !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(x.contestId??''))return reply({ok:false,code:'INVALID_BALLOT'},400);
  const out=await srv.castPlayer(x.contestId,{candidateId:x.candidateId,requestId:x.requestId},auth.user.id);
  return reply(out,out.ok?(out.replayed?200:201):out.status||503);
 }catch{return reply({ok:false,code:'PRESIDENTIAL_BALLOT_UNAVAILABLE'},503);}
}
// END private presidential HTTP bridge
var routes = [
  { routePath: "/api/world/presidential-election", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>presidentialElectionHttp(request,env)] },
  { routePath: "/api/world/chamber-elections", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>chamberElectionHttp(request,env)] },
  { routePath: "/api/world/community-calendar", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldGather(request,env)] },
  { routePath: "/api/world/store-shift", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldStock(request,env)] },
  { routePath: "/api/world/kitchen", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldKitchen(request,env)] },
  { routePath: "/api/world/jobs", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldJobs(request,env)] },
  { routePath: "/api/world/library-room", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldLibraryRoom(request,env)] },
  { routePath: "/api/world/journeys", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldJourneys(request,env)] },
  { routePath: "/api/world/time-capsule", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldTimeCapsule(request,env)] },
  { routePath: "/api/world/city-notices", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldCityNotices(request,env)] },
  { routePath: "/api/world/home-layout", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldHomeLayout(request,env)] },
  { routePath: "/api/world/clinic-room", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldClinicRoom(request,env)] },
  { routePath: "/api/world/workshop", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldWorkshop(request,env)] },
  { routePath: "/api/world/neighborhood-diary", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldNeighborhoodDiary(request,env)] },
  { routePath: "/api/world/gallery-room", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldGalleryRoom(request,env)] },
  { routePath: "/api/world/parcel-post", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldParcelPost(request,env)] },
  { routePath: "/api/world/resource-desk", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldResourceDesk(request,env)] },
  { routePath: "/api/world/supply-coop", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldSupplyCoop(request,env)] },
  { routePath: "/api/world/newsroom", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldNewsroom(request,env)] },
  { routePath: "/api/world/research-room", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldResearchRoom(request,env)] },
  { routePath: "/api/world/day-planner", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldDayPlanner(request,env)] },
  { routePath: "/api/world/npc-life", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldNpcLife(request,env)] },
  { routePath: "/api/world/npc-conversations", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldNpcConversations(request,env)] },
  { routePath: "/api/world/parties", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldParties(request,env)] },
  { routePath: "/api/world/npc-polls", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldNpcPolls(request,env)] },
  { routePath: "/api/world/mediation-desk", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldMediationDesk(request,env)] },
  { routePath: "/api/world/mutual-aid", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldMutualAid(request,env)] },
  { routePath: "/api/world/public-hearings", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldPublicHearings(request,env)] },
  { routePath: "/api/world/civic-petitions", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldCivicPetitions(request,env)] },
  { routePath: "/api/world/budget-board", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldBudgetBoard(request,env)] },
  { routePath: "/api/world/npc-mail", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldNpcMail(request,env)] },
  { routePath: "/api/world/street-notes", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldStreetNotes(request,env)] },
  { routePath: "/api/world/npc-hearing-brief", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldNpcHearingBrief(request,env)] },
  { routePath: "/api/world/my-timeline", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldMyTimeline(request,env)] },
  { routePath: "/api/world/music-room", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldMusicRoom(request,env)] },
  { routePath: "/api/world/destination-walk", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldDestinationWalk(request,env)] },
  { routePath: "/api/world/park-walk", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldParkWalk(request,env)] },
  { routePath: "/api/world/teaching-desk", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldTeachingDesk(request,env)] },
  { routePath: "/api/world/city-museum", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldCityMuseum(request,env)] },
  { routePath: "/api/world/policy-trials", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldPolicyTrial(request,env)] },
  { routePath: "/api/world/clock", mountPath: "/api", method: "", middlewares: [], modules: [worldClockEndpoint] },
  { routePath: "/api/world/study", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldStudy(request,env)] },
  { routePath: "/api/world/transit", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldTransit(request,env)] },
  { routePath: "/api/world/npc", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldNpc(request,env)] },

  {
    routePath: "/api/auth/login",
    mountPath: "/api/auth",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost]
  },
  {
    routePath: "/api/auth/logout",
    mountPath: "/api/auth",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost2]
  },
  {
    routePath: "/api/auth/register",
    mountPath: "/api/auth",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost3]
  },
  {
    routePath: "/api/account-tools",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet]
  },
  {
    routePath: "/api/account-tools",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost4]
  },
  { routePath: "/api/bank", mountPath: "/api", method: "GET", middlewares: [], modules: [onRequestBankGet] },
  { routePath: "/api/bank", mountPath: "/api", method: "POST", middlewares: [], modules: [onRequestBankPost] },
  { routePath: "/api/credit", mountPath: "/api", method: "GET", middlewares: [], modules: [onRequestCreditGet] },
  { routePath: "/api/credit", mountPath: "/api", method: "POST", middlewares: [], modules: [onRequestCreditPost] },
  { routePath: "/api/telecom", mountPath: "/api", method: "GET", middlewares: [], modules: [onRequestTelecomGet] },
  { routePath: "/api/telecom", mountPath: "/api", method: "POST", middlewares: [], modules: [onRequestTelecomPost] },
  { routePath: "/api/home", mountPath: "/api", method: "GET", middlewares: [], modules: [onRequestExtra_home_get] },
  { routePath: "/api/home", mountPath: "/api", method: "POST", middlewares: [], modules: [onRequestExtra_home_post] },
  { routePath: "/api/loan", mountPath: "/api", method: "GET", middlewares: [], modules: [onRequestExtra_loan_get] },
  { routePath: "/api/loan", mountPath: "/api", method: "POST", middlewares: [], modules: [onRequestExtra_loan_post] },
  { routePath: "/api/elections/referendum", mountPath: "/api", method: "", middlewares: [], modules: [civicReferendumAdmin] },
  { routePath: "/api/elections", mountPath: "/api", method: "", middlewares: [], modules: [civicElectionEndpoint] },
  { routePath: "/api/assembly", mountPath: "/api", method: "GET", middlewares: [], modules: [onRequestExtra_assembly_get] },
  { routePath: "/api/assembly", mountPath: "/api", method: "POST", middlewares: [], modules: [onRequestExtra_assembly_post] },
  { routePath: "/api/avatar", mountPath: "/api", method: "GET", middlewares: [], modules: [onRequestExtra_avatar_get] },
  { routePath: "/api/avatar", mountPath: "/api", method: "POST", middlewares: [], modules: [onRequestExtra_avatar_post] },
  { routePath: "/api/arena-store", mountPath: "/api", method: "GET", middlewares: [], modules: [onRequestExtra_arena_store_get] },
  { routePath: "/api/arena-store", mountPath: "/api", method: "POST", middlewares: [], modules: [onRequestExtra_arena_store_post] },
  { routePath: "/api/nutrition", mountPath: "/api", method: "GET", middlewares: [], modules: [onRequestExtra_nutrition_get] },
  { routePath: "/api/nutrition", mountPath: "/api", method: "POST", middlewares: [], modules: [onRequestExtra_nutrition_post] },
  { routePath: "/api/practice-rounds", mountPath: "/api", method: "GET", middlewares: [], modules: [onRequestExtra_practice_rounds_get] },
  { routePath: "/api/practice-rounds", mountPath: "/api", method: "POST", middlewares: [], modules: [onRequestExtra_practice_rounds_post] },
  {
    routePath: "/api/checkout",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost5]
  },
  {
    routePath: "/api/orders",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet2]
  },
  {
    routePath: "/api/session",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet3]
  },
  {
    routePath: "/api/store",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet4]
  }
];

// ../../../../home/agent/.npm/_npx/1bbd4feae803c2bb/node_modules/path-to-regexp/dist.es2015/index.js
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count--;
          if (count === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");

// ../../../../home/agent/.npm/_npx/1bbd4feae803c2bb/node_modules/wrangler/templates/pages-template-worker.ts
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function getOriginalPathPrefix(requestPath, normalizedPrefix) {
  let end = 0;
  for (let index = 0; index < normalizedPrefix.length; index++) {
    end++;
    if (normalizedPrefix[index] === "/") {
      while (requestPath[end] === "/") {
        end++;
      }
    }
  }
  return requestPath.slice(0, end);
}
__name(getOriginalPathPrefix, "getOriginalPathPrefix");
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  const normalizedRequestPath = requestPath.replace(/\/+/g, "/");
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath) || routeMatcher(normalizedRequestPath);
    const originalMountMatch = mountMatcher(requestPath);
    const mountMatchResult = originalMountMatch || mountMatcher(normalizedRequestPath);
    if (matchResult && mountMatchResult) {
      const path = originalMountMatch ? originalMountMatch.path : getOriginalPathPrefix(requestPath, mountMatchResult.path);
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
// Build integrity only. No official roll, eligibility, ballot, database or signing capability.
// This block must be concatenated byte-for-byte. Minification invalidates the source pin.
const [politicalNpcCatalog,politicalRegistryStatus]=(()=>{
  const pin=Object.freeze({"key":"14f9f3642073a1e2b1c01acb54a7c969cd12019b11fe82c61797d729b50b5d72","manifest":"5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e","revision":1});
  const encoded="{\"format\":\"xile-npc-catalog/1\",\"scope\":\"catalog-only\",\"revision\":1,\"schema\":\"c38-census-1\",\"seed\":\"xile-v1\",\"epochMs\":1767225600000,\"total\":25000000,\"sources\":37881356,\"shardSize\":50000,\"shardCount\":500,\"checkpointStride\":500,\"scanMax\":845,\"key\":\"14f9f3642073a1e2b1c01acb54a7c969cd12019b11fe82c61797d729b50b5d72\",\"sourceHash\":\"57f07b928d046d7a167956184e7eee455b1f3cf8e509096407fc1b3f1fc68043\",\"identityRoot\":\"4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274\",\"metadataSha256\":\"c4213045ccb9f77eb02ebf620271abc2b5ab79edcc2dfbfe5ed9a568bfa9ebc5\",\"generatorSha256\":\"57f07b928d046d7a167956184e7eee455b1f3cf8e509096407fc1b3f1fc68043\",\"workerSha256\":\"8d9e4a22e3f757e853b72df1624388de01fc5da76f1761f26c3b2a06e187f3b7\",\"factorySha256\":\"1ac92458c13aacf5e47193a401dce5c7cb7c80f4a85b76fe771075ca4aa6c82f\"}";
  const publicPoint="040650a517a06c20ee0b74f9874accb5d4c67bb2e4e8b6bdb0f0d3fd4eba7534af89de68e1244ed8d364683853359ef9aef589f765a58056b2ed6e042d1ad9bb63";
  const signature="16991132611b87584815e66d8a3979523624fa67063d88b26042cea5590e727cb2b149da080afd5b4ab2d17077821ed05e8847e879b80a2ad0de62f862eaaeb6";
  function sourceFactory(){
// Generated by catalog/build.mjs from CIV38 57f07b928d046d7a167956184e7eee455b1f3cf8e509096407fc1b3f1fc68043. Do not edit by hand.
const readC38PoliticalIndex = (() => {
  const SCHEMA = 'c38-census-1';
const TIERS = Object.freeze(['interactive', 'life', 'political', 'background']);
  const STATIONS_PER_DISTRICT = 16;
const DAY = 86_400_000, OFFSET = 8 * 3_600_000, LAST = 253402271999999;
const MAX = 99_999_999;
const JOBS = ['零售','制造','物流','公共交通','设计','餐饮','建筑','教育','临床','研究','公共服务','农业','软件','法律','自由职业'];
const EDU = ['学龄前','基础教育','中等教育','职业教育','高等教育','研究生'];
const ROLES = ['resident','volunteer','worker-representative','association','journalist',
               'civil-servant','poll-worker','scholar','organizer','party-member'];
  const clamp = (x,lo=0,hi=1) => Math.min(hi,Math.max(lo,x));
const integer = (x,lo,hi,k) => {
  if (!Number.isSafeInteger(x) || x<lo || x>hi) throw new RangeError(k);
  return x;
};
  function mix(x) {
  x=Math.imul(x^(x>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return (x^(x>>>16))>>>0;
}
const draw=(key,n)=>mix(key+Math.imul(n,0x9e3779b9))/4294967296;
const cidOf=i=>'PN'+String(i+1).padStart(9,'0');
  function calendar(ms){
  const d=new Date(ms+OFFSET);
  return [d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()];
}
// Leap-day birthdays use March 1 outside leap years. Dates are already in
// game milliseconds. Never multiply by the world rate a second time.
function ageAt(birthMs, worldMs) {
  integer(worldMs,0,LAST,'worldMs'); integer(birthMs,-8640000000000000,worldMs,'birthMs');
  const [by,bm,bd]=calendar(birthMs), [y,m,d]=calendar(worldMs);
  return y-by-Number(m<bm || (m===bm && d<bd));
}
function household(i) {
  const pos=i%10;
  return i-pos+(pos===0 ? 0 : pos<=2 ? 1 : pos<=5 ? 3 : 6);
}
function born(personKey, homeKey, head, slot, epoch) {
  const kind=head%10, parent=25+Math.floor(draw(homeKey,1)*40);
  let years;
  if (kind===0) years=19+Math.floor(draw(personKey,2)*70);
  else if (kind===1) years=23+Math.floor(draw(homeKey,1)*59)+(slot ? Math.floor(draw(personKey,2)*9)-4 : 0);
  else if (slot<2) years=parent+(slot ? Math.floor(draw(personKey,2)*9)-4 : 0);
  else years=Math.floor(draw(personKey,2)*Math.min(29,parent-21));
  const [y,m,d]=epoch;
  const month=Math.floor(draw(personKey,3)*12), days=new Date(Date.UTC(2000,month+1,0)).getUTCDate();
  const day=1+Math.floor(draw(personKey,4)*days);
  const year=y-years-Number(month>m || (month===m && day>d));
  // Clamp the *natal* date to a real day. This avoids a later rollover.
  const lim=new Date(Date.UTC(year,month+1,0)).getUTCDate();
  return Date.UTC(year,month,Math.min(day,lim))-OFFSET;
}
  const size=37881356,epochMs=1767225600000,districtCount=8,key=3479230857,epoch=calendar(epochMs);
  const personEvents=new Map(),regionEvents=new Map(),seq=new WeakMap();
  function at(index,worldMs){
    integer(index,0,size-1,'index'); integer(worldMs,epochMs,LAST,'worldMs');
    const cid=cidOf(index), head=household(index), slot=index-head;
    const personal=mix(index^key), home=mix(head^key^0x5246b35d);
    const district=Math.floor(draw(home,2)*districtCount);
    const station=district*STATIONS_PER_DISTRICT + Math.floor(draw(home,3)*STATIONS_PER_DISTRICT);
    const birthMs=born(personal,home,head,slot,epoch);
    const level=draw(personal,6);
    let tier=level<.00015 ? TIERS[0] : level<.04 ? TIERS[1] : level<.70 ? TIERS[2] : TIERS[3];
    let deathMs=null, incomeChange=0, pastParticipation=0;
    const history=personEvents.get(cid);
    if (history) for (const event of history){
      if (event.worldMs>worldMs) break;
      if (event.kind==='death') deathMs=event.worldMs;
      if (event.kind==='tier') tier=event.tier;
      if (event.kind==='income') incomeChange+=event.delta/100;
      if (event.kind==='participation') pastParticipation++;
    }
    const age=ageAt(birthMs,deathMs??worldMs);
    const alive=deathMs===null, eligible=alive && age>=18;
    const educ=draw(personal,7);
    const grade=age<6 ? 0 : age<15 ? 1 : age<18 ? 2 :
      educ<.28 ? 2 : educ<.58 || age<22 ? 3 : educ<.92 || age<25 ? 4 : 5;
    const employed=age>=18 && age<65 && !(age<22 && educ>=.58);
    const job=Math.floor(draw(personal,8)*JOBS.length);
    const occupation=age<6 ? '学龄前' : age>=65 ? '退休' : !employed ? '在校' :
      ([7,8,9,13].includes(job) && grade<4 ? JOBS[job%6] : JOBS[job]);
    const income=Math.round((employed ? 1700+draw(personal,9)**2*8800+grade*520 :
      age>=65 ? 1700+draw(personal,9)*2700 : 0)*clamp(1+incomeChange,0,3));
    const salience=draw(personal,10);
    const priority=salience<.34 ? 'housing' : salience<.67 ? 'education' : 'transport';
    const regional=regionEvents.get(district);
    let quality=0, impact=0;
    if (regional) for(const event of regional){
      if(event.worldMs>worldMs || (deathMs!==null && seq.get(event)>seq.get(history.at(-1)))) break;
      if(event.kind==='services') quality+=event.delta/100;
      else impact+=(event.issue===priority ? 1 : .18)*event.delta/100;
    }
    const service=clamp(.25+.5*draw(personal,11)+.32*quality);
    const satisfaction=clamp(.23+.5*draw(personal,12)+.24*(service-.5)+.15*incomeChange+.13*impact);
    const trust=clamp(.13+.65*draw(personal,13)+.21*satisfaction);
    const preference=clamp(draw(personal,14)+draw(personal,15)-1
      +.3*(service-.5)+.10*incomeChange+.12*impact,-1,1);
    const party=draw(personal,16)<.31 ? -1 :
      clamp(Math.floor((preference+1)*2+draw(personal,17)-.5),0,3);
  let role=eligible && draw(personal,19)<.16 ? ROLES[1+Math.floor(draw(personal,20)*(ROLES.length-1))] : 'resident';
    if (role==='party-member' && party<0) role='volunteer';
    return {cid,age,birthMs,district,station,education:EDU[grade],occupation,role,priority};
  }
  const starts=[0,75646,151733,227496,303280,379123,455296,531415,606998,682498,758158,833942,910025,985910,1061660,1137118,1212906,1288547,1364529,1440755,1516215,1592093,1667750,1743739,1819735,1895704,1971515,2047150,2122674,2198410,2274489,2350173,2425819,2501690,2577654,2653344,2729262,2804924,2880185,2955840,3031560,3107800,3183479,3259126,3335080,3410851,3486736,3562730,3638868,3714626,3790248,3865875,3941629,4016792,4092363,4168019,4244031,4319699,4395681,4471416,4547497,4623147,4698861,4774252,4849876,4925897,5001795,5077456,5153345,5229315,5305198,5380540,5456259,5531907,5607736,5683214,5759273,5835142,5910804,5986667,6062382,6138087,6213679,6289315,6365465,6441149,6516837,6592603,6668540,6744406,6819989,6895643,6971254,7047150,7122929,7198620,7274245,7350126,7426207,7501988,7577835,7653552,7729827,7805678,7881277,7957011,8032834,8108910,8184604,8260449,8336043,8411941,8487487,8563299,8639529,8714941,8790983,8866694,8942382,9018182,9094056,9169730,9245702,9321250,9396864,9472538,9548227,9624043,9699862,9775360,9851354,9927160,10003170,10079214,10155120,10230856,10306801,10382462,10458257,10534002,10609428,10685346,10761192,10836956,10912423,10987833,11063524,11139441,11215277,11291003,11366346,11442148,11517778,11593621,11669029,11744606,11820172,11896041,11972053,12047869,12123444,12199175,12275042,12350403,12426400,12502099,12577494,12653166,12728905,12804679,12880250,12955987,13031744,13107640,13183536,13259462,13335420,13410967,13486686,13562552,13638005,13714044,13790081,13865967,13941361,14017367,14092775,14168623,14244243,14319969,14395740,14471475,14547168,14623087,14698917,14774416,14850355,14925969,15001628,15077621,15153401,15229176,15305125,15380774,15456661,15532380,15608068,15683694,15759731,15835333,15911114,15987109,16063070,16138725,16214993,16290708,16366402,16441999,16517860,16593614,16669089,16744904,16820521,16896409,16972310,17047832,17123510,17199523,17275402,17350942,17426561,17502358,17578148,17653666,17729529,17804743,17880363,17956102,18031952,18107984,18183799,18259649,18335197,18411018,18486935,18562812,18638559,18714304,18790250,18865788,18941667,19017710,19093390,19169360,19244718,19320731,19396577,19472464,19548285,19624162,19699956,19775933,19851791,19927847,20003548,20079059,20154752,20230662,20306085,20381551,20457314,20532909,20608373,20684367,20759775,20835456,20910868,20986727,21062613,21138413,21214010,21289591,21365072,21440706,21516458,21592207,21667923,21743520,21819038,21894622,21970873,22046797,22122634,22198543,22274242,22350021,22426121,22501960,22577674,22653403,22729294,22805293,22880955,22956671,23032599,23108575,23184204,23260101,23335963,23411188,23486801,23562089,23637865,23713630,23789084,23864938,23940798,24016637,24092629,24168474,24244661,24320217,24395420,24471139,24547151,24622986,24699168,24775177,24851311,24927095,25002677,25078297,25154045,25229635,25305365,25381394,25457523,25533119,25609065,25684448,25760197,25835864,25911538,25987258,26062876,26138546,26214062,26289657,26365351,26441146,26517023,26592879,26668690,26744342,26820092,26896161,26971627,27047422,27123118,27198795,27274722,27350675,27426278,27502472,27578098,27654008,27729680,27805585,27880876,27956615,28032122,28107864,28183554,28259309,28334612,28410652,28486058,28561397,28637529,28713729,28789109,28864922,28940931,29016505,29092507,29168201,29243817,29319743,29395521,29471504,29547034,29622970,29698680,29774649,29850706,29926367,30002065,30077750,30153526,30228963,30304913,30380771,30456726,30532601,30608478,30684332,30759992,30835418,30911400,30987022,31062601,31138631,31214883,31290835,31366594,31442426,31517935,31593957,31669594,31745665,31821591,31897354,31973409,32048892,32124631,32200476,32275892,32351572,32427528,32502920,32578626,32654607,32730198,32805834,32881597,32957128,33033012,33108628,33184460,33260459,33336216,33412060,33487635,33563665,33639330,33714990,33790772,33866638,33942447,34018020,34093887,34169684,34245662,34321211,34397427,34473206,34548921,34624855,34700426,34776034,34851767,34927592,35003433,35078982,35154879,35230543,35306730,35382114,35457894,35533775,35609660,35685439,35761099,35837199,35913009,35988493,36064240,36139962,36215652,36291313,36367014,36442762,36518319,36594131,36669589,36745151,36820858,36896308,36972011,37047416,37123252,37199243,37274767,37350780,37426681,37502497,37578250,37653832,37729337,37805435], packed=atob('bHdncoF9V1haj1+VcH2RhmNydIpAeXWFeYZ9XmB8hIlpjV1oUHaIUXBxcHV7gZBZeHBzW5BjX21yeoObc1hMaIt4daVogox+XW1kbHdqhkeJXGFvr4N5bIlsXn+CdYChcnOMaGuZWleNgn1+Ympna32Xb4VfpnVqhI94hnV6S35xZI6CgodsaWCTaoyQV5BcbIJiiZloaWVxmGmHXaGOel9xfXNkhGuXeGpgmYqUhXWJaYWHaJF2jomGd2mDZXVunGdea2N+foJZkXdhc351ZlVzdGZ8Yop2UWNnempxiIiIYHxakG9xWXmNaWxyi4Nhg2h5fXBnVmR4p2N8f3pXiHuNhYCQcIJqqXaGe6BvhFhgeJGGYm+CYF98e3xbdXR8a2xvbHGtZ4d/ao9sZmR8gXGRZH10eo9ok2dxdXhlYlNxWGJkX1Z6ZYCXlYaLlHF4i3VugZRsfGNrgpOBZnJ0d2GDgXZzZI1+aZN6amqXjH9dXnpsnXuKWWBfaWxqi2RwOpaQgo59i42LXFB1fn1mZH13jnBxc596aIKYjnd8ZJFpWox6gH6IeX+HcHJ3bnCDi2NtcnVheXFjbY96a150X39rfousfIRrcnptW2GJimGYcWZ8ZXNyhmptb0qJiYlIb11Xa3NyelyKf2yBd3yTd3lYfIibU3p+hIuIYnp3g3eDeY98dnOYkXiHfHJ7c394f3ddhF+ej3uHdGJ6bGmTb4WMW4JscoZTY2dXcaZ5fpJ0WXORiX5rbYiPW4Zqe1J6b5aQYoh0i4FrgYiiToOMkn2AhFeIZnxHl46GhoGLZYiek3d4W1RGoGZYSnWWf26CTHWBgXGSgXxuc46eaWdWZm+Tq5JlQGFtmWp2aItzWYxonGVyZYd8eXhtsG51o292dIiTfFpygYZsm311h4Z8emiLf2hgh1+BeXiEeGOKc454fmdgb3iJi4x8hm93gJpndGRrlHSAf3CAUG5/gnOVXm1lhXBigXFdjIeXoHmDY4KAbGpZd254Wl1kdnhndmx5dWZLcI97TY5Mk15/Y1hwcHRZZHmOZ4V1al13e0iAW4SDcnpkg3SCcYBMdJaMTmFOdHpxVmWJam2AcFpwYGh/bHJuXINpfFtTdWZ+a5RtaWlcsGhyeXyAfGdvdmt3YnRall5pm3Bgb3xdkG13god1nWRmaWdte2h9gJ+ZXZdffHJlVouGiJZPnW+dnod+dHlva4JdgntscH2Jb3F5lJpZe19ohldpXYJ8aG5weXl3amF0q21CcWVdglR2ZllnZ2R3hlR6YqV9e2lxcniAin9yW3J0eHSRg1N/eIt0bYJgXGtphn1qZJV0Z4d6eo9jZ1F6cGBugYqJgXpcZIpidpptppFbgYqGgV55hXKRglprZ5NyWm2CTYpshY13Y3d5kFBglX5naoKChHBoaUxke1VklnCIdYNXkWp5fIt4cG6KqG5/bV99cVloiUyDgWODYH1pbptveZmCeId5coKLcIpsk2tzZHZqdIdgZ2yXd3KGhXR2dnOSc4R6fpxogW6FdoJnhlSHgXBziWtpeGdcYYeBdp1viWyQmU5wgpJjYW2HbYB1iHhfgWGgiXl/i3RRZJNtV4qSbW9kZ4VmhXWDdX92lZKBZGuAfqSLcnphgHVumEaPXm6XhWBxgYVmaXNTdoeBkpNljmOGhYR8co5oj6Z+c3lWeUpqWoBecHtgbkdtfX5tiW2AUmF3WG12nZZLgod3kIdchWx5k31/dnF4YISFXmhqhXtjim2KfXx9ZW9vVpN4lX1mhGBqbnVsmHiUbIKtbm5ndF2Ubm56eZCaXl59XolYQ1V2ZHZkdGhsa2J+k3huiGaEnYCEc3VYdJx1YX57ZmdidY10bnJrjXRjlH1mV39yl15flWZikZs1gHd1WVt/eI5mZFpqhHxuWm+BcHZ2Ym99V3J3dGx7X4WEdn16j4Bth258aXtwgYZOfoCTX3xtaGBrUW95aV54aGR3WIpxVoRvhmx1gmaSbFh/YodtkpNiVGqDeGlwo3RwbJNujnRjeHdyZX1sm45wbV5/elF8WodplnBhY2xpgVhuc4pokYpod2aJe3GLT3J5fphzb3B3cX9qloJbTmBlcoWBa4hge3hyoIGVkGyEW0x8YpeCeXlue25ge2x/gXVyYXeZkTpbZWJ8boJthHZ+V21fc2ByZVRZgl2IbXhygWJ0hIZkVmmQgmhypHSHeIl6hKeHbISGcWyjj4qAe29gcotzaVmHhVR/ZGtilWBHfWKEZG5zhoFzc2xYbnOAkWyUmJqDiXmXjHRZYICqf3eje4GVgWl8fmtqgVhUhIdoUHuMdpJ9aZ5re1+Hm1V1XX+OeIFnh3dZSVtyemSLfWx1bYlvhXhnYoBedYV3gXJ0XHiTcWlmhWCLb3VxiJZTeFZpd4CFd21LkqBxmnFieYK7fGdwdJCQeVpzkW6jnmGdiVqQZXpqgHOCiVFbSaFegUh0m1yJb1uWh6SjVIF+YnF+YKNjYJqDsIR0i2WJgZJvolyDf4VjWmN9kGR9Z3Wxe29/Y25fgnBUboyKn32SY3KBaWKFYXBuXqJlbn1nf0aEdVp7clhydH9nYYVydHWGeoFzdmdrXmCCh3SJZHVjWnJzg3lye117i4JniWhXY1SNiXVcU4ZzeX1lfn9rbnNnd2ZhcVuNhHGHgV9lXmOPY2aMZ4Zkh4Ndi2F8aXetcHNcenJ2gYBvgnetVH9xXoR0h3aDmX19eHp7jGyadHhsgHxggItLYE5bdW53blqHkoOPhpqAboJ3h3NogW5ZZYVlmWthZ3ZXhG2Pc318cFKGjW5yfHt0bX5bcGODYoCDd4FYjolndXtpm4WGel+iWGZ3YWJyg5aNe25Ze39tdoJwfGRmcnNRj2dri2pYcZdtc2B/aXpzh32HcG+AbWpibZKTd4Z9dk9udVltXZCAhmFlYmdzmFWcg2+NU4JrYXF8eY6vg4RmeFOcgo+JYWRmXIBvcmhWaYVwcXp6kX17i4OURGJmfVWIiZt1Yl5MYIOUb4NvcYR5e4OQfoOHim+TjYh3a3GAS1x7iIKYVmtlaGmVhmyFgol8T1F7i4F4gLZrimt4iX6WbmxUXGKAm2V7aYlZfHF+k4yBpnJtfHVrYnRweH+LZKRfbG6CdXdvi2l5gGSFjGpqdKhqgUd8sGBkjoCoelZ5onNqcFxVi19gcYlceH1vg4lphJ9jenSDhVeMVUBlf4Zpim6AhW+Qa5hglIyFZJOKenhygXt/W6aFf5Z/j3Vsc3h/RWaUantxh2luh3NyV5J8hHmAW2yXbJBuRnlsX5xeY3pUgHl+hXt9cGiEcHlneWWlf3hkiVh/jHqDj32IZlt4lGl5g2thgHBuRHmIaI11g29ual9ukoF/dWybe32VfIVicIRIY2WOZnmBjVd9el15fJ1+eGFccVd1gmOIZ4J3YJh0f1WHVXB7i36AfXRzeHN3YHyHbHh1gmyAcodpZmRyg4FRkmB8Xl+AgW1UdVd1iGV8aJuFjIFtt2qDbGpwgY9lblV/enx5box3dmVmcF1pcmJBfW2CiqFrhp1JeGObbYpaj3qKiGqbjYJ2ZFVwbG9fR2ZxeWd0bHaRgnFuaHhweXJ7Wl5vX3J6aWNrmF9+dYB+d3p7ZHtsXWlpgWxmgWqPbmxkdn9nZEqOdW+EcnFVmJtwfaF8Y4RtcFB9XodPen1tcnWIjU9xg5Bfg3hijoBvUV1TZIWRYnWAc5VgkHJignd2aX16eE+QmXmDenpkZnWKbX1qTW95e4t2W39jcGRsiWNrgY98d3p2gFWBaotoXWaGaIlzc2RVe2ikWXN3lmhdfINHg4d8e4GFfldsf3pwZmF1fpt0h5N5dnZqWoVpiHyEfmNsj2ZrYWiAiX2QgHNmf3NQpn+WZXZobbJ0dpOUhn2JXXVkdWZrf3GGe2OBlleRdIqCiIpyboSfdWN3eYKDnIODgIhmYYGegIePfnGHZH5Wel18Xn6AX3Z5aGdvd1JxeXBuanaJZpZaYGlkYmJvameJgVCSc7CLfn+BiHWBXG95hZN3h2RuZYORhpCJekxtjZJjXnl3eZBgXohSh32IdpVoWIprcXZaf3Fmi4VeaYRtaliCbndodVx8hmBahnVgZHl9eXRmZIJPZn6HhHlhdXRYgoabfYeBbmiBcpFdeoBtdm1naHhrXXiAl2tlanOCXZ6AbG9gdpeJhnBhgXCRZWFshHxlmX96d2CLhndtbW9khoNofHdbT1OGfIRaboFykk5TbX1keJtrhnRmUV92i2F9fYFQk4htV1Z2i1yrcpFvdGNjlYZxloF8omqPjWJvgWVygHt1lnJvh3aHY4CcaVlpjIlgbXp2WF55YmlwfI97amaDdWhXgl9dd3CAiJBnaVF5bmZSdJZtX2GGo4B7fpF7gWKYmIKNaWBhaYR9a4V6b651ZWpzkG+Ec4SZUWJ7X36Cc3lWi5Fuin1nYnZ0a0dSaa2Fo4B+dmNpeWeWXHJ5WmdrXX2SlZBnbXCIoFZ6fYpqYqSDf2dzWXxed4Wdk2RQhYp8YaNzfXZ3ZHV8hWGbYXyDX2eIgGqeiIZmY4BidI2Hd2lbcHp7f218aVh9ZnFxUHVooHhdcYB0cFyPh1BnkIdlbpJ1j3B7c3x1aU92amF6anpqfH5uhG5meGhmkItwbX+deFpsfYJ1dHJTiGWVfnp7jYCNbniMZm2HdFNelHWLpWtafXt+fYiIdnVli3txRJNqWZRxZ3p8jIhxi2p+YWiBXkiWjo19gH6Cn4N7i2SNf3RrbGdabXuCdHlob2hvdGBteWBqbH9mfWt4hIV6aXuFaVWEbnySfHdscXpgcXFveVdudFWFkY1/jWKdd3l4a4RoSmxuX3VjgoNbcmmZiW9henGWfnNqZ21bVmZwWWeAaHqKdHprdGOBgG+qVopni29mjJOcSox1ZGp2hGmFY4BlmHujaHRrdGN+bG98VVx3XJB1l2Nvjm9md2lVWF91aohweHSEem2Fu26GRIptaHBte0RVekSKbnx6X2p5bm6LaWR6jk5sXFpthFtghl9lgXR/jHBSlHR6jFlbiUOAgmFVSmyFdmxJbn50WG5pUHlgfFRvXayDY398b050fop+iI1+lWFobmmGX5RyZEGCVIZmb2t1fH1zcXptmpVZlIGAl2qGg3pzYHp0dW1cj2BzcWttZHpgcGt8gZ2ldWJvbG+AdHNvlXl2aHd8Z2JzX4h/g2t+a59pZINxgFdzfW9XWll7aoiUknuBjmV2g5Fxd25fZ2ViZoNhnlqNanWndZl4iF6Fd1VnioB3gYSVf5JxaWR0fG2LgGtjW3Ftb392gZE6ZndxVViXZ4xwcWlugWyAaWp3ZYtdYXltd3OChZBfl5B5aHl1lYR2jadbhWpxgn2BkYiAgZR4ZIFWdGSIfn91iGiQcXSvhnVMc3rIgXxiiW1NNGKXa3uAcX+AiZ5yY4KGV4lsX36ZcolacJp6i5WEj3hxiINkYWh8XWV3c3h4epR/VHlbaW6Dbpd5foNZjYNwf3p7foFmcJ6ChGyYaXN+cYtaZICBaZSHg5qJgWiGVH2GRl11en1td2Fnd1temYiUUl1+cGF7glRqWWVngYR8anRwYVV+U3pqfGWKZl6FhZNzbomdb2h7cG9pa214bY54aHyBU3SEcH5sZo+LhnJZm4iQaHh7iJVae156jmOHZnxykHCVb2ByV5eJYGNodI9welM4UGJrdGyUbZt7fWJPf3eDamVmV3ODbGGEYXpyVnNZgG10SphehWKHfIFadlWRgoZse3WEdX5tbpKPhk9/fZiHT5Z6lnqEYnJ4oVJ7eHhnjYNkYIV7fVd5kY+feW14g5F9Z3mTc3yZhYVocHNsi3aGZHmBR26RZUNweYp1d5eKn292fmtXe5FziX1PZYl2hHB+W3Ruh3JVg7ljdF16f4tJf3eKhGVQeV9afXddflZWWHqCWmWOdW9PZ4BoiXZfdWx9hWN/jXqCjXxrb5OMm1mHdZFbW3KEf2hsgpKAdYJ2X21xn5aegGqkcVZTmlp0cI1oYXKgc2FzXn6Ak5qChoh1YoBhfrd+mHF1bY19aHZph4JbeYRrdIhWc2p2enx7e2ibiFV8iodvW2pvcVVsaVRqfo6djnGKa3ZlYVJdc35jimV7YmhvhmFSZIqEjGOIY4mKc3pdeJeSipJ9jlJbi2RlYIhgbHKGhmxmcHF4fWBrkWSIl31xgluUc152gpRnfJJRmpheiXqEi2W7e3hYY4NzYnylaGOPgIBaWpJiYY+PbI92Xop+WoKFlJtykX1tlJ+fnnKBjXiCh4t5gGJ1XHZ+ZYhlgXpfco6Ld3ppYF2UaIRaX4eKg29sZZWKUHKXcqSMZGp5a3mncHKOSoOGZI11gYSDZESAc410Z4B1cIBaY2R6d4t1W5yEcVd4UHV+llpyfnZWVWxrg3I/gmqDkHhsUHl3cHt7eHdudY11Y3yeXFCJdH2Da2KLcJx+eXtrXHCBjIh1iGphdo2ES3KCYWNUpJGUfG9zVnyJeHpscn+UdnCNZ3tqanNjeGt8hH56lXdbb21rU1Ztb4aBhXN0gV9dmG1ngY6QjXKOc3d9dX6Eim6TanWBeHFclV1ghoF6cmFZcYlvZVdxT2OAhnlzhXRsfnpyk3V4akJlXlyChHx+R417dopse4N4YIeUZ4VjWHB5dm1gc4KUaH6ThmZ6lZFsg0trYFh6anaDa4FxdZpae35rP0l6Y2tZfmtyjmd3gGxlhVpyW7FubIhveXlRd2VueHmAhlJ1hmZxnXKTiX15h5OXcmRpfHF5fpZ6cYZOY25idWRhamV8nH98TqFmSmZ+fVCIbHuAXZFzfU5/gZ2mc2VJU4iveoqIgVd3c4RLZ32IPJFafJ2JdZh3cVyJY25kWoZ3W2Jyd36IaV+HZIqTYHBwWIxGbYN4dHGTl3CDXoGCa4Z4eH1xbmF8d3thalduUndcfE50XG9ccYBxXWh5bneIdJhyd29rbYBvWV2RboJsZnF2hm53a51YXWZvbF5qc3h7cl5nfqCOdGZuem1PfHx0f2xweIVfT3uEcm1UcXRpc092bHSDcG5yenA9fGZmWXR7dYd3gYVtdHVka11nmGd/ZIimaHR8bXxydHJ1cWJka4J6WYRXgHmFaoGBYV1lcGh1TnqLm3BmcXRvQX5xb3Z+UJ5qhEx4pnNyf12MZGVid2t6eHRvi2STbYZuaYF6iWp/koZgkYxznoFsXX+DZFxsb3o+cHFaZ4Zse3BkYYdngXyYhI5cY2CFlYBifWh3cW55fFt/cYKRh1RmaJeDT1VvplZrlF5uVYlqbXJnk293gICLe3ubVGp7YnBoe151hmh4aYV5c6Zgi3h1YXNpcXWIgHV8ip9qb1hCfoV3Zot/bm6pb5twkJ+KbIGCfJF5bXafbnh/cllpfndxWl1hg3Ztg0ySXHVmPp9OkGp8e4uRfodrg3yEh5V9dotWaoByjmKEcmx2XZKJbWRlb4SSZYV2XJlodnR5Z6ydWYVra3KRYICBfXOLgICHg3xgaGFxdmZZbmWEZHZ5bImESUlbdFNhVW6CZnFGa5ttcH+LhWtqaJOGXXh3eKJ/YmVxeXiPlYRucGWGdIeEUVd5gHd6inV9XFqIYXl6Wkc/a3iplk2ScmNheIF/anZtaH6bbIR6WIaEmYx0jXB2iJJwinluc4KggG5fWoKMgYS7n1txcmpMYpVscXFfYnl2kG6UcJJ6YIF6fn2IZpVzV114hmiBcn+Ni3F3VoV3f3t3hWSCp2qFWGJmNWyKg1B/fpppZ3tzcnR4fneBZFxzb05ybWqBUnprjGVrp22EkV12hXJzTqhpgXBetIKGd4RekIx6lniGdVJ2aXGGd2Zxkotpj0uQbYF9dnFdUGpvcVtuYViBf41nfV9xjHJ9dWltiK15eGZ3hmuOhF+NW4uIhWmGZJ+MaX5tYmdqgoF5c4FwkIGimWhZc2mLZmtnhFiDkXJxm2t6a6ByXYqRgHmFboNhS4WIXpR1boaXhYJ8fGOOanhjbXyQdVeQbIx+WpSGZXR2e1VmY393g3uBUYlhg2eJbIWKa3WXnHh3e2Fyf2KaXHVbaX9cZm6CdW2Qc3RcZWRpY254g2aIVohakm5/eIKUjmxxZnNbfX96fGp9kHBucGZUcW9+iJyShnBpi2FzWYV8aZB8U4NVgTqCVotdmnx0k1SZYGVreWZ+aYeLfZtTbYh6c4SRb3OLV49ug253bWagd3lcf4FQiGNfbIVhXXOJaphbbnZRXFRmiFBhi3qSdn6Bd3aeYHNhcWR4knRwYW5/h2g1aGOObXRpc3d0ZnNccmpvdnVmemCSZ3V4hXFubGhhfWVzc4+dXn9ec3V2Zn5ibY1XemqEU2drcJtepGVnfXl0doNge4BrcHZnTWGCf2tna3Bzo36AbF2FXXZQTHF8dGqNg4d8dm1tj3deUq5OpmqCeHJ/em9iWYLNWqhwZ16Nfz9oToGKfXBuXGGAaHKDb4F3RY1ienx+eFx/Z2eDaW15RHFzgI+Fbl+AbISCcX1ld4hiaHaAXn6Dtm1sdoRzaolcnIKhW3J3a5aLiHB8dXl7lUdbeU6Mjqdwb3J9dW14Yppwc5FZeWFdXoePgHttYnhWnl2ZfmF7entoW4GMmXNdUJN4aFiNcXeHlIZEe3xpoH17l4GDk3J1i4ltdnhhZ3tzfGyKoIVkZVyAZlWYf3eXkHOClHlimFVegWyJd3x3i2NwXXyOh45vjXeUcH1Xk4xwiHJ7e2uDfW2CaItRa4dkf1uJcWB1b3p6YW2Xf2BbgHp3pG19kplZfXl0al9geGFWWWGKVGOZi46PcYNkVFtwaqB+WmxuaoR9aYiWhUl4dHpjY3hlalN+fHp0dIJxeHCmkmd2kldzdYaHeIVgZHFwR2mAZoB9ZYN7doSXblOAb3KaeoZ1WoSCbltJjIdaeXGIfleOdHVcX3Jkb5uohJKPfY17TniEWJBdjoGTgGhVco2IfZ9VfVpVamFuZ3lue3x0c3FvdXlqholtgFt/l2WDdWt3c2JWdVWKam6Qe312fW+KgH5cdXRKkouCoWVtjmlkaHqXhoZ3bmJ1VoiMaqN2pmxnUHKIcKZuZnSof5xmg4GFVniBX5F0d3x6il2IdVCQVpSWknxZW3yJW3t0cml0eGeShIlwWop6dn2Rh3hza15YU4aAaXGFUmWDaHVyZXtpiI1abI6TdY1da215hIp1hHR/dmh5gZFchYx2alhmcnuAbYKEf3mCc2VTbmtld3uCh2eEeYR+Z2dYYWVjfXB+XGp0elJrf251d4Rhjnlsd2x5tYWTk4irilx/fW1+hGRzaHx+f3J9cpuUeFxnZX1sf2Z+jIteiJGQa4ZbYV1qknqAh0SAfnybTU5xgGlfi2thaXd8Y2xnd1RMgH5ziYpZYVdgYEWHa6BsZ1iWfJVsZldyallrf4aEW4BcYnt8R210cXxZeHV7eXR6cWqKUJx7e15whE2FhXukaHJukXF2V6GYYmxqe5Vqd2qQWpCGfHddbXFwm3uDcURZgW6Da4JtkmN8d2NvcnVscIF5dm2JaH2La2WDa4p4bId8Xol/inVjTpKAcGGVXWdvjnRac2NagImgbn93V091bWBrZUxrYX1aVXRfjHiBdnhkZISEholtaoSXXnuBf4FpY4FieVt2lH1zfWNqelmbaWVSi4N5c22ffJFdZ2F2j3VUhnRob21wZ596VGWGiX17aGpxhItxgJV9bHd/an1gjHZ4Y21uZ4txY4Fjc2mNT2x3gXprfpRufGx2bm9vcpB+i4x+hYJidWyJbXdaeVWRXH2GemF7cWqcgXVxaWR1kYlsYoKCU3dcbISImHRvfV+RXGpqcoJ7kH2HVZ9zbmCWeIR3c3xGdIdnjGd4cICIjp14cXtxZl5nVXlsVWaMaGyNcWymiHqKe3hVbml7fX52OHFbf1tecGJaiXR9WGmLk5+BX3ZyiV1za3d2YYOfe4OAbVZpdjxpd116cm16emNxdIVldGx0hnpFjG6EX4BVcZB/iGptiVdre25Yg4mMhl9ta4hjdlRQd4dxepRee5KIZ22ZZ4NyiI1nfGuFcFhyfXRsiJRxjoNob3RpgZFtc4VSg3xze5lgiX2AYk1/gHqCa3WWdYF1kU19hI96cpuHhHGLkHqQej9lpHNxkmx1WoSFmm5yY6VxlWlojXNtcYGFW3GUX3dkcG13iG2De5lbZ2h9dol0gV91jXF3eX51eZx5bWF9gm1uWHBwdnxyX5KQgHVjcn5Vgn9ob555Ymlda45mlFqDcYiAeIuNm11yb31GaW+Ba3RjhWtaXKWCfVZ6YmhzdXFuTXBnhGBWW5N1eLFqkm6McHF6j26IWHCUWGRWZnVqoH+Jh1qSlG5eZl14Y4l3i2hvknxvrVRsaXWJYWxwb4KCc2uAZnlwanmBwG19XEV0l6FqgXBLiWo8ioWGlW1qb5B0d2N6lG+EalCAfISYbYR3a2VOhmJbdYl+SYFxd22SYH+Bi3d+gJRLeF6Ee5aCknyJdHaIjE1XcYJ6aY5ta3Vbe2JhfG6Dd3N6kIR8bZJldneBkHuVbVuKaYtjd1WDcl9gf3uxjpNuX2Rqd1pkZId+RmOFj4J9X1yKiYB/WZRmcZGEbFl/UIhRYXN4YW1yZXBrkoFtaIZ+hWSDeW5fjXhweXt3cGqJcV9ycY6VYm+bjG9cWIFweYRbdmplaHuLe3dldHCBU2NdgWCWSo98cnV1f4aLcnt/gWSTUXduhld4VmuFm2GOaGmHaJJ5c2prbmt1V4h6kHpvbG52dY9XeXCIW6SQc3uDXIJzXGeaZ2lzX6dnbnNkb2CEhGFXjHhwToiFbmSDenuCgoFigWR4XXFlZ42IelNtXWGCaXZnVJBle2p5gG98X2ZtbVpzWYFIWFR1cIWTiGGej4BlcJRPdJhkfX+XlGJxdXagdJR2gIttdHVZimGGc4eIh3F2c45efmVZUGionXp1flxlkWtydVtci0F0e35lZ5BlblNofI5gZFxoiZSWj192dHlsX2psf3V6h4leXotwV4FifoCMdmNzeIBdjGuNhnBoeV6KbGN7X4ZcjYGEZWFxgop6i5Ntc6WEbZtnek6VjoePXoNie3p3Z5BcWnWDYHdwgV2jgHBZhJx4UG5zaWaPfZVxi3FwZblloIJpaImUcGZzboNiiIdikHCeZE+NVXRvgGuYgE1ybnhwkXZ3lWBqeKOrbZlzb5uFnHiAepRheVd6bW1lTGtxeYOXYnlWen99mWJkfG9/cFqKaIdfe3piik5ib4xcfGJ2WmuGfFhpgX2UdXBLZHFldlh5h3hoiIp9lIR8bnGOcVFog3qMVn50go5ve2tSioJ9g2F6XIF4ilCagnqEfVp3kH5iboWVfoN3dYlkglZ2hIJ3lIF9b2Vza11mV4V8iVh1Y26KaoB2ZIhkjZxUgHFOc3RidH1odINqrWuIcWNbln5lbF5wT4F7WWlyTVt7fmFvoI14a5h3bE+BZW9viEGIlYmEcl9+gG5ZfINqcXRkcXCBZnaIgYKJlat5fYKBf5p4Z2hjhX+Ed4NvWINbaG98SWRgXl+BdXZ3Xah9Y3tifLF8fnhhVJF4sGN7dpRnhF5mdGuGl4NyYz5Yf4KJWY+CbGCFboFtdXNUdKV4bWRyrWGUcnl8dWd8W5pykWyThmyTZn1se4d2YleKj3hrjK1rXqh7dIhycXp8eWZxcTVyZZ5obXVnf3h1c657Ymt8en6PVnCIWWaEiH6ChlRQZm53oYhgbl1ahnxyhl1agY6DjXqpanBwhF9vh314ZJKNkGlijIRnh31Qd4dsfYKLem9vWVpZWFSQb2uCZWJ4cHlaP5aDlZF7k2ZXc16BU3BxoXdng4Ftfn57iWWVtX9vUH+Dh2xvYV91V3CAc3WLYFhzi4p8gkxuTnpiWGeWV29maHlte1GndneAZXSCgnBnXHB8bINnn1GQcIaReKGJaXRseYJnemuAfXKKn3qMV1p6j2mKS22DhVZ4d1pzhH9NYIKCeFpai4N6dGONiI2BjV5qf22HfmiEaWJ2WHl6eG1weT58lWtxeH6HioFTaYNxWV9+jJZ8intuho9cY2xtbVl/gX5vcYODXWSLdIZkeXd7jGtpkWN3kV9QgGh0b2JgaKOCWFtMeX55cINycXlvcYR4ZodjeH2JjpCFlW5xk2Fge3phZ3SAWlpnZ3J1XVGmamZjd3h3b46Md1ZaamtRZ7dlbk6BjGh4W11ve2xhaXyCkZCXVGGKkkt7e3p+bpZzbGt8ioNsgHWEhFpphF9lZH1qcpxwV41qgIFdZWVleo97g2hnTnBdVW1aXVd9iI91Xpd0hKhqZI91eodtUYlnjHF+d3hngYx2a3VmfX5Tf6hui2p3cHxyimKAknlsdGp+WHyHaZmDYXaLbIR5hoNklpiEfoWCdXV/f2B6in6NjXhdYWV3lmByiKFOaHJ6oIpfbXx1b2I5UoFxf1yGd25rcoGHiGOBcnpih396g3WdlVhcVWlma4t9hYpyW4uHhWd0hWxbh2ZmhI+PZIF7ZGh3S4WGcW+DV4qDfGyFX0dwgWZ+e3FRcYZYVo2kfmiQj2xbnltrbG5ab3h6hYejaniBgW58fpVofmZnZ4lnj3Z3WGx1iE9ziWppd4t7dXZ9Yo5qaoNye2hkcYpEfYt5c2Zkdn98bGyKW4Rrb3yrb26AXWFqW1iDhniDfqOKXIdthnJdcoJpgpJklFd1XGh6VU5ecHJ0YXVskpphTZOSfXhtc3h3lIaMfpV7fXdjfX2IWnpkaHp0W4GEVaGdR4diV25rYn6QXWhvYXNshnRNeXZ6f4lhdGOOa1lZeZt+eoVtbINzd45ojm2ja2RacXOJdX5iaYZ4fmB8kneHe1t2goeCgImFrmdmaZp9cnWtqF5zlXqFY4h+fWpacZxtaGyLZnldcktvfnl2V1V7lU9QoJhleIVmZmNmXYZ7X21bYpN/fKWEUVhjhn9dVVZ1f3t0Y4qCgVp/bJtaa253jZJIkXyoaptTeFeIV3Ryd4KPfGqTenRjhIl0d3yuZ4SBgqKUaYyBZHlodHx2aoWSYYdqlZF7dopueIJteHKCbpZ4fnR1i2V/cmOGkZhzcG1xZm1kjXZ2enV2bYd1dHifY4luiJdSdHl1VZ52THGVY1t7jXZwrGlrUl+YZIRlpIiHXmphanF5ZGhpT3KQhlyPWVVhgmeVbm27an9xeWxpgoZrdGx6XIJ5ZH94d3OhiHpteUhZVmZ7e2aJgXNrcINwhnxZcW99aYBlh2RVg6dwdop0akZ3aIdscGeRgHRndHBmemJjnGCbb2yIeX2abphyenB5XopqjHSKfY2cbGWCd4pqc3+GhGGKcHhmfHN1dG9tjmFwcn+kgIiZYF2qgXmMam9zmYKLeo1qanFOc3xlZYh0a3JZbm1pTmpiimVpbH2BanJvh0t5f1OPV3F7dYF7dWhwg356jXZdbHBnbYRuqnlxZ1iBanZxcZd0eIyQZoZzbZOJcm1YdXl4XXSScHJkbHige5GMenidj2FcmFtkb3uPYFaOcZuPaIRrhISKcIp9em14gJJ6kXNtfnqMgYt2WYxqkWl0bnCJdYF9endzh1tZbHqjb3+Bj3x/qWaWaH6KiWp3ao+de3tNcoSAgWRpa4Ffdm19kXBPlmWFaklwklaQlJt3bYB6Z4VxdX5ZbHFuXWdag6dxaIaBflOIgWqfjHdzf2dmfXJ+c1+Ne2NNlWh5h4eBaE9vg4xufFl6j42GgHpceoWUhHhsfJJqcIBugIRHTJiCd2WheXxyXmZmemRQSqKUdYpge3GBZH94TWxue2l3gIiah296hIxadJBWfnBRZm5bclh1X3OQXWhqVn6CmGmreWxSdJppg1hjfZ9wkVxbY2uIWV13Y2FzVnWcmZuAW3BecoB0gHlxXHZvi2KFZFNEbIhyfn5+hn2Ifm5ye3WNZ3Zvc4FWVX2LcYSMgYhpXG5bU5Jrg6+aWohia5FegIVsdXZjcHV4cnNqdmFwh2x8dXp4WX1kkpptdGdlenhskH+DfoZWXIiPdnyTfoeMbG17hGmOaXyPaG2HhW2HX42BY0Fihm11knN/eIFFeGN3goWNh457g5BYhGxtgIqSXV1MeWlzlIFVfWtfnFRQeXGFeXZ8Qn6Aj2OEboBYa2hve3GPgnSieIxweHKCcVmFZYhZfH9wdVukpWuFeXx2bY6Kfoxff3lgb3Fme5OBdnCXb3ptk2WOeH+Ed3Z7ZHh2eG1/e21paXV0YI5ehWCAkHt7i2tllYV5ioJ+Zmt4ZXN+iWd6hXVUkXRPl3VuaXhRn2tpplFwe3t6fIhwiXR3l4JuXnFkd3h4bEtMbmVvXX9yc4xkY2drsY1ohYFneYp6gI9gbW9bY26HkkJ/jIeQpnxOa2uXgniGV3dgZWCCfYJ6Zl5kfGiNS3luX1+ObWx6cp58Sm+KXn2IfmJOcYJdlYCAhG2GbnN1dYRSkkVlcoFbl2x7l2F6mlSVcGN1cnmRimmOTIGFn4CbenSKl4GCen9vgI9sZXGGVWRuZHNgmoBsYmhoaI9lm4RmgW16amiZeFZyf1WUdHh9d3FgeHCPiXx1bnJjXIFmdYdrf2mGgI2KRpBmkpCGfohwcoRGcVV0bW6cXFxrc2NoboVqhF2Qg5FsTZt8a3BuYX6fjm1/dm5TWIJbeYBra4VtVlFohGFYdWSAiHVXeWJVa4SNdJBmcmh3iWtVlHaJjHt7fWyebrJIfYuTcVx3jG9wY2xvhVaKfGt5inCLl4RvhW5wh3mZb3KAhFx1UHtaiIxof2pseHd7ZZB4bHt6bopyeY1lkGlThGd5ZXRajnZ6WYFxaXiLjEZXYEdsqHR2mlxzhmpxZl5Wcl5pZoCGe2BZiX1tV2lTiHFwUIFeeWV0cm2Yd4mRbmOFTGKhYJClYHNsbV+UYZdxZGSRgIqAc1uNcJSIWnhzd2aCjIGBcZGCYnZeZmiVYIJvg2tQd5xnc2uJdoeiYoFpV2qCd019aYtjlJODhZR8h4pkaYKDd6NlZWU/kIx+gX1zc25RkpiJYm9bdHlpgWdosWxnaWebYmOIlZJuY3xbXY10dGFshnlxXGCogn9qeXJ8bIBWi3OdkIN9e3x6eoJyh3yLcHBpsm9rh3JjZolxXGZbn2B6jJZlfH2JbLGOhW91Y49+gJBteqZnQ4dpgGxvbXKLh42LcHSNdGZwf19+gZRqdYZrcIOCdnxlgWZ0ZHtwZ0h6i3pwcWdiZ4l+X3JXWm5NgIGNeX5zXmtyZnZyeIZzdYuLX1BeYF9fcX55b4xweWxvcXRmqVdpS3ZpbIJtlmN7fod3a3Roi4FpfW2Kb4GEhYGEZ3FZYmWGZGV3potZVE+KVnGKX2eEamxsaGuIbX+Vk3t/e1eJX5J9iJGgiGNvkI+OeHiOnU9xeXmAjHd6aXxvbll5clpjXXiNfWl3g3N1kWlSgYyMXneOcICGkGl0jI6FZ1d3bX2KeoNga3Z4ZpaFfYRoV1llmHt+c1p5dGWAdoiXc3h2a4CSbmJsc3CHfmZofmRoY2hzTYFvR4SVhYB3YmxwfYNxdm1wamKJbI1zgoxue4BfhmBzh4J9jmd6e4Nsa6N2c12DipBxYlx3YpdqfHpXio9bZpOKa3RiaIulb35uhk6Ba1NsXWlxd59nbW1jVGe0WnlSX2xvXG57hWuTT2iniH5thYdri41pd36gZYeBkmSCTkGWdGJ8eWNVd32Kb3Kgf2pWWF1/hXhfkWx6XGxfe3V0nJtui2pah5tpcUxdeoNqfF54lnFsbp55cVRmY1B1a3d3ZZd5e4mLhH9siGxjkGOCcXlfX4FxaoB3fG94d3d/ZnudgVNjbnJ/aYuHan1gemyZWnxgan6bg39xY4Gnc6xqa5V0i35pU3p8eXiEiH92c5Wicml/hGJzenCJdHN4TXVxmF19eGxbRIlofYCLiXiLcYdodIJQcXJgmnltZVF9dmZcfWdkc4p4bXBXa1JvfI50iXJqj4GshYSKals+e2OajIJ0am2HcI6MfKB0XXl2bnRZhHVbfj9pqINzfGqAW2V3a296i2ZZknyVfoJsbl1tgm1gf3Jke3xtaH1+fm+Eg212fniAhYddeXx1Z4lvZHONZWN1nXhyaWhVmWGGdo51kYSOhoCJamVqYGl3aFpjeJBUk4GPT356eG6AiodplXpxf5SSfmuOaGuPaleAVXeqdH+JeoJ0eE2IbGt/gWV9bpFokWuoc3dFkYxyd31uc2J/aXyFi3yLW2xQeIJQXnJ1aXpkPXx2dImAcn12Y42efXx8jmVrcm6NdoBngGd9hn98VVlzYHl0gVBmk2R6d2Z7hYRVdX13dWxwZY5kaIV+dW6DZnFwll9jgH+Cc3GEa4pbe4p/jVuMeHt1XU+EXH6VaY5ljnlNjGdTdl+FgmJ5aWpleGRRgoVkTnV/n5Z+f3FgWJeCY36HZHWUWo+DZWd5g0x1cISAdZlpSXJzZGyHeIR9g6OLdHN1Un9KYpRijnh0in5jUG2XbWu3hIF0VHR5d3dqd3FhbGaBbGdhWWBPdHVVfWdolWhocGqJcXGJe1hzUXF3eGZubHprfIp0R4hadmaFmX1tWXuFfnWEmG9uYIVvelJ8bZZxe2eLZJxdTXZpenJ1on5icoSAiliidXpscUuwXWRtVEhwWZduhm5xepCHfm6ScluFVoiJeGl+b3t+koh5X2hicm2DcGB+aXyVaJJsVWldeYyEZnVxjHODZY5WYIN2eIF1ZGRuaJOMjFxyWGE9aIlsWJZnhmZvjoVTVnN/boRjcYWIeIZgcotnfYJ7b2qEdGV1lGiSfnOCc2x5fX2IiFh1c3toemdwgnJ6YYFiiDd2hJRweK5ocIRVf4mBdVeDb4eNaoh1h552QmVxVJ13S4KkcWuceHl0nntWg2Z1cWJiVYqEcnZfbnJmfm5dZYh5fHKBdYSVfIF9m4CCbmdmgXJ4YHCaYnOGYHl4c3FodmiLdXJ8eIFheVZfdmNdh5Vnel9oYnptgINTdXdsn15+foVtbGGTg2t3lGN9inlSYYdoUW2Tho5rdoWAWmuQbotql3F8gIh8f1dtboJtenCbhXBpkF50lZZVa2JCaHiAgahtcHdwhXKAXWJjZI9zW0hXf3eAfIeFeot7YXVvilt4YmeJemeDg2OVgV57XW1nY4uMhWBZZXyHc4R1U4FifIhxlGGgVVpygWdkaF5obXVod3l2VHB0ZpeVd26enneHf61pfp1ggFmAZ2pShWVqcGN3bIlzkG6Im21xk250c4JnfIxxcXhxVXKDgIpxf6Gba3x2c1FRXmxyjHuCfXJsbXRqdniLho1kfJuDeFVZiHZpbHJ7aER5eYyncZJvhH59entva3NeVohmknyGf2mGXH53foVgcnyBVoFiYoNvhFVqaV1gmXSBX4abgHB0j39srH5qi4CXdIFcm4lrjFd0gm94hX1qaGyJhYiSdX1vZ3N0dG1ojXVwrD9ybWBgYm9ZY4R8dnhxi4BUhHuabV9eiYaYbZdoZYd6bn5vb32AYW6LdYOAcWVrdoubZnqPgXVaUXuDhHRcl3J6bYBxcGpai3RsZo6Hc1Jvc3iCh256anGGbH1xbX19hHiBjHJzc4mpaH5VhYNqaaCQeoqHh4N6dp5+jHqNcluFeXt1SIRkeoFgcmqEdmBsg3l6c4GFcoF5VXSFZnF3cmRucnRejWqOZaOFlmpGeGx/a1xoi2RxfYuPgXp2dohvh4dckZeBgI5wfJJuZo5zhG1kd29+hXpdjG9mhnSBeWt5l3xri3JyhHGVZGyKd3lwen94aIBjbUl9aYKNVm2FVY1zdXhvY1GNYHV9g6ljaYOGg4eIWGV1bEaUjnqFXW9/RX1pin+AgnSCZ4CWhnZjbXePcIRqe6Jfi4txaYJ/i25ueWJyl11kfGJqk5GFZH6Ld2t7g5Fyi4dXS15tX152YXZxaGllim5edk2DdXx7k2xyZ5t0bmCcZIBpWntwjpZ5i4VufHh2gIeBcVZzbVxgi3xmUmOZkmR5hpmGgntZU4WHgHeEdHhQiGyIZIZkemyYgpp8SXd5iXGSapFlkH9WhXd3dn51i35nhFxZl2ZxbVtldZhtX2qIopGCc29aYnt0hnt+gW5/codylEuPi4BYg3pgmniFcWhjbIlLmHibdFqAamSJdIeYWnRbaXpSgoRtn39ag5JjhIBtkGNsiGqccIFsdF1Zho11h2teYXmURFx0e3KUfG5whIp2dFujhHJkfmNzZ3prdpJ0WIhshFh7VG2Cb1Nvj31sZ4lGbH9kkmh9e5FOeWh8aJtda4uTemh9ZHRulHWMVX10bXd3TH1ugX1gYVlKSnKOWXqZZ42PaYZugmOQcYlodWZOfXqhhWtyfFZ8XHt4fGpOfYV6YoB1c4mCan9JhXt3jImFe4WmS3lxeYd0kWpttWV0V1xEh7Nuf39pioZdX3CSZX94a3Bie5SqbVtvYW1/V4KFhHNejV16a3eGbHprlmZYb35fc5R8Z3R0goiLZHGecH2RkIVYZoB4jGdpfmtyamGLvJ5abFpfgnRZWn1ihm53h4JZaWR6bXlpaXqLdm1iaXNfbICYV1dtanlvbIFyfYtxXF10U56ceHt+SXd+ao56d1yBaWR6cVF2a4ODhn9Qjn1qhFuDclmQepdmYXyFamVhV2d3e2lsemtyiJSEY16AYmJ1XJZ4ZUqNb1+EmnJ0doKdcoWBdodsao9xm31oX1t6dFheeoxMZ3aOc5KAf3WEgm5zVl6yiGRch3h2emiKcXSGc4Jef3JejVVtcY9HVVl1gaJfa5B5XX90nIB3p4Vjfll9Y4traXx8fY99kV5ulWZ9X3hrbZGIc195f3t2fWmaa0eQZGl0YXCEVnaNeFh6dXl+fXZzllBgdHljXlhwZmtvnXxWb5mHdo+JelKDlbN2gnGajn2Kko1qYWhzXpBjfW6ReXxzO3p+qlltZ4Z3aWpwbICEjnZzcF5ncIefTXCLcm9lZlOHYneAiW6FdnaJnG2BgGBcZHZXhGCOiXFkkmSQX4Fyh4JnWmdQim6AfHJueXtjkot8goh1e1yIlXNqgVWLglOAaYtpcnBbY3VtgJB/Z5F3aJ5djGVydH1iemiSfGBQeHJxXJBkg0xSemBcfZppbkyCaHuDfXSHgIZ/TVOadZBhfXo7aWZ+bWGLZZCBZmhscIVkY4J/ZoBtfV1ncmFxZHOBiXiTfmNxgHp8blSRVHOIY4h8b1eAbXFwe2aNZqRnZHNpcG52gX97kGpmiHZsWol/kl5xd3pvg0yGf1mHT3pwam9xcnaRYWp8e25dS1JkS3NpcmFggJlPqn98gG1riUl0eH9jlHBbTINOiWRwenVijlt8bXKjdYGDZ1R3ZJ9wb2V3fmSCXW2TgYJ+aG9phVBxdXBGipNfck97Y5BwdnB3e510bWaOhGJ2ZYFZX2pxh31oanZ+cnZ5a2KhaYt7iJhQdn1+g2iLZXJdaHeHf5qBcnNWao9tbnltkHJwWnF/aoZYa4FykXBtZW1nX3eAdE54Tl6QWFSff0uefoh2Xnlia0plgnFhjWGYgZ2McmRsiYh0XJ1yf1R0XICJZpp0d5F8mIp5nniBd2+RcrSXnXt3f353fp57h4BMbm9OZHGLknKsfXqTd3+Cd4KMcIZeS2yJYIdkgWaAeHaEdIBZeWBtXV+Bc4R4b3F2YIV1eH6BUHN3k4KaSGxdcHqAbU5lm3BYY32QdnFOiXtufnaZenWMbGpyklyCbmGIdal2c2Z8i49ka4ytYI+AdGVwe4OLc412t4WGZFpJXXOSg0eRdGplhnGgbWdKf2dVX4CAV2NKb4eKdGqVcoV9f2JQYXCHc3GIYHdjbmBgV3B3d5F4ZGtqg4JlYoJ6fWugWnyYh35Zl2uoYYZ2c3FgY256fGpRXXN2amhsf15ndmJ3cmJmZX1bZm+DYIKJel99Zm1pf3xOcYhzY1dniXtkg2NvdFKCcnlrYFiSeohucnpdbnZ0fYCOWIpSQmOfx2RghHx2fHVxV3ZuhppmcZ6YbmBigHuHenlrUF5VYJ1qWYFphXxYaYdGl3xra3tld5KQcHmAjWqBbJVrfndxdJhyi3tvd2psW5BVXWCChI5waopnb2uBY4uClHeeeIppYX+FgHSKeJiERnF+W1qEdGB4jnFygndddm2OfWVxeohsalaHfXyXcmljU2BQcWJcbYGGYGlcc4Z3g12EhYR5bW6EcFuUgI52iomXdHl7VHV/W1WPfm52dG2UZmd1f4hiXXeDhV1peHVSZXhtdYCNkHOAa3t0eWNgeGdvgIuSdX14eWGMeXKCeGGObINjYF9Na4VWf3VPhFhqZFykc3t0bnVzl4t1fYGFWIVXbW5vaVmilnp8eXGJZXuFXW9denx9ardmcJRybWeWjXthh2aSeWpylHSFc619W2x0kG14en9RYm9HhIBZjHZufHaXnGuAdH57cpR0c25XbWB2ZXaPcG58U2CJho99c3hrmnNvZXGoWXt9i2tWbmVihXx4ZnVOnIx8eV2SamVgl3pka09PUIJdgV5IfHOZblN+ZHplcIdXVGF0U2d1lVdsc3B9Uo+Zb1heYoJ0hoODcFRhZ7aKcH1/X5huhnF7VmVaW21mX3hxcXBWc2lpmoCUaYJ1bHR1Zod0XGeGaGqXanthZWV6iVZWc151d5hnpHt3SnuDm25icHVjm3RogpGJeF56ZG1zhXOFb6BzfWZyh19/XnaPYmp1kYCEgVxkXV5agmx8Zm5hYmZUXntkgWCLfo5thlJ5ZH1naH2MdoJ3eqFdZFpwiXd5Wm9sdIl/g46OW2B5b3s/eUWdYoGTgGuAgGaFakh5bWNWZHGPn6VYUXF7Z3Zkb1GZaHJpmZZ3i2Fqinpma3SPi4p1eGd2fGuSg12Rd2qqg5l4e3txWH2AhHOAZYxqcXuYi4R5d32UfYBmfY10UXWGYTmKaoRSem6CdHNqW2KMf1dye2KFhn18hJR1oaFpZWt7lXWLhnlvdoltjGuadnl3VFCGd21OdYyEc3R2ZoV6UFlxX2iXbG6ThnSsemyFh3tnW499amBqb45ldnJxbWyOm3OZXYJqamd1k22Fe1lukXFphqxvkY5tV2yHZo1qZmuPXpdbanKSbWmGenaAgWF/i2Fqfn2MhYh2kW9omVdfhXRZeYSGhXRtZWhdcIZge2poaV9yeXBlcG18f5iKcISKXm9zkYB6fERad4lye6BsZ3aLemRxa6B8W4JpW5KNgWdmcXFCa110e4B1cGxXaGV/lX6hYHVTeXBmfWiDbolyXYNzbqF1amlYiHVyd35/lHB+YHZ/cYiDWFhNbY11Z3BddXZqa2uCZ5ZrUkl5a3B3XoqjbZWTfY5+gmOOb02YZmd9cIV0Z02DhXmNnG+EfodSeZRPeZRllYhmYn6UdGGLZXR7d0uHi4RnZ2qtcFdtXXpkao+MbYBXYIJzW31yWoyCfoZyd3N6a3lcY2N+c4yAfJRfhWJhiXKPPF16fniAb4ibc3J9XXxdel+Fe2F8eYSIhFqEemaCc3ZZkY1oXF1wh3BVe0mGj49SjJhgZnNpmmttapV2Zmtybpd4dIaJaZ1oXlByqkaMao1qX1KSd3Nofmh7iJaGm3VudHiEa32GdWmOe1+bbWRpcGhrc5N6dFyCdoeIZGdYYWprflRhhG5Yaol1jW1raEFob3Vvf4Fdlm5xZE9/WGhebj5zaIpkbFyHfW5tc3OBWqx1knd6eX10nYiUTX9yd41ufV9zYXp7eFGbalJZYpl2gZ+FeGFIbXpmo7BSdGieV3iUb4WKYJZseqNyjX19YICFh3lOYI9qdKCYiIKBjGCVhoJ8jlBldVuBh3FagIN2bnSQbGFqZ3BBaHFseFiQh35zkJJli2Rqj3V9YXJfamR/jnWCdHVnV4aUh2t9RoqBWG1qhVxmnXh9T3t4eYFeeFmDoHt8eHZgYmhbeH14lJNmZWFnTWqegG1okmF2bYtogWxzjnd7hIxonHROfYd8gGppfGmIiVhUeoRSoWOci2F1eptyb1GLdFxjgGVvb2GNb2aEU4B2gY2Eimtvgotvf6djVHRnaGRjbGaLdoVhSnGBelZmb2ttcXJ+hnVwdIhhhIhndHtneH1hcU2FYW1sjGOFXoR1jXVxWnd6fGeEV22Lalp4hmFgdlBgf2BcfX9oeGNhja9bh15pmF5fbWptcJOcgHJcaIValWdhb59pRWR8cW1HSVRdW4SBgm9xda1ijKB3eWNVgXV7qZp9iHGCd29rh2trcFeLcYVEcpOEiWqOgHdnf4FmfmpydVxqkXZagWaIlnZJW3WAkGJkgH9VeVt1fFZVgmeLcJCHRHVtql1ulXJvaHRKb1xwbIRrh3OFW2V6hWmMaXZae3CBg3ORXXp6fGeEc2x1f1xzjo91j2SNcXdnlX11jJiefU97dlxneWaZaKJnXKtldnV1antzeXN7jY58Vnddl4hWd3Zocml5Z3F6Zmxfg2tka3dzan19ZIp0W3+Dindvbq1tV2uPaWVtbW+MXntUjZl2m2tgcleJhHBlZmuGhHamY3l/eJFWf2axflp6ZmqAmGN1XmJveGq3goN0i21pjZ1/ilt4omSMdGhnV2JseoZNeGZNZmaIiGaMYHeBSHB6hoRwYURbeXRXdIlVgpd4bX1/eFCReWqBbnSQYGhhmz90gnWVcYmAaWZUYXOdiWlnS4CIa4iDWoaPZWR+bYBldGRuhHZtgYl9amNpXZiAmnh2cnRThW1LhXBzXIONhHVui2WVbF1ygIVWWYNNfoBXgHRigHiSbHxziJVfWqqDTXR8WXSUjHZekHtlfqCIVnNaWVKAh3yWaWiTf5mTfZJ+l6N5i4yCdE+TfHtfZYRkbIKMb3mDUk9vhXNmcUuEY2JocXR5Z4mGdH50jWJmbGpVeoptYn+VWYpba3+Dao5wXXVlkkx6hWJfcoGOhG9vgmBpcXZxYneEf3l/Y3t+cYd4i39sdYB/vI11c1Rpa1WCbm9Yi5Fym5dtZIiBeV13entseIaUbnBchnJjb4hpcXt5jH13X3FxRod3WXxnl39ebZ9kmLdcdHFjXn+BaIxrdo2dbnmMXkWJbYBxZmxqf1ZxfYWDeX2UfGGAelGnknNlipBxd1Jlb21vY1tsf1aGZ4RHY5OYmoKHnntke4x8mYh5gHFpVot1eGZBen5+hH5dfoZ5Yn5+WY2IgmFccn9qgGNpgYyJY2aDZoWGeItRfVqWlmOTZmlqdlp5l3t4dZGJg2tldnpvbH+VelZqbGx6o3Zkd3t8gF6bgY5kYYBpZHZTjYBje2Npf3FqlE55hVuDcX9zYX2MbXVsbnyDd3l1fmmKcHV+m4NnlnZ/t2JxZYp7j3WDdWuFXoByWH95iY9vhXl9cXp5jWWWbnCSc19uXmN3amifWFd9aXhJj3CEoGxHdGZgeGOhjoRcf191bVZ0j5SbkI6MZHJ3d1+Ac4eqXotknpeFTn1ziWhohHdlcY1+dJJrfnOVckGMY3RofYKTcnt1X3VwYHhRmYBpXGp5eohtYF1vgXxza1peeW5tXJN+caJycWRwqFR9cnGFVJ9ekmBuYF9xZY92gWJqbWmAaWNfZIljUpOQWWiSelZqmI+Cl3xnaGZ3mWGXi1+EWV2MaGGBjndpf2yAiXdoV3traXd/eGCEhlJXeXqFhXaQf2N3e2d1l5B2bZl9dmqbd3CLb3dxbYqgYHyHe3J/bnJjinlzelOIm2xMX2lxcm5fS3BvfGJjj0hhcG15eml+eH2IdV2SZnFpjllLh6R0pJiRdWuAeW92lZJCloRiYHiJaJB8cIBzcXZqc3ZhdUeFh4B3i41dgZlkR2NYbW2AWpJ9nIGFk2JUc412cYWgcI17haFWaXWCanVkb2pqYIx6emiCiGd5jm5mcXZdXlaHem95i4J+dH96c31tiHeJYH9un1xooWp1enMiclqRhVx3fHN1eHtrdICCck6AYkqQZnxqenhZdoVpjE5oUHR+ak1qfIF+k25+dVVzj2RjYopXcnBVdF18gGZ4VXViXHxbo2eUdKZKfVyAdpt2XmlBboR4XIGaiGaLQZizjVBscZqbc390bIJ9U4+HeYRodKBqc3hMX0aJcHCHmolvd4COlnlmkniIYod4nHpUYnN7anN1knh0cJGJkWVVaXqHXnh+TneGbX6hioJ7boOFgGtdbHN1hl6PYWBjdHB1kn12Zlp/in96cmJ5cox9iX1nY3RwSneIiZ2On254h3p9kHCCnneIXpV9jnZpZG+idXqFd5d1XYBdg1V4bW9/fHNkmX1qh2l6cXGecnNWjXFWVniGhX54c415dIeOV4BheYd+bGqeXWJaYYt+d2ZoeYNqZnKAgY51hJGaenBkcHBja35hZHiGhYaBhG1Tg3qCg4NrbniTjliTW3xrWXaKemeHWZRihXlFgoZ1imyNh15TiJaKc1BlclWBfXljcWl2WGp6eHJ+fHWcY3tiTm5iamOQjoFwfnuZiIB7anmIYmmNYXGGRJF6gGVjgHhZdVt0XXuXalB8XnRudo6Xg51UTVJwg29WZ2GEb1tCl4Zli29yc2pkWIF6fa+aZ4hjlpRjZnFLcHZ2god5ZW14dmhzc3V5joNedH2ObF17VYqRe2Z9kGyPf3SDdYaVdG+GYFeTqHBwZW9kkmNuQViUe2d9c3mBclOadX+gbV6EbXF4e3hZk3NtlWt8ap2IfoJUgnVoZVd2Z3FEf5hkUmxrmIt5YWBpdHCSinZyenF8XVh+doZ1WaZyY195eohuY4SNP5JpimmLgHN+cXSKjF9/fWtwdG+JXFJojWNCf2JjYmN7mYVxd3SEfXlrcUdrZmB5Z2WDpXx9l11+a1aCgF97kH6fbYN4enxUXGxyf35pZYZ4f2SajlWuZHyMc4BzfHJ2qmFxWnd+YFiEa3Rxn052Y0SCalWVcnhmaGFqhGlplZaOVoZ0WIxvg2d2gYdPo4BRmWiEhGyBaFuCWm5ofHVcjGd9olt+emhqc1+JZ1uXPXZwXKCKjHqYZmORh1p/j155pYqIU31rhomHg4iTT3GRiISDbW1mal9veXBofGpiSn2TWIJhmnt6eVFndYdqSWpyh4dvXVxWhXlhZHKQgFOLemqAhoVrgWJ4e35cXmaVVWFiXJF5d3OzcHttXmdpbXVjbHlqd1qLiH6AiVKGZG9vfH6Ii1iCl3JzimRUjn9teHmNcod7Y0pdcZNtZH19cG5xYW9th35zenxweYt5a32KYVSCX2ONmopabWR5bG12TmxzsoqTgGh2f3Awj3Jvc1VmWH15hGt9bYZpc264dnGLjXJ/ZXt/mkhnZJdlj3R4g3aAfliPWmtycl6Dmn98TnOIinp0U1xyj22AfoVvc5JcaIeXcZaJk3uJcGp6Y1ZpcoeqeHF8cFR3fHtpfFBui2NUgoOabZF3ZW6JmIxciGZqb3JlVYmShJt7UmR7n4B1XoGWe355ll1ZXVyBeVRvaG+GbjZ2gm+FcHJmeoWNjEanf1+KW2Jea15oZWuEbWmQiHCClnZ6WW5vdGOUfXVFZIV+fG5shkOec21meG9YeWaQZGSAc4Blh39kbYx4WnyMg4KEf4V2fZR7i5l1k2uUgWt/klR0knddi3lkWWOLdlpvb0hiW2h6anh1fGJggWt+eWJpe4+Lgn+LboFid4tyWJVqeXOXgW5yaHF1Y3Rlf4mVaYlce3tjZpOLeGuAhJRrfGt8g4qaZp9qaYKPeXSGVWR8dYlre3qGcjVLfXxXemWGY4VsXmeGd2x3fnyle3RRinxpaHdaUmqMim9ihH54XI97impxbUmSeV1kW3SDc6RPdUyKZ5Z1jGyDdlJzbYOFZH96lIWLg1VsgmR4gG6MiXhodGBIkGd3g3GUpHp0eI58cXB5bnCDcpF2dol0f2qcnWNmWnZpM5Z0fHmHlmd2X16gb3lpWlRYcXaAi3iFZHN0fmBUX5ZtRYFyaIOAbn1zeHtmpoWEVnuBhGhiWU2JnoVuWWqZc4lgfnxRa2eSaFpWo2N0e4NcXUxwfnd4kXZ+gnRKenmNXoRrc2t1g2ZfcFaGhYNmf2KHapRfoH5ohZmib2eBbmJ8dWtweo+bboWNhX1ihZdyhWlZkXqLkGpxh1VljHZwZHaGi2qDcHhybE9laoNOrHRaXHeEg3lrbFybgnJuWIp/bax/WGKQcnRgWpR9jWpoYJBjb5iEgFyYi0Rya1dmlHlghHKDh3Fwc2FpYWF4Y31zYG5yVmqChlNhcmWAZX1ThHGFbmRcWFyGaWdwimRelJ6ThmByc3eLTZqEgX5mn5CEdH9miGp/hmeFbXlwal53bYJ9k1p9Wn1ugHVva3ZzZHSCoHxsi4OMcHZ4b3ieVphUVYKYUnBqYm5pTZuCe5dtVGx3hzmFeI1idn9udn2DgYptcViQf2yMl4FtZYFreF9saHiBk4B9SXtcWGVvlGRZU4+NhHxrdXd4mFJxW12Nkn10UFd0houjaVmUYYxli29YmYd4iYGLYXlqkkxcrKhiSXSfbVeqc4V3fnyIgWFxYm14bIddil5jdoCVaY2ajFVmdIN6lYB8aXadVmJ4h39qYZl8aKSJh2GRX12Dd3iPhoCPUX+OhnF0fV5ia3dye2F+hJNuTXN7dZtohHJzbJ2PmVlwfWN7g3J4b29tZ3xoc3tgf4icf3p0hHd2c2hecHuJmHJjWF5OhHdXYG5jaYh+cX97fVBNbY58e2eafJl5aYZ8VXRlfVmUc2xeY2psdlePiGaGYYhwa4l7hX54fWh1cYmLhVxVhW12fIdzd4p3YnKLekhsn2pUcqFjf3poTYKhZniKdW96bHSNYWJxhU9+hIiBYmaLZE9njJGBc3NeZGV8d11rY3pbent+kG9xmIR+dW51n2VtbXJgbW9er3l9hnOGg3OJi3mMjW6PaHKGfHJzfHdtgn1/f2NlSp57oJyUhW6Ji5JrgnhvcmyJW3Y0iHtzcmxsbXpxhHVBlW1mhYpxh2l1YYZmjFlzdHCDWoaOhpxdhnF6ioZ5bmGChoJVa1tbfYN3e256ZmqIfmpgdm+PY4eYfVtzX25lYYpgcEZhW3B+jHScaH5dU39iVo+NQ2x6jYNphpxkd4R6c4R9Y3hYdYl8h4RrcouCW3poZYBTZ4JtboB4jHlwbnxpalJfdrZsg4ZgeWN8jXJsam6glXtvXGxohl9/b3uAloKCgWBsg1Vso2xsaJ50k45+bWWAZXuJf0h/WXiRelibgWuVhltGnZaEXnB1d2d0YoOReHZbbnKYgmuTfqZ0dn9oYXuDdp9xaFmNcZBfnXpjfWtahJV3dYFtlmFhe2B1iGeGZJhkXHBxbG9YdYFrlXlyi4V/cm9re3VbYECSbYOFZGZ3Zn6BU2lnZIqDYWpydXpqYXtjcECJaWFvnnGAV2ltfoaBbHRnWaCCdV1de2l3WGdgfH9pdoBcnolxY3R3dmqHboJ7gZGHkX1viIyHeW2bc3eOZoF4aHWQZ3yCeolibXB5bH2EXINYYWmNQ2p6aW5/aoFzbF15fX57aWldgZqWXmhhe2Zvk25zWWtqbWhrfXtoQ1FuiI6NqWN/eWVuQ49wjYJpiG5QYmdvhrVkf4B9cZSSjGt2b16FcXeMb3qSZWx4Zl1ebXiDX4pbgHiIbW1jg4B5fU54Z4V2lrZvXJRvp3t5W2uFfGpnjIWfhIpYb3ljgG6MfVV1n3J+eWGBb5CPh3N7h16CemeLiWCJfn6Ck3V3aJd9imeLomZdcEtUbYl0bFddX26Db3KNglt6aHt9ZH15cY5cgHp9boNmY3N7ZYV9XXM/gXVre0OCYGZwZmF0e2FzY1ZccnCEPIKGimBxYn2Oi5CAiWdihXt1b256lJBgcmdsfGyedGpzlG+Fd2t8ZoZNmXuFi1x0q3uBcH57dH53Z31Zf3uCfGxiYXF8Un10cYORb5VzaX2BX3Njcnh+aY6JclVmgHl+c5V/jo98XGl7iY51a0eApJeChmtsgWlKUoVlhWxrX3lbkHB0YYFtjlSKXXVma397TY98e5JrfodnXol2bm6cYnk+n2pzfoN4dWaBa2yNgVR1lYCQnIJjdGNhj4tpfIFxgnF0ZHCAdld1eIeWeY5/kG9sgHGBl2BofUBlf3CLdol3hY5Xdnh/ZIqgYX93YliQhVGBhXhze4RNiIxegGiGhJ+JcXJheHpfaoeRYF1nh16YcnelbX9+bGOEZI9CZZeWV4GCa3treZFhent5box8c6eRZHdlfolxb2tuqoGFcqpubHKTknxqUnd0cIBybX2AhGaGfH9wg3JWXmuTZ3mLblhkYI+FWlV1gX6SgYd2X3h/UIlrhWaaflx9dXJQf4qBdmWIcXB+kWiVV1+Scl5Wom5zc2OdgpFado53a4JmhlJRa2x2dIOJh35ofY50cmyKe2aGaZV0UWtuZmCSdnSLaHxWXUKOdnJpdXF/fZWBZ5Rcg0tJk1iCZoGCjV6NdX9/cnKQcXOGanyDkV6IjG1/bVxTcHV/aW5viXF1dYR2lJeDgF56fniFbqVnn5qJXGxltIZrg4Rbc4CBfHp+k25ukYpxon1fe5OCeIB8f2lihIdfeIiWi1FkcX5/g4eLdmB5YHqhand2b2JtXVhzY4NgcJFOh26bemdek4dtsX5rZF5qZ2SNgVeJfoRzbmB1bXuCYHJufWNoZ29xiW9ui3psc2+IjYhhdHNhZXdZnXRSfX+NXouOh2WCcH+Aa3Bob3qIaWCDiXSjdG5rfVNqbmxtYnica298e2xmgF6rbXN0kGKIdGllj35+X4ZlWnODf3uGboF2d2txj3iUdHZ/cHV+VHpxiYhfb2tvfoOHe2lagHVvcnJgfGFqeWFrfX5nYWqGb3eIW26CiHNxiWlueGdlX2eXe3ONfn5uZ0JmdG19Z3aIc36FdFtfUoZ+b5aXV29UWXeIa09qeIBtV3SEclOBZIRThHtec5SVgFqNe4N3foZygmamjX6TaWtoX1aBbHRpbXqCdJ9Sb2mTbHFkgnKXeIxndFuOeYBmbZJhXWdkbIVZhW1wcHyKhnlxo15rfId+em5nhW+ZaYBggoqRooJsk2+PZlhyg3FljFmcfUGWWYVucXd2alqBc3lZdmqFfHZtf4Bue3l7f2tZcaZ7e2djZ4BxYFqEZFaVd1p4k3tVgZZuYn11XopzgH2haIB4eHaEaltoaGuCdnJ5gnJflox8gWOHlYBhcoxghFV5immMn3d0gmx2fHqJXXxnbkaLfX5dgW16Z1F5Z3Nvbn+Oen1ZfGphcXlZiHJUgV16iG50eVd9UWBuc4Nea1qbj297PliTa3Fud15qlGxqcXCIY1iZZGJbaYB4mG9eaoKAf4CAiW+PZ4p7ZlV6gGheim5tcn5nYY+ZdnV8cWylYXRteGFvf2ZoVm+OPGd3cHF7i210hm1wd02VfIh5Vp11YI53bImBanmEbIF0V4pum2mNcz9yW2Nuf3Vxm15rhkqQeGJ8VnFfg1+Xf39leodcfZVxgoSEj35+fWSObI2cfmZ2aYRnj1yQhoeDXWOAdGNlbWJuebOFanxxaVVdipKCm2uJZYGIUXxza116cnGEdlpyoIaKhH95bICLgpFlc11kfmqBinGGnmxWd2lwhVeDdF19fF6FYmyaX2dOc4VsbVlzUoh9V2lydmZ0d2Z4iIF5YqdjbXdce2lTenZldZWcan9naHNvbVRsg3SKj3qBcIaYa3Negm9banBzbH90Zpp3bJlpf2aClHBuiIFEanZygopvUn6FjVyIWmJlgXiQX3NyhYSIi4tbf4dqmntlmW2Pb05ia357c2+Jpm9+aWKXY4SOTaV0aWmEXI2Rn3ByWJpxfnt9TnKDdZiHXXeWb3eIUI1haWpmdndjfmBsgYhtdpp+ZIKBc16Jo5ObfnZkYIOJfFhxc2higWOGZZSKjYlyZnheVmFmiGxsjY1RhX9zZmlxfVefdWdzVmqEhmmEhnOUVXxigHhck1tRdop4hVZghnKHUnVcfYJoZ2BrkmyIZ4N2WHN6kFJzcG1ydGxtiWR1a4ZoZ3SCdGx8cl6AbV9OeHVyaaV5XaGCdoV/jWmZhYB+XoZnbnVqlFOUYW+Ri1Z/UXFrV1KBWGptcG5ddJBjZWaCZXdufXdaamVqdId+bYeohnp4gZlnaX6lkpFTaYpoe5JrUV5xf4B2hmBTV411bWtmfZODYHlnhoSBUnKIbnlxY8B3gXp5fXakhmaElYidcH2Gs2+Gam9mV3CMgHl/cnJhfUSGhIKUd2KAZ4B8hHFuf3h6ZGRIgGpXU4Z0enJ5hV1oamSZZpNwnXFlWJNecmhjlmR1anJyWpWQcH93oJlTe3NvgHJuZ3yMhHR1eoVqbVibhoNxgGtmcnhhcmZ3ZolnbaRwaYJxaoNcZ4V9ZlyKhXxfe1JocHx/eIFUhYyGc3h5iXhvT21zbZ5kmYOIY3dai1x5ZHaAjJOliId5lV59moNbk3Gdim+TXH96eoZwbJBcZn10TYFte4KCYWGIXayBbVhebIplfm93cHWDcoJhVX95hZFgjGhxemx/bGVujXJqcFd2iJ1Tgn9dZnRlPY2CZ21mWIlxc2V7ZHpwbWhpeHtna2NVi2x3dUuBfHGJen54cZdtZXRzYXiVi2V0imuLbGlue2J5c1JcgmFWdlh+W1pjc4uBc2NsfoVgbm2ac4x2bW5glYxvflt0fYBudl2QUXyGkH9ggXiwa2B/iW5fYoCAVolpc2iHaHx4dW1weoB7hFhqdFtHZFmEhH9vhXVsbnVpdnRzkWxli3KOiVxXfYiLjXZ0gmqOZHxybXN/anKRemhtqWdidIGCa3Nnd3dXfXVqSpZqXmqKemmCh2mEt2RvmHqBeIZ0Z3t4h3R5bIJsi4Nrbotjg4SHb1xkdHyEcnmNdV2wS3FxlmaNd2uIi4esYXNqbXJ/Zl1jbl57b213gnhvgoZzbpVleG5nW42Ic2yKen92fHt0az6VlV1vfFpqan5lfYGAbqFxb2hocohvXIlnbVBzW4RWe29opHNgWn9daGNMX5ODbnJpjIaGfWp1YIhTeoB9bn50iWdyd32HkoNiXn5giDlWWnZ4ZHtvdGJoiYJqflh4gYaCbXJpkHt6amN/fIZZjX16Y4pYaIpxjHiFfWJXhHhrempucYNziIZ8ZWm1YXOCb2yTYoCRbnyNgmphZ4CRcahaRVxybot3UXCDcoFiln5ueVR+dnhDdG+FY49lW22LbniQcZ11ZXpogJCRcpiDcVR1fHd2eI9eXmhsepWAfIiGXXtnZ2iRkmBni2R4iIBjhlBxaoVdf0dkY3tfeomahGRpZYxHdmxgdmlTcpqQc4lpZ1lhdWhgfVJ+cFxuZ1mGd31eaHSheW9iV2d+aph3b4JghVRUeHGEeV9ben2Nb19fe3FWZZtzeXuFcWVlaYNsel5/V2R6nmlnWmOMdWx8WmBzjmtobVNSamWEX3N7bHJkZnhmcH5zZpGGe5dsfY5ehnd+gmhlf2eGcl2ffFx3iXZ+iW2GZ1FzoHh+ZVt6iZZheXN+ZoyUXmpvk0iLiJeBepVneYGXlG5+hYFqaG90f3R+e4psZ4VpiH9tenSNhHdgTH5Qe2xef1d4c06Tan2MgX5hf1eJeXqYWXxba4t3aFp/iX14aX1kZFtqjHdsd2qPaltffHB4e2NSf3mHkWRag29ldGmXh4STV25lbYBkiV98in1zY4iJnHeHilxlX2CPf4V/d2RTn2lmhJR7cn1din1me253gGF3fXRZm2thq4KAS2eKXml6a41pbXGcf3ttc5B/coiNdUF1aXF+m2ZmX3BWh2WGY5JpnnN8jqR7dY98aXBkfHORgJyZj2hqmWCKhoOBjY5ua0NJiHRldHtwcFCFRXZobntnWmqEc4xsYYmJboeNcIBsfYpXgH5jh5Neeo1TXYuUp1dha6l6dIxbg4SMi2F4mYmVkGWKbllIbHuTcnJXnYRqfnaId2uHcGtqeJKOf212W3mEa55Rb4JwaXKqRYqQfEt1c2aBgW9tcYmHcHF7i3SPbIN8coxZVWNxel1oZXxklG55fKt6YIJsdWY9d1J4d4l/fIthd5B1d0+haoGMhH5McJJ5d3ltdnCDa2NsZXxndJuAhKxjaqFheGp4XIhodGyDcWprfoZSdYB+h3SEg154XYhvbYKKfnZ+ZF5TiXaUfm90bXyuUGugfH9+cHNsaG9/eVBxZ6F3eYRuYnJ1fX+EbH1Lb35/YXRnd3d9fW1uXZFoh3xkbJJ3Q3lhj2czhoJvTnxddndaYHGxQYaQbGxcfVZvYoiPeFlygFx7cl15WX+Gi4GEgomOcGhOhXRwZWyEgmhkeHaNd3+SaoZ4WohdbV93WItgc25wo25/eHVogGVqjn9jioOCjF9re2CGfVeMjbOMh3CQZHZecWpsa36QcGpylFCKZXFyeG5Xe5Vkc1l+aGxwp314lFxefnN/mX5ef3WIcmppe3F7h3FYmIpvb22KUXRWaE2IYWGMWWVfeW+TeoxLb25jbnBydFGOl4+eWlpwdJZkV3WAgl99ZV56k1qDhmtxdqSjj392e4pzkHmMiZB3fICfiHyAamyBdIF/e3J1g2hgjXtsb3F7eWaSYIxhfmaOYXBchX13YKGWg398d3NqlGN8doKkXXxSbI9imJd8gk2Ci2Fxn0x1e4puf3tNdVp9goyFZoOAVXlxe3hiZn+Ig3d9gmNVb1JUjX6BcH5/eoRiboZfb1+0bWhxaJF5d4GIbXdmZnpZdolXkmKMh1yUZ4p5aGKFdntrd2p3fXxHmF9jYoSPh4xRhFGSZ6Rlbm9oc2Ryc1x6amt5X3V1iXJjcnCCb1OZcoOOjXhjfpB7iGKBam10dX5RkW+Zc45yaYt4fGl+aoRrcJVbdXN9Xp6SnJ2GYYSSaFtys1lsf1l/iWNzaJhnUXlwVG1VaXyFeYBohG2TWFJ6kYZ0jGdTbWB5lpp4aXV5dHt5fpmCY31yi35rYXJpYXd5bVt5dmpGf1iJfF9yjHF1goVjZI2NfomYrm5McHBzXWCZYWlsgJJgg4VahWF1eIt9gINddHNeWll2kHR9bmNrjnSShlGNhl5hholplZOYkXyNf3JqblqLflQ7dY9nbFGGYoeRi315WWNqj413gWuAbJ9jrXF9g3+SjVh/ZYuNcI1xV4RZbXd7eH9wZlN/U3xilXSBfHBqdnhrfXVwaHBtjGuDVk2DkIaAalyJZWdcYoWhin2oimtban5rfmxgXGV1eISGiVSHaGxlW3OEVn9pjIRlSGdoRHdyioJUh2Z5YIFml1ZugW19emxthH13d35lWpFmqJlZfnaWeYlvZWdmWIiEa5djqIl4WnmOZHd2f3qXbWxWrJGVdHV5WV1ui1eAeIqWcWxPd1+bkX6Ac2xLZ3xQhn1YdHtic4ObXGhvbntpfGuVZ4dfaz2CmmJiY4d+c4Z/kG58eW+Xknh5eHl/iVB+aGJjf5iFZXlzkFeAgYKmhoJmhWRPhltliJyPZXxcbXamaYGRfnmJfpOgdn1dcX+SXmN1bXael49fbk14e3dah2RyfoRYi3aFX256bV9oYXGXkXJzdW5peHdOe4BoiI1mcn1znYFgbnNciHpfe4Jokm98fqOIimJ0akpxX19Og2l6i4ScVmOBhIJpfm+IhImLhl9reFpYg4N5anp9WGtteH9mbnZ/am6LeHN1dYxrfGBfeFmEfY5icoaWZ49wmmSdeGNllG1td3ZzgH5lYHR7YWN7eo+OcJaEfp19pHNzaoxldV9zcZFli3GEfpGKX453a2dxbopwfWhpT25RoFtlY3+he3WRcWtafG6Gb4puWYZ3cppQq1Nni4eDiYGFdG9fVXaOeXRdcmtQp2pvYleLa2iRb2Z6j31hXWhjjFtMc3h1Y3JZV4t/end9UnBUcmFyilpkaq11gH1sY3labWR3bnlobGtunHRXbFxyh3ZPgINrkniClYxch0mCkWOFWXhdeWGOcldIc2ZQW3p4gWRYb4+UbX18c5Rcr6hyZ211coh9bXZof22HinpoVqCCg6dTe5WAgnOFhJdWdoF3cXyTjHBlYl1ueXebaJZtkIiLgapeWoh1fZhxeIWDe11mhnqbZYB7iHFkhl6qjYNqSoJyZG1zbGhpYl6VaIWYd1led5WdZHiBf4t1gX2Di3B8aWZ2aExwfouJjniPeVp4UnVpTmZziYVufYSLenNhgFh/ZVlyb4aeiHl5eXZffIRqanaGjXZjcGVWZGFohIJsjZB2XodfjnRfg2mEZYlxe3JxZGWFeFdum4uJeoVsf4GdcI9gW3xqa5B5gGaFkFxcc3JumYZkbYd5jXF3boqDgm5oZnxvcIhnVoSIiZByf413lmSPopZya2iIc2xej4prnJNTe2pylIBkdXF8eWF7f4xMcYR2cqmObn6EUnRzcW+BYG9WjU5XamtyfI2HfGRcbWZ2fGWJelmAaYJndldLblhhgmRUhXB5c5WIm3KFcaOGdW6FWmGJeodoe3yBYXaIYW6BeYtmfH5KbqJ4YWqFmIV5gXN7g3iFcYV0gHyEfoaXi5SkbXqNa3ZmfYJUmGxwimBkiFKFY3WDgXRmaU99imp6XG6Sd3h4ZYWASmNeaXJNVHGFi2RTfJFkfYF5jImXj4JtZ2WBdYKDc4Z6fXuBXHBpaF9MdmBmYmJ7aYijY4Fyj2lsiX1slnyJZWFgZlOFjGx1gI1VXY+PhIhngm9kV3CEgGpyaod0c31xc2NGb1eekKaNamd3a4+JanV1Zn5rjGlkiluOWqh5aWx5boZme4xib5yEZ22ChIFtdHR/enKMgY6Dfod+gXd/dHJudYpchIV7T3hZWXxyc4iEYnFbcXNtk25tgoNxkHJedph4fGySaHtoWpdRqX6CZlGOa4pQdolven1DkohtcaKSZoB0j257eml3UoeKV4F2VpF7i3x0mVaEfHGqaGCXYnVtZX96bGp3e4mBd2GEemuJY3h9ZYZtinNAbHaWe1xvdoNuXUFis5d/Ynl6X36Mg2Ohc3lZfn9ilXl/eYNgjYlob3yDYJ+Rd2pspWd4XYVsi4Oqr41gmYZifGZsiH5ua5aLf458hIeLcGyTenpga4ZnTniBbYR/sW9uZnFdWWl1mG1sem+Fb29wgnxqe4ZsclJueGRmgV92aIJ+hG59kHGEiWp3dJF9fI14VU2pd4J4eF15eHN/aW6LXKSOeXJ1U4JkkX9ogVeEbXp0mk9xcH+XblZxb2RnkGRklV5vdnBxmnl2Vph2lVaKVWdqf3WHUnCHb3ZbUWZ0ZW1hbXF/lVByZHaMlVRtiH1YiWRrbl5xb3WGg4R8bo5IZGuBlIeOcXVVWmlQXZ55inhZY2R5V41sfWtQiE9bemCbmW1ohGtkiWV0Wn5gX2B/fk6ceG16iqR9fnBnhmdmZntkfY1pdGlpXIt2ipGQdoRRXXSHc2ibi2FedopvmVxmXFqBgIplh3VpXX95fntojIV9ko52bYByc2GJbYNhbHNzSnCAe2JRgYaFZ2OMeX6IenVoY2pOW3lVb3VmdIajXK1jdW9cZ4FzkX+TkHZxdZmDYV+CfG1fd2GXiopienhsbXJ4lW2DdGRsgmtlhmVgfHJ+ZXhrgG9yWmBrjm55Y6pxZX2Wc49pao+CaG99foNtjHWca1+KgYhfjXh9Y25wf1pcfo1ya354Y450hX1+VGp3i3loaVZudW5nY3pch5RLeFBviIKFYm5rkIiDdFplhIFwgG15e2V6o4yEZnOAknKHnllfbmuUVXtbWFlNbY2XjG1pgENZaXRzZGKJdI9Qelh4WYFqi3d8WFFjgH+MY49Ud3JzdmVqhEp+c5GJgI9yZWp2inltbIJvjXFYjoeDTIFnbG9wcH9sanNad2uHYWduamhHZ2WOcl5jbnqJhoRVdn5xd4CaXntzgniIcpNYa4BhbYRhfXCLem5xbFtcXXl5bFmJXXN9flp2b21dmYhrdYFbVHdhgH1sWnuEh2t+ZnSDfXN0pnpeh3Z5ZXVypIRlZ5xUcnpoZXFihXdvb2d3gIliYYVpfV6kZn5dfWtejGxwdGl9kWtZd2FkjJqLhYiFg2WPVXZmgm6dU3FqgVYvZndkZ5NncIN1UICIrHBcb497XlOLf3JtiHB+W4eNeoFypHpWW3x7g2lvmmSna2ZtkYRYcYFyZ2uBnE93doBveVBxd4hziGdymVtpant2fkppY3l/aHFYhHyKfXlYj2luY7dXoYFZonhtlG9yhnFmkXuOfWh5XkWAdHmIUGd1gF14aJZ6dGyTZW9oa15UYlpMbHdnf4V4aWpyc3ZiXmV+X3N1dm2Dcn+PU1+Ken9FiFN8cHBsZ3pbdHJ/gWp3p3t/Y2dfoJ6ImGRfe3h+Z4tvc2OCnIJ2YpJKdEyCd2yAkpVtknOOnoaDcXxojWmGW3pyaYddSY9WbGN1fECLa2aWh4VyeYB2bG52X254kGKHTFSDm3hkhHlwi8GWjHaicX9feWSMT3JlfGdmfHp1ampqc4NinWFCd3uPcFRfaHZ/eV5+eIxJanBiYHV/bFp0YqB7bXV1b2ttUHpxhGyAXmWSkWiXdJpgZIpngmJ3enSHdVNdfmtyeWZLbml0b2xXcoN2lIRoa29whod1fVJMi2psWld7c1J7j35blVlgdIx7bXSMan5ym2Z5c3dvg4qdcpFxYV9plWqLcU58fGGFenlue4x9ZX5ti2WFhXWAllR2e3p7f2mpcnGHc3BVZkxvY5CBZV5mfHhzp2V+altsVKJ2ZFFfnExkUGmAdZVIgHGGiYeEX4WRam9TaIeEbXWAg211dX4/jHo+WmqAZ11Kcnt+hnh3d6R0ZH1sZW+DbnKOYGdfU2x1qIlrgXhrk5B4e1lxaFZ5iEtoU3dwcEJthKV+d16Dg5iGfHSIXYaEk2uSeTpwiYJwV05RUX2RfpJ5fXqAg26Fc1GjbWuuoJd5ZVCATYJhe326d3p3lVpsel5+g2RnXHmamWp3fnBZi1qIe32Rel9xeIlqa3dZbGZaeG+Lhl54dGSCVVmSfW1oemyYoX1uoW54c3OpcY1xbn1mfHdsgJmplF9xb2pmZYOAgVtzd4d1m41ucnNreIN8hWpVeViKWmt8dnlfbm+NbW1taZBxb4iLc3FciIx6U3yKn1dvWYVscm5jiXJoUm14b3CPkkJjWUmJW6N+c39ZdZxjfH93h295hHWBi3WJj3B+iVNril11Z1CFUnJjkXGUfIJvi1iBeXd4fpFsf3x4XJhemK5/ilyIfndjh2dYc4llZn5gUYdpc39ng3B1hkl3f4JgeWWPcWp7kl1Va2xycXadfHBzh1uHbmB/fnh4X1iObmVsi3d3q3Nna2eGYXJQjXNZYXOmW4RhkWlUeqh9ZnRzbUxsp3J7j4trf2tTgnt1cGhYd5KAdGdncmCFY2dhXXB/gHZ7hYOAhXuLZm55WGh9a3t3YIx7ameZeXBaS3Vxa2hXY3BXaINoe3p9aGxtZYVfqnWDdJd1Y2Z4Q4FpaYSbhWtNZ4dkj2WFg4h9jINfg7BPmGJwgE13cWZuWm5uYXWAb5legm2CgHJ9intncWqKd3ZuZIVqd01dXk90gXiCbFRZco5OeVCIeG9seJFvV3SIZ4OGbXNzY4mBZGNTaFOOdWOihnNzeHNRdWB9hIp4bJZ3ZnJmeWCAhJNlgHN0X3Rqi3t5cVBxaXR1aoScb2l1Y42EbmdfWIJnYZ5geoBfYpdFhHJ9hlpqdW6EbXB4WWVokotomV+AgnZgX4FrmFiHcItvj5uIcmlSdI+JpV53X3N9dZFzjG5EiHyKfmhVU2l7iHl0fXZre2hmR4iDT4yHa4xZZW2dXl9qVnJkl2pkf2VoepBqcqJedm9lYEWQe2eDXYyDdW9+ZZh5nYOAgm5yeXaNh2Z9lnp4dpNYfH92en6MX2l1bFldeWxodG9vonVrcryIZnZyYX15llV9f3NMeIGZT1qVg2Zrg1ijY2uqgFpiY3poc32SfGt7dYNodo9YVI6DYmhliIB0bG+Vgnd+bltVd2mDcn1Di193j5Fmj4BrcFaQa5KAa35zfG9njWFme1p/e29yc3lQnG2OgWh5gH9iXYd4cYdqZWGLaWJyfX9zZoeDfFN+fododnp1d2dZe2ZqeX1uYHZygHBheXNhdXFvglOddoRybI5fgnh6jmttb4FoWX94gWF0dmuHaXV4fJZ9hI6BcGVtc3hqjYuGgpKEinVqdWSCcVZ2Wod5gIR1hkxycHZ/Zm9pmHV2d2uQjGlGhXh0cnF8XZ6KZpBdZ2BWX3wyV3d8XHuNZ155Zlpnf3Z1P25Od5JhdGKFeYWSd6OHil+TaX9gZYxwcH9sjXJsgXFwYGeMYnNlgpiSbol2h4F1cGJ5j0xZdJJpbKmOaHNxUmxsdWKAeZFIdFhyaopxY41/mZSpYWVlh3lZaY+Jd3Rncn1shX11fYOLcp1JgGxxWlqOg26Ed2hWhGSTa4BebliFaFxuXWhjaH1oWGhpdmFoUmlNa4WGaJVwbpBqb3Vwe29dgWxlm29xf2x0d4NocWSBT2R/hI1ycGyEc2Zmdm6Ua4Rph3pxn5R4bJGBgG14ZXtzdnFrcYFrVGprR4CNhF5pg3NyVnCPenuBe4hhbmN7dXJWYHJfe2GaepycY3lNhXOTb3KAiZNigUBvhXGBdo1uWW5zd5Roc3dve31maXKBZotbdZx1ZWeMl32CjoCEe2NxmGSBiG5edpRxg3R0VE15iH1dioVzin9Mr4mFpXqwjGqhk4WMj3Z0iouIdIt0cnRpaJN9bW1hcGVrkk9fgn6NiZl3fnxthXGJa31JV19YfJqIioGJgYuSfH9xYoeHi5aAbV+CepdLaJ9dcWxldIKBXpFZe2Z8eI2BelOAcHhqZESCbpZYfYlqg299V29rXnx7Znx/d2qKe1yPWG2FgFp+i1iUd21gVGVul4OOeYp7gZJigIyDek2XaYtocXdzYn2HiXtrfWqVdY9cmF6CXXVuUGmceG98in2Aa22bcXJdb2tQin9jYKOafY1xZIBWf2tfanl4fndqhYpqZnZwjWpekm6HfHB6eG1rf498eXJ3gmNpfXxvd31wiY91dI6AeFiLdIBqYoV4fpKKTHhseYGGhkZmh3ScamdwXWl7h3uOXICJd26NmXVuSGd6YHCHiHp7ql5na2lrhGVifIRya3RaYpN6n5mAfWZgY2B5c2J1dmp/YXJZlnFxbHqEfXhbeHN1ZW6Uc2+Cfnl3ZIGEZVyRenqGZ3+EbGJwc4lpm2h6lVJvaGd9eHxxe4KTZoSch2aARWlyaFykVHBkdX9qjF5yWG+TaWSWc4KZbnt6e2KhfEiNn41gZGVtbUx5aZBwYm1XcG1/d4JmboePT4xmhJFNc190mHJ0fmd8in+OhZNVhF2Ob418YnN+VniVaoZmjHtsdJxvfHOFbHlUhGhtY2p9fZ1zj2yDbnd7i2aZhXCJg2aAV5iFVXRxkHFyZKJfc5GNbmyEkHyid3ZnZ4KHbYl8cWpkjZFza3aDenaKjneKY2V2cHJXWoiFZmRqcYWIdmmQRXuJm5VdkXyNZ4hcim9eZYZ2cXRelGWPeHlZh3lXfml7eHhrYXR/Y3dUjnNzgHt0a2GMY2BqZW2bcGaHj5JwiYdyfWFcmmV1ZIhuonmAbJRtkG2DinZ1TnNogppPYYB+hYGJblh+aoCUlYZqc2+FeWx2Wm9dYY52doWCfIZYlGuAiZdskG19d4xldWN6ZYhRgXB0dWhgh3p5aHJmfnhZZ5p1fZ1hkY1hl2iKhWV6hpdyeWeXcXV1b1eLZFlhZmNlfG5zbIuDU5ZXVIFvdW9ShICPd4JtU3dnXZ1ubWdsZm6Sblp6bWSIeJJyfWtxU2yGlnCFZGV8dHtTkWKCY4ZdeXBgb395UGh5dZtzYIV3fHF2l2tqbYBqg3OAiFZik7GOiWFafXqDgH10YW93eXFifGlPi3d0cIlZl6B1hIpmfFteaXJWgV1YdGs0eYiGXFiGYIpyfn57hmaIbGRHknZ4aZiLb4J5llVYbH9nlH5ciYJ/YLKJlXB9cIRhfX98gIVyXndvjoCgfYd0kFSKf0WVeIWBlHB6dlGcgVaSdWSGgmZqgZJij3l9eXRbboNrZISAdG2BfY2SdHVelYOAZG5mYG2nY3KGYZSReIBpmXRqVXpqkWBvi3hzYoR1dG56aGSIcndekWJ9umtzgoiDhHqRfW1wSW5vcYxhdJFkW5KLh5F9bE2AkWx4aGZSZniGZ1RcilhvUHJqaGdriYp3Xn1RfKl7cGWDhH+FZnN9b3uiZYiHT2ZXh1uDlktMclSOd3WHoFVpd3ZybIqAgpx2fmiJgY1tg4dycW13bYNUbmWCc1+GZIKhhItxmn2ChYBreXqLeG55jnp5f2B3cpmPeFNhgWtZam5simJ0T5ByeIZTemSAanVPcYd1i39ffkd3XWd9fHeDgVBhW358Y2B5bGmSq39/fmOJkYFmbG5Mjm9Qi3prY2dufpNqd4SqkWSGhYGOb1twSH1oiFNwa3t5jbpcXY5UbYRlbYN/V2NdoIVoa4qQhop3aGl+b3NreoBzdmVvWJh+apWSdmR5dYJueXZ5im6Bf3eCXnp4gKN6ZG9rmmV3aHVufp9qc5R9X2mPcJaKb3h/mIxpZmRrbZt6eIeRcGhoc1pqiXVmiV9ofnZke1Z0pXBjbGKYhGd2gaBUhXB0gXqKmoFwgHZYcH9zZnmLfVZ7VIBnfmCSin5ghG9xh5BvaYN6gIRhanZ2ZntWgG55r6aCfWlrd3l5l5hyfoGCbmyXk3ZLdVdelHpuUV1wdY2ThppdhoyMf3lbdFdySlaBd22SkV1lcGSMaXZRUIh0X4aNXGtSaGt1V5Rnh3uThWp3Y3x8ZoV7c3GOZEJjjGlrdWmQX4tsYYaDi3tvf5tbkHV4T3N7gop4g3BhXVpPZ152gI5xW5xnYWx1aWt0pW9+j3prf4GmhXd4iWJ8kXtfkmd2cIiCgHmBaX9Nf32UlW2JkIGEYXpnaWuUf3p2X3WIXjhyZYFio1pxfpeaaGuaW2d2jGhtfHtmh36jfHGIg158gn1adV6SbZJ+fIR8dGZ7bG5SeFSEe2mBlHdmjGeHhFeLXYKDX2FvfZtsgG2beIaGgYBqco12lWaUcGNhjFt7blWDR2h7e3R2aG19XWCQV25zk21ihpd2ZHtohFt4eXZufV6FRYmLXmBlZ32TZ3VxbX9hbqBhhVNmWqCDeaJicV+IXnCFh395fmJvbV9ab2FebFF9dER3WIBzZGN6jXVigXVzWG5db2pvV2ZxbUtWb3ttgXChTlt6Y15RZYGAfF9HfHN7c4B6kGyAfW1ThmxglHtZeX1HhYJ5a3V6i19vbXWRW3OIaVtmmoKNa2uXQZiJe25kfKpeb3Bif1yuZmWRjm50b1ldY2NucYyDbJBUfGZugnuCilV7dVpnfmNjf4NygXuMdIRxlW11bY1nfIFzYl1qemJlc5lZlHWARmGRdkWMenZbXlCXYGR+Z3lnX2tZX3VtaG94X3WFapBeaGBnbId5dotSYlt2cnqBa3RednZqbVxxdGpxoINpdoKRgoyPdIJZYm14cIZ2m2tHgFZ8Smd+b3u3fXFsUHtogWyIZmqJe2F2gXB1aZ6CUHFdS0t0i5ODdX5oe1+gkWmLjH6IdYx/aIuNdEiIXWZXRGtqlnGOtW1XWnF2dWx5gYeHsF93jFdyhHOQXXRzmYFolZFif3dohWpkfIiCa2eWZ3CLfI1qh4tdcoJHYGp+amKHfISCXml1Z2Vfi390SKeBoWNbh2lfhGxua3OKg2ZueW9UY4BSY3VWhl9yjI5tmWxzmYhvZYJeiYdFPnB6emp0cGFoX3RoWICMhp53Wl+FhlhQd3+QdWGKhX2Yc3qOZYaLcIhwdYNofYRxZGCFWnJdcX1jboB6YmeCWXtWcW2HYGxshnV3eJF4i3Vsg1xzcFFnZmWDVmh1W42bXVxkgId8emxkd49+YmuHh4RadHiOkZWNe4Z2dpR0e2NcZWmHmoSRiVmBh4lialxQYn2OU44/eIx0gWt4dGJ8ZWWJeHFzgll5nIKDVmOec3R3VXZ4nHOZWXVuplhtZIFufmBqf0Rddlx+kWtxbmF9d3NzZ2Cdd2qKg4F2j3pvbG6EYnl0mmh8l3RqdExrd213Y2SNgHV4iFKRe2J0Z3ilsmqDa4lWn2t3eYmIlEyOdYmdd1p2c5GHXF2IfG5nk4x5f1Jqg09YiI5gYnh0amR/c2aFgXN9bF5nemp0e5VfcG17b46DiFF0jXx2i2l2ibh9fntTrYRvdpdtWVKFWlx8bm+OWlR4cF9Jj5yOcm1daHWFgYhmgmJtWop9fXNxcZBifHt8oYWGXpJpeoRyZY5mi4RYYpFoeXpxZYZpn3aiW2dggYxocIR6Y3x7gmx5f2CfaZNycW1sbFVrjJOGgnJnZI+FeXlmc3uJgouBZHCetH9bXJF/cYJ9hG9rcWBvXJNvYUZ6lnlubJ2BjGiKd4NnXHt3cIVTgHSGgYJmakBje1F6YICEgHFon2x0kI1lZWhqj3CKf2OZaHyJj358aLBlhF5db2qFe4V4anFmbZFTfmRkgXNxWI+AX3xNZpSRbI5oiGxygJ93coN/e2pubnCHh42fZIuHb2Z3oIh6bZZkgHN1f4JwenmOmnJ6fl2Jd4J3b3Nscn56fHRagJGYamxtnG99iV5xSYR4eopfeE5ajXCBbZZpcH5yc5WPkqNXWp18g1qNg196iXJ8io1ycG+LgmiHiYaCZXN7cqJ4VYhaiIFchG1ZWXZHgnFibW5umWFmh258iItSfnh3doCJY2GOYZ9dU3t1bmZ0rZdjbGN8kYpaineSbF5xdX2Bd1J1YlqdYENgY5B8eZp6YmmCfXZXdW1tjHN6dUiHbnVjik5udm99M2SAgU5uZ3pwfHVga3lqgIJpdlV9a1WUUnd1anJ4ampmbVp8eGaTc1hzcH6MZ32LbnFzdWd9e1x0X1xRgmuKoFF7f1lvfVuAVWqMc1dzUXVvTZ+KhlqGaWmQR3yIX416iXhqlGSElHlTg4GAiX9IS3tZa2xsYHtph1toUpGKaZZtand6gYeIhXdvhWhOhYGFe3FmlGFtY1eKiId4dXdHWmaLdIGReJNReHaFV4VxXltvdVdScpZuVHZtXWpteYeWv6VmeYyKf4V6eniIg5xndKpoj2ynj1x6fXWKi1uSfXhoaGRvi3Fee46UhYSUdXmXdGKKXIhxeIpmbW14pVSVhHiLd3Z7XWGWi4uFtH1wZl9/WWN0cEp/amxWU1FweXhXbmZtbX9phY6Ncq2DhlJliWF/cnCednKTeGZhnGNlcV1jlIKEWG+Ka3NgdGthYIWCTWSFfq+AVYliZYB2fHBrZGJ7YGh3kJVmimqDe1J/l3pkaGRYdYB2i21ce2yKe3h4g3Rnipdwiohld1lci5N4Y2N8WWqScn1af3+VaoReeXqNgmeRj4aNiI5VfWuKYF+Hf1R5ZJNxcZVic3FtiG10f2B7epR2iox1Zop5Xo2PaKZ/jpWCiJl6nJFogKhrcHNYZn9sX3FUjG51oo+Fa3ZfjWB1gmhTcXt2j3t0fnmQhYGFj1p/hJRpc4hdjZ+ZX4+Ai3OKoV1JZlaAbnuPiGyWZFxlUm19fWmMkIZ9ZWBndoSYd3l7ZmxahXVyhnhtZoh1gW50iKGUcW+Qg1aMd2JpXGONYnB6eKV1eHF8bWGId29yiXeBc3iZjWN3oYFtZF90b6GOfn+Pio6JWYyJVI6MYm5cg1dxX1+HiGaOdJl5mZdqf4eZjWGVcmFoZ35rfFeBandzemlqcHSNkoeEcHNccHSQe5djbIFnXmmQd3paeod7hWd8iF1uQ16AXHR6enSKe3RyZGFmh3KRjoZ/hndpiE91g3t9VpRYd2JqfIdwjImUe3ORWXtqdoGFdmtml2ltlk6HbH51f2puZ3WCe3VqfJWBjXaCS1x/g2d7YnNZaXB8ZnOTeFqDb4BzdYmRjGddUICLaYuRZHxsVHyFYoiSf257c4FvS1hyfUl3dZ10VWR8X59wfX92gV5jZGJQVnpbhYZ/cHhXbnd0ZYVUbap5oHKEoYVgdXBZdmFseXWLdl5cgoqEY3B7Y0aRhGVdWWx0dHqedoRxaIh1fmV/f2ecj3p6YZFneGB+bH19fX5vYopij3NqVHV7f4deaGtWb29wN41nn3SUinF7eHhufoyBWGdrdX55e3RednRolVdrbnVchmiYfW2LWHWBlXqMm3txg5ZqZZiAYm9znWN8Z1BtknCWg1deYn6JZHJvcG51bHyCaGhsQHl9lINlaoCCf31WZHlren50Xm9ZdZZol1abcI19eG9cbmiCnYF3cZZii31QYGJpX2qTkHR8bYKNlYJTdGyEcGKGcnxkV095fodkh5tzaluQmIx8dIN9e4B+VG1iW3eReotkZIVZgWVoeld/VmRxgGeJWGRlVklqlXyZhmxlY3Jie41FdFllfX6CmVJkc3yPdnxveYFQWYtmgXhrlY2Dr3qLZWZ5bFyBjoipcGBmW4lciGqRV1h6anqBdXt5SGpuiFdqfH99cHubYltVY3J/jH1sjnWGjW9ipmRthYuDVWZxh4JkcoVuY2OOgHh7hFNEf2d1XGl5c4iPWW2GgVB+hWl5bYl0fpZ7iHSNjU1jZXB8e3FyoXJdc4pufndwcnWFZmqCYoKJamGXmFSRbk+FfGaGhXWdWGJnhnaccHiBiXt8dnaBjlxzhH9sYG+Lg3NyipR2d31+enxxZ3CWhGB6e3hupHRfeY1tfXZ7U3xod4iZinVadHRzemxnX397cm9fdIZwd4iDemyEfnKFYXF9fHGBhnt8XX91d3hrX3d2nV6MfmxblppxiKBjg5WEkZSPfm19V3Nlm12An3aCgXJ1hHl2QGZqX251b1KkXniSjXuDaICGiotYaF+OXodieJlieJBrXnJniVVzd4BpkGF3oX19aG2SaIBZgnaYc5drgHGMdWBzY2p5dHJnZWZ0kox5gI9yZGN6XnV9fGNqgHxmV1Brdm1rYmuLd4OEgFhwmFp7f4NgWm1xkICAhHBicWSQnFpzkolUaWdmhnt9bpF0aXB/Xnl0g5N+mH+Ff2Rhglp3hn5ofo5kgYWEX4t9gZBudJNSaJOThnxbapFcdXiBX35zhWlzRLJzXmaHbVuAYYRhh39tlYJieZZxZHaKZ2Nlil1xeY1teIl+bW11eHR7bl+JU4WHbHF9Y2R5an5RboSFjEmDVoZmh2hjmHh4fXpTVl1wao95Y3NneG9zclmEXF2DbVp+ZmBzZURtjYFNgXJfe5hjdJl6ZmJvYoiNcYGAhGJtjUdraWRRZ4NjjJR3dHh/gXOOY3tagIKWeo1qY22Sb3tqToFrZ2N8fHOPn21oe2puc3ODe3iEhlFxfo91hXVnhYp9cmN8hGh5dIVTT2WDaXyNV3meZ21weX+Ddk95XX94hmSVbXqNZ4amdFFUen5jil9XbIFVi15qdYp/eYxofn+kmWVad1xTZnqMgZBqcU95Z2KnZG90R3hig3yGeGyEeXplgJ58g2Vod3N7iVBiaW9fZo5vWE9uY4hOfm9ed3Vyc3ZygKJlY4CCgp1zfWNuiXE6b3lvZGNjioJdjmtoaVVZeHFlfGeEeneDh3urbHl+lmiCgHZoQGCOfZZrgICeZWVpg2KVcopraGV7X4dsmYuDandwlGd1VWF/hIZ1d4hvaXR+gohha31mfYdkdWyJa5B7jGNvXGFwjYlqdlpGnYF+bWqabXKDgplZWlRgeWh/gHh4cYmvaINsfnNWjn+EjYuDhnp2i4N2bWZ/Y3piYFxzgnR9VXVhYHVsXGBkj6Z5d0xwcHJ3b2pzmIBhhE97cWNrYGtpV4p2cGyYYIKYapNfaFhzbnBcWkpjkXljkWFZUnuGhZSHaY9RdJeEoI5rgIl8YmhffWl7gmBvfXFXfWWCqJlngHhwXpdMi2tle32AU22OZIlye2JWbVxVYHh8bKqFeXuSYWBMkG2Tl411XI9wa2JnjYdpS2h9ZXJQZn5VjJ2Sg32Ee3+HZ1qPnHp1eoOPaXiSbYtuZ3+HTIpuenppi193hHmRcE5sU3pgclyGToJZZF9giHxsg2N+f4l2iGeGZ4uHep16X32LimB9hHlZcmd7aItdeGCCWX+PQ2h/aIh7bmB/Yl6Efl93dJFUZnphY3KPV3tgWmtxe2p0lZV3YntyWW2Gl2FqYn6HUlVobYBogH5hflOsc2RagpZ7Y1dWhW1wZnh7Zm1niWF6c3x2imt7d2FGc4VpeGduhYFvi2p1eI5tfWuNhXx8mGBhgWZolENXaY2QXWRcbYOGaIFmkZVyem5zamxOZXxth4N9QmGRinp+fFxxkIF8XFJwfIBmZWSNgHp5f3xwb4J2kGmQb152Xo1zjJeMd5NuhnaXonNhXmlma3F3aFh/WWR8Y350iX9clnBqbXGCanBfg4hqam5jZmGMhHxlb1ijdpFvbXNsc2l/dYNwe3qeZl9UgF1jY3SEdYh0emOfX36AZXSoeoZ3XF2acW9NgW1viYmSgl+DbldzdWtyYnl9enR4lY2cVGlNi7CRWmV+f5dUZmeUhH5vfpeCaH9vaVyOiktnjGaTaWhxY3Noe1ZfaWSEiopueGVddWBdX21klpR3jY16gHFBg21mfFqBeFuoeohtdHdTenddb3x1YnGTU3COiH1Zi3amhWtsfZqCb117kYCEfG+Iend1mHBTe6B6cWh7aHKOg1V5eopxWJCAYHGAcpGDZnJ8cnqFa4NomoNygnOFeWV+eIZrlmyBcCuRdYtub4p7aX1oY2J3lHFOX350iox0f3V6iIyIhWqAcXKbcWR0W11QaWd1hWB8eo+NcGBtqmNAWW57dWt9n11+dWByiXaIeYByj4FogKNja3RuknB1gHZZZ4Zqd3ByaXtofYRndG55coKTfYNwaWWUmXqWS2RLhoWcYI6JS3RrYHSHZoVveGqCjZCDWmKed2txfHyCelF3XG18kGyYd2qiqWFqd2xrhGxZVlOJcm+BdmZ3nXZgmmJeXFxzf3iAj29hVWl6fXGLTJCck157Y49ccISQZkpmU51wZYJjgFJqaXRpdYKjfWpjWoJXgpN6ZYZ1W3NvO2p+WXqMaIKVhHV1UHCEh4CEnXN/g1qMjGRkhYGQY3d7eniIeXByd2mCflqddltxYneTZm19blZnc5BsgpV0eoJUb31skZRsYWCRd3x4h2WAWYyXZoBViJiAcG5hdml6gYmNblebZG9wdoKAc25Jim9wi3CFh3JjYElfcG5wlG1lb3ekeXtdXHGJaHZ8fF96eFR/YYGSe5OZjHNuUW5ocnFeg5J2eGCBmlSEWH6PY4Fpbo6Ecphvd1F4fXd/gnShk4eGbH5gcrNXbHh6boSEe3aIfJOLcntzcIONgF13j3Z0j3c6jnRweH+FcmFPfFt1XntuhFt2fm1YmYN4gJVzXHJsdnhjb0V5X4dfZFd/i3iecop0W4BvknxuW253kHGJe0eeaYGJfmtIXIF1dE6Dim2GhX2BeIt3mVRPXFJgdmONnGlgeX9wWXlahGtfenV6f2+OhWN9eHBtaV5ahFuhfVBqc5dsWHxkhXaXQXd6hnWQlHWGcHuGX45iblJ2Uat3dG5ckaKEZ11wjXF9dIqBf3Fvm4SPeYBma4+DWUppbo+FmmKHe3luhm91hmBpeGFeV2dpfIJ7cGN5gU9jf1yoenpNb3VZYH2HeHFyfl9uW2xzdG1eV3yBimVuaWeGg2xvjlKvYn+Be2t6jm57Ympjn2xPiaFxg2h7n353Zp+CT4dkbmZ3W3GkbZVhXXSZWWN8X5x7eXGJf3ppgVtvdXCHVI+BZHh/fHuCcGF5fG1/llmInJNIllluaGh4hnNtYX9mh4leemJyiWF2hJBzf3h5aHGMWU9Wc3GIZ35kboBxgYV3dYCscHZdU4auYFWBfHV2c1BvfGVmdI5alGJjd4RRk2B8moRjgz90c5VwR2ped3mRcpKXfoGFgHR8XXFlYppvcYNrdoxTfZiOdXxmkHldkF+NiVxhUn2HYJFve31afKVllHhsdoigknBhXHqKb2uAZFNwj3Cgc35ljlZ3gYB+Yo2BbmaFYoh4Y5x5k3J3fYhxcmprg1NtfI91co5ia3KAcWh5bmdxeoJ5kXicdmxQfmN/c3WNhH17emqHbW9tiGuKYlx0bXaIa3yBfYlgjWyJTXyUgVuge2N7dJiIjl58cVZ4k4+QMXhwZYOHiW94ZlR8iYtwbnNkYJBZa51rXnd6YnNxY1NxkGRyf3OHaHhzZXqTj3luYYFsclhpaXtmY4x4nGNbh2mCmJVVeXyanmuPdV12m2N2ZGRte1lTf1V2WHmRdndqb3pueYtcV2qQc252h3CnhI5+l4+JfXhyb5hfi2plkEqWXmF3cXiNeXeHaplmkXV4iotsdoZha4l0kZxna2VkZX5teYJdZpqDlJF/goCAW2pkb15cU6B8boJ/ZbGCeWJ3knSXkXSTf21ya2KSdIB9ZoOjeFtxZ3FpUXppWopegk6LfX9qdINzcmZzdnJZlnm4hYyGkXJVYn2Gk2qmen97V1lWT2R8gHphgWB0e4NqiWaWaWtYX3R4fWhNgY2JX35aam+GgXSMamVwZH2JYVpZYG9+c4FrYl5of4Q8k4yBd2iFh3ZgY3V6eHdscGtflISJgH1SbnZ3aYJktGJzbmdnfG1zjl1th2WJjnZugXeLiYd6hauIiXxsYY55cFiEW2iboJGGVXhyf3OYg5xTcWxoaXZNmG1cUnJvX29rcIB5gXF+aopkenl+sX5ZikmLh3ePcYNqU1l7VHFbflp3joKLnIeKX2uQdmpra4qQhXZrhJl3emhcaZaJfXiIgJKAdoSBcVB+ZlKTZWxhcYBSd2FsYYFNcER1bo1kh5dMhIRujnBqZVxja3JhdqF3ZYt1QYybdIF9nFN2j5l4YWxlelp3eGl5dGdzi42QZ4pzj35ghoBkdZ6JlU9/bWxwcYRueph5YJV2b2p7dniteGt0gmdegXJwbZl2aJyDeXNtZ5JegFSRk3pZbGJtWGhwcG5OaFdeRmhza3l1V1qDWouJcVKEXXVnY3NSfElghUagdG5dXnWDhG57XHiPeWxzgHFlX452Rm+OiJ6Ei3+AjZ+Li2hxXm9VVXddlnp0QGJvWW6MWWl0Yo11bm+Bf3STimaHdVx1Wlp3bGCSf3xlUW5/b3B/cWWHiYRjd2V2ZHxoeYF2glNYY4eQX3qTjp+NgG6KkHWWfGpza29xfqZwS3JpZX55eIWdh5N0g09ha39zWHRkkq5Zbmt9fWBfVl+BaltuW559iGZzfHmPYoFra2Zri5JhdVqJdGBaa21nYW51c29ve2twblqNTmphYnR5f3GsfnNwlnWOcmRlUW9qb0medHhRcHKNpHlxc2qRdKJjY2F+gml2em2Hd1dqW1Z8aGZ2iJJ3Yl2DdW2PYYZtkW50d4B8YXqbYXx2aJl9cluxn2iBV5WFVXxje3hfY3SPV4JfhGhsbGuMan5TiH56gG+ShGt9bo5dV3NxgIaZbWBvgGWDfJiGWnZoeltvWImOeIdfY2lyW3hjeYJfa0t9d49vdo1Ze4iAbHZvdmBcY3B3YoJxZ4KDU2dwj42CgZGIf3qPeWtbfn1yenp+eHufYWONflNwg1V3XJB/j3GgdVhue3+eflRsdFuXbHJ8VmR6a2x3cYOJa3qncWBrj3l6dXxza3NUh4lkToCOj4lhWGpxXnJqhWiMgG6Hb3J5c2GHYXVyc3qIjoZzg45xaaNVdl58a4VwboqBeZV0cmKNX1txcYhcbYx4YGZwfltuY5KDkVlreWJ+dJR0iF5raIRudV5aX4Z4hVtjZoaHWVJXZ3NhTmtwa3twg45maGqAcm1wXlxOimKGZW5xk3l4fGphem1udmpwXm9yVGmUin1umIVpcmtydnBcmVd7fHF3YWOBeV1ycn6JZIl4eWeVoJV/fI1pnJF6XmaQd5SHiXZ/aX13XptfgIF1lnVyjY1weXtZeG9yjWh2Z26la1mJdZCcdm9slGVlbnaCgXN+coh9gG9mWm+SfoRgfWdbfpNwX1h1eWOCfXR6aGZLYHaLZF5geYd1bl9hg5OScptvZqpoOoKEXWNWdJ1oa1VYfVtpfJhphZiEZl9wbGiienp/SpKDcXZgcUqVc3lLh5pSWEptXGSCeXVSYmRaUVJgf5uBoluHRHRkeX9vjXiGd5JgfnNsgnZifnVfiV99c3xbY2WIZIp8dZBkZ3RjcXxleGp6Y5R5dl1vV21RZF9jg2uFaIRbcm9sT6JVbIdyeH6vemN2WGJrcmVliHRkYVxseIRydWBzZaZVcVh8dXR0h4paa3aGr3tUaHKGjYllVWN5e0h4gIJ8n3OMdGuQmHJ9e2COhpCRbYJIfGh9i3yOq4dEi39BfX5xb3+MhGpgjpWNe3OghpRqYYhdd4x8UGl5YZddeWNiY3KScIiJX1RsZWZhd4WTfZKBgpuMgoFpbn1XZZGYvKKijomQjJWDcImBsINnqHZedVByXW9+cXFycVGChV+smXpyh4tdaFyJUmBfj318hIZ1dHNfZoCPdnuEa2x5d5Vqm3aCYVtheImFe4lugF+gfXxlcjtqZ5SIgXNdlYZ2fn1NWW+aYn+Eent3b4x3eFpQbnWBV2xpXnN6W1lcdIKMg3xmgWKJh59aiml6hFB0cHN6fV+JWl1oX4NYjWtuhXSJg2x+X3J1YIhbXXiFa3dyXYBmbk89gmeTfG5vhHRmdGtxfZBmamuIc4Fib6xWhX6KdnJjlGh7lnZoY1d5ep15X4ahiW2OdG5edGF3eIx/alh8Z2V+f3t5Y4Fgj2V7c22JbFJ5V5eMcIpud5mLjIB0gm1ggX1qbolWZYqCbHBfcVlSiXVpbnWibm1hc3h2jpd/fYJkV41ZdXqCdXNdRWmbUIV0ZVyBX4qAcJNyp22Fa4GPd3dkX4B6dmh4e3trc26fg4pldmh5a22JZoSGcXqHeWxReZ+PdYltd4Z1iIF5h5p/YXlyX4WbcnRcem97YkhnhFmNXnKRZH6fVVxncHV+b2xcdF2MjYBxZXF/hnZ1g02DXo2NiWSSjl1+eHWTYmhhYpFscniUdmiMaGJpa454WWR1dnONfmBifJKMe3J2al5XYId9ZF9ojG5ylXVcjod4e6WGW1lzp2lseGVolHaGdY+Ia4RYd5WOgqKKVZttkpKEb2WNYIVoc4p8Z3KIa2xoZot+cE2BjXFxYXmKfnV/Xmd2hJRsQJaLboxihUx1cm5TjXx+hVR5cmWDhXCGcWqEhWF7cXxydo56a4Zyh3dkcGxbd2qYcY9SgINybFGDfoJuaXxoZW8+d357g4CMZWxrloqIdGmJYY1hlEGEYXt/eGuEe5R7mlVngVqadY52elxrdJxzYkmKlWdvcHZsbWRsY25zb3l5ZlFgd2dOil1uinBrcF56iW12oH11bZlwXHp4moV6XpJ8Yl5rkod0W2WPj2xZUoBjeHRxhI9hWmJmil9rbWN3n22GXXaVX3RQhXptiZdqb2SNkHtkg2x5hX54d0aHd3Fgl1yIZ2ynlHeBX2xzZHaeW5R9bWl+WpKdboZUZ351hZViZXR1hnF/ZWd6e5OCcneBZJdyclR7cnpuc3WVgHB4c5RwcGBxhXdfYn2HhnpkoWVhZoKEa4WKjWJwfnlzc1WcbZJlfltmkF5ukXJ3amF2blxlaoFhh3J6d4SaZot1X2aNh16Ee3l5bm5zgKpiioFqi39ihHpdfnaKe2pupXhzbn59c2RnbVt3b3GJcnhpcmt/iYN6gmZ8nHhvY1pNaFOCamFibnx+nZddikJwcJNmgnBgaWdldH6DdHmGboh+jX2mbXpzjo2UgX+HhWiNcoKGX3l+V2WGlH2SmnCMcZaSh4F0cFh5VmNtc2eOeW5ihnh4gJWLeGVge1t3jXRgdHRtfVhlboaFal6nb2x7flN+YJJxc4NRbmpveXp/gLhiYHx0apZfeHGBcpSFg3FjbYt1a3ZieG1BWHFtXII7jW99e3CHVmaMX4t/cXlulXBwWnSYZ3WFgJh0blNtWm9tioJrf2lsWW1sY2txhGSNb3NsgVJ9gnFtbHiKV15ddGmThYONiYOYa2N/a4B2bX+fdoFvWm1vVYeGfXFjSX5zeWebhHFlaXtveFxtgo5xanxerIV5cZeDcXdakHNjU7CefnpfWHN+cJWLh32CpIFZcnCJlYKFZF9UV3uKkmR6cYCAWmiAaXZXYZFaiWtlUo5tbFusgH59fIyAaIlwfG2Hi2ReeH2Am5CedYVual6CiVhnYYhkaZJuSU11aGdDen9jhGmUd3pkan5fhGyDW5R2dWKXe22cfmWDZFybgUp4X3VzfodteWh7eXd0gXmGknVec4GQcm92d3d/al+Gl1RpoGN1knl6pHJuRYl3VZi+e31zaFpibJqIZmSBbGR7XHCFmHRue3CSlIqUdmxWeWuJeoJ1bneIa3tyelNEkoKVbnNsdnhloIGneneHapdtlGyWdXhrdmpkeoKCjVxvdkOIaJOCV39shWCGiIuDdH1gQGZ6VphtdWt2cHaBkml6e42Ig09nY5aFdFB/j5yClmhSgIeZiFdjkIOAemqHYISYj4NlYoVXeXZpdXGBWplZbWBsin+BZoZ+bmZrjFJrbYmXX5V5S3KKfl10dox2fISKal1kf3iCUXJ/cmdrg4Boh06DZnZvfm9ygG97fYNphYN4aIBhmn2NVHVvbnRodHmQenuUX3KAXl9sbG9scndannB1j4B2i3tzZW1Rd35tjVxcdnyBfoM+gWJaWXF1g2KAfIFZinFhiJ2HhX6HYoNkXnKVUp90dmFdi3STcWKKZGhiXolqk3eGYm9bkmORbJODeFpSdXKXiHJeeWp8kIVWjGlofnSEj46DlWxia21khZpjeV+Lc41igHyEiHSTaVyXZGFfeJh7dGdlXY5mX6pufG1Ma3KDWXJZb2t0ZoNsdHlrf3JyinOIcISgfpVdiFGBfThjem+PaGVwOIZoXWN4f3OCkWxjillqb1GNlG2Ic4CamJBtiJaFjHJoYW19k2Z/fmdrdaiGjXNvjmpZS31ujWOOdVRXWXipaFJugnlWe4JebYyDeGd+VYxuX3ZafXKTmI6CaYyBfWl3bHptcGl0YHRujldfXnNkiWVvc1h6NHNeenFMmFdWXmtwb2xBbHSEY294V3OFi25lY3Zobmhwj3N/kH1qhpyJgnR7fHyCgGt8g31ua2qilaxzWoFheGZ3d25/gXFuWEKGjmpzbGl6Z2FuYW94e2GiZWlonGWSandgWYx1bnt3e297cHx9rLCQUaZrYoxQkWJveW9QYnmGbnd+dHNvf1uEeHqBg1drn3mBgX1zWIBsV3hvd4WHm2Brl3aBdpJ0aY90dU9HpnSKhnaMT4B9em5jZ3KBZJuIYnVecW9ohYyVdXR5eZGBpIl0TFh/cF91g5F7i2dni46wd3FijGlnaGZigohwcYOJY2xzmGdhf4F7b3x7fXZwfXCCYHlqcnxylmRqWYWIhIBzaGlngYxmglV0VXdmhoF3ZYV6b2xtgHiIa2NkX4t4dnyKj2hjmX5tbmxUepxqa3GMZYaLgZpjfF9+c3lko3yQj3KEaoB7c3luiH+SXIBvgYOVapCHcIyJhHtnXKRMSHxuXW1zXHxoaWRAaWuMbnl9To2naX94cIqhj4aUfWNwXFBtc3Vqf2mGhICOfZyLZop2dm+AaH5Ue4NoaXdedWBThX9zqqdxVnJdl2RrhVd4a2Vwdm58qG9gX3peiW2fg36DU36CY2B3iG6dZIl6fZ53e2RPZI5qfHSQfWSNemuAn1CZdHOAXl1gjpBtgV1jjY6Uk3GLjIF+h3iPhl5zao57e06ajXqFeXd6XXZuZliJcmt4gEt1cpxrh12Ad2yHiGZ8aV9xim9gfVZTfVd2iIVuaHpueYaFbI+JYpdjYXxdbYRVjmNfdXZ+aXWEbndsYmt2bH1we310cmiHVpGQWmdzWXuKc4h6ZXp6iI1bZnuHcHJ3fIyXcHqGf5twcXBahXtVl3VSa2JqbnGEqImIW2yVg3tzgW5Ye6VkfmiIYHV2dGZ5n5NsdniCfW13aGdUiGRzhp92aoFqZHWPk2laZn+SjneWYmp1ZVNRfoZwdnl0iqJjcnZ7WmaEhZF0d21rhpVrjmBjc2VdjWCEjHd2m1ZoX4VgjXFQa2h0ZmGEWo5kVF92VZx1iXqTZXJ8XXVhdpFrfHtfcYNwd3NpgF9hhpF0aneUZnpxYmBxj1dAdW+OgVJjk4qHYVVyeWOWYHd8aXFwUYWTVlyEcmuDYnFZgWpkXH6AeXNkh4CAoGhyfHqJb2pfZIFzXYdvbHpuYFpnaW94fXheiWJwhHtuioCTb3t8ckhZdYlfT45mUnN1nI1SaZZzcHF3hW19rqVxemx8gltfdWBac3dmjYyHj3t0d3xrfHVyf311doFjYqR4aX1uXZJ9cWyLh4p8bViBlph9oHuOVlWCgGWBem90gnt4bnidcmpYbH92flNyYYJSnmlmbF+HhYZDnWuHel5bY3Buk3BeYnhbkV+Bb2V4eFxUeXFrkHl5g3dqYpeEi5SjYIt1gGmfdIF+iGd9c36NhUZSUXF6W317e32AQXiLgXyEfmdqaX58ZJBadW6GaHhZaVVxiGlwoG19bG+AkopzV0yPfYmJVYpeXmlzeEqJg41len2jgXqUgFpwcYSQY4VkelhrWHZjjUt9m214m3JqYXFNeVGIX4djeVJyfmhsnW+Ng5B/VoJbcWx7b4OKbmtnZJCVhmyEVXCEjaNtinZQe12DeHmSdIdpjHGJdIlkZox5c22Tg4Rnf16TdndZgom+Xn+GVXJvYXyEe3lzbWFTVZqFjHFke2pnmlyEdYKCc2qEnW2LXYaJdGVzfYSKfmxpXmWUa2ZqeH5+f5VYZWlkboZ+d4B0cleFcXWXo3iFi4R+bH6Kf3W3iIOem5xziGJ3Ym2TcWt2jI2Jc4hkg25xiVh7jl5heH5mhGpkuWN0bpN6n2ZngFZmbYZ7a4RVboN9c26Ae5BjY3CYhYh2jW+WVrJ3gWyTVVlgfI1hW1Wkfmxfcm+FcnWDoFVVp2tpb4ZqpFhyh4KUlVtmWm9seItzh3Ryc2qWgXWHdqN/gGtnd4pxapd8bYxiXoKIf31kcm5wj3KJUWV9cntbgHOBgHJufV6Cg5N+lHV+gHpLdmpfWX6VjV9qk5x+i3Z9YmNlf4ZMgmpmYWyGa3lzcmZieItOmHd8iIRtbGZ2d3t3YI1zWHhyaXWBfoSDdH1ddo1nYnB6Zm1jh22Of0+CiKGXcV95ToF+ammDPHR6h4N1gHODYndOfpGFYpSXTmVUZ21cbIJ/podZcYyfYXJ1U4NyemFXgFZ9oltZc3pzaHV4eoSFdniDhXSqfHV6im9hi4KMan92l5tqf12keopSjZl8bGN/gmpuknF/cISPbV9uVHVxWENxnoOPlGRqb09EZlN3clxga62Gbm1pWm1sdopzZXhzeHGAaIiAb01iepBxcml0hX5PiV2LYGSWeW5qWmBlVG9/g4ZzfXh9Z5ZuenubbImChnlFWXKLWU56d4FnhFKAcoeLi39kfGNkXpmbWXBZgZFflIl/b52Fe2mfcXh/godja46jiU6SfW93hXJVfn1vkYyHYoJ9eYJ1al9xeoyPb3Z5WmlgY21whnqWhUtnbHlVeWxmbH9ljWahlnRxjHl4fp1fg3CdZWKAlJBthH1lendtfpFQcVJmfpJ+doN1eVFpaYZgY4+AaXJ8a2d7fIZYZ3iUcoiAYH1oYVeZY0hgY5t7dF5ibYd6eWCFjFdPiH5rbn+fh3iVWnWKhIlWn2hqfXNxYY6Jm3F9jHOOlZRtm2RleINcbYpggnp+m29BjYNPmW55m4hvdWmTRYZqmXx8dWdgZISLe1pnd4OGWH1ZhZJogphzYH2FZ2VamniBgXFWg2J2i3JxZIeFfYNSdXp1eHGCj4BVcaKEhWJsjIWDmnt/m1hwTGpocY5qg4SDlYWHgGdldICBSYZTXHBlVG5rg1h/gYFwjHJWg6hWgWqBg4CgTm95f4qBaV5rfGmLdH6SY4pkcHOLdmNUeV10cHVmiFxMYoNyXJSAdISTZFiAboF1YHF/j3CGYUyLo3iEl3ZhZJOBnpRreWVtkI5na4KOZHB9VIqYg3VpbXphdo1anmpdaGxkXYR5Z46Jg3xveIF5jWhddYp2Vndod3luhHhmgmdpjll2eoVqdmprV2eed4B0jXRkZ5aGrJ+QZk18gW53a5JibXJ7UpZMm42ZeV9hgolzZ2KGcHuQgFJcf5tWe5VoiJdpe3GRmHxqY5dZiH+YcoN2joV2ml14foVwaFSGgm+HgFd8eZh1a21wdGWCdHaAbmNranVsfXd/aGqbZVJik2V1THeLTm50Y3ZvhHdxcWqGSnNqb2ZgkWFTiYJyToRylWd1en1lb4BmQppmW2pld3pSg2xinYKUfY2Edm2AZXpwUHqcR3h5hYNjgG+Mco+SdIhfhWRtlnl+iGhvdXFpbWyHbIBqVV1vdoKIUXKTQl5naE+bh4N4c3lccHCBaIiUYIV9dXSMb4BkgWdudnt0TFlfg4R3i4J1j1+KV4RxfpB+dH9zhEt2aV5vfXxzXWVgiXuLlGhVXoV6V7J1Y2qEcIl7T2uSQ314nW2DaYBufGdzX357gl1rZYJYZqF4WndobG57dU6OioiDnHp7fpp0WXFlgINzhqVifZhYeHyNaWB6cpuDcXuYdqRskoBSfYBnW3OKd2llc2N1dnmLfHV4UZGPiVOCg2BjXXBqg3BsgliPaXxva3ZtZnhlkE6MbneFZ4V3e09pYYBza1k6gV9gc3JxjWJzkGyTfHBbb1B8bXdkjXyLXmqVY2Jdj4tmcWhvmH11aV1+bYtkiDVnfmVkbIduaHGCZYOAb2hrXJZ7ipFVbHOWdoJzWWOPcpB+l4l6hm5oW2V/hpBZZGd4f4dugneNbG9sb29XVHNhTY5zhWxPWoxseJdqq3aOcYFshGyHc1h/jHN1TV1qgXp1i3N7f2GSjFJ6dluXgVB0ZF6WmpeIhFd0YnOKkJNxgnhyhF2fiJpnknhzZ4Fjh6GBf4ZVgmNMcYBwcG11h2WIgWdYfIN1Z2xucHeNX22Qc2dyi4JohplxZo5IW3RycH5nX29tZ4RfZ16NdmVidneXcIKHk3pvc3eEbJGHhV1qZ29ucmRKeHJUhopppJN2gnlmdn1RbIpelFleiHCWc35Vgmx4aHplT2ePcndqS3KJaYJwVoVdeod1XWlqXFeAhIhiaHCBhE1wY26QgnpVjXxfc3xxg5xzg295a6+Vo2VseVRjh2WDhlxOaW6bXn5PbqVRe1WIbGiUa0eTfndxc2Jwb29AwItxmYJ4cYd7fJFsgIFsZY5eZmZvamKDbmKIZE5xfJZ/iXR5iZlucXJyf3dYY31ylXGGemhvfV1/kXJwgV1QqmJ/eGl3mFeDWHKGYWiFV2uCfnSJgqRbam5rfIhUbZyGk35+X5VqlXdeiHdrZYJ5dYJugHGNaGuAdnVueICLfV+GhHB1bH18X2NxTGBgnohsloB+b0qKcJFmkmKApGRmaYVuhHRmeIx8Wmp0amlgXnFvfYRfV3SQa4FxWIVvXoB/gm59YZNmkn9ydlx/U5xpY3qHd39dqWdcQH9pfnVwdoRYcJllnmdyh2xzaGJviXmHe5ldlHxVc35diHNzdY9ZfnFnaGtpoFh7TVpmn2lsc02ki3x9kI1jdniOZ25pkHVea3WZYmODRoWyb1R4f2ZVel9ukoZrdWhth2KCeG5XbnhtYYhyeVmLV5GEbH9wi1FYY3F/bYV9V3xpemV2bJJton56dUyVaJZxg5ZZcnhsZX53antfYX2CjWiEVXuIe3V8aHBTh35pcXN8c5pYc3KqZIZ9UHaJb22AeqBkYYVbkVKMnWd1fIF8c4Rhk1l2XHtwhGx0cl1gi3WHOGx9lXGDclJ1cnRfj2CRXICTgX1jd111elyUdYufgn90fINuZHxwYWVkfWt5ZH6LUlOGXFdiYmZtbVlaenpshGZ3cY55nVN7eoRigHxjW2imdn9Pi3FkZYSfhHaPq4GEgm5eiJdrjWd4Sn2RgWxtdYGKXXVVin17VmeCbIFahXeDeH9th3NlZoZwg4Z8gJRmY11yhmaic4hYbXhebHR2YpFZdJtef0uGeWWJgJlpiIaEbIt+qnVNamtZbW9YfoF+gm9mcWuKf2xSbYtfl5Bpen1deZaBcnJtVZiRiVmMd4qEcIF+aZNvTmNSVZRgaGuFbG1aYlBma2tub5qHeX5sUmtxYGhmY6KVbmOTYmhVb22WcIV5WluGi41jj0mDbXh/pWduh3xzeJx3jnN7ikx1gm6HcnmBV412abGWlFePY56PjGJ5i3l4Zpp1W2+Ia3F0jotzeXd3cWl+dU5vWIlwcX9ndImNYW2HcHZffWmDc1RRU3leqntajniCXFVlYKuKcVlsfEpvkVuPgGt3ZoFLZlp+bZBlhI1rX41tfYJbg5+OeHRxXpF+YoFxeWJ4d2xlgGBTX291gF5qd3WSg2SyhHN6pJdUkl1wf5iEjGCBhluRmJhcaVZ/eYyNd4BSlKJ9k1d4cYx0blxzgmh8jltkYnFle3KAcpBpiYp1jY+Pin5bhnRndWqQd1B2eYNylVtvkW6FeJJmgFxpg5BrdFyIaJJggHSCX3dieWJ0bEZxTX9heImIlZJ6X4mgaWNnhnWTanJfamxXYZl6fn5rUICAe4Ntj2lkgYtpjJdrZ2CHYnZsd1luZnN3iHeBl3lyZIlwcEtlaHl1d4yTYKNzdFV2gIiIhZpccnlyVqaIh3ljhGRuamN1kG9XfntddHadhIaFe3RPb3FucmlyjYNwbJtmZ3B0XGdejWh0fHtyflqLbGd/blqMbnltdYiYe3FkdGxPgndsX314bHKJW4BgWFSSg2pvc4tsUWpkdIB/d4V1W3STVnp3c5FghGZme4Jun3F3hWqCdGR1XYKOS5iPeX9qcmVsb4lsfF5+g3dkXGZ/eIh8clmGYG18emZxiHWkgHGzdn93dIBnlZqJkXNtal2KjnSDfXRxbXdzj1huZ2lmcXR8jWpzf4d+f5h7j4iQd49senxojIRnd2t0dJV7ZFGSdWpzbYRjZ1p6hXdzdXhvdHF4a1Bbdnx/kYFvfKF/TrF1QF9egG5eY3phb1SMZ2pKb2+Kg2RqcY5kc4Z/UGGaaadYdYd2gZiNhFmBjXZoi31xbYxkj4RFbGV5P2p1qWmoc3talGGEfYJOlXFxh35adm9kcYtudWpSf3uKYkqNaWuWd3xnlYBlgXBsWYZefmRcWGlrhmiRhY9VdY9xXZNtbWpvi5RwjYqBiWWQgn1lfnR5amt7UmZWd3GGgnFgS19/eZF6jG9qdYVkqGWKeHpolVthZJOHf1lJhXk8ml+bf8mEdm6KmoBydUGHjWeCjFNUjolXYYmJhnd0ZW56cXp2c2Z9b16EpndgYZqZf3BySHOHboxzb3Z1gK9zSmOJhWOCcWxXkGxzcFBgeYpycGRbbYN4dGVgbneSZ4d0d19njGt2g2Vpa3J0eWpqeIeNbIRym5B/cXuegn6IeXyenHVhgIF0fmFucmqEc3J9YHZpaG6RaJlvjmxjZXeHZ29dd25tiHVvdmZ3amedWViUh3yDdm1QZ3hkdoaEg3dXooN8koOlgYOAZVh5Y217lG1OdXhuhHx9W2dvWIFvc3VHdJp6f4tuW3+FVm1xhYdxfINijGiGgXtmdm2Ij3WPbGl+kGJqc2yCYXd1bWd5Z3NycHFtnHFvZIGQeG+AdVZzem2BZXRUlmV5X35pgZSFkXVWhopyc2FacIBqhJuBnH96W2+LjVB4iINoWotyRnJ8gX+EZntzhX1neYN+XoFkcnBZTmtgZ3pnbXR5b2qBX4N8XHxjdnGthFeHU3B4fFhma4KHYnZwVnJ5em50aF18Y314fW2BcHFqg2ZsYX9yfnpsbm6Hg5GLfYOAgW2Bim1dhHqLd2ZRa2SChYOFlJx5aWJ0gXpQhlpYfICEh4BJp3F1WUx2flZQbZiOg1iLh3pxhGF+a5WXcIqUamyCk2iEbmhXdl+FhmdzfHF6fGdgb5OCcoCRfVesa2JZm3t2a4RjYmR/bHd2ZHZ4c3p/iHKDdoF9enRwVmdzbG+IYYRxfaeEYXVRhXyAl39ebHeHe3Nrg3iYUmhuZY9mjmmJYmGSdUt/dop5bWRlg5eEaWmLZF9yfIxzd26DiYqheHVpcKhmhoFceld7a3ytiFxmbYN3empyZn5loWB8a5Nsg5ecSotMcnZchGJml5WLhWluYGGFkZl7g2h9fVV+ZJSOYmRvf2V0jn5/Z2ubiHRohj5mgGyeXG18W5Bxf2x7d5J9b1aCYX+GfHpTam5XejhUcZegZ3F9ZXt5a3dtUmqaZ4SMeZR1f0x0UE+QboOPfXtjSGZ9i3R0emaVe2aPbGyIXWlZZXV1YpCQVpBrjk2DcoKQX05/fmxyf3pvboyAjGJ7enSEXIV7cniBTHqMc3GPe4C9foSIZUdwd3tzemxxY6WRh2OvinRxcJh8e4leaHl/ho9eeW1vkZCCYXV2jY6GVGl9h4lzkoZjd3CKZ4uDjmtmZGKFamNpU1xoiWOMX3xxjJJhf1Jef41pbl+FcWx9aGFtjXOGdG6khYmCeHh+jX5kYm1Vq2x0c16DhmuChXJudXx0ZpprhI5Ec42WYmtjf4aAiHxfd4V4oGtaXHCWcnx5f4hUaoGadoJ8ZniCjHZocXGFdIinY1RudFlpX3RkWXNMV5FhX2yqXpRrloRucWp8gX9vdoNZTGOJiWqacIF3bV2PkXd0l3hzb4x5i1N+i12JSnmSdXpkd49/fW1gaHB5dmxzf2pyb09na3aHnTxLZoihjFp/gmNcdXyIgGuCiZR+im94bHZvgIdEmYV7jXx8aF19d7pqgIFde3VcfWNydVKAaHl5gFBxfGBQm255hlp4kZFziWNye3GDY7Vnh6BweXdkc22koUyRfWl2a4SRkW1reXSfinFxRFZ9i4Npg4RrTnaLX2GHhnaQfnSGcG2FX2B7Z3J/UldXdZVtdWNnfoV7gIeTjluBfGKQf25ofHFofmRSdXyAcnlgYU2WY452V2R0hmKQQXlic4WBckxqYnxlW25qmXdxZl5/a4NqZYCDlVtuYGJhbXRiaYFhc2p9e6BnXHN6WItpZoZZdE9+epORd5KJXXV+ZI9/XoF3eFqJnXmFZ21rcKWRj2hrVGFzgaJ7iXt0YGpbi39HfnxdeWp7g5uKYWOJcFlyl4BvZWtufU1cdWNiZoqFZGmSaoWHbGZznWZvhWCHhIJ2U2F5eGKdfmKHn2ddRoVid35abT1Yl5iLhHWUeol+fIiQXWlnfXJtdZt9X5BmdZt0e3J4VXBte3VmdJZEiHJiYZKFXo5tcIGDgop1W4twa2JlcIxjhnFtjYyDV1JDbn5rn41TVGuJoLBsV3Z+ZmleiJx1cWFzkY5ohHKCl3yVeXNgmo9mV2RPk3ByZ5BxbnttdV5tkJRYiIhXfYliYIiBhpdkc4NSYlh9eZ5Il5Bximhvslp7hZCDVmNOZHBVfGhwe4VkW2SKk4R2ilx4bo9scYKHh254eHJnhYRykG+GhXVtd3xvg4JwiWRuhmVwfaN6em2PbmZ3am6EgHlweXFiXF1zd3eGbG6BYWJrnYaAeX6KY1aAaIGbalx1amBGg3Z0kXpsg2dqamN0am5fj4Zkj2JfcIZsT3hoYGN6WHt5YnNTg5mMfF5+g5h0bHWYbnlvV4tigmVbmYhybYNsdnxwe2J9YW5Uh193eXlrlVx3YmJQdZ1+jJBdgnxNkoOFYYBSf49xe4V8Y2Z3dI9hdoxxb2hYZW9xZ2xylGh6dXZsZIh7gHV7bH11jZyQfYZ5mYKOg6VuenOIfXRncHiLe1yFgYNnZXZ1jGZKW3phk5KEdIF3eWWNQ4OBaomKdV57mpOGgV48e4p/bXx3c3Vif2t6Y3VsZV5ihYB4X1KDe3VTb36FgqZxf4VoenR/cl58g3xVkIVZaIRlZm17e2V6X519Zn9Nc12Zc3trZ0J3Z3eKfmWKg2yOcpOhbWxOfnt9oJiLco9rZ1+NYYF3XIF/YninXIqMcI90a39qbY2MgIWAen11onyXhnR9elV9eGFSiXxvk1Jrf153k3eAf2JkbHxvXXaClHV4d3WOdYdekoaMb2mBflZxfEmHmGl6d22Cd3V8bmNxdIF2clpdbXuDeVh8cVCEh4Bmmo9xgE2FXXR6eHFgdmdpdYl1bH5fcWp3Y2tqbnppn4VhZHNqZF5qnF+BUXxxbXp3e2x7emlge39khIVmcldnUYJjdIiMdF11baCLd4JxjWpXinuEdWpsgoqPaGh1anJ9dXR8f46Tdn1ml3Rtk4JvVml3Z4hedHRoenyTbD9tbntxVGKKVGJ8j1lkfWuIX5xloWxNiHGMbZKIcmOEkXhmdmNzYX9mipeOfYKDZ2NxZGSLYI9vmXxoc199fZVMdFVwYIGoZJSEdYSTd3ibho6cWV1panVuYGFxZn1ohHKHfXZLhXhhcY2fc2iBhU5ukHhwaXBrkXx7aqeOVmF9eXx9WHNlhl5njZNIdn5xnKRke4tvVU5/fnp+doeKYlddi2OBf2uEiWtffGRonpB/b1Z2b5lxcWSKe3tVa1R9jHWBcot5jnuXfYeHh4F/Z2p3hE9+ZHloaGJjamZ8fIZmYnZ1f3R3bIOScntsf1mSgI2BiYBXdH+WhIdcgWqQh3pnknRkiEJnen9ne3ukfHNodV17ZGhvb3FjenZrdaaxdZJsZ4ZuhYRoZlFoYoZqgIVbg4hweX5rZ0VwhIVkiG2QbnJpe1R0bIZoYX+Gj21ObGmZfWqLXXNSiox6Y3JzVGCaeXd9qFCFmWp1cVSCUV9+Z3dcXj+TeYppc3SFkGx0g3yKYFl4aG1odpFkgH13dX9uaH2IY4x2a453YHOEZpiLa31te7R9eHRhiW6EeFd3fX2UXGtpd0Zlcmt/hKRqg3huomZ5nIhWY6G6eXNZfXOBkG12h3OSgohni0V5ZH91aGB7b3GKXU1xc4t1anyAioxgbJZthGyPeJybjXWfjmZqfotreF9WibJzfYBfbXJjalZ2fFmIYYF5bGqqdltycpN+U35McoaYcVBrhpFhi415S3lxQ4dccmZ7h35dZl19b4h4ZIJSoWtvh3xbaHVvlaR3UZN5XW1rhF90doeFlWRpgHR5g4GSa3d6V2u2ZYdvn2yeV3GOe5J0cWacRYKEclp2alVxYopsgHq1gGZ8ZHtfhXFdfH5tX2hSfXOYbW15j2p3aod2hl6IgpNoh3JyaXhebohiWoNjMGOCcmNwgFRwanxpeGV+eGOGcIVtl45oZm91YFN5Y1ajeG9ngXB8e251j1iGZX9fYXdskG+BYIeIXZpzgHldWHBmc3V3YWxjdG+IdmV1ZGtncY2Jo5NlZHRzc2tja2Z1aWBzYYpmaWODmYdIcEuGbXJ0jXhzg2eFi2h5apRNe4qCXWdYnIWhg5KOa3WVkoFuinJ1RbSAeHCBg2BNZHKPXl1yTHtteG18eoh1YoiOipFcf35qk26NlGV7e26FcH2ChnxbgWp0h45bdYliY5WAg153eIVvTm1tbm2Qb2JtblpxeWVkYndvZJFzl3qLamqFVW11jHx4Y2t0WoZug45ym2VubGqDiHlakXKQnVhqjmd4flx9Z3VWfE5pZYV+e1yOa0J6lH5UfWqTYpBkcI10bGRidYF7jq19ZYp5b2ZyWYZ5bXhOcotwSFN2Z6Bwh5hiZl2tfmaAhml9dGJla3xtXIN7TXFggH2Wc4FuXY9gjFmGl3poWHqKUoyChnZZc3t2fHN5k3mFfHJfjHx+UXl+YWtrbWSFlY54fqNrdEh6aG93fnCQiFtejmSCZ6hvcmR5amRheGJoXGxvnHFre3loinFtbolsiYl1bX54XFGAYoBReF2BbU1/hW1aiXuBbGmBbGR6f5FEmGt1g2tbe1FtoGdcjoF9fWppj2Jihohpq4R5j2lViVKCgoh6dWhhg4tDf39ciY6PkHpoYIlff25jbZZvfYJtin9oen2khIdRYoCGZpdQh6SMboxrg19wbX9yemN2a5x1fIV7gXRyZHhsfHdjc31yYF1TdluAgHJhdIpzToBnhKOVeWFpgJttX4hsdXtnWnpafIuFUk98hGFof56JaW59NGdvnVxlbFpZk25xcqBmhIuAZG56c4Fdf2prf4OShmJ3fWdtfXtgfHpfYFRyh3J3TGhPeHGMdFhxhUOcZHqEj2hmeIhvT1FzeaRqc3l4hGJ4gXOadp1boWVfa0p5bINweXRydntYf25bY3pdcXWLcm5jcHhyfml3jYqCc1Z+go5winpefHprVWV2dXJsfGyCg2JgcX2jcHhvR2+GeWV3ipVhf2CLiFePb26CcXZwZZdqlot+dJKNsYl8jW1tcWF+a5RvsEpaT3xwbGtsdZF1a4d+X5ZXZ5VdZGVjh3BybYOQbZB7hWSEdFidgH6hiV1fhYl5enCObXhyZUVvcamAenGBhWpNf11icGxicn2OeINwU1t/Z2FKbXlaYk1Uomd3cGBwb29lcXmJfUttZmhnf4VjdmxRg3tfhFGBY5Nla413XGSMbk10XpSCZ2yPi1N2ZWttcJ5ZYGGCVIV8X2Z1Y2eWal10ZGWKYHhhcnxzYHdhd3CAXmWRiF5+km96koSxbnaDgXlxm5hZiV95fnxmX4pxhXpidGF2aGZhm3lXeopnfoV4YJSIfYF2WbFcpKBsc05nbY5whmVWdm1tgnJvWV56cl90gHhrUktkhXSmdWB7X5WWcINZcnhjh3uWi4Z+aGdfd1ltcWuIhoNokWqTfHB2aW14jIOthlNik5RneYZaZaSHcWWUbXSBVnhSkTd3fm5vfWeOfHFreIVecWpQZ2KGfGGEYIhzUY9we2hPemlmfIppa4BVbG5igHRraolVY5ZqkntoYVeNll1xWG1rf1iTcZtNT3Vnb3eKa15mXm53V3GMZ490e16DW5p7e454eW5xkV2DdXJ6S453anNnZWtsYoqBiIp4cZJxbYiGgGaDk1tiXnuMVm9re4NZenyOhHpZUH57ZoF1aHxwX2dzdm2Fh5lcYIptinSDZ4RdZ3trWHJtc3B1Y3xta3BiZWqSfo9ugG5vWHc+fn9filhlZ2dncoB/d29teXg/ZXyJjHVlkHp1dqxibWppdJBtSqB5eHJ3aHBwe2F6g393m29+g4xMbUhugW1xYVdib2+ObJlqWF5sjYd0l5x6XoKWXm5rb2RzimeAkJWShHttd1GHdmWAbYSHhWh8dWmGeXppfVlUdo94dW+CaWxxeoqCiYeQkIVnd5hjZX57ZG2DfHV4aGBXhVlfdm1hfWtlYYKEYXZjj2OUfV5ecGCNS2R2cmSDbohlSnx0mn5qqJFxeqlyhXxudGN1c1tkf42McWJth4OAcGY4gXNqdHh2jHhkaH9wdJZ5Umedo3p1nHByVX+XipNqcXKYsIR8Zmp3lVBsf45edJOFhIJqcpdiapdjXYNikHCFhHGDkVlsfpN0gntxU4pfhoaLUWGYdHd+cI6Ifm5Xa3lpg2tKbHGMXFl+YW57a4eZbaFsiW13ilxxf3ByU0VXloZpdoJbRWVUgIxzdHSQY14/XWh+aIJ8cXyAalqTjotYh5KLiHWTfYtweHplfWp2Xo9yfmiLWn16X6V7cXqWYH9teadyknF4hGdmaGJsb2xjcGComJFWWnVadWpdj3xgfH6Fk2p9h2p8fGduZ2x0aol0ZoFRTpKQanCzf3h8sqV1io1YkXh2doNkaHCFgWFkeVuAlqNtaZFrYW9kZ3xqgnB6dXp4Z29pf5F0f1qDiGWAgXmBcXpugXWBbYRehnhfX5Z6enBrZYKgioeVbWt+f29vcXpciFpmdG5lfYhndIZxhmhucGl6e3GEbZhzaXBiYlh/a3ZgYmWIdGZucIZ4lXhYpYx3iodth4a+eHNicHCgk2Noem9oeFRxkIqhaISQbG9kmoB+a1FpalxbbXtmd1qJc0RVZpxMZ3x9eX16YmKih3dzm52BcXx6ZGltcWpyeIBmlziMjZWSvFF/eo1/bHFxdHhaSm1gg25Yfl9mWIGHhI+Ij4GOeHt2g12gV4SLY3mgb2NoeVt8a3Bje3ViWX5oZo5fXHqIb39lfHt5am57eZFvf399a36RU2Z3Xm9rcWlmgph/UWV6YX96eYCBWWZ4fItvi4l2cnFvc51hZG+Nf6qLaohhTXpqe3GMa2FvYF5qc2F3cY5ZiWhlcX9ddG1ocYOHWWl4bIOHjn50dUhianFzaaFekXdvrlpndHZ+doKYbHt+g1t3dGlYXoFxeWRlQpNsbZJWbXpOWH1jkVxmhnpqU3xnWWlpYFh+j4VjgoVvcXd/f3d3gIRrcXNnh3eYbWNrb3lyWpZyeHyEalh9b52PhYJ6cG+TgltRh1FLg1+Ll1aQjWp0ajpwVVh0apSNf36rfmdeckmIgkybpJZ3epF4nH6AbIBwbWdfin6Oi5JugHhcfZKQdmGTZnZ0gJNwZ2xfkGuZfHN3S4VlZXl3iomHdWhxk4WHh2J6kXF7Zm5ldHh3nHZ5r0qEkW1piUuTaXx+cnBpZXhNkHaPmYBxiX6Dik+Oe4SVnpiHbYuWWomChG5pbVB9jmN8a3dHboKAdpFvg05ubV1XblOOWn2JioViaHGVXWWHkm6Ik4FdhI2Fc0uMX25rS4c=');
  const total=25000000,perShard=100,shardSize=50000,stride=500;
  return (ordinal,worldMs)=>{
    integer(ordinal,1,total,'ordinal');
    integer(worldMs,epochMs,LAST,'worldMs');
    const rank=ordinal-1, sh=Math.floor(rank/shardSize), block=Math.floor(rank/stride);
    let i=starts[sh],remaining=rank%stride;
    for(let j=sh*perShard;j<block;j++)i+=640+packed.charCodeAt(j);
    const span=640+packed.charCodeAt(block);
    if(!(span>=674&&span<=845)||i+span>(starts[sh+1]??size))throw Error('catalog checkpoint');
    for(const stop=i+span;i<stop;i++){
      const level=draw(mix(i^key),6);
      if(level<.04||level>=.70||remaining-->0)continue;
      const profile=at(i,worldMs);
      return {total,ordinal,uid:profile.cid,profile,shard:{number:sh+1,count:starts.length,first:sh*shardSize+1,last:(sh+1)*shardSize},worldMs,schema:SCHEMA};
    }
    throw Error('catalog invariant');
  };
})();
async function politicalNpcCatalog(ordinal,worldMs=1797120000000){
  return readC38PoliticalIndex(ordinal,worldMs);
}

return politicalNpcCatalog;
}
  const encode=s=>new TextEncoder().encode(s);
  const raw=(s,len)=>{
    if(typeof s!=='string'||s.length!==len*2||!/^[a-f0-9]+$/.test(s))throw Error('bad pin');
    return Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
  };
  const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',x)),b=>b.toString(16).padStart(2,'0')).join('');
  const held=Object.freeze({ready:false,total:null,scope:'catalog-only',officialVoting:false});
  let verified=null,lookup=null;
  function assert(ok){if(!ok)throw Error('catalog unavailable')}
  async function check(){
    const pub=raw(publicPoint,65);
    const body=encode(encoded);
    assert(pub[0]===4&&await digest(pub)===pin.key&&await digest(body)===pin.manifest);
    const key=await crypto.subtle.importKey('raw',pub,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    assert(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,raw(signature,64),body));
    const d=JSON.parse(encoded);
    assert(d.format==='xile-npc-catalog/1'&&d.key===pin.key&&d.scope==='catalog-only'&&d.revision===pin.revision&&d.revision>=1);
    assert(d.schema==='c38-census-1'&&d.seed==='xile-v1'&&d.epochMs===1767225600000&&d.sources===37881356&&d.total===25000000);
    assert(d.shardSize===50000&&d.shardCount===500&&d.checkpointStride===500&&d.scanMax===845);
    assert(d.metadataSha256==='c4213045ccb9f77eb02ebf620271abc2b5ab79edcc2dfbfe5ed9a568bfa9ebc5');
    assert(d.identityRoot==='4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274');
    assert(await digest(encode(Function.prototype.toString.call(sourceFactory)))===d.factorySha256);
    const entry=sourceFactory();
    for(const [n,uid] of [[1,'PN000000003'],[12500000,'PN018941667'],[25000000,'PN037881356']]){
      const row=await entry(n,d.epochMs);
      assert(row?.uid===uid&&row?.profile?.cid===uid&&row?.ordinal===n&&row?.total===d.total&&row?.worldMs===d.epochMs);
    }
    lookup=entry;
    return Object.freeze({ready:true,total:d.total,schema:d.schema,revision:d.revision,digest:pin.manifest,scope:'catalog-only',officialVoting:false});
  }
  async function status(){
    if(verified)return verified;
    // Do not share an in-flight promise across different Worker request contexts.
    let result;
    try{result=await check()}catch{return held}
    verified=result;return result;
  }
  async function read(ordinal,worldMs){
    assert(Number.isSafeInteger(ordinal)&&ordinal>=1&&ordinal<=25000000);
    assert(worldMs===undefined||(Number.isSafeInteger(worldMs)&&worldMs>=1767225600000&&worldMs<=253402271999999));
    assert((await status()).ready);
    const r=await lookup(ordinal,worldMs);
    assert(r?.ordinal===ordinal&&r?.total===25000000&&r?.uid===r?.profile?.cid&&/^PN[0-9]{9}$/.test(r.uid));
    return r;
  }
  return [read,status];
})();
// Public read-only catalog. Does not receive any database bindings, cookies, or vote context.
async function xilePublicPoliticalCatalog(request) {
  const u = new URL(request.url);
  if (u.pathname !== '/api/world/political-npc') return null;
  const method = request.method;
  function respond(payload,status=200) {
    return new Response(method === 'HEAD' ? null : JSON.stringify(payload), {status,headers:{
      'content-type':'application/json; charset=utf-8',
      'cache-control':status===200?'public, max-age=3600, s-maxage=3600':'no-store',
      'x-content-type-options':'nosniff',
      ...(status===405?{allow:'GET, HEAD'}:{})
    }});
  }
  if (method!=='GET' && method!=='HEAD') return respond({ok:false,error:'名册只提供查看。'},405);
  if (u.search.length>30 || [...u.searchParams.keys()].some(k=>k!=='ordinal') || u.searchParams.getAll('ordinal').length>1)
    return respond({ok:false,error:'请输入单个名册顺序号。'},400);
  const raw=u.searchParams.get('ordinal')??'1';
  if(!/^[1-9][0-9]{0,7}$/.test(raw)||Number(raw)>25000000)
    return respond({ok:false,error:'顺序号须为 1 至 25,000,000 之间的整数。'},400);
  try {
    const item=await politicalNpcCatalog(Number(raw));
    const {cid,age,birthMs,district,station,education,occupation,role}=item.profile;
    return respond({ok:true,total:item.total,ordinal:item.ordinal,uid:item.uid,
      profile:{cid,age,birthMs,district,station,education,occupation,role},
      shard:item.shard,worldMs:item.worldMs,schema:item.schema});
  } catch {
    return respond({ok:false,error:'名册暂时不可用。'},503);
  }
}
var pages_template_worker_default = {
  async fetch(originalRequest, env, workerContext) {
    const politicalCatalogResponse = await xilePublicPoliticalCatalog(originalRequest);
    if (politicalCatalogResponse) return politicalCatalogResponse;
    const privateLabResponse=await xileLabGate(originalRequest,env);
    if(privateLabResponse)return privateLabResponse;
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: /* @__PURE__ */ __name(() => {
            isFailOpen = true;
          }, "passThroughOnException")
        };
        const response = await handler(context);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error) {
      if (isFailOpen) {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
export {
  pages_template_worker_default as default
};
