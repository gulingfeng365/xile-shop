# 湖岸课程：仅消费同一动作后的真实脚点（隔离消费者）

这是面向 Mobility `597e0104f7b974f232fa803c8163ccf90fe2f01a` 后置场景证明形状的只读接口，不是另一个场景生产者，不签发、不收同意、不发邀约、不挂正式路由。默认关，带私有 owner 对象。73d 的原子已提交动作只能预存一个不外泄的核对句柄，不足以开课；旧 admission、保存的脚点或客户端坐标都不替代独立的当前场景。

后续实际隔离装配顺序：动作提交后、场景升版前 `arm(owner,commitId)` 保留原动作私有锚；场景发布真实落点后，用 Mobility 原 `observePostActionScene` 确认，再通过 `readPostActionScene` 和独立当前角色场景交消费者。不得试图在升版后读取 73d 的旧帧冒充后置场景。

须等同一 `commitId/actionId/actionSequence` 的已提交后置场景：角色/会话/世代/纪元/地图/authority/fence 同一，旧 `actionClock/actionSceneFrameRevision/actionControlRevision` 绑定原动作，新的场景版严格增长，与当前活场景的双钟、阻挡、位置完全一致。使用 b15 已验的湖图形和东浅岸、小范围当前门槛，并核对同岸、同关卡及有效的隔离权限；最后读回场景、权限，再确认当前场景，撤销或变化仍关闭。只回只读能力与帧号，不回坐标或身份；始终 `mayIssue=false`。

`CITY_NATIONAL=1 node --test development/society/world63-post-action-course-shore.test.mjs`。真实 Node SQLite 存的是人工隔离测试后置帧和权限样本，**不是** Mobility 的生产/实机场景，也未完成既有课程。下一步接 Mobility 独立后置场景证明，目前没有正式动作来源或课程授权。
