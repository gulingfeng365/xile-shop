# 原商城卫生fixture朝向独立渲染补充（未启用）

真实原签商城候选#2688 exact `add5c234b667ec21e0d13c9c5374eec3c2262def`（actual raw SHA `72c5f3065e8a928a081c7d5f30ff3022101916e2aabe8945e9e9ec5ff94cc729`），原北向首层卫生门，实际局部几何镜像后明确记录 `bowlFacing:S`，其余实际南向楼层N。原#2677已审通用toilet case默认朝N（办公、学校、体育等原候选仍符合）；如用默认N绘制北向卫生室，会朝反。只补实际源这一个渲染前置，不改原候选rect/层/门/碰撞/容量/身份/权限或新建物件。

`tools/compose-r1260-mall-toilet-facing.mjs` 必须绑定统一coordinator所审的确切parent leaf SHA以及#2677已审实际绘制函数span（2D `196a9bf0…`、3D `34aa7720…`）。仅两原新增toilet case识别明确S：2D原局部100×100坐标中心旋转180°，保save/restore；3D现有primitive所有水平分数坐标在同一原rect镜像，保原大小、垂直高度、原颜色和实例batch。默认缺字段/明确N与旧原类型逐字实际绘制一致；错误显式朝向不能激活任何权限，未来地图owner须验证实际合法方向字段。无新网络、动画循环、DOM或额外动态模型，未改变原件尺寸/原碰撞及private floor scope。

真实静态3/3：
- 直接读取#2688完整hash绑定的原候选gzip proof，84个实际独立规格fixture（按原栋数936首层S、2,538原上层N），实际2D S输出仅增加原局部变换、原primitive不改；3D每原part同rect中心精确镜像，原3D水平尺寸/楼层高度不改，原N全部实际输出不变。
- #2677之后既有2D29/3D32种（含旧未知kind和此前新厕所/更衣等）的默认绘制全部实际输出不变；其他kind即使出现无关bowlFacing也不改变。
- 当前实际两份V7候选原#2677 span完整，真实父leaf逐SHA重取组合及直接cache逆恢复。currentIndependentV7 / ordinaryNativeEvidenceV7的具体leaf SHA及cache变更见 `development/evidence/r1260-mall-toilet-facing-static.json`；原门、threshold、景物、乘降或其他独立修改未触及。

直接cache仅补 `sanitary-bowl-facing-v1` floor→interior/3d、3d→interior，仍由统一release coordinator处理完整实际transitive graph。未修改当前共享entry或发版，未产生任何实际正式fixture。实际未来签图门与隐私owner、渲染正式上线和官网验收仍需真实接入；当前实际展示、儿童/公众隐私和卫生运营全部未证，不启用。

可复验：实际 `XILE_R1260_ENTRY_FILE`、`XILE_MALL_SANITARY_PROOF_FILE`（或同原UTF-8的`XILE_MALL_SANITARY_PROOF_RAW`）、`XILE_V7_REVIEWED_LEAF_DIR`，运行 `node --test tools/compose-r1260-mall-toilet-facing.test.mjs`。缺实际原输入则相应skip，不冒充；无Canvas/Three游戏运行、无另外试玩站、角色或正式数据写。