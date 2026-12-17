// Isolated in-world literary shelf; no account identity or financial data leaves it.
import {genres} from '../../site/city2d-culture.js';
const DRAFT_LIMIT=6, EDITION_LIMIT=64;
const text=(value,max,multiline=false)=>{
 if(typeof value!=='string')return null;
 const clean=value.replace(/\r\n?/g,'\n').trim();
 const controls=multiline?/[\x00-\x08\x0b-\x1f\x7f]/:/[\x00-\x1f\x7f]/;
 return clean&&clean.length<=max&&!controls.test(clean)?clean:null;
};
const project=({id,number,genre,title,pen,body,createdAt,publishedAt,revision,rights})=>
 ({id,number,genre,title,pen,body,createdAt,publishedAt,revision,rights});

// Readings exist only for a real night-school project during its enrolment or
// its successful run. Association readers' paid copies are not republished.
function nightSchool(s,p){
 return p?.kind==='library'&&(!p.finished?p.due>s.tick:p.success===true&&p.end+12>s.tick);
}
function readingProjection(s,actor){
 const editions=new Map((s.cultureEditions??[]).filter(e=>e.active).map(e=>[e.number,e]));
 const schools=new Map((s.projects??[]).filter(p=>nightSchool(s,p)).map(p=>[p.id,p]));
 return (s.cultureNightReadings??[]).flatMap(row=>{
  const project=schools.get(row.project),edition=editions.get(row.number);
  if(!project||!edition)return [];
  const author=edition.owner===actor,tutor=project.volunteers?.[actor]==='tutor';
  if(!row.adopted&&!author&&!tutor)return [];
  const {number,title,pen,revision,rights}=edition;
  return [{project:row.project,number,title,pen,revision,rights,adopted:row.adopted===true,
   mayAdopt:tutor&&!row.adopted,mayWithdraw:author,...(row.adopted?{body:edition.body}:{})}];
 });
}
function readingAction(s,actor,a,check){
 const project=(s.projects??[]).find(p=>p.id===a.project),edition=(s.cultureEditions??[]).find(e=>e.number===a.number);
 check(nightSchool(s,project)&&edition?.active,'这所夜校或这份公开版已经不可用');
 const live=new Set((s.projects??[]).filter(p=>nightSchool(s,p)).map(p=>p.id));
 const inPrint=new Set((s.cultureEditions??[]).filter(e=>e.active).map(e=>e.number));
 const rows=(s.cultureNightReadings??[]).filter(q=>live.has(q.project)&&inPrint.has(q.number));
 const matches=q=>q.project===project.id&&q.number===edition.number;
 const row=rows.find(matches);
 if(a.op==='offerReading'){
  check(edition.owner===actor&&a.confirm==='in-world-night-reading','需要公开版作者亲自授权此夜校阅读');
  check(!row&&rows.filter(q=>q.project===project.id).length<4,'该版已推荐，或本期夜校书架已满');
  s.cultureNightReadings=[...rows,{project:project.id,number:edition.number}];
  return '已授权这期夜校阅览，等待志愿教师自行选择';
 }
 check(row,'没有待用阅读授权');
 if(a.op==='withdrawReading'){
  check(edition.owner===actor,'只有作者可收回本站阅读授权');
  s.cultureNightReadings=rows.filter(q=>!matches(q));
  return '已从这期夜校撤回，不影响其他阅览架';
 }
 check(project.volunteers?.[actor]==='tutor'&&!row.adopted&&a.confirm==='night-school-choice','需要本期志愿教师明确选择，或该作品已入选');
 row.adopted=true;
 s.cultureNightReadings=rows;
 return '已选入本期夜校自选读物';
}

export function cultureView(s,actor){
 const drafts=s.people[actor]?.cultureDrafts??[];
 const shelf=s.cultureEditions??[],saved=s.people[actor]?.cultureSaved??[];
 return {
  ...((s.cultureNightReadings?.length??0)>0?{nightReadings:readingProjection(s,actor)}:{}),
  drafts:drafts.map(({id,genre,title,pen,body,createdAt,updatedAt,revision})=>{
   const current=shelf.findLast(e=>e.owner===actor&&e.id===id);
   return {id,genre,title,pen,body,createdAt,updatedAt,revision,
    edition:current?{number:current.number,revision:current.revision,active:current.active}:null};
  }),
  shelf:shelf.filter(e=>e.active).map(e=>{
   const {id,...published}=project(e);
   return {...published,saved:saved.includes(e.number),readers:e.savedReaders??0};
  }).reverse()
 };
}

export function cultureAction(s,actor,p,a,check){
 if(['offerReading','adoptReading','withdrawReading'].includes(a.op))return readingAction(s,actor,a,check);
 if(a.op==='bookmark'){
  check(typeof a.saved==='boolean','请明确是否收藏');
  const edition=s.cultureEditions?.find(e=>e.number===a.number&&e.active);
  check(edition&&edition.owner!==actor,'只能收藏其他作者当前上架的版本');
  const mine=p.cultureSaved??[],had=mine.includes(edition.number);
  if(had===a.saved)return had?'已在收藏中':'这个版本未收藏';
  const readers=edition.savedReaders??0;
  check(Number.isSafeInteger(readers)&&readers>=0&&readers<Number.MAX_SAFE_INTEGER&&(!had||readers>0),'收藏记录暂不可用');
  // Retired editions no longer appear in the shelf or the reader's list.
  // Drop old references when this reader chooses another edition.
  const active=new Set(s.cultureEditions.filter(e=>e.active).map(e=>e.number));
  const keep=mine.filter(n=>n!==edition.number&&active.has(n));
  p.cultureSaved=a.saved?[...keep,edition.number]:keep;
  edition.savedReaders=readers+(a.saved?1:-1);
  return a.saved?'已收藏这个版本':'已取消收藏';
 }

 if(a.op==='save'){
  const title=text(a.title,48),pen=text(a.pen,20),body=text(a.body,480,true);
  check(title&&pen&&body&&genres.includes(a.genre),'请填写有效的笔名、标题、体裁和正文');
  const drafts=p.cultureDrafts??[];
  if(a.id===undefined){
   check(drafts.length<DRAFT_LIMIT,'个人手稿册已满');
   const id=(p.cultureDraftSequence??0)+1;
   check(Number.isSafeInteger(id),'手稿编号已达上限');
   p.cultureDraftSequence=id;
   p.cultureDrafts=[...drafts,{id,title,pen,body,genre:a.genre,createdAt:s.now,updatedAt:s.now,revision:1}];
   return '手稿已私下保存';
  }
  const draft=drafts.find(d=>d.id===a.id);
  check(draft&&a.revision===draft.revision,'手稿不存在或版本已变化');
  check(Number.isSafeInteger(draft.revision+1),'手稿版本已达上限');
  Object.assign(draft,{title,pen,body,genre:a.genre,updatedAt:s.now,revision:draft.revision+1});
  return '新版手稿已私下保存';
 }
 const draft=p.cultureDrafts?.find(d=>d.id===a.id);
 check(draft,'未找到自己的手稿');
 const shelf=s.cultureEditions??[];
 const edition=shelf.findLast(e=>e.owner===actor&&e.id===draft.id);
 if(a.op==='withdraw'){
  check(edition?.active&&a.number===edition.number,'上架版本已变化');
  edition.active=false;edition.withdrawnAt=s.now;
  return '作品已从阅览架撤下，手稿仍在';
 }
 check(a.op==='publish'&&a.confirm==='in-world-original','须确认有权发布，并同意在游戏内公开');
 check(a.revision===draft.revision,'公开前请查看当前手稿版本');
 check(!edition||draft.revision>edition.revision,'此版已上架过，请保存新版后再发布');
 check(shelf.length<EDITION_LIMIT,'隔离阅览架已达到版本容量');
 const number=(s.cultureEditionSequence??0)+1;
 check(Number.isSafeInteger(number),'作品编号已达上限');
 if(edition?.active){edition.active=false;edition.supersededAt=s.now}
 s.cultureEditionSequence=number;
 s.cultureEditions=[...shelf,{...project({...draft,number,publishedAt:s.now,rights:'作者声明具有发布权，仅供游戏内阅读'}),
  owner:actor,active:true}];
 return '已在游戏内阅览架发布';
}
