// XL-MAP-02 D functional expansion programmes, not legal or engineering approvals.
// Real reference room sizes are distinguished from game planning assumptions.
const refs=Object.freeze({
 teaching:'https://assets.publishing.service.gov.uk/media/5f23ec238fa8f57acac33720/BB103_Area_Guidelines_for_Mainstream_Schools.pdf#page=16',
 clinical:'https://www.england.nhs.uk/wp-content/uploads/2021/05/HBN_11-01_Final.pdf#page=25',
 logistics:'https://www.osha.gov/etools/powered-industrial-trucks/workplace/narrow-aisles'
});
const space=(use,areaM2,reference=null)=>({use,areaM2,basis:reference?'reference-room-or-aisle-example':'game-planning-assumption',reference});
const floor=(level,spaces,commonM2,equipmentM2)=>({level,spaces,commonM2,equipmentM2,
 grossM2:spaces.reduce((n,x)=>n+x.areaM2,0)+commonM2+equipmentM2});
export const programmes={
 shop:[floor(1,[space('sales',50),space('stock',20),space('counter',8)],16,6)],
 office:[floor(1,[space('workstations',60),space('meeting',20),space('reception',15)],20,10)],
 civic:[floor(1,[space('public-desk',36),space('waiting',24),space('records',20)],20,10)],
 school:[floor(1,[space('classroom',62,refs.teaching),space('classroom',62,refs.teaching),space('administration',20),space('toilet',20)],55,25),
   floor(2,[space('classroom',62,refs.teaching),space('classroom',62,refs.teaching),space('learning-resources',40)],50,20)],
 higherEducation:[floor(1,[space('seminar',62),space('library',80),space('student-services',40)],60,28),
   floor(2,[space('seminar',62),space('laboratory',100),space('staff',40)],60,25)],
 clinic:[floor(1,[space('consulting-examination',16,refs.clinical),space('consulting-examination',16,refs.clinical),space('waiting',30),space('clean-utility',16,refs.clinical),space('dirty-utility',12,refs.clinical)],35,15)],
 hospital:[floor(1,[space('consulting-examination',16,refs.clinical),space('consulting-examination',16,refs.clinical),space('treatment',16,refs.clinical),space('waiting',60),space('diagnostic',70),space('service-access',60)],80,35),
   floor(2,[space('patient-room',30),space('patient-room',30),space('patient-room',30),space('nurse-station',24),space('clean-utility',16,refs.clinical),space('dirty-utility',12,refs.clinical)],70,30)],
 industrial:[floor(1,[space('production',240),space('warehouse',120),space('loading',60),space('aisle-example-3.658m-by-15m',54.87,refs.logistics)],90,50)],
 logistics:[floor(1,[space('freight-handling',160),space('stock',120),space('loading',80),space('aisle-example-3.658m-by-15m',54.87,refs.logistics)],70,40)],
 terminal:[floor(1,[space('waiting',180),space('ticketing',35),space('platform-access',120),space('baggage',50)],85,40)],
 airport:[floor(1,[space('check-in',120),space('screening',100),space('waiting',200),space('baggage',100)],170,60)]
};
export function programmeFor(record){
 if(record.terminalMode==='航空')return 'airport';
 if(record.terminalMode==='高铁')return 'terminal';
 if(record.sector===7)return 'industrial';
 if(record.sector===8)return 'logistics';
 if(record.sector===4)return 'hospital';
 if(record.sector===5)return 'higherEducation';
 if(record.use==='education')return Number.isSafeInteger(record.schoolStage)&&record.schoolStage>=3?'higherEducation':'school';
 if(record.use==='healthcare')return 'clinic';
 if(record.use==='retail')return 'shop';
 if(record.use==='office')return 'office';
 if(record.use==='civic')return 'civic';
 return null;
}
export function assessProgramme(record){
 const key=programmeFor(record),floors=programmes[key];
 if(!floors)return null;
 // Max floor envelope, not merely first-floor area: all programme floors
 // need room, and folded upper floors cannot replace ground logistics.
 const requiredEnvelopeM2=Math.max(...floors.map(f=>f.grossM2));
 const requiredGrossM2=floors.reduce((n,f)=>n+f.grossM2,0);
 const measured=record.footprintM2;
 const deficit=Number.isFinite(measured)&&measured>0?Math.max(0,requiredEnvelopeM2-measured):null;
 return {id:record.id,programme:key,requiredEnvelopeM2,requiredGrossM2,proposalFloors:floors.length,
   observedFootprintM2:measured??null,scenarioFootprintShortfallM2:deficit,
   candidateGroundEnvelopeInsufficient:deficit===null?null:deficit>0,
   mappedEnvelopeCanFitScenario:deficit===null?null:deficit===0,
   observedStoreysInsufficient:Number.isInteger(record.mappedLevels)?record.mappedLevels<floors.length:null,
   crossParcelReviewNeeded:deficit===null?null:requiredEnvelopeM2>35*30||deficit>0,
   actualFunctionalFit:null,actualOperatingCapacity:null,scope:'candidate-space-programme-only'};
}
export function assessDistrictProgrammes(survey){
 if(survey?.scope!=='source-map-atlas-catalogues-and-design-settlement-samples-only'||survey.districts.length!==296)throw Error('wrong-survey-scope');
 return survey.districts.map(d=>{
   const rows=d.buildings.map(assessProgramme).filter(Boolean);
   return {district:d.district,city:d.city,observedBuildings:d.buildings.length,
    programmeRows:rows,insufficientEnvelopeCount:rows.filter(r=>r.candidateGroundEnvelopeInsufficient===true).length,
    crossParcelReviewCount:rows.filter(r=>r.crossParcelReviewNeeded===true).length,actualOperatingCapacity:null};
 });
}
