# 银杏路行道树

[可编辑 Blender 工程](canopy.blend)和 [GLB](../../site/three-walk/assets/xile-canopy.glb)分别用于编辑和运行。场景与模型均按米制作，采用 Three.js 的 Y 轴朝上和街区的负 Z 坐标。包含 29 棵树、2 个网格、41,528 个三角面和 2 张内嵌 PNG。GLB 共 2,740,472 字节，Khronos 校验 0 错误、0 警告。

## 实拍

基于七个第二轮模型已加载的街区。左侧保留 M45 树冠，右侧仅加载行道树替换包。使用相同的本地全屏入口、960 × 640 Chromium 视口和固定相机。取自实际 WebGL 画布并排编码，没有补画。

- [远街的树干和原先分离的叶团](review/green.jpg)
- [邮局街角的分枝](review/ginkgo.jpg)
- [档案馆人行道](review/walkway.jpg)
- [街口路牌](review/signs.jpg)与[主路](review/avenue.jpg)

![树冠更换前后](review/green.jpg)

## 制作和验收

- 以 M45 的树位、尺寸和随机种子生成分枝及树皮网格，树皮包住原方形树干。叶丛采用双面透明度裁切，4 种小枝图案均由脚本画出叶脉与扇形缺口。贴近叶片侧面仍能看出纹理平面，未添加风动。
- 场景 extras 的 `replacedCrowns` 存放 29 组地面坐标。独立接入提案在加载和验证成功后仅移除对应原树冠实例。老地图的 4 棵盆栽和位于分店内部的旧树 (-29, 24.4) 不替换，碰撞和导航均保留。
- 首轮发现树皮沿高度有横缝，部分低枝接近灯具。已使贴图边缘连续并按灯罩高度收枝。组合检查又发现档案馆和市民服务处的临街檐板穿入树冠。收窄这两处枝叶和市民服务处一棵树的根部，配合修订后的侧窗复查。版本对应外墙脚本 e3485fa。
- 构建时用分离轴检查每个三角形与 17 个建筑包围盒、44 个灯位和两块主路牌的保护范围。另以 Blender 的 BVH 核对超市、街具、外墙和树木六组网格表面，两两无相交三角面。没有穷举地图上其余装饰物。
- 新增材质和几何代码为本项目原创，贴图由固定种子生成。定位、尺度、配色及截图沿用项目内容，按仓库原有许可管理，无第三方模型、纹理或 GTA 资产。

## 复现

用 Node.js 22 对照 M45 的原始锚点，Python 3、NumPy 和 Pillow 生成最终文件，Blender 4.3.2 重新导入为打包工程。模型的生成记录保存在脚本及三份 JSON，手动编辑 Blender 后导出时应保留模型名和场景锚点。建议在临时工作树运行以下重建命令。

```sh
d=authoring/canopy
node "$d/survey.mjs"
python "$d/build.py"
blender -b --factory-startup --python-exit-code 1 -P "$d/editable.py" -- site/three-walk/assets/xile-canopy.glb "$d/canopy.blend"
```

资产分支不改加载器。实拍需要 Python Playwright 和支持原生全屏的 Chromium。基线执行 `python authoring/canopy/capture.py before base`。在独立接入分支的本地副本中，仅保留 district-assets.js 的 packs 表内的 canopy 条目，执行 `python authoring/canopy/capture.py after canopy`。比较脚本为 `python authoring/mart-r2/compare.py before after pairs green ginkgo signs walkway avenue`。环境变量 CHROME 指定浏览器路径。回退可从加载器删除 canopy 条目，原树冠会保留。
