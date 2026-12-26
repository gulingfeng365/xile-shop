// Only synthetic pilot training attestations, never real teaching credentials
// or a new in-world librarian occupation. Base teacher follows the already
// approved independent teacher pilot qualification thresholds.
export const libraryRoles=Object.freeze({
 teacher:Object.freeze({minAge:22,minEducation:12,minExperience:2,certificate:'pilot-teacher'}),
 staff:Object.freeze({minAge:18,minEducation:12,minExperience:1,certificate:'pilot-library-circulation'})
});
export function libraryQualified(identity,role){
 const p=libraryRoles[role];
 return !!(p&&identity?.formal===false&&identity.synthetic===true&&Number.isSafeInteger(identity.age)&&identity.age>=p.minAge&&identity.age<65&&
 Number.isSafeInteger(identity.education)&&identity.education>=p.minEducation&&Number.isSafeInteger(identity.experience)&&identity.experience>=p.minExperience&&
 Array.isArray(identity.certificates)&&identity.certificates.includes(p.certificate));
}
