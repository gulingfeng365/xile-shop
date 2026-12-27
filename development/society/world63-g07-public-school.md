# 喜乐城·杏花旧坊小学服务试点

沿用原小学学籍目录第 0 项，门牌 `road-964043736`、门点 7899536.5 · 8330736、一楼原教务点及原教师和学生位置。浏览器从门外人行道经原找地点步行入校。现批开放一间可核验的一楼教室、一个学位，隔离排班提供一名教师与一名教务员，工作日 08:00–16:00 游戏时间可办理。教务核对年龄样例、到场与学位，未录取的申请可在统计中读取。房间和座位从现行地图取证。

课程每节 20 游戏分钟，教师在岗和学生现场条件在开课、结课时均核验。一次合格授课调用原学籍 `schooling` 增加掌握度和课程次数。同日重复授课不会重复计分，退学释放试点名额。刷新可读取入学和学业结果。该进度属于隔离角色，正式学籍、任用和工资无变更。

```sh
CITY_NATIONAL=1 node --test --test-isolation=none development/society/world63-g07-public-school.test.mjs tools/national-schools.test.mjs
python tools/world63-g07-public-browser.py
```

交付基线为医院 [#1086](https://github.com/gulingfeng365/xile-shop/pull/1086)。回退本 PR 会撤销小学入口及对应隔离业务，保留医院试点。正式接入按 [#32](https://github.com/gulingfeng365/xile-shop/issues/32) 核对地区、学籍 owner、真实在岗和统一发布队列。
