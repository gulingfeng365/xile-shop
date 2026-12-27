// Fictional game housing planning only; not a quote, payment, title, or
// permission. Observed income must come from complete formal ledger periods.
export function residentialFit({householdSize,settlementClass,verifiedSleepingPlaces,verifiedAreaM2,observedMonthlyIncome,verifiedMonthlyRentQuote,modelGroup,modelAffordableRent}={}){
 const pos=x=>Number.isFinite(x)&&x>=0,knownSize=Number.isInteger(householdSize)&&householdSize>=1&&householdSize<=4,knownClass=['main','satellite','town','village','hamlet','dispersed'].includes(settlementClass),capacity=Number.isInteger(verifiedSleepingPlaces)&&verifiedSleepingPlaces>=1?verifiedSleepingPlaces:null;
 const actualIncome=observedMonthlyIncome?.authorityVerified===true&&observedMonthlyIncome.completePeriod===true&&observedMonthlyIncome.currency==='联邦币'&&pos(observedMonthlyIncome.amount)?observedMonthlyIncome.amount:null;
 const actualQuote=verifiedMonthlyRentQuote?.authorityVerified===true&&verifiedMonthlyRentQuote.period==='month'&&verifiedMonthlyRentQuote.currency==='联邦币'&&pos(verifiedMonthlyRentQuote.amount)?verifiedMonthlyRentQuote.amount:null;
 return {householdKind:knownSize?(householdSize===1?'single-person':'multi-person'):null,kinshipVerified:null,settlementClass:knownClass?settlementClass:null,verifiedIndependentBeds:capacity,verifiedAreaM2:pos(verifiedAreaM2)?verifiedAreaM2:null,physicallyFits:knownSize&&capacity!==null?capacity>=householdSize:null,
 observedHouseholdIncome:actualIncome,actualMonthlyRentQuote:actualQuote,actualAffordability30Percent:actualIncome!==null&&actualQuote!==null?actualQuote<=actualIncome*.3:null,
 modeledIncomeGroup:Number.isInteger(modelGroup)&&modelGroup>=0&&modelGroup<=5?modelGroup:null,modeledMonthlyAffordability:pos(modelAffordableRent)?modelAffordableRent:null,publicInitialOccupancyPayment:0,preferredLayout:knownSize?(householdSize===1?'single-person-independent-bed':'family-separate-sleeping-capacity-required'):null,
 incomeBasedForcedDistrict:false,modelIncomeAuthorizesPayment:false,authorizesOwnership:false,authorizesTransaction:false};
}
