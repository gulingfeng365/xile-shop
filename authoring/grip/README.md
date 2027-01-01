# 第一人称握持模型 · 第二轮

在 `main` 的 `57f34ff` 上，沿用已有的 Three.js 持物入口。进入全屏后从背包拿出商品，页面按物品 ID 加载对应的 GLB，渲染一张透明图并在本次会话中缓存。整个改动只涉及四个手持模型和制作、验收资料。无需套用旧版 `m39.patch`，也没有改动背包、消费逻辑或共享脚本。

## 同机位前后对比

每张图左侧为 `57f34ff` 的原版，右侧为新模型。两侧均在本地运行的 `/explore?peopleAt=1.17` 中实际操作。近景取自页面自身的 Three.js 渲染结果，保留每侧 792 × 600 像素，为方便比较只在透明处垫同色背景。桌面图为 960 × 640 视口的右下角裁切。触屏图为完整的 390 × 760 Chromium 模拟视口。第一轮历史实拍保留在上一级目录，新图全部位于 [r2](r2/)。

| 商品 | 手部及商品近景 | 桌面鼠标 | 模拟触屏 |
| --- | --- | --- | --- |
| 绿意补给茶 | [近景](r2/render-tea.jpg) | [实拍](r2/tea.jpg) | [实拍](r2/mobile-tea.jpg) |
| 柑橘气泡饮 | [近景](r2/render-soda.jpg) | [实拍](r2/soda.jpg) | [实拍](r2/mobile-soda.jpg) |
| 无糖乌龙茶 | [近景](r2/render-unsweetened-oolong.jpg) | [实拍](r2/unsweetened-oolong.jpg) | [实拍](r2/mobile-unsweetened-oolong.jpg) |
| 夜读热汤面 | [近景](r2/render-noodles.jpg) | [实拍](r2/noodles.jpg) | [实拍](r2/mobile-noodles.jpg) |

![双手端碗近景](r2/render-noodles.jpg)

## 造型与实测

- 罐装饮料和乌龙茶瓶按不同半径弯曲四指，拇指与指腹对握。两只托碗手顺着锥形碗壁支撑，拇指高度略有差异。指甲随指端表面弯曲，手腕接入罗纹袖口。
- 压制拉环、铆钉、卷边、瓶肩、防拆环、盖纹、纸碗内衬均由几何体构成。汤面采用独立曲线，加入蛋、葱圈和芝麻。四张包装图按各自的周长与高度排版。
- 迭代中发现指腹三角面切入标签、碗底相交、顶点色越界和文字拉伸。调整网格余量、颜色范围和印刷比例后重新导出，再在相同入口复查。
- Blender 4.3.2 验收四个工程。手部网格与容器外壳、标签之间的相交面数为 0。五只手合计 25 个指腹采样点到皮肤的距离为 0.117–0.451 毫米。17 片可见指甲均有边缘埋入皮肤、中心外露。所有顶点色均在 0–1 以内。
- 四个 GLB 保留原节点名称与容器坐标系，贴图全部嵌入。没有新增动画或解码器依赖。各件按需加载，资源体积有所增加。
- 原版和新版各完成 8 次拿出与收回。两种视口都验证了全屏前未加载 GLB、实际全屏、背包操作、渲染成功以及正常退出。只使用临时模拟接口和虚构背包。复测四张新版 Three.js 透明图，逐个 SHA-256 与首次运行一致。

| 资源 ID | 原版字节 | 新版字节 | 新版三角面 | 节点 |
| --- | ---: | ---: | ---: | ---: |
| tea | 1,160,944 | 1,774,824 | 65,054 | 8 |
| soda | 1,159,996 | 1,776,900 | 65,054 | 8 |
| unsweetened-oolong | 1,478,196 | 1,820,692 | 66,544 | 8 |
| noodles | 1,750,456 | 2,284,436 | 88,508 | 33 |

**尚未覆盖** 实体手机、Safari、低内存设备、消费和库存写入。本轮保持现有固定姿态，手指没有独立骨骼动画，灯光不会跟街景实时变化。指腹测量只覆盖声明的采样位置，不代表对所有角度或手指之间的自相交作了穷举检验。

## 修改与复现

每件商品均有同名可编辑的 `.blend` 和 `.png`。用 Blender 打开工程可修改手部、商品和材质。生成脚本以毫米建模，导出前转成米。`grasp.py` 生成手部、接触曲面与衣袖，`make.py` 负责包装几何、材料、Blender 工程和 GLB。重新运行会覆盖同名工程和模型，请在独立工作树中执行。

```bash
# 从仓库根目录运行。使用已提交的 PNG 时可省去第一条。
python authoring/grip/labels.py
blender -b -t 3 --python-exit-code 1 -P authoring/grip/make.py
python authoring/grip/check_glb.py
for item in tea soda unsweetened-oolong noodles
do
  blender -b "authoring/grip/$item.blend" --python-exit-code 1 -P authoring/grip/contact.py
done
```

在包含 `57f34ff` 持物入口的独立测试工作树中运行 `python authoring/detail/review/serve.py`。另开终端运行以下命令。需要 Python Playwright 和支持 WebGL 的 Chromium。可以用 `GRIP_ORIGIN` 覆盖默认的本地地址。

```bash
CHROME=/usr/bin/chromium python authoring/grip/test.py /tmp/grip-review
```

如需回滚单个商品，将 `site/three-walk/assets/grip/<商品ID>.glb` 恢复为 `57f34ff` 的同名文件，再退出并重新进入全屏，以刷新会话中的渲染图。

## 素材与许可

手部、衣袖、商品、包装图形、纸面纹样及印刷图均在项目中用 Blender 和 Python 制作。沿用项目商品名称，未引入商业游戏模型、贴图或外部摄影素材。排版通过 Pillow 调用 Noto Serif CJK SC Bold 与 Noto Sans CJK SC Regular。两款字体采用 SIL Open Font License 1.1，仅嵌入光栅化标签，不分发字体文件。截图来自本地项目页面。
