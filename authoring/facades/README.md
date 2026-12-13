# 银杏路门窗与沿街立面

基线为 `57f34ff729e7a284669630911252bf968453b7bb`。本目录交付 [Blender 工程](facades.blend)、生成脚本和对照图。新增运行资产为 [xile-facades.glb](../../site/three-walk/assets/xile-facades.glb)。文件大小 2,284,828 字节，SHA-256 为 `91be1239c93c8f51a471eb92ffdadc5176cdc0aed7f89462df780e09c6c369d6`。

## 范围与接入

- 邮局和文学档案馆采用木纹双扇门、黄铜拉手、菱形气窗格、石窗台与齿饰檐口。电信营业厅和市民服务处采用深色金属框、银色五金、直线气窗与浅石饰面。邮局和电信营业厅的原有遮阳篷下增加曲边与金属支撑。
- 四组建筑共 4 个入口、16 组首层展示窗，另有上层小窗。保留项目原有标牌、门口触发区和窗内画面。未改超市、银行、路灯长椅、导航、碰撞体或其他公共脚本。
- GLB 为绝对世界坐标，单位米，Three.js Y 向上，沿用地图的 `(x,y,-z)` 约定。四个建筑节点皆为单位变换，各含三个材质图元，合计 31,022 个三角面。使用内嵌 1024 × 1024 JPEG 图集和透明玻璃材质，无外部纹理或 Draco 依赖。
- 本分支没有自动加载逻辑。测试时在本地 Playwright 会话中临时注入项目已有的 GLTFLoader，进入原生全屏后执行 `scene.add(gltf.scene)`，不调整位置、旋转或尺度。接入共享场景加载器需另行评审。若不接入或移除该加载步骤，基线立面仍正常显示。

## 实拍复核

使用本地 `site/` 的 `/explore?peopleAt=1.17`，对比图左为原版、右为新增构件。两侧相机参数相同。部分拍摄点用于检查外墙细节，位于玩家步行范围之外。街口近景和手机图另使用步行范围内的观察点。

| 部位 | 同机位对照 |
| --- | --- |
| 街区邮局 | [正面](review/post.jpg) · [步行范围内近景](review/post-walk.jpg) · [门把手](review/post-entry.jpg) · [转角侧窗](review/avenue.jpg) |
| 文学档案馆 | [正面](review/archive.jpg) · [橱窗](review/archive-window.jpg) · [侧墙](review/archive-side.jpg) · [街角](review/corner.jpg) · [门框斜视](review/reveal.jpg) |
| 其他沿街建筑 | [电信营业厅](review/telecom.jpg) · [市民服务处](review/civic.jpg) |
| 手机触控模拟 | [邮局入口](review/mobile.jpg) |

首轮斜视检查与构件检查发现部分门槛、柱脚和上窗框重叠，市民服务处东侧展示窗原位置也被值班台遮挡。已调整接缝，缩短该窗朝值班台的一端，补齐气窗连接、门牌边框和篷架安装座后重新导出复拍。

- [几何测量](report.json)核对了 M45 的 20 个门窗定位点、1,161 组矩形构件及导出网格。矩形同墙面构件未发现体积交叠，导出三角形包围盒未进入其他地点的建筑体积。原展示面向外偏移 47 毫米，新增玻璃为 49 毫米，框料在玻璃外侧。检查没有覆盖所有圆柱连接、树叶、装饰件或任意相机角度。
- Chromium 桌面 1080 × 720 和触控模拟 390 × 760 均通过。原生全屏前未请求 GLB，加载后核查场景根矩阵、三角面和网格计数，分别用 W 键和触控摇杆验证实际位置变化，再测试复位、查看行人、回正及退出全屏。静态站点的 API 请求使用隔离空响应。
- 未在实体手机验证，未测试整日光照、长期内存或生产服务。透过玻璃看到的陈列仍是原有绘制画面，近距离能看出平面效果。未新增室内空间或开门动画。

## 市民服务处侧窗避让

组合测试发现市民服务处靠街侧墙的窗台与新增树干相交。本次只调整该侧墙的构件进深。玻璃仍在墙外 49 毫米，零偏移门窗定位点不变。49 毫米以外的进深缩至原差值的四分之一，最大外挑从 192 毫米减至 84.75 毫米。正面及其余三栋楼不变。逐访问器对照确认模型节点、索引、UV、材质和玻璃顶点保持原样。

[临街侧墙](review/civic-side.jpg) · [窗台](review/civic-sill.jpg) · [台基](review/civic-plinth.jpg) · [手机触控模拟](review/civic-mobile.jpg)

这四张对比图左侧为 `9d40f7df1dc635e6261b89abef9acf89d42c87ba` 的旧窗框，右侧为收窄后复拍，均使用同一 M45 基线树木。上表的 12 组图片记录本类别初次接入前后。侧墙检查机位含步行范围外的近景。按树心 X = 4.30 米、拟用半径 151 毫米推算，与最接近树干的外挑点 X = 4.46525 米之间的水平净距下限为 14.25 毫米。此下限用于核对约定的树干尺寸，组合后的树冠、树干网格由集成侧另行复核。

## 复现

仓库根目录运行。使用 Blender 4.3.2、Node.js 及带 NumPy、SciPy、Pillow、Playwright 的 Python 环境。浏览器使用 Playwright 管理的 Chromium，或设置 `CHROME` 为本地 Chromium 可执行文件路径。生成命令会更新本目录的工程和对应 GLB，建议在干净的临时检出中执行。

```sh
D=authoring/facades
OUT=$(mktemp -d)
python "$D/materials.py" "$OUT/atlas.jpg"
blender -b -t 2 --python-exit-code 1 -P "$D/build.py" -- "$OUT/atlas.jpg" "$D/facades.blend" site/three-walk/assets/xile-facades.glb
blender -b -t 2 --python-exit-code 1 -P "$D/verify.py"
python "$D/capture.py" "$OUT/original" --baseline
python "$D/capture.py" "$OUT/final"
python "$D/compare.py" "$OUT/original" "$OUT/final" "$D/review"
git show 9d40f7df1dc635e6261b89abef9acf89d42c87ba:site/three-walk/assets/xile-facades.glb > "$OUT/previous.glb"
python "$D/capture.py" "$OUT/wide" --clearance --asset "$OUT/previous.glb"
python "$D/capture.py" "$OUT/shallow" --clearance
python "$D/compare.py" "$OUT/wide" "$OUT/shallow" "$D/review"
```

## 素材来源及许可

新增构件以项目的 `geometry.js`、`bays.js`、`renderer.js` 为定位与样式依据。几何由本目录脚本原创建模，木纹、石材、金属、帆布与百叶图集按固定随机种子生成。新增成果随仓库原有授权管理。未引入第三方模型、贴图、字体或商业游戏资产。对照图包含基线站点已有画面，原有素材授权保持不变。
