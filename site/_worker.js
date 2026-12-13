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
 'civic.html','civic.css','civic.js',
 'work.html','work.css','work.js',
 'occupations.html','occupations.css','occupations.js','occupation-engine.js','occupation-catalog.js',
 'population-lab.html','population-lab.css','population-lab.js','population-lab.json',
 'market.html','market.js',
 'city-scene.html','city2d.css','city2d.js','city2d-art.js','city2d-world.js','city2d-fixture.js'
]);
const xileLabAliases = new Map([
 ['civic','civic'],['work','work'],['occupations','occupations'],
 ['population-lab','population'],['market','market']
]);
const xileLabRootAssets = new Set([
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
var routes = [
  { routePath: "/api/world/clock", mountPath: "/api", method: "", middlewares: [], modules: [worldClockEndpoint] },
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
var pages_template_worker_default = {
  async fetch(originalRequest, env, workerContext) {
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
