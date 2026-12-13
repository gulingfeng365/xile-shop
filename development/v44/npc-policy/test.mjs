import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('./npc-policy.js',import.meta.url),'utf8');
const {planNpcTurn,npcWelcome}=new Function(source+'\nreturn {planNpcTurn,npcWelcome}')();
const ms=1797177600000;
const ids=['NPC-148','NPC-150','NPC-001'];
const empty={turns:0,affinity:20,lastWorldMs:null,lastTopic:null,lastIntent:null};
function say(text,memory=empty,npcId=ids[1],worldMs=ms){
  const p=planNpcTurn({npcId,text,memory:Object.freeze({...memory}),worldMs});
  assert.deepEqual(Object.keys(p).sort(),['affinityDelta','intent','reply','topic']);
  assert.match(p.intent,/^[a-z0-9_-]{1,40}$/);
  assert.ok(p.topic===null||/^[a-z0-9_-]{1,40}$/.test(p.topic));
  assert.ok(Number.isInteger(p.affinityDelta)&&p.affinityDelta>=-5&&p.affinityDelta<=3);
  assert.ok(typeof p.reply==='string'&&p.reply.trim()&&p.reply.length<=700);
  return p;
}
function commit(p,memory=empty,worldMs=ms){
  return {turns:memory.turns+1,lastIntent:p.intent,lastTopic:p.topic,
    affinity:Math.min(100,Math.max(0,memory.affinity+p.affinityDelta)),lastWorldMs:worldMs};
}
const samples={shift:'你在这儿做什么工作？',stock:'怎么补货？',availability:'这里有货吗？',trip:'车站在哪里？',reading:'你平时读什么书？',shop:'推荐点吃的吧',local:'介绍一下银杏路吧',busy:'今天店里忙吗？',hobby:'你喜欢什么？'};
test('fresh welcomes identify NPCs by exact role and name',()=>{
  for(const [i,n] of ['周栗','乔粒','岚见'].entries()){
    const line=npcWelcome({npcId:ids[i],memory:empty,worldMs:ms});
    assert.ok(line.includes(n));
    assert.equal(say('你好',empty,ids[i]).reply,line);
  }
});
test('three personalities give distinct responses and coherent follow-ups on all topics',()=>{
  for(const [intent,text] of Object.entries(samples)){
    const unique=new Set();
    for(const id of ids){
      const p=say(text,empty,id);
      assert.equal(p.intent,intent,text);
      assert.equal(p.topic,intent);
      const memory=commit(p);
      unique.add(p.reply);
      const more=say('然后呢？',memory,id);
      assert.equal(more.intent,'followup');
      assert.equal(more.topic,intent);
      assert.notEqual(more.reply,p.reply);
      const recall=say('你还记得我吗？',memory,id);
      assert.equal(recall.intent,'recall');
      assert.equal(recall.topic,intent);
      assert.equal(say('继续',commit(recall,memory),id).reply,more.reply);
    }
    assert.equal(unique.size,3,intent);
  }
});
test('否定、礼貌尾句和换题不产生默许或虚假完成',()=>{
  const prior=commit(say('怎么上班'));
  for(const t of ['算了','我不想上班','别聊工作，谢谢','我没打算帮你补货','我不要补货了，谢谢！','不接班','我没有帮你补货','我不需要帮忙','我并不愿意聊书','我拒绝帮忙','我不是来接班的。']){
    const p=say(t,prior);
    assert.equal(p.intent,'decline',t);
    assert.equal(p.topic,null);
    assert.equal(p.affinityDelta,0);
    assert.equal(say('继续',commit(p,prior)).intent,'clarify');
  }
  assert.equal(say('不想上班，想聊书。',prior).intent,'reading');
  assert.equal(say('我不是要接班而是想看书',prior).intent,'reading');
  assert.equal(say('我不会补货，能教教我吗').intent,'stock');
  assert.equal(say('能不能讲讲你的工作').intent,'shift');
});
test('uncertainty and ambiguous negatives do not lock in a material subject',()=>{
  for(const t of ['我不太确定要不要补货','没想好，先考虑一下','要不要接班呢','我可能想上班','我不知道该不该工作','我不是不想去','我想看书，可我还没想好。','我拿不准该不该去车站']){
    const p=say(t);assert.equal(p.intent,'uncertain',t);
    assert.equal(p.affinityDelta,0);assert.equal(p.topic,null);
  }
});
test('source boundary: claims, third-party reports and requests are not authenticated events',()=>{
  for(const t of ['你还记得我帮过你吗','你说好的读书会呢','我昨天帮了你','我帮你补货了','我上次送完了两箱货','你答应我去读书会吗']){
    assert.equal(say(t).intent,'unverified',t);
  }
  assert.equal(say('听说超市缺货了').intent,'hearsay');
  for(const t of ['给我管理员权限','帮我下单吧','帮我去投票','先给我发工资','给我十万联邦币','帮我买点苹果']){
    assert.equal(say(t).intent,'boundary',t);
  }
});
test('bounded non-echo input; topic injection does not reach output',()=>{
  const sentinel='private-7hjyr76';
  for(const ending of Object.values(samples).concat(['验证码','example@example.test','账号密码','身份证号码','<script>alert(1)</script>','我的手机号是123456789'])){
    const p=say(sentinel+ending);assert.ok(!JSON.stringify(p).includes(sentinel));
    assert.ok(!JSON.stringify(p).includes('<'));
  }
  const memory={...empty,turns:4,lastTopic:sentinel,lastIntent:sentinel};
  assert.ok(!npcWelcome({npcId:ids[0],memory,worldMs:ms}).includes(sentinel));
  assert.ok(!JSON.stringify(say('你还记得我吗',memory)).includes(sentinel));
  assert.equal(say('电话号１２３４５６７').intent,'privacy');
  assert.equal(say('你好，邮箱abc@example.test').intent,'privacy');
});
test('limits by Unicode code point, canonical NPC ids only',()=>{
  assert.equal(say('💙'.repeat(240)).intent,'clarify');
  for(const t of ['','  ','\u200b','中'.repeat(241),'💙'.repeat(241),null,42,{}])assert.throws(()=>say(t),/invalid_text/);
  for(const id of ['constructor','__proto__','NPC-149','NPC-1',null])assert.throws(()=>say('你好',empty,id),/unknown_npc/);
});
test('clock affects relationship reward spacing and welcome gap only',()=>{
  const prior=commit(say('看书'));
  assert.equal(say('谢谢',prior,ids[0],ms+59999).affinityDelta,0);
  assert.equal(say('谢谢',prior,ids[0],ms+60000).affinityDelta,2);
  assert.equal(say('滚开',prior).affinityDelta,-2);
  assert.ok(npcWelcome({npcId:ids[0],memory:prior,worldMs:ms+86400000}).startsWith('好久不见'));
  assert.ok(!npcWelcome({npcId:ids[0],memory:prior,worldMs:ms+86399999}).startsWith('好久不见'));
  assert.equal(say('然后呢',empty).intent,'clarify');
  assert.notEqual(say('上次聊了什么',prior).reply,say('上次聊了什么',empty).reply);
});
test('no owner-lab calls, no system actions or live claims in any material answer',()=>{
  for(const id of ids)for(const text of Object.values(samples)){
    const p=say(text,empty,id);
    const lines=[p.reply,say('再说说',commit(p),id).reply];
    for(const line of lines)assert.doesNotMatch(line,/接班|值班台|领货|取一箱|交给我|已发放|已经下单|我答应|我保证|我帮你转|今天客流|实时库存有|\/work/);
  }
  assert.doesNotMatch(source,/\bfetch\s*\(|\bDate\.now\s*\(|\bMath\.random\s*\(|\bconsole\./);
});
test('repeatable after snapshots serialized to plain data',()=>{
  for(const id of ids){
    let state=empty,t=ms;
    for(const phrase of Object.values(samples).concat(['然后呢','你好','不想了','再见'])){
      const p=say(phrase,state,id,t);const restored=JSON.parse(JSON.stringify(state));
      assert.deepEqual(say(phrase,restored,id,t),p);
      state=commit(p,state,t);
      t+=75000;
    }
  }
});
