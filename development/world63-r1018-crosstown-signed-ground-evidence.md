# R1018 旧跨城公交实际新图地表证据（只读，待交通owner）
 
#29 #32，普通交通组只读移交。源R1018 f3d861c29f850c747763c5a0d3fb60038dbeab6a；现役原 `site/city2d-crosstown.js` ed954770dd2d09ef3bcc6a4eba7c41aaab69c53d，原survey 2bbb349c10a0aabc0395e59e3eef26065c0f61fd，原first federal bus spec fff103ee020fce9e79812be69ec7ba3a19ea64aa。签署银杏区完整原图SHA256 8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4。
 
原host cityBusBook第一组联邦大道公交确切编号0|1，经过原route survey转旧跨城 `ct329/0|1`。检查实际旧/新混合11562排9399–9408列，两向原实际名义姿态各400（每100ms），同一个实际 `nearby()` 可见提供器也返回所有不合法姿态：
 
|原实际route|范围|车中心不在真实路|完整车体不通|nearby返回无路中心|
|---|---|---:|---:|---:|
|ct329/0\|1/1/13|9393→9412|68/400|66/400|68/400|
|ct329/0\|1/-1/12|9412→9393|68/400|66/400|68/400|
 
首次东向实际无路（签图tile 9399·11562）：原x7895170、y8325116、angle0，实际 `onRoad=false` 与 `clearDriveHull=false`；西向tile9408·11562：x7903550、y8325044、angleπ，同样两项false。坐标是游戏签图和旧公开线路模型，不是现实人/车记录。隔离时相仅用于重放；未开正式班次、未实际乘车、未写权限/交易/车辆/事件/营业或生产。
 
原因和已有真实接口：`crosstown` 的 `nearby(w,t,x,y)` 直接 `pose(w,run,t)`，从名义旧线路取真实现有模型样本，但不调用其原严格 `checkedRouteGround(w,r,revision)`。后者检查原同一完整四车道与过渡、路口、真实地面、原静态物理与站脚。现有持久身份验明入口 `rideIdentity(w,ride,closures)`、`rideAt(w,t,ride,closures)`、`arrived(w,t,ride,closures)`，动态封闭与原车次时间/身份守卫仍应保留。真实旧车不能仅凭可见的名义pose获得新的正式过路权。
 
交通owner下一步：以同一正式原线路的真正连续签图地面和必要真实路网/站台衔接为前置；优先重用checkedRouteGround或其精确合约，避免凭空生成/逐帧突然隐藏、修复后完整原车次和两向乘降；不要把本审计当作已发布修复或删除旧正式行程、凭空更改班次。原地面只是当前签图数据证据，仍需交通owner正式官网完整实测。
 
复现仅用原完整签图文件：
`CITY_NATIONAL=1 XILE_ACTUAL_YX_DISTRICT=/path/to/verified/YD-XL-XLC-YX.json node tools/world63-crosstown-signed-ground-audit.mjs`
