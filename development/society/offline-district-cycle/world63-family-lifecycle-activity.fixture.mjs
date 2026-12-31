// Synthetic inputs for isolated family / transit / local services scenarios.
export function familyActivityFixture(worldMs,[west='D1',east='D2']=[]) {
  const world={epochId:'synthetic.activity',epochAt:0,worldVersion:1,processedWorldMs:worldMs};
  const links=[], members=[], bindings=[];
  for(const [i,district] of [west,east].entries()) {
    const cid=i===0?'A':'B', household='family-'+cid, homeId='flat-'+cid;
    const assignmentId='shift-'+cid;
    for(const employee of [true,false]) {
      members.push({...world,ordinal:members.length+1,materialized:true,registeredCid:employee?cid:'child-'+cid,
        registeredGeneration:1,sourceKind:'generated-npc',overlayRevision:1,retired:false,spouseCid:null,
        sourceBirthMs:worldMs-(employee?35:10)*365*86400000,
        current:{household,homeId,district,lifeState:'active',attendance:null,occupation:employee?
          {assignmentId,employerId:'shop-'+cid,sector:3,roleKey:'clerk'}:null}});
    }
    links.push({...world,ok:true,contract:'initialized-household-existing-housing-link-v1',
      readOnly:true,writes:0,authorizesHousingRights:false,actorStatus:[],originDistrict:district,
      households:[{reference:household,actualHouseholdId:household,actualHouseholdVerified:true,
        basis:'canonical-current-registered-household',actualHouseholdOccupancyVerified:true,
        currentTenure:'public-occupancy',actualBeds:2,memberCount:2,actualLifeMembers:2,
        actualHome:homeId,matchCandidate:null}]});
    bindings.push({cid,generation:1,assignmentId,homeId,district,
      outbound:{service:'work',from:'home',to:'job',atMs:worldMs},
      inbound:{service:'home',from:'job',to:'home',atMs:worldMs+10*3600000}});
  }
  const seed={...world,synthetic:true,formal:false,rosterVerified:true,retirementAge:65,
    members,housingLinks:links};
  return {seed,bindings};
}
