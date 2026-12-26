// A new combined pilot extends only the disposable seed. All named roles
// come from the occupation and workplace catalogs, never from a POP target.
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {occupationCurrency,occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {pilotSceneMap,pilotScenePath} from './world63-occupation-pilot-scene.mjs';
import {atDesk,city,deny,districtId,insideDoor,sector} from './world63-public-safety-authority.mjs';
import {approvedShiftBootstrap,bootstrapShifts,shiftJobs,shiftScope,shiftOwners}
  from './world63-public-safety-shift-authority.mjs';
import {approvedAidBootstrap,prepareAid} from './world63-public-safety-aid-authority.mjs';
import {fieldJobs,guest} from './world63-public-safety-field-authority.mjs';
import {surveyField} from './world63-public-safety-field-operations.mjs';
import {verifySafetySeat} from './world63-public-safety-workplaces.mjs';
import {safetyRole,safetyStation} from './world63-public-safety-planning.mjs';

export const approvedCommandBootstrap = Symbol('offline-integrated-public-safety');
export const commandVersion = 'isolated-command-v1';
const {pilotId,epoch} = shiftScope;
const tag = {scope:occupationEconomyScope,formal:false};
const catalog = roleCatalogForSector(sector);
const roster = [
  {roleKey:'extra:dispatch-operator',kind:'operator',actorIndex:4904,localId:'local-10633-10694-1',
    certificate:'pilot-dispatch-intake',home:'road-891063837',wage:14,branch:'police',seat:[420,153]},
  {roleKey:'base:4',kind:'chief',actorIndex:4905,localId:'local-10633-10693-1',
    certificate:'pilot-attendance-review',home:'road-890980521',wage:safetyRole('base:4').modeledPay,
    branch:'police',seat:[704,297]},
  fieldJobs[0],fieldJobs[2],fieldJobs[1]
];
export const commandJobs = Object.freeze(roster.map((j,n) => {
  const seat = j.seat ?? (j.branch === 'fire' ? [107,297] : [107,244]);
  return Object.freeze({...j,index:n+shiftJobs.length,n,seat:Object.freeze(seat),
    desk:Object.freeze(j.seat ?? atDesk.slice()),
    employerId:'pilot:'+pilotId+':'+(j.branch === 'fire' ? 'fire' : 'support')});
}));
export const commandSchedule = Object.freeze({startMinute:720,durationMinutes:shiftMs/60000});
const branchJobs = branch => commandJobs.filter(j => j.branch === branch);
export function nominate(db,job) {
  const policy = {id:job.employerId,city,districtId,sector,syntheticOnly:true,open:true,
    capacity:branchJobs(job.branch).length,roleCatalog:catalog,
    roles:[{roleKey:job.roleKey,policy:{minAge:20,minEducation:12,minExperience:job.kind === 'chief' ? 6 : 2,
      rank:1,openings:1,capacity:1,certificates:[job.certificate]}}]};
  return shiftOwners(db,{policy,job}).coordinator;
}

export async function bootstrapCommand(db,approval,authority,api,spaces) {
  const jobs = approval?.jobs;
  if (authority !== approvedCommandBootstrap || approval?.version !== commandVersion ||
      approval.approved !== true || approval.isolated !== true || !Array.isArray(jobs) ||
      jobs.length !== commandJobs.length || commandJobs.some((j,n) => jobs[n]?.roleKey !== j.roleKey ||
        jobs[n].certificate !== j.certificate || jobs[n].budget !== j.wage || jobs[n].capacity !== 1) ||
      ![0,1].includes(approval.vest) || ![0,1].includes(approval.kit) ||
      !await db.prepare("SELECT 1 AS ok FROM sqlite_master WHERE type='trigger' AND name='pop_pilot_safety_shift_command_gate'").first())
    return deny('command-approval-required');
  const writeAgreement = prepareAid(shiftScope,approval.agreement,approvedAidBootstrap);
  if (typeof writeAgreement !== 'function') return writeAgreement;
  const map = pilotSceneMap(), employers = [], surveys = {};
  for (const branch of ['police','fire']) {
    const station = safetyStation(map,city,branch), team = branchJobs(branch);
    for (const j of team) {
      if (!station || !safetyRole(j.roleKey) ||
          !verifySafetySeat(map,city,{kind:branch,key:j.roleKey,desk:j.seat},spaces) ||
          !pilotScenePath(map,station.room,city,insideDoor,j.desk)) return deny('command-workplace-required');
      if (j.n >= 2 && !(surveys[j.kind] = surveyField(map,station,j))) return deny('command-route-required');
    }
    employers.push({...tag,id:team[0].employerId,city,districtId,sector,revision:1,capacity:team.length,
      open:true,hiring:true,existing:true,institution:'public',
      funding:{kind:'appropriation',sourceRef:pilotId+':isolated-'+branch,
        amount:team.reduce((sum,j) => sum+j.wage,0),isolated:true,approved:true},
      roles:team.map(j => ({key:j.roleKey,capacity:1,verifiedIncumbents:0,
        wagePerShift:j.wage,currency:occupationCurrency})),
      worksite:{city,sector,plotId:station.plotId,floor:1},
      desk:{source:'mapped-default-service-point',room:station.room,position:atDesk},
      shifts:[commandSchedule],shiftMs});
  }
  const state = {phase:'aid',index:0,rows:[],vest:approval.vest,kit:approval.kit,checkouts:0};
  const opened = await bootstrapShifts(db,approvedShiftBootstrap,
    {...shiftScope,approved:true,proofId:approval.proofId},api,{people:[...commandJobs,guest],employers,catalog,state});
  if (!opened.ok) return opened;
  const authorized = await writeAgreement(db);
  if (!authorized.ok) return authorized;
  const config = await db.prepare(`INSERT INTO pop_pilot_safety_shift_command
    (epoch,version,initial_vest,initial_kit,surveys) VALUES(?,?,?,?,?) RETURNING epoch`)
    .bind(epoch,commandVersion,approval.vest,approval.kit,JSON.stringify(surveys)).first();
  return config?.epoch === epoch ? {...opened,offers:commandJobs.length,activeLimit:4} : deny('command-seed-unavailable');
}
