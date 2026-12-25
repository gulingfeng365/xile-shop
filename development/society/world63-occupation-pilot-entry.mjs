// Worker-only module entry for the dedicated POP occupation pilot runtime.
// No HTTP listener or DB bootstrap occurs at import.
export {createOccupationPilotRuntime} from './world63-occupation-pilot-runtime.mjs';
import {occupationCapacityPlan} from './world63-occupation-roster.mjs';
export function occupationPilotBuildScope(){
 const p=occupationCapacityPlan();
 return {formal:false,scope:p.scope,cities:p.cities.length,districts:p.cities.reduce((n,c)=>n+c.occupations[0].districts.length,0),population:p.totalPopulation};
}

export {readTrialCity2ApprovedConfig} from './world63-occupation-trial-city2-bootstrap.mjs';
