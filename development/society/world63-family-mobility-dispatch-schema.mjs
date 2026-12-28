// Derived work list only. Owners still authorize each order, the bank
// still owns every amount, and no synthetic population is enumerated.
import {dealerNotes as notes,dealerGrants as grants} from './world63-family-mobility-credit-schema.mjs';
export const familyQueue='world63_family_dispatch_v1';
const jobs=familyQueue,orders='world63_family_market_v1',sold='world63_family_stock_sales_v1',cancel='world63_family_market_cancel_v1';
const addBuyer=where=>`INSERT INTO ${jobs}(epoch_id,epoch_at,manifest_id,city,kind,ref,ready)
 SELECT a.epoch_id,a.epoch_at,a.manifest_id,json_extract(a.terms,'$.city'),'buyer',a.approval,0
 FROM ${orders} a WHERE a.source_kind='generated-npc' AND ${where}
  AND NOT EXISTS(SELECT 1 FROM ${cancel} WHERE approval=a.approval)
  AND NOT EXISTS(SELECT 1 FROM ${sold} WHERE approval=a.approval)`;
const addDebt=where=>`INSERT INTO ${jobs}(epoch_id,epoch_at,manifest_id,city,kind,ref,ready)
 SELECT c.epoch_id,c.epoch_at,a.manifest_id,c.city,'payment',c.contract,c.next_ms FROM ${notes} c
 JOIN ${grants} g USING(contract) JOIN ${orders} a USING(approval) WHERE c.closed_ms IS NULL AND ${where}`;
export const familyDispatchSchema=Object.freeze([
 `CREATE TABLE ${jobs}(
  id INTEGER PRIMARY KEY AUTOINCREMENT,epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,manifest_id TEXT NOT NULL,
  city INTEGER NOT NULL CHECK(city BETWEEN 0 AND 62),kind TEXT NOT NULL CHECK(kind IN ('buyer','payment')),
  ref TEXT NOT NULL,ready INTEGER NOT NULL,revision INTEGER NOT NULL DEFAULT 0,
  lease_until INTEGER NOT NULL DEFAULT 0,attempts INTEGER NOT NULL DEFAULT 0,last_result TEXT,UNIQUE(kind,ref))`,
 ...['national','city'].map(level=>`CREATE INDEX world63_family_dispatch_${level}_v1
  ON ${jobs}(epoch_id,epoch_at,manifest_id,${level==='city'?'city,':''}kind,ready,id)`),
 `CREATE TRIGGER world63_family_dispatch_add_v1 AFTER INSERT ON ${orders} WHEN NEW.source_kind='generated-npc'
  BEGIN ${addBuyer('a.approval=NEW.approval')}; END`,
 ...[cancel,sold].map((name,i)=>`CREATE TRIGGER world63_family_dispatch_remove_${i}_v1 AFTER INSERT ON ${name}
  BEGIN DELETE FROM ${jobs} WHERE kind='buyer' AND ref=NEW.approval; END`),
 `CREATE TRIGGER world63_family_dispatch_open_v1 AFTER INSERT ON ${notes}
  BEGIN ${addDebt('c.contract=NEW.contract')}; END`,
 `CREATE TRIGGER world63_family_dispatch_next_v1 AFTER UPDATE ON ${notes} BEGIN
   DELETE FROM ${jobs} WHERE kind='payment' AND ref=OLD.contract;
   ${addDebt('c.contract=NEW.contract')};
 END`,
 // For an audited snapshot that already has pending decisions. Initial
 // installation only. Regular dispatch always seeks the due indexes.
 addBuyer('1'),addDebt('1')
]);
