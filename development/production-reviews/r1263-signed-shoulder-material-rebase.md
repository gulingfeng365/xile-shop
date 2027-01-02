# R1263 A 上的独立停车肩材质重基线（#2736）
使用现役 R1263 4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf 100% 和真实已部署72 modules，只读获取当前代码、核完整 frame/roster，原元数据前后同。沿已独审 #2736，仅改变 exterior 四精确source spans、五叶缓存传递；R1263 A #2737 的另外五叶原packed字节不变，重叠三叶只追加原cache值，旧A内容逐字逆证。此前 R1262 的整合8叶与3模块均保留；原A三模块除entry其余逐字不动，现役71其它模块不动。无实际地图/道路或资产权利、位置、权限、绑定、时钟变更。

现役原entry966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d → 候选810c601ae3edb595114360bf4a8afcd5f73d9daa622d40cea12b94334956779d，实际full frame bb3e5c0e…，roster aaa5c7a9…，完整72见证据。原正式签图仍xl-map-02-05f56dbbb7a3b6f9ac5af2f9。

`stageR1263ShoulderEntry(entry)` 仅source、暖灰停车肩；`prepareR1263Shoulder({originalModules,observed})` 需完整实际72和精确R1263 metadata，拒错；返回 candidate Map 和完整 proof，不上传或部署。Node以真实R1262原entry+R1263八变更packed pins重建当前A，exact matches；同Web gzip候选和实际CF只读内存重组逐字同，5 leaf+entry语法6、篡改拒，完整逆向。

原西沙街截图与几何证据引用 #2736。真实停车肩物理宽差和原斜切人行连接会保留；仅改善道路与非驾驶肩材质区分。本次仅源码候选，不代表官网视觉验收、正式发布或任何写入。
