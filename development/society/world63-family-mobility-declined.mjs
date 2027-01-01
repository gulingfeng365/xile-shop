// Only an explicit market or lender rejection permits the NPC to compare
// the next offer. Reader, ledger, parsing and infrastructure faults abort.
export class FamilyOfferDeclined extends Error {}
