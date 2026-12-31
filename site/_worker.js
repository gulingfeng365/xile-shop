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

// Checkout emits one aggregate sale input after the formal order write. The
// optional table keeps older installations operable until the additive queue
// migration is applied. No player id, balance, session, or product name is
// copied into the macro queue.
async function macroInputQueueAvailable(db) {
  if (!db) return false;
  try { await db.prepare('SELECT event_id FROM xile_macro_input_queue LIMIT 1').first(); return true; } catch { return false; }
}
async function checkoutWorldMs(db) {
  try { return db ? await worldNowMs(db) : null; } catch { return null; }
}
function checkoutMacroInputStatement(db, { orderId, total, zone, createdAt, worldMs, lineCount, quantity }) {
  return db.prepare(`INSERT INTO xile_macro_input_queue
    (event_id,kind,amount,industry,region_id,world_ms,source,payload_json,created_at)
    VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(event_id) DO NOTHING`).bind(
    orderId, 'sale', total, 'services', 'central', Number.isSafeInteger(worldMs) ? worldMs : null,
    'checkout', JSON.stringify({ source: 'checkout', zone, lineCount, quantity }), createdAt
  );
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

// Keep this standalone Pages Worker compatible with the deterministic
// aggregate checksum in development/macro/statistics.mjs (JSON values).
function macroReportHash(value) {
  const json = JSON.stringify(value, (_, part) =>
    part && typeof part === 'object' && !Array.isArray(part)
      ? Object.fromEntries(Object.keys(part).sort().map(key => [key, part[key]]))
      : part);
  let hash = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(json)) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, '0');
}

// Both storage formats carry the same aggregate. Do not materialize the
// simulator ledger or return any field from the enclosing snapshot.
function readMacroCurrentReport(row) {
  let snapshot;
  try { snapshot = JSON.parse(row?.state_json); } catch { return null; }
  const latest = snapshot?.latest;
  if (latest?.schema !== 'xile-national-state/1') return null;
  if (snapshot.schema === 'xile-macro-persistence/1') {
    if (snapshot.storage !== 'chunks' ||
        !Number.isSafeInteger(snapshot.chunkCount) || snapshot.chunkCount < 1 || snapshot.chunkCount > 1000 ||
        !Number.isSafeInteger(snapshot.byteLength) || snapshot.byteLength < 1 ||
        snapshot.stateHash !== row.state_hash) return null;
  } else if (snapshot.schema !== 'xile-national-macro/1' || Object.hasOwn(snapshot, 'storage')) {
    return null;
  }
  if (latest.periodKey !== row.last_period_key || latest.worldMs !== row.last_world_ms ||
      latest.revision !== row.revision || macroReportHash(latest) !== row.state_hash) return null;
  return latest;
}

// runner.mjs persists a monthly snapshot or a derived quarter/year report.
// For derived reports the embedded stateHash covers the source months.
// The row checksum covers the complete report, including that source hash.
function readMacroHistoryReport(row, current, filter) {
  const { period_key: periodKey, frequency, world_ms: worldMs,
    state_revision: revision, state_hash: stateHash, created_at: createdAt } = row;
  const report = JSON.parse(row.report_json);
  const monthly = frequency === 'month';
  const pattern = monthly ? /^\d{4}-(?:0[1-9]|1[0-2])$/ :
    frequency === 'quarter' ? /^\d{4}-Q[1-4]$/ : frequency === 'year' ? /^\d{4}$/ : null;
  if (!pattern || (filter && frequency !== filter) ||
      typeof periodKey !== 'string' || !pattern.test(periodKey) ||
      !Number.isSafeInteger(worldMs) || worldMs < 0 || worldMs > current.last_world_ms ||
      !Number.isSafeInteger(revision) || revision < 0 || revision > current.revision ||
      report?.periodKey !== periodKey || report.worldMs !== worldMs) return null;
  if (monthly) {
    if (report.schema !== 'xile-national-state/1' || report.revision !== revision ||
        (periodKey === current.last_period_key && stateHash !== current.state_hash)) return null;
  } else if (report.schema !== 'xile-national-report/1' || report.frequency !== frequency ||
             report.sourceRevision !== revision) return null;
  if (macroReportHash(report) !== stateHash) return null;
  return { periodKey, frequency, worldMs, revision, stateHash, report, createdAt };
}

// Aggregate national statistics are read from the macro snapshot written by
// the scheduled simulator. This endpoint deliberately exposes reports only,
// never wallets, identities, political ballots or the internal state ledger.
const worldMacroEndpoint=async ({request,env})=>{
  const h={'cache-control':'no-store','x-content-type-options':'nosniff'};
  if(request.method!=='GET')return json({error:'请求方法不支持。'},405,{...h,allow:'GET'});
  const db=env.XILE_WORLD_DB;
  if(!db)return json({error:'宏观统计暂不可用。'},503,h);
  const q=new URL(request.url).searchParams;
  const frequency=q.get('frequency');
  const limit=Number(q.get('limit')||24);
  if((frequency&& !['month','quarter','year'].includes(frequency))||!Number.isSafeInteger(limit)||limit<1||limit>120)
    return json({error:'统计周期或数量无效。'},400,h);
  try{
    const current=await db.prepare(`SELECT last_period_key,last_world_ms,revision,state_hash,state_json,updated_at
      FROM xile_macro_current WHERE singleton=1`).first();
    if(!current)return json({error:'尚未取得宏观统计快照。'},503,h);
    const report=readMacroCurrentReport(current);
    if(!report)return json({error:'宏观快照无法核验。'},503,h);
    // A month may close between the two reads. Keep the history at or
    // below the verified cursor, including quarter/year rows at that instant.
    const history=await db.prepare(`SELECT period_key,frequency,world_ms,state_revision,state_hash,report_json,created_at
      FROM xile_macro_history WHERE world_ms<=? AND state_revision<=? ${frequency?'AND frequency=?':''}
      ORDER BY world_ms DESC,period_key DESC LIMIT ?`)
      .bind(current.last_world_ms,current.revision,...(frequency?[frequency,limit]:[limit])).all();
    if(history.success===false || !Array.isArray(history.results) || history.results.length>limit)
      return json({error:'宏观统计暂时无法读取。'},503,h);
    const reports=[];
    for(const row of history.results){
      const item=readMacroHistoryReport(row,current,frequency);
      if(!item)return json({error:'宏观历史记录无法核验。'},503,h);
      reports.push(item);
    }
    return json({ok:true,worldRate:50,current:{periodKey:current.last_period_key,worldMs:current.last_world_ms,revision:current.revision,stateHash:current.state_hash,updatedAt:current.updated_at,report},history:reports});
  }catch{return json({error:'宏观统计暂时无法读取。'},503,h);}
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
// Archive only. Stored stages are evidence, not current permissions or a new result.
async function assemblyArchive({request,env}){
 const db=env.XILE_DB;
 const failure=()=>json({error:'暂时无法读取历史议案。'},503);
 if(!db)return failure();
 try{
  const now=new Date().toISOString();
  if(new URL(request.url).searchParams.get('view')==='policies'){
   const data=await db.prepare("SELECT id,ends_at AS until FROM assembly_proposals WHERE stage='enacted' AND enacted_at<=? AND ends_at>? ORDER BY id").bind(now,now).all();
   return json({readOnly:true,activePolicies:data.results.filter(x=>Object.hasOwn(assemblyBills,x.id)).map(x=>({id:x.id,title:assemblyBills[x.id].title,until:x.until}))});
  }
  const {user,error}=await currentUser(request,env);
  if(error)return failure();
  const rows=await db.prepare(`SELECT p.id,p.stage,p.opened_at,p.closes_at,p.closed_at,p.enacted_at,p.ends_at,
   CASE WHEN p.stage='open' THEN COALESCE(t.yes,0) ELSE p.yes END AS yes,
   CASE WHEN p.stage='open' THEN COALESCE(t.no,0) ELSE p.no END AS no,
   CASE WHEN p.stage='open' THEN COALESCE(t.abstain,0) ELSE p.abstain END AS abstain,
   (SELECT choice FROM assembly_ballots b WHERE b.proposal_id=p.id AND b.user_id=?) AS mine
   FROM assembly_proposals p LEFT JOIN(SELECT proposal_id,SUM(choice='yes') AS yes,SUM(choice='no') AS no,SUM(choice='abstain') AS abstain FROM assembly_ballots GROUP BY proposal_id)t ON t.proposal_id=p.id
   ORDER BY p.id`).bind(user?.id??null).all();
  const proposals=rows.results.map(row=>{
   const bill=Object.hasOwn(assemblyBills,row.id)?assemblyBills[row.id]:null;
   const counts={yes:row.yes,no:row.no,abstain:row.abstain};
   const final=['closed','enacted'].includes(row.stage)&&bill&&Object.values(counts).every(v=>Number.isSafeInteger(v)&&v>=0);
   // The prior rule is applied only to a recorded final tally, never to an incomplete ballot.
   const passed=final?bill.npc.yes+assemblyRepresentation(counts).yes>=16:null;
   return {id:row.id,title:bill?.title??row.id,description:bill?.description??null,
    stage:'archived',recordedStage:row.stage,openedAt:row.opened_at,closesAt:row.closes_at,closedAt:row.closed_at,
    enactedAt:row.enacted_at,until:row.ends_at,counts,passed,myVote:row.mine??null};
  });
  const activePolicies=proposals.filter(p=>Object.hasOwn(assemblyBills,p.id)&&p.recordedStage==='enacted'&&p.enactedAt<=now&&p.enactedAt&&p.until>now).map(p=>({id:p.id,title:p.title,until:p.until}));
  return json({readOnly:true,eligible:false,canGovern:false,authenticated:!!user,proposals,activePolicies},200,{vary:'Cookie'});
 }catch{return failure();}
}
const onRequestExtra_assembly_get=assemblyArchive;
const onRequestExtra_assembly_post=()=>json({error:'旧议案已归档，不再接受投票、结案或执行。',readOnly:true},410,{allow:'GET'});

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
  const macroQueueEnabled = await macroInputQueueAvailable(db);
  const macroWorldMs = macroQueueEnabled ? await checkoutWorldMs(env.XILE_WORLD_DB) : null;
  const macroInput = () => macroQueueEnabled
    ? checkoutMacroInputStatement(db, { orderId, total, zone, createdAt, worldMs: macroWorldMs, lineCount: lines.length, quantity: lines.reduce((sum, item) => sum + item.quantity, 0) })
    : null;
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
      ...(macroQueueEnabled ? [macroInput()] : []),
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
      ...(macroQueueEnabled ? [macroInput()] : []),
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
    ...(macroQueueEnabled ? [macroInput()] : []),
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
  { routePath: "/api/world/macro", mountPath: "/api", method: "GET", middlewares: [], modules: [worldMacroEndpoint] },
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
