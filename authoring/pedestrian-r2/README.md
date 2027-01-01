# 银杏路行人第二轮

本轮只替换 [行人 GLB](../../site/three-walk/assets/ginkgo-walker.glb)。基线为 `c10e0da27aa3409e0b88535f81bbe88c248416c6`，其中的行人文件和 `57f34ff729e7a284669630911252bf968453b7bb` 相同。两版文件 SHA-256 分别为下表所示。

| 版本 | SHA-256 | 字节 |
| --- | --- | ---: |
| 基线 | `c55ca0a1c13771f4c067eae23826dad8253a2b9db58dc56555f0e9c75ccf517a` | 6,365,668 |
| 此版 | `bccd64ec3167be78417e1df3899eb0c432978715fc8b389f153d1fd5589f6084` | 7,054,116 |

## 造型和材质

- 以站姿绑定网格的脚底、发顶和下巴前缘估算，从约 6.90 头身调至 7.19 头身。发顶高度从 1.8134 米调到 1.8133 米。调整颧骨、下颌、眼睑、眉弓、耳廓和发际线，保留眼球与眼睑的相对关系。缩小虹膜并添加眼神光。
- 重新塑造肩线、衣领和腰身，调整袖口与肘部褶皱。改为棕色帆布夹克，增加翻领、口袋盖、按扣、明线和织纹细节。保留原有牛仔裤、鞋和绑定。脸部、领口和衣袋边缘按模型表面各取 64 个方向做短程遮蔽烘焙，再沿 UV 岛外缘填充以减少接缝。
- 初次复拍发现漏染胸袋、胡茬边界过硬、侧颈贴图接缝。修正后，在逐帧检查中发现左右后袖窿各有一面与基线法线反向，分别出现在摆臂第 35 帧和第 11 帧附近。保留原袖窿受力点并平滑过渡，重新检查两侧肩肘。

## 同机位实拍

在基线项目的本地 `site/` 启动 `/explore?peopleAt=1.17`，使用项目中的 Three.js 渲染。比较图左侧为基线，右侧为此版。近景与动作采样通过 Playwright 临时设置相机和动画时间，未修改站点脚本。桌面和移动截图只拦截行人 GLB。未连接生产服务。

| 视角 | 对照 |
| --- | --- |
| 脸和头发 | [斜前方](review/portrait.jpg) · [正面细节](review/face.jpg) · [侧脸](review/profile.jpg) |
| 全身和服装 | [正面](review/front.jpg) · [侧面](review/side.jpg) · [背面](review/back.jpg) · [领口与口袋](review/torso.jpg) |
| 实际界面 | [桌面 960×640](review/desktop.jpg) · [手机触控模拟 390×760](review/mobile.jpg) |
| 连续两个步态周期 | [上两行为基线，下两行为此版](review/walk.jpg)，每行一秒，每 0.125 秒一张，行间共享边界帧 |
| 待机四秒 | [上行为基线，下行为此版](review/idle.jpg)，间隔一秒 |

## 验证和边界

- GLB 保留 37 关节、节点名称、层级、坐标原点、单位、权重、UV、拓扑和 Walk / Idle 采样数据。共 37,620 个三角面，11 张贴图全部内嵌。法线随形体变换重新计算。导出检查比较原位三角面方向和所有未修改访问器。
- Blender 4.3.2 重新打开 [可编辑工程](walker.blend) 后确认形态键、骨骼与内嵌图像。用 48 Hz 采样两轮 Walk 共 97 帧和一轮 Idle 共 193 帧。左右肩肘 814 个三角面逐帧对照同姿势、原夹克形态，法线点积最低 0.7396，面积比最低 0.3598。权重和与 1 的最大偏差约 4.47 × 10⁻⁸。[Blender 检查记录](walker.json)
- Chromium 中按 24 Hz 采样直行 49 帧、按 4 Hz 采样待机 17 帧。逐帧取两只鞋各自最低顶点的离地高度、世界 Z 和顶点号。两版采样逐项相同。直行接触误差绝对值最大 0.04163 毫米，四段支撑期最低点的 Z 极差均小于 0.000074 毫米。待机误差最大 0.000195 毫米。[接触数据](review/contact.json)
- 桌面与触控模拟均在进入全屏前未请求 GLB，已测试全屏、查看行人、回正和退出全屏。静态站点没有生产 API。未测试实体手机、转身、避让和长时运行。肩肘检查只比较指定区域的变形，不覆盖所有网格间碰撞。近景耳部受环境光影响仍偏冷，头发细丝和面部表情受原网格与动画限制。

## 重建

从仓库根目录执行。使用 Blender 4.3.2、Python、NumPy 2.3.5、SciPy 1.17.0、Pillow 13.0.0 和 Playwright Chromium。若未使用 Playwright 自带的浏览器，可设置环境变量 `CHROME` 指向 Chromium。相机脚本对应上面的基线项目入口。

```sh
D=authoring/pedestrian-r2
OUT=$(mktemp -d)
git show c10e0da27aa3409e0b88535f81bbe88c248416c6:site/three-walk/assets/ginkgo-walker.glb > "$OUT/base.glb"
blender -b -t 2 --python-exit-code 1 -P "$D/bake.py" -- "$OUT/base.glb" "$OUT/ao.npz"
python "$D/build.py" "$OUT/base.glb" "$OUT/ao.npz" "$OUT/walker.glb"
blender -b -t 2 --python-exit-code 1 -P "$D/source.py" -- "$OUT/base.glb" "$OUT/walker.glb" "$OUT/walker.blend"
python "$D/review.py" "$OUT/base.glb" "$OUT/before"
python "$D/review.py" "$OUT/walker.glb" "$OUT/after"
python "$D/compare.py" "$OUT/before" "$OUT/after" "$OUT/review"
```

工程基于交付 GLB 回导，含 `Face and neck`、`Hair sweep`、`Jacket` 三个相对形态键，均默认为 1。可分别归零查看上一轮的形体。材质显示本轮结果。为保留原动画与访问器，发布文件由脚本直接更新基线 GLB。手动雕刻的变更需同步到脚本或另行导出验证。回滚只需从基线恢复对应的行人 GLB。

## 素材来源

MakeHuman 人体、眼睛、眉睫、发型、服装和鞋类基础资产沿用仓库的 [CC0 许可](../walker/LICENSE.ASSETS.md)、[上游说明](../walker/LICENSE.md) 与 [素材指纹](../walker/materials.json)。绑定、步态及第一轮形体改进来自现有项目。本轮几何、烘焙、织物和五官细节由随附脚本生成，未引入外部商业游戏素材。
