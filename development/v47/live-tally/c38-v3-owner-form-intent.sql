CREATE TABLE IF NOT EXISTS xile_c38_v3_owner_form_intent (
 election_id TEXT PRIMARY KEY REFERENCES xile_ref_national_drafts(election_id),
 roster_id TEXT NOT NULL,
 npc_manifest TEXT NOT NULL CHECK(length(npc_manifest)=64 AND npc_manifest NOT GLOB '*[^a-f0-9]*'),
 authority_pin TEXT NOT NULL CHECK(length(authority_pin)=64 AND authority_pin NOT GLOB '*[^a-f0-9]*'),
 request_digest TEXT NOT NULL CHECK(length(request_digest)=64 AND request_digest NOT GLOB '*[^a-f0-9]*'),
 private_seed TEXT NOT NULL CHECK(length(private_seed)=64 AND private_seed NOT GLOB '*[^a-f0-9]*'),
 options_json TEXT NOT NULL CHECK(json_valid(options_json) AND json_type(options_json)='array'),
 binding_mac TEXT NOT NULL CHECK(length(binding_mac)=64 AND binding_mac NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;