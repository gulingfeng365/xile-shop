# 银杏路模型复核

基线 9e1082c837f924af43129e24d8e711014e8f7848。review 图左旧右新。baseline.jpg 和 after.jpg 单独按时间从左至右排，每秒 8 张，含末帧。手机为 390×760 Chromium 触控模拟，桌面为 960×640。原生全屏后加载，退出返回旧地图。静态服务器无 /api/assembly?view=policies，返回地图时该请求 404。没有连接玩家数据。

## 制作与许可

- 行人基于 [MakeHuman 资产许可 CC0](../walker/LICENSE.ASSETS.md) 与仓库既有修改，另见 [许可说明](../walker/LICENSE.md)。fit.blend 为 Blender 4.3.2 可调形态键，保留原材质供对照。最终织物调色由 build.py 完成。形体变化由 form.py 同时应用到 Blender 与 GLB。保留原法线、权重、37 关节和 Walk / Idle，不重新烘焙动画。
- 轿车和店面沿用基线工程的 GLB 与商标文字，未取得单独的上游授权证明，不另行授予再分发许可。增量玻璃渐变、胎纹、织纹、包装装饰均由脚本生成。无外部商业游戏素材。车辆和商店的可编辑输入为基线 GLB 与脚本。
- 在独立临时目录检出基线，将 site/three-walk/assets 复制为 orig。使用本分支脚本运行 python authoring/detail/build.py orig site/three-walk/assets，可追加 ginkgo-walker、xile-sedan 或 xile-mart 单独构建。依赖 NumPy 和 Pillow。仅对上述基线使用，贴图及访问器索引固定。Blender 命令为 blender -b authoring/walker/ginkgo-walker.blend -P authoring/detail/form.py -- fit.blend。

## 复测

从仓库根目录运行 python authoring/detail/review/serve.py，另开终端设置 CHROME 指向 Chromium。安装 Python Playwright。用原资产和生成资产各运行一次 review 下 shot.py、detail.py、gait.py、controls.py，各脚本传入 baseline 或 after 输出目录名。先原版再新版。运行 review/verify.py 核对两组数据。拍摄时仅在 Playwright 响应中注入相机和步态采样，controls.py 不注入。脚本仅用于隔离的本地环境。

- 两组 49 帧按 24 Hz 采样，最低鞋底离地绝对误差峰值均为 0.04163 mm。每脚每帧最低的 30 点按高度、世界 Z、顶点号保存。支撑段最低点 Z 极差低于 0.001 mm。仅覆盖直行，转身、避让未验。肩袖未见明显断裂，未做全网格碰撞证明。
- 四轮静止时轴高 0.344 m，胎半径 0.344 m，车体偏移 0.018 m，路面 0.017 m，保留原 1 mm 间隙。车身比例、灯组、车轴和原点未改。玻璃仍为不透明模拟。未做行驶全程测试。
- 店窗、入口、包装与街角见 goods、entry、shop、block。可见区域未见新增穿插。街区其余建筑和日常道具保持原版，未逐件验收。实体手机未测。
- 分类别回退对应 GLB 到基线即可。没有共享运行代码改动。
