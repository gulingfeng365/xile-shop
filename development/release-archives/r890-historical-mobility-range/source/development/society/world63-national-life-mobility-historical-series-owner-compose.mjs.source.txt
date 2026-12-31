import {createHash} from 'node:crypto';
const original='068a6a2d22fed7419075d8e716af446a80f013731e8cbf1ab1a40ea2fb2378fe',sha=s=>createHash('sha256').update(s).digest('hex');
const p='export class NationalLifeEconomy extends V1 {async readEconomy(query){return xl5OfficialModelFrame(this.env,query)} async readTrend(query){return xl5OfficialModelTrend(this.env,query)} async readHistoricalMobility(query){return xl5ModelMobilityRead(this.env,query)}}',q=p.slice(0,-1)+' async readHistoricalMobilitySeries(query){return xl5ModelMobilitySeriesRead(this.env,query)}}';
const append=`
async function xl5ModelMobilitySeriesRead(env,query){
 if(!query)return null;
 const active=()=>R(env)&&env.WORLD63_NATIONAL_LIFE_VIEW===a2&&env.WORLD63_NATIONAL_LIFE_SOURCE===query.root&&env.WORLD63_NATIONAL_LIFE_EPOCH_ID===query.epochId&&env.WORLD63_NATIONAL_LIFE_EPOCH_AT===String(query.epochAt);
 if(!active())return null;
 const effective=Y2(env);if(!effective)return null;
 const archive=effective.WORLD63_NATIONAL_LIFE_ARCHIVE;
 const readHead=async()=>{try{const row=await O1(effective.XILE_DB,M1);return k1(row)&&row.epochId===query.epochId&&row.epochAt===query.epochAt&&row.version===query.worldVersion&&row.processedWorldMs===query.worldMs?{epochId:row.epochId,epochAt:row.epochAt,worldVersion:row.version,processedWorldMs:row.processedWorldMs,root:query.root}:null}catch{return null}};
 try{
  const [m,data]=await Promise.all([import('./world63-national-life-mobility-historical-series.mjs'),import('./world63-national-life-mobility-historical-series-data.mjs')]);
  if(!active())return null;
  const reader=m.createHistoricalMobilitySeriesReader({manifestBytes:new TextEncoder().encode(data.manifestJson),expectedManifestDigest:data.manifestDigest,active,archive,readHead,namespace:O,calendar:H,validProgress:j,selectReport:E1,validClosure:J2,metrics:g,publicHash:R2},m.historicalMobilitySeriesAuthority);
  return reader?await reader(query,m.historicalMobilitySeriesAuthority):null;
 }catch{return null}
}
`;
export function composeHistoricalSeriesOwner(host){if(sha(host)!==original||host.split(p).length!==2||host.includes('readHistoricalMobilitySeries('))throw Error('wrong exact historical owner host');const candidate=host.replace(p,q)+append;if(undoHistoricalSeriesOwner(candidate)!==host)throw Error('inverse');return candidate}
export function undoHistoricalSeriesOwner(candidate){if(!candidate.endsWith(append)||candidate.split(q).length!==2)throw Error('bad series candidate inverse');const host=candidate.slice(0,-append.length).replace(q,p);if(sha(host)!==original)throw Error('inverse pin');return host}
