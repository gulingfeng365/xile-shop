import {createHash} from 'node:crypto';
const original='668a0d6bc5c7f84b5a5837aae25ee4f7dcf14d731100314ef29b883de44b9edd';
const sha=s=>createHash('sha256').update(s).digest('hex');
const anchor='export class NationalLifeEconomy extends V1 {async readEconomy(query){return xl5OfficialModelFrame(this.env,query)} async readTrend(query){return xl5OfficialModelTrend(this.env,query)}}';
const replacement=anchor.slice(0,-1)+' async readHistoricalMobility(query){return xl5ModelMobilityRead(this.env,query)}}';
const append=`
import {xl5HistoricalMobilityDay1} from './world63-national-life-mobility-historical-day1.mjs';
async function xl5ModelMobilityRead(env,query){
 if(!query||query.day!==1)return null;
 const active=()=>R(env)&&env.WORLD63_NATIONAL_LIFE_VIEW===a2&&env.WORLD63_NATIONAL_LIFE_SOURCE===query.root&&
 env.WORLD63_NATIONAL_LIFE_EPOCH_ID===query.epochId&&env.WORLD63_NATIONAL_LIFE_EPOCH_AT===String(query.epochAt);
 if(!active())return null;
 const effective=Y2(env);if(!effective)return null;
 const archive=effective.WORLD63_NATIONAL_LIFE_ARCHIVE;
 const readHead=async()=>{try{const row=await O1(effective.XILE_DB,M1);return k1(row)&&row.epochId===query.epochId&&row.epochAt===query.epochAt&&row.version===query.worldVersion&&row.processedWorldMs===query.worldMs?{epochId:row.epochId,epochAt:row.epochAt,worldVersion:row.version,processedWorldMs:row.processedWorldMs,root:query.root}:null}catch{return null}};
 return xl5HistoricalMobilityDay1(env,query,{active,archive,readHead,namespace:O,calendar:H,validProgress:j,selectReport:E1,validClosure:J2,metrics:g,publicHash:R2,digest:w,parse:J});
}
`;
export function composeHistoricalMobilityDay1(host){
 if(sha(host)!==original||host.split(anchor).length!==2||host.includes('readHistoricalMobility('))throw Error('unexpected exact R877 private owner source');
 const candidate=host.replace(anchor,replacement)+append;
 if(undoHistoricalMobilityDay1(candidate)!==host)throw Error('inverse mismatch');
 return candidate;
}
export function undoHistoricalMobilityDay1(candidate){
 if(!candidate.endsWith(append)||candidate.split(replacement).length!==2)throw Error('unexpected historical mobility candidate');
 const host=candidate.slice(0,-append.length).replace(replacement,anchor);
 if(sha(host)!==original)throw Error('inverse baseline hash mismatch');
 return host;
}
