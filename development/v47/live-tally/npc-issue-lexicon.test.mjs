import test from 'node:test';
import assert from 'node:assert/strict';
import {ISSUE_AXES} from './npc-party-election-scoring.mjs';
import {BASE_TOPIC_COUNT,KEYWORD_COUNT,TOPICS,issueSemanticEvidence,issueTopicHints} from './npc-issue-lexicon.mjs';

test('lexicon covers all frozen scorer axes with distinct topics, not 1760 standalone concepts',()=>{
 assert.deepEqual(Object.keys(TOPICS).sort(),[...ISSUE_AXES].sort());
 assert.equal(BASE_TOPIC_COUNT,352);
 assert.equal(KEYWORD_COUNT,1760);
 assert.ok(Object.values(TOPICS).every(v=>v.split(' ').length===22));
});
test('longest match suppresses repeated/nested keywords and stays in textual order',()=>{
 assert.deepEqual(issueTopicHints('保护原耽文化，扩大城际铁路，限制人脸识别，保护原耽文化').map(x=>[x.term,x.axis]),[
  ['保护原耽文化','cultureAccess'],['扩大城际铁路','transport'],['限制人脸识别','privacy']
 ]);
});
test('both sides of contradictory proposals retain raw text and no inferred vote or direction',()=>{
 for(const text of ['不取消车票折扣','若财政许可才取消车票折扣，否则继续保留','反对限制人脸识别','撤回反对扩大公租房的意见']){
  const evidence=issueSemanticEvidence(text);
  assert.equal(evidence.text,text);
  assert.equal(evidence.interpretation,'topic-hints-only');
  assert.equal(evidence.axes.length,1);
  assert.doesNotMatch(JSON.stringify(evidence),/"(?:effects|score|choice|vote|direction)"/);
 }
});
test('input limits do not silently truncate original policy text and unknowns remain unknown',()=>{
 assert.deepEqual(issueTopicHints('若甲乙丙选项未能确定，另行通知。'),[]);
 assert.throws(()=>issueTopicHints(1),/invalid issue text/);
 assert.throws(()=>issueTopicHints('甲'.repeat(2401)),/invalid issue text/);
});
