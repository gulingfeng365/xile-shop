import {accountUses,firstYearUses} from '../src/pl-uses.mjs';
import macro from './poland-na.json' with {type:'json'};
import detail from './poland-sectors.json' with {type:'json'};
import operating from '../evidence/industry-operating.json' with {type:'json'};
import bridge from '../evidence/capital-bridge.json' with {type:'json'};

export function report(){
  for(const [year,inputs] of Object.entries(detail.years))accountUses(macro.years[year],inputs);
  const result=firstYearUses(macro.years[2025],detail.years[2025],operating.trial,
    bridge.scenarios.find(q=>q.policy==='operating'));
  return {referenceYear:2025,scope:'isolated scenario',referenceUnit:'PLN',modelUnit:'cent-v2',
    perPersonUnit:'PLN and federal coins',...result};
}
if(import.meta.main)console.log(JSON.stringify(report(),null,2));
