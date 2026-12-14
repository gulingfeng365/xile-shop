# 站长政区审批进入正式目录：信任配置

已核对真实生产站长通过 372 条政区，审批 revision 1，公开资料摘要 ba04700f1aefa96583fc2cca9bd999bd586d1f98f3fb75adfdb7bbbe6e332210；固定正式目录制品摘要 911a6be8904fb0bcc5419d88167abd672511c7dacdda63d6507ddf578ae48156。本路径没有第二个人工审批，不向旧两角色签名表补假记录。

1. 由既有可信签名托管为“游戏政区制品完整性”分配专用 Ed25519 key。确认用途、密钥标识、起止时间、公钥指纹以及签名权限，和选票候选、资格签名密钥分离。如果没有可授权的现成托管接口，保持正式材料关闭。不采信部署工临时创建的自签名 key 或客户端给出的 key。
2. 仅在隔离私有材料 Worker 通过 secret 管理注入 PKCS#8 私钥，绝不进仓库、日志、Assembly 或 D1。若托管不允许导出，只替换提供者签名调用使用托管接口；不要求导出。其 WORLD/OWNER_UID 必须对应当前站长及同一真实审批库。
3. 将与托管核验后的**同一**公钥、有效期及标识单独写入提供者可信配置 CHAMBER_MACHINE_TERRITORY_KEY_JSON 及消费端数组 CHAMBER_MACHINE_TERRITORY_KEYS_JSON。启用前对比实际公钥 SHA-256；先确认有真实签名再读取目录。
4. Provider Worker proposed name xile-private-official-territory-material → OfficialTerritoryMaterialProvider. No routes or workers.dev. Chamber worker single caller uses binding CHAMBER_OWNER_TERRITORY_MATERIAL. Only the exact pinned artifact is issuable; cannot sign supplied bytes. Rechecks reviewer across signing and D1 commit; registration records machine proof in a distinct table. Existing legacy territory mode unchanged.
5. Do not enable formal publish from territory readback alone. Require actual signed frozen registered voter data, separately reviewed candidate lists and both roster/slate release pins, formal policy/clock, independently bound polling-station map, correctly verified principals, and sealed ballot before an actual poll may open.

Production read-only facts: no approved proposal, no owner draft nor list revision, zero formal nominations, eligibility pins, slate pins and seals. The 2,080 public planning count is not a per-location authenticated station roster. Do not synthesize one. No production signing, deployment, or opening performed for this branch.
