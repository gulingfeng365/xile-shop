# 喜乐超市 · 陈列及包装

以主线 `57f34ff729e7a284669630911252bf968453b7bb` 的超市为起点，替换 [xile-mart.glb](../../site/three-walk/assets/xile-mart.glb)。[mart.blend](mart.blend) 从最终 GLB 导入，已用 Blender 4.3.2 重新打开，含 21 个可编辑网格、9 张打包图。四种商品分别在集合 `04 • Packaged goods` 中，可按松散部件拆分。重新生成以脚本为准。

## 同机位对比

左侧为上述主线，右侧仅更换超市 GLB。使用相同 Chromium 141、SwiftShader、1104 × 736 视口、同一份 M45 代码，在原生全屏后用 Playwright 临时提供固定相机。比较图只做并排和 JPEG 编码。实拍包括[货架](review/aisle.jpg)、[橘汁及燕麦](review/juice.jpg)、[纸盒](review/pack.jpg)、[橱窗陈列](review/display.jpg)、[正门](review/door.jpg)、[侧窗](review/windows.jpg)、[收银台](review/counter.jpg)和[街道](review/street.jpg)。

![从过道看四种商品](review/aisle.jpg)

## 改动及验收

- 5 组货架、18 块层板上陈列 39 盒牛乳、39 罐花茶、42 瓶橘汁和 42 袋燕麦。纸盒有折角与封口，茶罐有金属卷边和盖圈，饮料有防拆环、瓶肩和瓶底，软袋有褶边、侧褶和封口。每组附品名及净含量卡，不标售价。沿用商店原位置、所有节点、材质名和通道，陈列不绑定玩家库存。
- 第一轮发现原版橘汁与燕麦共用索引，轮廓分化后会丢面。已分离索引，逐件核对网格引用和法线，再拍两轮。末轮对层板与背板增加独立 UV 的环境遮蔽，底部贴合处随环境光明暗变化。移动商品后需重烘。
- 构建时逐件检查包围盒，每件仅有一块承托板，最大接触高度误差 0.000058 毫米。包围盒轴向分离量最小值为相邻商品 25.8611 毫米、框架 17.212 毫米、玻璃 167.2777 毫米、其他木构件 32 毫米。正门、侧窗和收银台没有新增可见穿插。该检查不等于对原建筑全部三角面做碰撞验证。
- 导出 5,181,032 字节，SHA-256 为 `7ff9045fc7f0d7cdd4ff9d129dcbe27ee0331e52fce58e04a3ad5653fe795415`。纹理内嵌，校验器报告 0 错误和 1 条运行时生成切线的警告。未改门动画或进入商店的触发区，没有新增可操作的收银或商品逻辑。实体手机和 Safari 待测。

## 来源和许可

沿用仓库已有喜乐超市建筑与材质，参见[原始改造说明](../detail/README.md)。仓库未列出原超市独立的上游再分发许可。新增网格、包装、货签与遮蔽图由本目录脚本原创生成。印刷使用 Noto Serif CJK SC Bold 和 Noto Sans CJK SC Regular（SIL Open Font License 1.1），仅输出栅格化图案，未分发字体文件。无 GTA 或其他商业游戏素材。

## 复现和回退

使用 Python 3、NumPy 2.3.5、Pillow 13.0.0、Noto CJK、Blender 4.3.2 和 Python Playwright。以下从仓库根目录运行，临时副本用于并排复测，不改检出的站点。

```sh
d=authoring/mart-r2
m=site/three-walk/assets/xile-mart.glb
t=$(mktemp -d)
git show "57f34ff:$m" > "$t/base.glb"
python "$d/build.py" "$t/base.glb" "$t/candidate.glb"
cmp "$m" "$t/candidate.glb"
blender -b --factory-startup --python-exit-code 1 -P "$d/editable.py" -- "$t/candidate.glb" "$t/mart.blend"
git archive 57f34ff site | tar -x -C "$t"
mkdir -p "$t/authoring"
cp -R "$d" "$t/authoring/"
export CHROME=/usr/bin/chromium
python "$t/$d/capture.py" "$t/before"
cp "$t/candidate.glb" "$t/$m"
python "$t/$d/capture.py" "$t/after"
python "$d/compare.py" "$t/before" "$t/after" "$t/pairs"
```

回退只需从基线恢复超市 GLB。其他六个模型独立加载。
