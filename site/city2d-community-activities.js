import {towns} from './city2d-jobs.js';

// The Worker owns the roster, eligibility, capacity, costs and outcomes.
// Reuse the association directory for membership changes and custom names.
export function activitiesPanel({data,city,body,el,button,card,action,show}){
 const feed=data.activities;
 if(!feed)return;
 const groups=feed.groups.filter(g=>g.city===city);
 const local=groups.filter(g=>g.session?.open);
 const full=local.length>=feed.maxOpen;
 const header=card(towns[city]+' · 社群共练',local.length?'正在招募 '+local.length+' 场 · 我的体力 '+data.me.energy:'这里还没有开始的活动。可以和街坊发起第一场。');
 el(header,'small','各自练习同一主题，记入生活相册。每期开放一个游戏日，两次参加需间隔 24 游戏小时。');
 button(header,'结社与成员管理',()=>show(12));
 if(feed.last)el(header,'p','上次共练 · '+feed.last.title+' · '+feed.last.reason);
 if(full)el(header,'p','本市同时可举办 '+feed.maxOpen+' 场，等一场结束再发起。');
 for(const group of local){
  const session=group.session,choice=feed.choices.find(c=>c.kind===group.kind);
  const count=session.players+session.npcs;
  const hours=Math.ceil((session.until-data.now)/3600000);
  const box=card(choice.title+' · '+session.theme,group.name+(session.local?' · 街坊发起':'')+' · 剩余约 '+hours+' 游戏小时');
  const bar=el(box,'progress');
  bar.max=session.capacity;bar.value=count;bar.setAttribute('aria-label','已参加 '+count+' 人，共 '+bar.max+' 席');
  el(box,'p',session.npcs+' 位街坊 · '+session.players+' 位玩家 · 余 '+(session.capacity-count)+' 席');
  if(session.reasons.length)el(box,'small','街坊说「'+session.reasons.map(r=>r.text+' × '+r.count).join('」「')+'」');
  if(session.outcome)el(box,'p',session.outcome);
  else if(session.project)el(box,'small','3 位街坊整理资料可帮社区项目 #'+session.project+' 推进 1 点，每个项目一次。');
  if(session.guides)el(box,'small','已有英语志愿者，增开了 2 个交流席。');
  const lesson=session.lesson;
  if(lesson){
   el(box,'small',lesson.label+' · '+(lesson.coached?'已有持证成员带练。':'尚缺持证成员带练。'));
   if(lesson.studying){
    if(session.joined&&lesson.coached)button(box,'查看本题提示',()=>show(15));
    else el(box,'small','本期内学员和带练都参加后，当前题可获提示，作答少耗 1 点体力。')
   }
  }
  if(session.joined)el(box,'p','本期已完成，记录保存在生活相册。');
  else if(count>=session.capacity)el(box,'p','名额已满');
  else if(!group.member)action(box,'加入社团','communityActivities',{op:'join',group:group.id});
  else if(session.blocked)el(box,'p',session.blocked);
  else{
   const current={group:group.id,openedAt:session.at};
   action(box,'参加'+choice.title+' · 体力 −'+choice.cost,'communityActivities',{...current,op:'attend'});
   if(lesson?.canCoach)action(box,'带练'+lesson.label+' · 体力 −'+(choice.cost+1),'communityActivities',{...current,op:'coach'});
   if(session.guide)action(box,'协助对译 · 体力 −'+(choice.cost+1),'communityActivities',{...current,op:'guide'});
   if(!session.guides&&['culture','volunteer'].includes(group.kind))el(box,'small','有英语资格的成员可协助对译，首位志愿者增开 2 席。');
  }
 }
 for(const group of groups.filter(g=>!g.session?.open)){
  const choice=feed.choices.find(c=>c.kind===group.kind),q=group.session;
  const box=card(group.name,q?'上期有 '+(q.players+q.npcs)+' 人参加'+(q.outcome?' · '+q.outcome:''):'本团尚未发起活动');
  if(group.manager)action(box,'发起'+choice.title,'communityActivities',{op:'host',group:group.id,previous:group.previous},full);
  else{
   if(!group.member)action(box,'加入社团','communityActivities',{op:'join',group:group.id});
   el(box,'small',q?.local?'有 3 位空闲街坊愿意参加时，就有机会再次发起。':'等负责人发起'+choice.title+'后就可以参加。');
  }
 }
 const missing=feed.choices.filter(c=>!groups.some(g=>g.kind===c.kind));
 if(!missing.length)return;
 el(body,'h3','发起本市共练');
 const box=card('选择一个新社团','免费成立并发起，参加时才会消耗体力。需要自定名称可前往「结社」。');
 for(const choice of missing){
  action(box,'成立'+choice.name+'并发起','communityActivities',{op:'found',kind:choice.kind,city},full);
  el(box,'small',choice.title+' · 练习'+choice.hobby+' · 体力 −'+choice.cost+(choice.lesson?' · 可带练'+choice.lesson:''));
 }
}
