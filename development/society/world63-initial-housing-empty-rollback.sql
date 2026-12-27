-- BEFORE ACTIVATION ONLY. First confirm all 8 new tables are empty and no
-- actual identity/residence writes by this candidate; disable owner and revert
-- the exact birth source before dropping these tables. If any scope/household/
-- unit/allocation receipt exists, do NOT run this file; revoke batch and retain
-- guards and immutable history; lawful forward release only.
-- Required separate preflight (must return zero):
-- SELECT (SELECT count(*) FROM world63_residential_unit_registration_v1)+(SELECT count(*) FROM world63_residential_family_assignment_v1)+(SELECT count(*) FROM world63_residential_urban_limit_v1)+(SELECT count(*) FROM world63_residential_urban_home_class_v1)+(SELECT count(*) FROM world63_residential_urban_quota_use_v1)+(SELECT count(*) FROM world63_c38_initial_household_receipt_v1)+(SELECT count(*) FROM world63_initial_housing_batch_approval_v1)+(SELECT count(*) FROM world63_initial_housing_batch_revocation_v1) AS records;
DROP TRIGGER IF EXISTS world63_initial_housing_batch_revocation_v1_delete_guard;
DROP TRIGGER IF EXISTS world63_initial_housing_batch_revocation_v1_update_guard;
DROP TRIGGER IF EXISTS world63_initial_housing_batch_approval_v1_delete_guard;
DROP TRIGGER IF EXISTS world63_initial_housing_batch_approval_v1_update_guard;
DROP TRIGGER IF EXISTS world63_residential_assignment_batch_required_v1;
DROP TRIGGER IF EXISTS world63_c38_initial_household_batch_required_v1;
DROP TRIGGER IF EXISTS world63_residential_batch_registration_required_v1;
DROP TRIGGER IF EXISTS world63_initial_housing_batch_approval_guard_v1;
DROP TRIGGER IF EXISTS world63_c38_initial_household_immutable_delete_v1;
DROP TRIGGER IF EXISTS world63_c38_initial_household_immutable_update_v1;
DROP TRIGGER IF EXISTS world63_c38_initial_household_guard_v1;
DROP TRIGGER IF EXISTS world63_residential_urban_quota_use_v1_delete_guard;
DROP TRIGGER IF EXISTS world63_residential_urban_quota_use_v1_update_guard;
DROP TRIGGER IF EXISTS world63_residential_urban_home_class_v1_delete_guard;
DROP TRIGGER IF EXISTS world63_residential_urban_home_class_v1_update_guard;
DROP TRIGGER IF EXISTS world63_residential_urban_limit_v1_delete_guard;
DROP TRIGGER IF EXISTS world63_residential_urban_limit_v1_update_guard;
DROP TRIGGER IF EXISTS world63_residential_assignment_quota_required_v1;
DROP TRIGGER IF EXISTS world63_residential_urban_quota_use_guard_v1;
DROP TRIGGER IF EXISTS world63_residential_pop_address_update_guard_v1;
DROP TRIGGER IF EXISTS world63_residential_pop_address_insert_guard_v1;
DROP TRIGGER IF EXISTS world63_residential_native_address_update_guard_v1;
DROP TRIGGER IF EXISTS world63_residential_native_address_insert_guard_v1;
DROP TRIGGER IF EXISTS world63_residential_family_assignment_immutable_delete_v1;
DROP TRIGGER IF EXISTS world63_residential_family_assignment_immutable_update_v1;
DROP TRIGGER IF EXISTS world63_residential_family_assignment_guard_v1;
DROP TRIGGER IF EXISTS world63_residential_unit_registration_immutable_delete_v1;
DROP TRIGGER IF EXISTS world63_residential_unit_registration_immutable_update_v1;
DROP TRIGGER IF EXISTS world63_residential_unit_registration_guard_v1;
DROP TABLE IF EXISTS world63_initial_housing_batch_revocation_v1;
DROP TABLE IF EXISTS world63_initial_housing_batch_approval_v1;
DROP TABLE IF EXISTS world63_c38_initial_household_receipt_v1;
DROP TABLE IF EXISTS world63_residential_urban_quota_use_v1;
DROP TABLE IF EXISTS world63_residential_urban_home_class_v1;
DROP TABLE IF EXISTS world63_residential_urban_limit_v1;
DROP TABLE IF EXISTS world63_residential_family_assignment_v1;
DROP TABLE IF EXISTS world63_residential_unit_registration_v1;
