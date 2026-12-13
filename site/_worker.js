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
  { routePath: "/api/world/newsroom", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldNewsroom(request,env)] },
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
