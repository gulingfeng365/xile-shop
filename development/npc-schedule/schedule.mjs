/** Deterministic NPC schedule model. It uses only synthetic input and injected world time. */
export const DAY_MINUTES = 1440;
export const WORLD_TIME_MULTIPLIER = 50;
export const LOCAL_OFFSET_MINUTES = 480;
export const PLACES_BY_NAME = Object.freeze({home:'home', school:'school', work:'work', shop:'shop', bank:'bank', reading:'reading', archive:'archive', park:'park'});
const OCCUPATIONS = Object.freeze(['student','shop-clerk','bank-teller','archivist','driver','designer','retired']);
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const integer=(n,f)=>Number.isSafeInteger(n)?n:f;
function hashText(value){let h=2166136261;for(const c of String(value)){h^=c.codePointAt(0);h=Math.imul(h,16777619);}return h>>>0;}
const seeded=(profile,day,salt)=>hashText([profile.uid,day,salt].join(':'));
function groupForAge(age){if(!Number.isInteger(age)||age<0||age>120)throw new RangeError('invalid_age');if(age<=12)return 'child';if(age<=17)return 'teen';if(age<=64)return 'adult';return 'elder';}
export function normalizeProfile(input){
  if(!input||typeof input!=='object')throw new TypeError('profile_required');
  const uid=String(input.uid||'').trim().toUpperCase();
  if(!/^NPC-\d{3,}$/.test(uid))throw new RangeError('invalid_uid');
  const age=Number(input.age), ageGroup=groupForAge(age);
  const occupation=String(input.occupation||(ageGroup==='child'||ageGroup==='teen'?'student':ageGroup==='elder'?'retired':'designer'));
  if(!OCCUPATIONS.includes(occupation))throw new RangeError('invalid_occupation');
  return Object.freeze({uid,age,ageGroup,occupation,workplace:input.workplace?String(input.workplace):null,district:input.district?String(input.district):'residential',householdSize:clamp(integer(input.householdSize,1),1,8)});
}
function entry(start,end,kind,place,reason){if(end<=start)throw new RangeError('invalid_interval');return {start,end,kind,place,reason};}
function finish(raw){const out=raw.slice().sort((a,b)=>a.start-b.start||a.end-b.end);let end=0;for(const item of out){if(item.start<end)throw new Error(`schedule_overlap:${item.kind}`);if(item.start<0||item.end>DAY_MINUTES)throw new RangeError('interval_out_of_bounds');end=item.end;}return Object.freeze(out.map(Object.freeze));}
function add(raw,start,end,kind,place,reason){raw.push(entry(start,end,kind,place,reason));return end;}
function evening(raw,profile,day,cursor){const offset=(seeded(profile,day,'evening')%21)-10;let start=Math.max(cursor,1080+offset);start=add(raw,start,start+35,'shopping','shop','daily essentials');start=Math.max(start+25,1140+offset);start=add(raw,start,start+60,'social',day%2?'park':'reading','decompression');return start;}
function weekday(profile,day){const raw=[];let cursor=0;cursor=add(raw,0,390,'sleep','home','night rest');
  const jitter=(seeded(profile,day,'morning')%17)-8;
  if(profile.ageGroup==='child'||profile.ageGroup==='teen'||profile.occupation==='student'){
    cursor=add(raw,390,480,'morning','home','prepare for school');
    cursor=add(raw,480,510,'commute','school','school commute');
    const schoolEnd=profile.ageGroup==='child'?900:960;cursor=add(raw,510,schoolEnd,'study','school','classes');
    cursor=add(raw,schoolEnd,schoolEnd+30,'commute','home','return from school');
    cursor=add(raw,schoolEnd+30,schoolEnd+90,'meal','home','late meal');
  }else if(profile.ageGroup==='elder'||profile.occupation==='retired'){
    cursor=add(raw,390,510,'morning','home','slow start');
    cursor=add(raw,510,630+jitter,'leisure','reading','morning reading');
    cursor=add(raw,630+jitter,690+jitter,'errand','shop','fresh groceries');
    cursor=add(raw,690+jitter,750+jitter,'social','park','neighborhood walk');
    cursor=add(raw,750+jitter,810+jitter,'meal','home','late meal');
  }else{
    const workStart=510+jitter, workDuration=profile.occupation==='shop-clerk'||profile.occupation==='bank-teller'?510:480, workEnd=workStart+workDuration;
    cursor=add(raw,390,workStart-25,'morning','home','prepare for work');
    cursor=add(raw,workStart-25,workStart,'commute',profile.workplace||'work','work commute');
    cursor=add(raw,workStart,workEnd,'work',profile.workplace||'work',profile.occupation);
    cursor=add(raw,workEnd,workEnd+25,'commute','home','return from work');
    cursor=add(raw,workEnd+25,workEnd+85,'meal','home','late meal');
  }
  cursor=evening(raw,profile,day,cursor);add(raw,Math.max(cursor+20,1220),DAY_MINUTES,'sleep','home','night rest');return finish(raw);
}
function weekend(profile,day){const raw=[];add(raw,0,450,'sleep','home','weekend rest');const offset=(seeded(profile,day,'weekend')%31)-15;let cursor=450;
  cursor=add(raw,cursor,540+offset,'morning','home','slow breakfast');
  const daytime=profile.ageGroup==='child'||profile.ageGroup==='teen'||profile.occupation==='student'?'park':profile.occupation==='retired'?'archive':'reading';
  cursor=add(raw,cursor,660+offset,'leisure',daytime,'open morning');
  cursor=add(raw,cursor,720+offset,'shopping','shop','weekly shopping');
  cursor=add(raw,cursor,840+offset,'meal','home','shared meal');
  cursor=add(raw,cursor,960+offset,'social',profile.ageGroup==='adult'?'park':'reading','open afternoon');
  cursor=add(raw,cursor,1020+offset,'errand','bank','weekly planning');
  cursor=evening(raw,profile,day,cursor);add(raw,Math.max(cursor+20,1220),DAY_MINUTES,'sleep','home','night rest');return finish(raw);
}
function scheduleForProfile(profile,dayIndex){
  const day=integer(dayIndex,0);
  if(day<0)throw new RangeError('invalid_day');
  return day%7===5||day%7===6?weekend(profile,day):weekday(profile,day);
}
export function buildDaySchedule(input,dayIndex=0){
  return scheduleForProfile(normalizeProfile(input),dayIndex);
}
export function activityAt(schedule,minute){if(!Array.isArray(schedule)||!schedule.length)throw new TypeError('schedule_required');const absolute=Number(minute);if(!Number.isFinite(absolute))throw new RangeError('invalid_minute');const dayOffset=Math.floor(absolute/DAY_MINUTES),localMinute=((absolute%DAY_MINUTES)+DAY_MINUTES)%DAY_MINUTES,current=schedule.find(x=>localMinute>=x.start&&localMinute<x.end)||null,nextSameDay=schedule.find(x=>x.start>localMinute)||null;return Object.freeze({current,next:nextSameDay||schedule[0],dayOffset:current||nextSameDay?dayOffset:dayOffset+1,localMinute,wraps:!nextSameDay});}
export function worldMinutesToRealMs(worldMinutes,multiplier=WORLD_TIME_MULTIPLIER){const value=Number(worldMinutes),factor=Number(multiplier);if(!Number.isFinite(value)||!Number.isFinite(factor)||factor<=0)throw new RangeError('invalid_world_time');return value*60000/factor;}
export function realMsToWorldMinutes(realMs,multiplier=WORLD_TIME_MULTIPLIER){const value=Number(realMs),factor=Number(multiplier);if(!Number.isFinite(value)||!Number.isFinite(factor)||factor<=0)throw new RangeError('invalid_world_time');return value*factor/60000;}
export function createSyntheticRoster(size=150){const count=integer(size,150);if(count<1||count>10000)throw new RangeError('invalid_roster_size');const occupations=['student','shop-clerk','bank-teller','archivist','driver','designer','retired'],workplaces=['school','shop','bank','archive','work','work',null];return Object.freeze(Array.from({length:count},(_,i)=>{const occupation=occupations[i%occupations.length],age=occupation==='student'?12+i%7:occupation==='retired'?65+i%16:20+i%40;return normalizeProfile({uid:`NPC-${String(i+1).padStart(3,'0')}`,age,occupation,workplace:workplaces[i%workplaces.length],district:['residential','market','civic'][i%3],householdSize:1+i%5});}));}
export function simulatePopulation(profiles,{dayIndex=0,minute=720,detail='far'}={}){if(!Array.isArray(profiles))throw new TypeError('profiles_required');if(!['far','near'].includes(detail))throw new RangeError('invalid_detail');const normalized=profiles.map(normalizeProfile);const ids=new Set(normalized.map((profile)=>profile.uid));if(ids.size!==normalized.length)throw new RangeError('duplicate_uid');const visits=normalized.map((profile)=>{const schedule=scheduleForProfile(profile,dayIndex),state=activityAt(schedule,minute);return {uid:profile.uid,profile,schedule,...state};});if(detail==='near')return Object.freeze(visits);const byPlace=Object.create(null),byKind=Object.create(null);for(const visit of visits){const place=visit.current?.place||'unassigned',kind=visit.current?.kind||'between-activities';byPlace[place]=(byPlace[place]||0)+1;byKind[kind]=(byKind[kind]||0)+1;}return Object.freeze({dayIndex,minute,population:visits.length,byPlace:Object.freeze(byPlace),byKind:Object.freeze(byKind)});}
