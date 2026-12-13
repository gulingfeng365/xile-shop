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
