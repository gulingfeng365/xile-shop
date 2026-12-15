CREATE TABLE IF NOT EXISTS xile_partner_bank_capital_seed_v1 (
 operation_id TEXT PRIMARY KEY CHECK(operation_id='partner-bank-opening-capital-20261215'),
 authorization_ref TEXT NOT NULL UNIQUE CHECK(length(authorization_ref) BETWEEN 10 AND 100),
 created_at TEXT NOT NULL,
 wallet_touched INTEGER NOT NULL DEFAULT 0 CHECK(wallet_touched=0),
 loan_each INTEGER NOT NULL CHECK(loan_each=4000),
 credit_each INTEGER NOT NULL CHECK(credit_each=1000),
 first_wangxian_rate_bp INTEGER NOT NULL CHECK(first_wangxian_rate_bp=100),
 first_xueyang_rate_bp INTEGER NOT NULL CHECK(first_xueyang_rate_bp=200),
 first_wangxian_principal_cap INTEGER NOT NULL CHECK(first_wangxian_principal_cap=300),
 first_xueyang_principal_cap INTEGER NOT NULL CHECK(first_xueyang_principal_cap=600),
 issuance_total INTEGER GENERATED ALWAYS AS (2*(loan_each+credit_each)) STORED
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_partner_bank_capital_seed_guard_v1 BEFORE INSERT ON xile_partner_bank_capital_seed_v1
WHEN NOT EXISTS(SELECT 1 FROM xile_partner_bank_capital_seed_v1 WHERE operation_id=NEW.operation_id)
BEGIN
 SELECT RAISE(ABORT,'existing issuer capital; no funding performed')
 WHERE EXISTS (SELECT 1 FROM xile_partner_loan_products_v1 WHERE bank_id IN ('wangxian','xueyang'))
    OR EXISTS (SELECT 1 FROM xile_partner_credit_reserve_v1 WHERE bank_id IN ('wangxian','xueyang'));
END;
CREATE TRIGGER IF NOT EXISTS xile_partner_bank_capital_seed_apply_v1 AFTER INSERT ON xile_partner_bank_capital_seed_v1
BEGIN
 INSERT INTO xile_partner_loan_products_v1(bank_id,revision,rate_bp,max_principal,liquidity,enabled)
 VALUES ('wangxian',1,NEW.first_wangxian_rate_bp,NEW.first_wangxian_principal_cap,NEW.loan_each,1),
        ('xueyang',1,NEW.first_xueyang_rate_bp,NEW.first_xueyang_principal_cap,NEW.loan_each,1);
 INSERT INTO xile_partner_credit_reserve_v1(bank_id,available) VALUES('wangxian',NEW.credit_each),('xueyang',NEW.credit_each);
END;
CREATE TRIGGER IF NOT EXISTS xile_partner_bank_capital_seed_no_update_v1 BEFORE UPDATE ON xile_partner_bank_capital_seed_v1
BEGIN SELECT RAISE(ABORT,'immutable bank capital issuance'); END;
CREATE TRIGGER IF NOT EXISTS xile_partner_bank_capital_seed_no_delete_v1 BEFORE DELETE ON xile_partner_bank_capital_seed_v1
BEGIN SELECT RAISE(ABORT,'immutable bank capital issuance'); END;
