// A new combined pilot extends only the disposable seed. All named roles
// come from the occupation and workplace catalogs, never from a POP target.
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {occupationCurrency,occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {pilotSceneMap,pilotScenePath} from './world63-occupation-pilot-scene.mjs';
import {atDesk,city,deny,districtId,insideDoor,responseProfile,sector} from './world63-public-safety-authority.mjs';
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
// Optional extension of this same trial. The role, map identity, certificate,
// equipment desk and nominal pay are the existing fire/rescue profiles.
export const jointJobs = Object.freeze([...commandJobs,...['firefighter','rescue-worker'].map((key,i) => {
  const p = responseProfile('extra:'+key), n = commandJobs.length+i;
  return Object.freeze({n,index:shiftJobs.length+n,actorIndex:p.index,localId:p.localId,roleKey:p.key,
    kind:key,emergency:i ? 'flood' : 'fire',home:p.home,certificate:p.certificates[0],
    certificates:Object.freeze(p.certificates),wage:p.wage,branch:'fire',employerId:'pilot:'+pilotId+':fire',
    seat:Object.freeze(p.workPoint),desk:Object.freeze(atDesk.slice()),group:i+1});
})]);
const fireSchedule = Object.freeze([commandSchedule,...[750,765].map(startMinute =>
  Object.freeze({...commandSchedule,startMinute}))]);
export const commandRoster = phase => phase.joint ? jointJobs : commandJobs;
export const commandWindows = (phase,branch) => phase.joint && branch === 'fire' ? fireSchedule : [commandSchedule];
export const availableFor = (c,j) => j.emergency ? c.joint.stock[j.emergency] : j.branch === 'fire' ? c.kit : c.vest;
const branchJobs = (phase,branch) => commandRoster(phase).filter(j => j.branch === branch);
export function nominate(db,job,phase) {
  const policy = {id:job.employerId,city,districtId,sector,syntheticOnly:true,open:true,
    capacity:branchJobs(phase,job.branch).length,roleCatalog:catalog,
    roles:[{roleKey:job.roleKey,policy:{minAge:20,minEducation:12,minExperience:job.kind === 'chief' ? 6 : 2,
      rank:1,openings:1,capacity:1,certificates:[job.certificate]}}]};
  return shiftOwners(db,{policy,job}).coordinator;
}

export async function bootstrapCommand(db,approval,authority,api,spaces) {
  if (authority !== approvedCommandBootstrap) return deny('command-approval-required');
  const jobs = approval?.jobs, grant = approval?.joint;
  const roster = grant ? jointJobs : commandJobs;
  if (grant && (grant.approved !== true || grant.isolated !== true ||
      ![0,1].includes(grant.fire) || ![0,1].includes(grant.flood) ||
      !await db.prepare("SELECT 1 AS ok FROM sqlite_master WHERE type='trigger' AND name='pop_pilot_safety_shift_joint_gate'").first()))
    return deny('joint-approval-required');
  if (approval?.version !== commandVersion ||
      approval.approved !== true || approval.isolated !== true || !Array.isArray(jobs) ||
      jobs.length !== roster.length || roster.some((j,n) => jobs[n]?.roleKey !== j.roleKey ||
        jobs[n].certificate !== j.certificate || jobs[n].budget !== j.wage || jobs[n].capacity !== 1) ||
      ![0,1].includes(approval.vest) || ![0,1].includes(approval.kit) ||
      !await db.prepare("SELECT 1 AS ok FROM sqlite_master WHERE type='trigger' AND name='pop_pilot_safety_shift_command_gate'").first())
    return deny('command-approval-required');
  const writeAgreement = prepareAid(shiftScope,approval.agreement,approvedAidBootstrap);
  if (typeof writeAgreement !== 'function') return writeAgreement;
  const map = pilotSceneMap(), employers = [], surveys = {};
  const state = {phase:'aid',index:0,rows:[],vest:approval.vest,kit:approval.kit,checkouts:0};
  if (grant) {
    const supplied = {fire:grant.fire,flood:grant.flood};
    state.joint = {supplied,stock:{...supplied},used:{fire:0,flood:0},handoffs:[]};
  }
  for (const branch of ['police','fire']) {
    const station = safetyStation(map,city,branch), team = branchJobs(state,branch);
    for (const j of team) {
      if (!station || !safetyRole(j.roleKey) ||
          !verifySafetySeat(map,city,{kind:branch,key:j.roleKey,desk:j.seat},spaces) ||
          !pilotScenePath(map,station.room,city,insideDoor,j.desk)) return deny('command-workplace-required');
      if (j.n >= 2 && !j.emergency && !(surveys[j.kind] = surveyField(map,station,j))) return deny('command-route-required');
    }
    employers.push({...tag,id:team[0].employerId,city,districtId,sector,revision:1,capacity:team.length,
      open:true,hiring:true,existing:true,institution:'public',
      funding:{kind:'appropriation',sourceRef:pilotId+':isolated-'+branch,
        amount:team.reduce((sum,j) => sum+j.wage,0),isolated:true,approved:true},
      roles:team.map(j => ({key:j.roleKey,capacity:1,verifiedIncumbents:0,
        wagePerShift:j.wage,currency:occupationCurrency})),
      worksite:{city,sector,plotId:station.plotId,floor:1},
      desk:{source:'mapped-default-service-point',room:station.room,position:atDesk},
      shifts:commandWindows(state,branch),shiftMs});
  }
  const opened = await bootstrapShifts(db,approvedShiftBootstrap,
    {...shiftScope,approved:true,proofId:approval.proofId},api,{people:[...roster,guest],employers,catalog,state});
  if (!opened.ok) return opened;
  const authorized = await writeAgreement(db);
  if (!authorized.ok) return authorized;
  const config = await db.prepare(`INSERT INTO pop_pilot_safety_shift_command
    (epoch,version,initial_vest,initial_kit,surveys) VALUES(?,?,?,?,?) RETURNING epoch`)
    .bind(epoch,commandVersion,approval.vest,approval.kit,JSON.stringify(surveys)).first();
  return config?.epoch === epoch ? {...opened,offers:roster.length,activeLimit:4} : deny('command-seed-unavailable');
}
