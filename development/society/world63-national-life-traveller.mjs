// Match an anonymous group on the settlement's street clock. The cursor
// is local to that settlement and can never become a national identity.
import {streetSchedule,streetMotion} from '../../site/city2d-national-life-motion.js';
import {validModelPlace} from './world63-national-life-family.mjs';

const nat=n=>Number.isSafeInteger(n)&&n>=0;
export function validJourney(q){
 if(!q||!nat(q.after)||!nat(q.minute)||q.minute>=1440||q.local!==undefined||
   typeof q.group!=='string'||q.group.length>100)return false;
 const [kind,a,b,c,d,...extra]=q.group.split(':');
 if(extra.length)return false;
 const minute=s=>typeof s==='string'&&/^(0|[1-9][0-9]{0,3})$/.test(s)&&+s<=1440;
 if(kind==='shop')return minute(a)&&+a>=1080&&+a<=1380&&b===undefined;
 if(kind==='ride')return ['enter','exit','waiting','bus'].includes(a)&&minute(b)&&minute(c)&&+b<=+c&&d===undefined;
 return kind==='walk'&&minute(a)&&minute(b)&&[480,540,600,660].includes(+a)&&[240,480].includes(b-a)&&
  minute(c)&&+c>0&&+c<=120&&validModelPlace(d);
}

export function visibleJourney(row,q){
 if(!validJourney(q)||!row||row.id!==q.place||q.after>=row.population)return false;
 const {motion,buses}=streetMotion(row,streetSchedule(row),q.minute);
 return motion.some(p=>p.group===q.group)||[...buses.values()].some(p=>p.group===q.group);
}

// Validate the returned member independently of the marker or the client.
// Segment boundaries are half-open. Riding is separated from both platform
// walks and the wait between arrival at the stop and boarding.
export function followsJourney(h,q){
 if(!h||h.local<=q.after||h.place!==q.place||h.day!==q.day)return false;
 const m=h.members.find(p=>p.local===h.local);
 const point=m?.timeline.find(([from,to])=>q.minute>=from&&q.minute<to);
 if(!point)return false;
 const [from,to,activity,mode]=point,[kind,a,b,c]=q.group.split(':');
 if(kind==='shop')return m.buyer&&activity==='shopping'&&mode==='walk'&&(from===+a||to===+a+60);
 if(!m.paidShifts||!['outbound','returning'].includes(activity))return false;
 if(kind==='walk')return mode==='walk'&&(activity==='outbound'?from===a-c&&to===+a:from===+b&&to===Number(b)+Number(c));
 if(kind!=='ride')return false;
 return a==='bus'?mode==='bus'&&from===+b&&to===+c:
  a==='waiting'?mode==='waiting'&&to===+b:mode==='walk'&&(a==='enter'?to<=+b:from===+c);
}
