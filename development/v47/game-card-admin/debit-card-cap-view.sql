-- Canonical read model: at most one effective debit card for each player and bank.
-- Owner audit actions are receipts, never card records.
CREATE VIEW IF NOT EXISTS xile_active_game_debit_card_by_bank_v1 AS
 SELECT a.user_id,'yuandan' AS bank_id FROM bank_accounts a
  WHERE COALESCE((SELECT n.action FROM xile_game_card_admin_v1 n
     WHERE n.target_uid=a.user_id AND n.kind='bank' ORDER BY n.seq DESC LIMIT 1),'issue')='issue'
 UNION ALL
 SELECT p.user_id,p.bank_id FROM xile_partner_game_bank_opening_v1 p
  WHERE (SELECT a.action FROM xile_partner_game_card_admin_v1 a
     WHERE a.target_uid=p.user_id AND a.bank_id=p.bank_id AND a.kind='bank' ORDER BY a.seq DESC LIMIT 1)='issue';
