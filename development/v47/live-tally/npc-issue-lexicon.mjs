// Prospective game policy only. Hints concern topics, never ballot choice, effect direction or likelihood.
export const LEXICON_VERSION='xile-npc-issue-lexicon/1';
export const TOPICS=Object.freeze({
  "education": "学费 助学金 奖学金 职业教育 义务教育 高校招生 学区划分 公立幼儿园 研究生培养 特殊教育 师资编制 教师资格 校园午餐 校舍维修 课后托管 校园霸凌 高考改革 社区学院 学生贷款 夜间学校 实习补贴 成人识字",
  "transport": "车票 车费 公共交通 城际铁路 地铁 巴士 渡轮 高速公路 通勤 城际客运 站点接驳 无障碍车厢 停车费 自行车道 分时票价 末班车 夜班公交 月票 票价折扣 交通补贴 货运通道 机场联络",
  "health": "医保 医疗 卫生院 疫苗 接种 公立医院 急诊 转诊 家庭医生 牙科 心理咨询 精神卫生 慢性病 长期护理 职业病 基层诊疗 处方药 药品报销 社区药房 救护车 医护编制 生育医疗",
  "tax": "税率 所得税 消费税 财产税 遗产税 资本利得税 土地增值税 税收抵免 起征点 税务稽查 免税额度 边际税率 增值税 企业税 印花税 关税 排污税 房产税 燃油税 证券交易税 税务申报 数字服务税",
  "green": "碳排放 环保 空气污染 污水 垃圾分类 河流湿地 光伏 海上风电 燃煤 碳交易 动物栖息地 自然保护区 饮用水 生物多样性 水土流失 塑料污染 工业排放 森林碳汇 建筑节能 城市绿地 食品浪费 土壤修复",
  "privacy": "个人信息 生物识别 指纹采集 数据留存 通讯记录 身份证复印 搜索记录 行踪轨迹 人脸识别 个人征信 监控录像 数据泄露 隐私授权 消费画像 匿名化 加密通信 数据跨境 删除权 地理定位 校园监控 医疗档案 自动画像",
  "housing": "租金 公租房 住房补贴 社区改造 土地供给 空置住房 租客保护 房租管制 住宅地块 物业费 维修基金 保障房 合租公寓 抵押利率 居住证 房屋征收 租赁押金 无障碍住宅 工地噪声 棚户区 按揭 违建处置",
  "labor": "最低工资 加班费 带薪休假 工会 集体谈判 劳动合同 工伤 劳务派遣 平台用工 欠薪 试用期 罢工 劳动监察 工时 兼职劳动 职工代表 职业安全 灵活就业 夜班津贴 育儿假 劳动仲裁 裁员补偿",
  "governance": "议会 公投 总统 民主程序 政府预算 罢免 政党登记 选举委员会 地方自治 行政公开 官员申报 立法听证 紧急状态 议事规则 投票门槛 选区划界 回避制度 政府采购 政治献金 多党竞争 议会监督 公务员任免",
  "justice": "法院 司法独立 陪审员 法律援助 无罪推定 证据排除 审前羁押 缓刑 假释 社区矫正 监狱改革 刑事辩护 民事诉讼 检察 裁判公开 仲裁 诉讼费 行政复议 违宪审查 量刑 执行监督 未成年司法",
  "redistribution": "福利 社会救助 基础养老金 低收入补贴 普遍基本收入 家庭补助 贫困 再分配 养老保险 失业救济 残障津贴 食品援助 免费午餐 最低生活保障 公民红利 老年照护 社区救助 临时救济 社会住房券 儿童津贴 能源补助 困难家庭",
  "business": "营业许可 公司注册 行业准入 竞争政策 垄断 员工持股 社会化所有制 国有企业 私有化 公共所有 市场准入 小微企业 合作社 政府补贴 特许经营 跨境贸易 破产制度 连锁超市 市场监管 消费者保护 区域贸易协定 专利权",
  "cultureAccess": "图书馆 博物馆 文化馆 展览 剧场 社区演出 原耽文化 艺术 节庆 公共体育 青年乐团 电影票 独立出版 阅读推广 市民艺术节 乡村书屋 地方剧团 文化经费 数字借阅 场馆预约 夜间文化 文化创作者",
  "expression": "出版自由 言论自由 新闻自由 集会自由 学术自由 媒体牌照 记者采访 表达权 政治讽刺 互联网审查 社交平台 内容分级 网络禁令 媒体所有权 编辑独立 举报人保护 言论处罚 公共公告 记者信源 新闻更正 平台删帖 政府批评",
  "equalRights": "性少数 同性婚姻 跨性别 性别认同 堕胎 生育权 婚姻平权 同性伴侣 反歧视 法律性别 移民权利 无障碍服务 残障平等 宗教自由 少数族群 同工同酬 家庭暴力 平等就业 难民保护 亲权认定 性别歧视 公民资格",
  "heritage": "文化遗产 历史建筑 方言 传统技艺 宗教建筑 纪念碑 公共仪式 地方节日 家族传统 区域文化 传统村落 古典音乐 传统服饰 遗址修缮 馆藏文物 历史街区 节日习俗 地方饮食 非遗保护 母语教育 地方志 古籍整理"
});
// Prefixes are actual Chinese policy formulations. Bare terms remain the
// fallback for unanticipated formulations; prefixed hits displace overlap.
const ACTIONS=['扩大','限制','保护','取消'];
export const normalizeLexiconText=s=>s.normalize('NFKC').replace(/\s+/gu,'').toLowerCase();
const dictionary=new Map();
for(const [axis,raw] of Object.entries(TOPICS))for(const term of raw.split(' '))for(const prefix of ['',...ACTIONS]){
  const key=normalizeLexiconText(prefix+term);
  if(dictionary.has(key)&&dictionary.get(key).axis!==axis)throw new Error('duplicated policy term: '+key);
  dictionary.set(key,Object.freeze({term:key,axis,baseTerm:term,action:prefix||null}));
}
export const KEYWORD_COUNT=dictionary.size;
export const BASE_TOPIC_COUNT=Array.from(dictionary.values()).filter(x=>x.action===null).length;
const trie=Object.create(null);
for(const entry of dictionary.values()){
 let node=trie; for(const char of entry.term)node=node[char]??=(Object.create(null));
 node.entry=entry;
}
export function issueTopicHints(text){
 if(typeof text!=='string'||text.length>2400)throw Error('invalid issue text');
 const chars=Array.from(normalizeLexiconText(text));const hits=new Map();
 for(let i=0;i<chars.length;){
  let best=null,node=trie;
  for(let j=i;j<chars.length&&node[chars[j]];j++){
   node=node[chars[j]];if(node.entry)best={end:j+1,entry:node.entry};
  }
  if(!best){i++;continue;}
  if(!hits.has(best.entry.term))hits.set(best.entry.term,best.entry);
  i=best.end;
 }
 return [...hits.values()];
}
// The caller should run this on title, options or platform planks separately;
// preserving the raw full text enables model review of negation and conditions.
export function issueSemanticEvidence(text){
 const hints=issueTopicHints(text).slice(0,80);
 return {version:LEXICON_VERSION,text,hints,axes:[...new Set(hints.map(x=>x.axis))],interpretation:'topic-hints-only'};
}
