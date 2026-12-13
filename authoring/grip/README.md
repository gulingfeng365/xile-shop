# 第一人称手部候选

对照图左为 main 41c548b 的 M39 持物，右为同机位临时应用 m39.patch 的效果。街景沿用 PR #2 的三个候选模型。desktop 图裁切右下角，mobile 图为完整 Chromium 触控模拟。仅临时模拟背包与接口，无玩家数据。原版和候选均从 /explore 实际点击全屏、背包、拿出、收回。四件物品在两种尺寸均成功显示与收回。未测实体机、消费或库存写操作。

本目录 m39.patch 是单独的接入建议。未改站点共享脚本。需先在包含 M39 的测试分支应用补丁才会显示。hand-poses.js 的 show 按物品 ID 延迟加载，使用 Three.js 离屏渲染并在当前会话缓存透明图，随原 SVG 一起摆动。失败保留原姿势。尚无独立手指骨骼动画、实时光照或转腕。无补丁时仍使用原版。回滚先撤销补丁，再移除 assets/grip。

模型、标签排版和程序纹理由本项目生成。标签沿用项目商品名。字形使用 Noto Serif CJK SC Bold（SIL OFL 1.1），不打包字体软件。没有外部游戏资产。tea.blend 和 noodles.blend 为两种握姿的可编辑样本，贴图内嵌。饮料共用握姿，乌龙茶使用独立瓶型。contact.py 在 Blender 中按连通分量验证外露指甲与手部表面相交，未验证所有隐蔽接触面。

从仓库根运行 python authoring/grip/labels.py（Pillow 和 Noto CJK），再运行 blender -b -t 4 -P authoring/grip/make.py。需要 Blender 4.3.2。复核命令为 blender -b authoring/grip/tea.blend --python-exit-code 2 -P authoring/grip/contact.py，另对 noodles.blend 重复。用 authoring/detail/review/serve.py 在本地提供 site，设置 CHROME 环境变量后执行 python authoring/grip/test.py old，在临时工作树 git apply authoring/grip/m39.patch 后执行 python authoring/grip/test.py check。仅在测试环境运行。
