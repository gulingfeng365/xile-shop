# B0 public-only original station root-genesis offline packet

User scope: develop the interface first, decide the independent protected device later. This is only a source candidate for the already reviewed #2918 B1 descriptor/proof contract and #29 comment 8313209433. It does not select a device, create a key, issue a real challenge, prove station approval, register a root, grant permission, publish a map or deploy. Stage A actual empty metadata remains untouched.

## Exact offline packet contract

The only message domain is `formal-official-map-root-genesis-proof-v1`, Ed25519, canonical sorted-key JSON UTF-8 encoded as raw hexadecimal bytes. The existing B1 source now has one message encoder shared by its proof verifier and public preview. No arbitrary message or signing method is exposed. The packet is only generated from the strict existing root-genesis descriptor, a matching review-scope snapshot and lower-case 32-byte raw public key. The actual independent station approval is **not** verified by that scope comparison. SHA-256 is applied to the raw 32 public bytes for the fingerprint, not their printed hex.

Public packet fields (exact schema):
- `source=original-station-root-genesis-public-packet-v1`, `algorithm=Ed25519`, `signingDomain=formal-official-map-root-genesis-proof-v1`, `encoding=canonical-json-utf8-hex`.
- `rootKeyId`, `publicKeyHex`, `publicKeySha256`.
- Strict complete `descriptor` from #2918, `descriptorSha256`.
- `signingMessageHex`, `signingMessageSha256`, `transcriptSha256`.
- `previewOnly=true`, `authorizes=false`, `actualIndependentApprovalVerified=false`, `installs=false`.

The device-facing **public** bytes are the exact decoded bytes of `signingMessageHex`, not the hash, the printed hex text or a reformatted JSON object. The operator must compare the complete readable descriptor, domain/operation, public fingerprint, current scope and expiry before choosing to use any future real trusted device. A B0 packet is a non-authorizing preview, not the actual independent station approval/challenge issuance. It must never include the station session, token, password, credential, seed/private key, raw world data or arbitrary message. No signer is implemented here.

The transcript digest binds the fixed version/domain/encoding/algorithm and public key, canonical descriptor digest and exact message bytes/digest, plus all four immutable non-authorization flags. Inspection reconstructs this exact packet from the original B1 encoder and relevant current review scope, rejects any mismatched field or expired/changed descriptor and returns a frozen canonical public packet. Packet JSON key order is immaterial; the signed bytes and digest are not.

## Public return envelope

A separate public proof template is returned with exact source `original-station-root-genesis-public-proof-v1`, same rootKeyId, publicKeySha256, signingMessageSha256, packetTranscriptSha256 and the four immutable false/preview flags. It has no signature and no placeholder proof. The eventual independently controlled device may return an actual lower-case 64-byte/128-hex signature in the sole `signatureHex` field. The importer requires the original pinned transcript digest as separate input, re-verifies exact packet + matching current review scope/expiry + exact returned proof metadata, then calls the **existing** #2918 non-authorizing signature verifier. It rechecks the returned descriptor/key/proof digests and review-time flags. Rehashing a changed packet cannot substitute for the originally pinned transcript; possession alone cannot establish original approval. Even a mathematically valid proof is still preview-only, not current authority. Actual trusted provider and native same-request/transaction owner must revalidate real current state at commit.

## Scope and actual verification

46/46 pure hosted B0 tests: exact original signing bytes, fingerprint/raw SHA, canonical transcript, JSON roundtrip, altered bytes/digest/descriptor/domain/key/version/flags, unknown/private fields, accessors/symbols, changed/expired review scope, prior pinned transcript and changed/rehashed packet, proof metadata rejects. Original #2918 25/25 regression passes after the minimal shared message encoder extraction; known published RFC8032 public vector validates only its original empty message, not this root descriptor. No private key/signature generated. A real positive full descriptor signature is unavailable and has not been fabricated or claimed. This is source-only verification, not gameplay or production acceptance. Replay fixture with `node tools/fixtures/original-station-root-genesis-public-packet.static.mjs development/society/world63-original-station-root-enrollment-prerequisite.mjs development/society/world63-original-station-root-genesis-public-packet.mjs`.

Remaining blocker: independently controlled actual device/provider and genuinely independent original station approval source are still absent; B1 native same-original-D1 atomically fenced one-use root writer is likewise not installed. No self-authorizing provider/callback or private key generation, no route/permission/DDL/real root/grant, no map change or deployment. This is independently reviewable B0 only. The station's device decision and later real B1 approval remain separate.
