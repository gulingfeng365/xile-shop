import {quoteTransitFare} from './effect.mjs';

const SCOPE='xile-local',KIND='transit.fare.multiplier.v1';
const integer=n=>Number.isSafeInteger(n)&&n>=0;
// One read statement holds one database snapshot for clock, approved tariff and
// certified government effects. Rows from the write-side verifier are the only
// source of discounts; caller input supplies only server-validated schedule legs.
const BASIS=`WITH
 clock AS (SELECT world_ms FROM xile_world_now LIMIT 2),
 effects AS (SELECT execution_digest,scope,kind,multiplier_bp,effective_ms,ends_ms
             FROM xile_verified_site_effect_v1 WHERE scope=?1 AND kind=?2),
 tariffs AS (SELECT id,revision,scope,minor_per_line,effective_ms,ends_ms
             FROM xile_transit_fare_tariff_v1 WHERE scope=?1)
 SELECT w.world_ms,
  (SELECT json_group_array(json_object('approvedId',id,'revision',revision,'scope',scope,
     'minorPerLine',json(minor_per_line)))
   FROM (SELECT * FROM tariffs WHERE effective_ms<=w.world_ms AND w.world_ms<ends_ms LIMIT 2)) AS tariffs,
  (SELECT json_group_array(json_object('executionDigest',execution_digest,'scope',scope,'kind',kind,
     'multiplierBp',multiplier_bp,'effectiveAt',effective_ms,'endsAt',ends_ms))
   FROM (SELECT * FROM effects WHERE effective_ms<=w.world_ms AND w.world_ms<ends_ms LIMIT 2)) AS effects,
  EXISTS(SELECT 1 FROM effects WHERE effective_ms>w.world_ms) AS scheduled,
  EXISTS(SELECT 1 FROM effects WHERE ends_ms<=w.world_ms) AS expired
 FROM clock w`;

export function makeD1TransitFareReader(db){
 if(typeof db?.prepare!=='function')throw Error('INVALID_TRANSIT_QUOTE_STORE');
 return async function readFareQuote({scope,legs}){
  if(scope!==SCOPE)throw Error('INVALID_TRANSIT_QUOTE_SCOPE');
  const {results}=await db.prepare(BASIS).bind(scope,KIND).all();
  if(results?.length!==1||!integer(results[0].world_ms))throw Error('INVALID_TRANSIT_WORLD_TIME');
  const row=results[0],worldNowMs=row.world_ms;
  const tariffs=JSON.parse(row.tariffs),effects=JSON.parse(row.effects);
  if(tariffs.length>1||effects.length>1)throw Error('AMBIGUOUS_TRANSIT_PRICING_BASIS');
  const policyPhase=effects.length?'active':row.scheduled?'scheduled':row.expired?'expired':'none';
  const baseline={scope,worldNowMs,policyPhase};
  const tariff=tariffs[0];
  if(!tariff)return {...baseline,status:'tariff-unavailable',quote:null};
  try{
   return {...baseline,status:'quoted',quote:await quoteTransitFare({scope,legs,tariff,verifiedEffects:effects,worldNowMs})};
  }catch(error){
   if(error.message!=='BASE_FARE_UNAVAILABLE')throw error;
   return {...baseline,status:'base-fare-unavailable',quote:null};
  }
 };
}
