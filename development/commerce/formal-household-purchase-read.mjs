import {createFormalHouseholdPurchaseReader,familyShoppingReadAuthority} from './formal-household-purchase-read-core.mjs';
import {readPrivateFormalFamilyRoster} from '../society/world63-family-vehicle-feed.mjs';
import {quote as quoteFirm} from '../society/model.mjs';
import {firmFoodOffer,enterpriseFoodOffer,householdShoppingNeeds,planHouseholdShopping} from './household-shopping.mjs';
// Private entry only; callers must be actual domain owners. No HTTP or data writes.
// Owner functions are intentionally required until current authoritative budget,
// shared meal inventory, housing, physical and hours owners can produce proofs.
export function createOfficialHouseholdPurchaseReader(owners,authority){
 if(authority!==familyShoppingReadAuthority)return null;
 return createFormalHouseholdPurchaseReader({
  readBudget:owners?.readBudget,readHousing:owners?.readHousing,readMealInventory:owners?.readMealInventory,readPresence:owners?.readPresence,readDoors:owners?.readDoors,
  readFamily:readPrivateFormalFamilyRoster,quoteFirm,firmFoodOffer,enterpriseFoodOffer,householdShoppingNeeds,planHouseholdShopping
 },authority);
}
