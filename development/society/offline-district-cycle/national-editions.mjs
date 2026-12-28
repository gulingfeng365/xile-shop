// Ordered checkpoint history shared by SQLite, audit and read-only export.
// v3 had only household balances. v4 added permanent careers, v5 receipts,
// v6 temporary coverage, v7 civic grades, v8 joint purchases, v9 internal
// competitions, v10 first-portion priority for joint purchases and v11
// local voluntary gifts before second servings. v12 adds retail service
// shifts to the existing cover roster and one count to district reports.
// v13 separates opening wallets, food-service orders, and retail packs.
// v14 adds local last-mile delivery shifts and evening travel groups.
// v15 adds funded pensions, household income support and month-to-date totals.
// v16 interleaves retail queues across settlements at the same hunger priority.
// v17 carries each adult's own balance and funded salary across day boundaries.
export const currentEdition=17;
export const nameOf=v=>'c38-local-day-v'+v;
export const policy=nameOf(currentEdition);
const byName=new Map(Array.from({length:currentEdition-2},(_,i)=>[nameOf(i+3),i+3]));
export const editionOf=name=>byName.get(name)??0;
