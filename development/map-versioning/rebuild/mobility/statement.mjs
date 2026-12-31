import {seats} from '../../../../site/city2d-nation-data.js';
import {transferMs,monthlyLimit} from '../../../../site/city2d-rebuild-fares.js';
import {ensure,cityIndex,period} from './economy.mjs';
const codes=new Map(seats.map((v,i)=>[v.id,i]));
const totals=`SELECT mode,SUM(action='ride') passengerLegs,
 SUM(revenue) fares,SUM(dispatch) dispatch,SUM(maintenance) maintenance,SUM(wages) wages,
 SUM(reserve) reserved,SUM(revenue-dispatch-maintenance-wages) net
 FROM world63_transit_operations_v1
 WHERE epoch=?1 AND month=?2 AND firm=?3 AND (?4 IS NULL OR service=?4)
 GROUP BY mode ORDER BY mode`;
const history=`SELECT o.mode,o.service,o.motion_ms atMs,t.metres,t.paid,t.credit,t.capped,t.trial,o.firm
 FROM world63_transit_operations_v1 o JOIN world63_transit_tickets_v1 t ON t.ticket=o.event
 WHERE o.scope=?1 AND o.epoch=?2 ORDER BY o.seq DESC LIMIT 8`;
const unsettled=`SELECT MIN(result) claim,COALESCE(SUM(earned),0) amount FROM world63_transit_crews_v1
 WHERE scope=?1 AND epoch=?2 AND passed=1 AND paid IS NULL AND earned>0`;
export async function viewAccount({db,key,epoch,clock,firmAt,cardSnapshot,enabled},cityId,service){
 const city=codes.get(cityId);
 ensure(cityIndex(city));
 const month=period(clock.worldMs),operator=firmAt(city);
 const [rows,tickets,pending]=await Promise.all([
  operator?db.prepare(totals).bind(epoch,month,operator.id,service).all():{results:[]},
  service?{results:[]}:db.prepare(history).bind(key,epoch).all(),
  service?null:db.prepare(unsettled).bind(key,epoch).first()
 ]);
 const account=cardSnapshot();
 const connection=account.nextTransfer;
 const window=connection?Math.max(0,transferMs-(account.at-connection.at)):0;
 return {operator:operator?.name??null,active:enabled(city),service,rows:rows.results,month,
   ...service?{}:{card:{spent:account.spent,limit:monthlyLimit,window,mode:window?connection.mode:null},
    pending:pending?.amount??0,claim:pending?.claim??null,tickets:tickets.results.map(({firm,...r})=>({...r,operator:firmAt((firm-8)/12)?.name??null}))}};
}
