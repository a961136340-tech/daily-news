// ============================================================
// 每日全球新闻 — 应用逻辑
// ============================================================

// ============================================================
// 背景图片轮换
// ============================================================
const BG_IMAGES = [
  'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&q=80&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1920&q=80&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=1920&q=80&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1920&q=80&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1509316785289-025f5b846f35?w=1920&q=80&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1483347756197-71ef80e59f3b?w=1920&q=80&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=1920&q=80&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1523906834658-6e24ef2386f1?w=1920&q=80&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1508804185872-d7badad00f7d?w=1920&q=80&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1516426122078-c23e76319801?w=1920&q=80&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1472214103451-9374bd1c798e?w=1920&q=80&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=1920&q=80&auto=format&fit=crop',
];

let bgIndex = 0;
let bgIsA = true;

function startBgRotation() {
  const elA = document.getElementById('bgA');
  const elB = document.getElementById('bgB');
  elA.style.backgroundImage = `url(${BG_IMAGES[0]})`;
  elA.classList.add('active');

  setInterval(() => {
    bgIndex = (bgIndex + 1) % BG_IMAGES.length;
    const nextUrl = BG_IMAGES[bgIndex];
    const incoming = bgIsA ? elB : elA;
    const outgoing = bgIsA ? elA : elB;
    incoming.style.backgroundImage = `url(${nextUrl})`;
    incoming.classList.add('active');
    outgoing.classList.remove('active');
    bgIsA = !bgIsA;
  }, 10000);
}

// ============================================================
// 日夜模式 — 基于东八区(北京)日出日落
// ============================================================
// 参考点: 北京 39.9°N, 116.4°E, UTC+8
const SUN_REF = { lat: 39.9, lon: 116.4, tz: 8 };

// 获取东八区当前 Date 对象 (用于换算本地小时)
function getBeijingDate() {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcMs + SUN_REF.tz * 3600000);
}

// NOAA 简化版: 计算指定日期的日出/日落 (返回东八区当地小时, 浮点数)
function computeSunriseSunset(date = getBeijingDate()) {
  const { lat, lon, tz } = SUN_REF;
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date - start) / 86400000);

  const gamma = (2 * Math.PI / 365) * (dayOfYear - 1);
  // 太阳赤纬
  const decl =
    0.006918
    - 0.399912 * Math.cos(gamma)
    + 0.070257 * Math.sin(gamma)
    - 0.006758 * Math.cos(2 * gamma)
    + 0.000907 * Math.sin(2 * gamma)
    - 0.002697 * Math.cos(3 * gamma)
    + 0.00148 * Math.sin(3 * gamma);

  // 时差方程 (分钟)
  const eqTime =
    229.18 *
    (0.000075
      + 0.001868 * Math.cos(gamma)
      - 0.032077 * Math.sin(gamma)
      - 0.014615 * Math.cos(2 * gamma)
      - 0.040849 * Math.sin(2 * gamma));

  const latRad = (lat * Math.PI) / 180;
  // 90.833° 含大气折射与日轮半径修正
  const zenith = (90.833 * Math.PI) / 180;
  const cosH = (Math.cos(zenith) - Math.sin(latRad) * Math.sin(decl)) / (Math.cos(latRad) * Math.cos(decl));

  // 极昼/极夜兜底
  if (cosH > 1)  return { sunrise: 24, sunset: 24 }; // 永夜
  if (cosH < -1) return { sunrise: 0, sunset: 24 };  // 永昼

  const H = (Math.acos(cosH) * 180) / Math.PI; // 角度
  const solarNoon = 12 - lon / 15 + tz - eqTime / 60;
  const sunrise = solarNoon - H / 15;
  const sunset = solarNoon + H / 15;
  return { sunrise, sunset };
}

function applyThemeByTime() {
  const bj = getBeijingDate();
  const hour = bj.getHours() + bj.getMinutes() / 60 + bj.getSeconds() / 3600;
  const { sunrise, sunset } = computeSunriseSunset(bj);
  const isDay = hour >= sunrise && hour < sunset;
  setTheme(isDay ? 'light' : 'dark', { auto: true });
}

function setTheme(mode, { auto = false } = {}) {
  document.body.classList.toggle('theme-light', mode === 'light');
  STATE.themeMode = mode;
  STATE.themeAuto = auto;
  if (!auto) localStorage.setItem('theme_override', mode);
}

function startThemeWatcher() {
  // 启动时:若用户手动指定过主题则尊重用户;否则按时间自动
  const override = localStorage.getItem('theme_override');
  if (override === 'light' || override === 'dark') {
    setTheme(override, { auto: false });
  } else {
    applyThemeByTime();
  }
  // 每 60 秒检查一次 (自动模式才生效)
  setInterval(() => {
    if (STATE.themeAuto) applyThemeByTime();
  }, 60000);
}

// ============================================================
// 状态
// ============================================================
const STATE = {
  apiSource: 'vvhan',      // 内置 vvhan, 不再对外暴露切换 UI
  page: 'global',          // 'global' | 'fashion'
  filter: 'all',           // global page filter
  fashionFilter: 'all',    // fashion page filter
  articles: [],            // 全球新闻 (20 条)
  fashionArticles: [],     // 时尚新闻 (20 条)
  loading: false,
  themeMode: 'dark',
  themeAuto: true,
};

// ============================================================
// 缓存 / 定时刷新 — 以东八区 5 点为天边界
// ============================================================
const BJ_TZ_OFFSET_MS = 8 * 3600 * 1000;
const CACHE_KEY_GLOBAL = 'news_cache_global_v2';
const CACHE_KEY_FASHION = 'news_cache_fashion_v2';

// 返回"最近一次东八区 05:00"对应的 UTC 毫秒
function lastBeijing5AMUtcMs() {
  const now = Date.now();
  const bjVirtualNow = now + BJ_TZ_OFFSET_MS;          // 把当前 UTC 时间偏移到"北京墙钟"
  const bjDayStart = Math.floor(bjVirtualNow / 86400000) * 86400000;
  const today5UTC = bjDayStart + 5 * 3600000 - BJ_TZ_OFFSET_MS;
  return now < today5UTC ? today5UTC - 86400000 : today5UTC;
}

function msUntilNextBeijing5AM() {
  return lastBeijing5AMUtcMs() + 86400000 - Date.now();
}

function saveCache(key, articles) {
  try {
    localStorage.setItem(key, JSON.stringify({ articles, fetchedAt: Date.now() }));
  } catch (_) { /* 配额满或私密模式,忽略 */ }
}

// 返回 { articles, fetchedAt } 当且仅当缓存仍在当前"5 点天"内;否则 null
function loadFreshCache(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.articles)) return null;
    if (data.fetchedAt < lastBeijing5AMUtcMs()) return null; // 已过 5 点边界,视为过期
    return data;
  } catch (_) { return null; }
}

// 兜底缓存:即便已过期,网络故障时仍可拿来用
function loadAnyCache(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (_) { return null; }
}

function scheduleDailyRefresh() {
  const wait = msUntilNextBeijing5AM();
  // 5 点边界叠加 0~5 分钟随机抖动,100 用户错峰
  const jitter = Math.floor(Math.random() * 5 * 60 * 1000);
  console.info(`[scheduler] 下次 5 点(BJ) 刷新在 ${Math.round((wait + jitter) / 60000)} 分钟后 (抖动 ${Math.round(jitter / 1000)}s)`);
  setTimeout(async () => {
    console.info('[scheduler] 触发定时刷新');
    try { await loadNews(/* forceRefresh */ true); } catch (e) { console.error(e); }
    scheduleDailyRefresh();
  }, wait + jitter);
}

// ============================================================
// 同源 data.json 预取 (部署侧可选)
// 若部署目录提供 ./data.json (例: GitHub Actions cron 生成),所有用户
// 优先读它,避免每用户都打 API。data.json 格式:
//   { fetchedAt: <timestamp ms>, articles: [...同 STATE.articles 结构] }
// ============================================================
async function tryLoadSharedData() {
  try {
    const res = await fetch('./data.json', { cache: 'no-cache' });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !Array.isArray(data.articles) || data.articles.length === 0) return null;
    // 超过 24 小时视作过期,回落到 vvhan
    if (data.fetchedAt && Date.now() - data.fetchedAt > 86400000) return null;
    return data;
  } catch (_) { return null; }
}

// ============================================================
// 单飞守卫:同一会话内并发 loadNews 复用同一 Promise,避免重复请求
// ============================================================
let _loadInflight = null;

// ============================================================
// 演示数据 — 全球新闻 20 条 (东亚前 10 + 欧美后 10)
// ============================================================
const DEMO_GLOBAL = [
  // —— 东亚搜索排行前 10 ——
  { region: 'asia', title: '中国一季度 GDP 同比增长 5.3%，超市场预期', description: '国家统计局公布数据显示，2026 年第一季度国内生产总值同比增长 5.3%，高于市场预期的 5.0%。工业增加值和出口数据均表现强劲，消费复苏势头明显。', category: 'economics', source: '新华社', impact: 96, hours: 8 },
  { region: 'asia', title: '日本央行 17 年来首次连续加息，日元大幅升值', description: '日本央行宣布将政策利率从 0.5% 上调至 0.75%，为 2009 年以来连续第二次加息。日元兑美元汇率应声上涨 2%，突破 145 关口，日经 225 指数下跌 1.8%。', category: 'economics', source: 'Nikkei Asia', impact: 93, hours: 6 },
  { region: 'asia', title: '中日韩三国领导人会议时隔五年重启', description: '中日韩三国领导人会议在首尔举行，三方就重启 FTA 谈判、半导体供应链合作、人员往来便利化等议题达成共识，并发表联合宣言。', category: 'politics', source: '人民日报', impact: 90, hours: 4 },
  { region: 'asia', title: '台积电 2nm 制程试产成功，将于明年量产', description: '台积电宣布 2nm 制程在新竹晶圆厂试产良率达到设计目标，预计 2027 年第一季正式量产。苹果、英伟达已下达首批订单。', category: 'mixed', source: '联合报', impact: 89, hours: 7 },
  { region: 'asia', title: '韩国财阀改革法案三读通过', description: '韩国国会通过《财阀治理改革法》，规定大型企业集团必须分离金融与制造业务，三星、现代等股价开盘下跌。', category: 'politics', source: 'Chosun Ilbo', impact: 86, hours: 10 },
  { region: 'asia', title: '中国新能源车出口连续三年世界第一', description: '海关总署数据显示，2025 年中国新能源汽车出口 218 万辆，同比增长 32%，连续三年居全球首位。比亚迪、吉利、奇瑞为前三。', category: 'economics', source: '财新网', impact: 84, hours: 14 },
  { region: 'asia', title: '朝鲜半岛局势：韩美联合军演规模扩大', description: '韩美「自由之盾」联合军演今日开始，规模较去年扩大 25%。朝鲜外务省发表声明强烈谴责，并暗示将采取「相应反制措施」。', category: 'politics', source: 'KBS World', impact: 82, hours: 12 },
  { region: 'asia', title: '香港稳定币条例正式生效，渣打首批获牌', description: '香港金管局宣布《稳定币条例》正式实施，渣打、京东币链、圆币三家机构获首批牌照。香港有望成为亚洲数字资产中心。', category: 'economics', source: '南华早报', impact: 80, hours: 18 },
  { region: 'asia', title: '印度尼西亚迁都进入第二阶段', description: '印尼总统府正式从雅加达迁往努山塔拉新首都，第二阶段政府机构搬迁启动，预计 2028 年完成全部迁移。', category: 'politics', source: 'Jakarta Post', impact: 78, hours: 20 },
  { region: 'asia', title: '东南亚跨境支付系统接入印度 UPI', description: '新加坡、泰国、马来西亚、菲律宾的支付系统正式与印度 UPI 互联，亚洲数字支付一体化迈出关键一步。', category: 'economics', source: 'The Straits Times', impact: 76, hours: 22 },

  // —— 欧美搜索排行前 10 ——
  { region: 'west', title: '美联储维持利率不变，暗示年内可能降息两次', description: '美联储 FOMC 会议决定将联邦基金利率维持在 5.25%-5.50% 区间不变，但点阵图显示多数委员预计年内将有两次降息。鲍威尔表示通胀正朝着 2% 目标取得进展。', category: 'economics', source: 'Reuters', impact: 98, hours: 2 },
  { region: 'west', title: 'G7 峰会联合公报：承诺加强对乌克兰军事援助', description: '七国集团领导人在峰会闭幕时发表联合公报，宣布将向乌克兰提供额外 500 亿美元军事援助，并扩大对俄罗斯的制裁范围，涉及能源和金融领域。', category: 'politics', source: 'BBC News', impact: 95, hours: 5 },
  { region: 'west', title: '欧盟通过《人工智能监管法案》最终修订版', description: '欧洲议会投票通过 AI 法案最终修订版，确立全球最全面的人工智能监管框架。新规涵盖高风险 AI 系统、基础模型透明度、以及深度伪造内容标注等关键领域。', category: 'mixed', source: 'Financial Times', impact: 92, hours: 12 },
  { region: 'west', title: '中东局势升级：多国联合舰队在红海集结', description: '美国、英国、法国宣布组建联合海上力量，以保障红海航运通道安全。此前胡塞武装连续袭击商船，导致多家国际航运巨头暂停红海航线。', category: 'politics', source: 'Al Jazeera', impact: 90, hours: 16 },
  { region: 'west', title: '美国大选：两党候选人就贸易政策展开激烈辩论', description: '民主党和共和党总统候选人在首场电视辩论中就对华关税、北美自贸协定及产业回流政策展开激烈交锋，贸易政策成为本次大选的核心议题之一。', category: 'politics', source: 'CNN', impact: 88, hours: 23 },
  { region: 'west', title: '英国央行意外降息 25 个基点，英镑承压', description: '英国央行货币政策委员会以 6:3 投票通过降息 25 个基点至 4.75%，为今年首次降息。英镑兑美元应声下跌 1.2%。', category: 'economics', source: 'The Guardian', impact: 85, hours: 11 },
  { region: 'west', title: 'NATO 同意将国防开支目标提升至 GDP 的 3%', description: '北约 32 个成员国领导人在峰会上达成原则性共识，将国防开支目标从 2% 提升至 3%，分阶段在 2030 年前完成。', category: 'politics', source: 'Politico', impact: 83, hours: 9 },
  { region: 'west', title: '马斯克旗下 xAI 估值突破 2000 亿美元', description: 'xAI 完成新一轮 100 亿美元融资，公司估值升至 2050 亿美元。资金主要用于扩建孟菲斯超级计算集群与 Grok 4 模型训练。', category: 'economics', source: 'Bloomberg', impact: 81, hours: 15 },
  { region: 'west', title: '德国宣布关闭最后三座燃煤电厂', description: '德国总理在能源转型峰会上宣布，将于 2026 年底关闭最后三座燃煤电厂，比原计划提前两年，绿氢与核电将填补缺口。', category: 'mixed', source: 'Der Spiegel', impact: 79, hours: 19 },
  { region: 'west', title: '法国政府通过新一轮预算紧缩方案', description: '法国国民议会以微弱多数通过 2026 年预算案，包含 320 亿欧元支出削减和 150 亿欧元税收增加，旨在将赤字降至 GDP 的 4.5%。', category: 'economics', source: 'Le Monde', impact: 77, hours: 21 },
].map((a) => ({
  ...a,
  publishedAt: new Date(Date.now() - 3600000 * a.hours).toISOString(),
  url: `https://news.google.com/search?q=${encodeURIComponent(a.title)}&hl=zh-CN`,
}));

// ============================================================
// 演示数据 — 时尚新闻 20 条
// ============================================================
const DEMO_FASHION = [
  { title: 'Chanel 2026 春夏高定大秀回归大皇宫', description: 'Chanel 于巴黎大皇宫举办 2026 春夏高定大秀，Virginie Viard 离任后首场由内部团队主导的系列，呈现新世代女性的轻盈与力量。', category: 'runway', source: 'Vogue', impact: 95, hours: 3 },
  { title: 'LV 任命新女装创意总监引爆时尚圈', description: 'LVMH 集团宣布任命 Pieter Mulier 接任 Louis Vuitton 女装创意总监，将与 Pharrell Williams 男装线并行，开启全新双引擎时代。', category: 'brand', source: 'Business of Fashion', impact: 93, hours: 5 },
  { title: 'Prada 收购 Versace 案获欧盟反垄断批准', description: '历时半年审查，欧盟委员会正式批准 Prada 集团以 12.5 亿欧元收购 Versace，意大利奢侈品行业格局重塑。', category: 'brand', source: 'WWD', impact: 91, hours: 8 },
  { title: '2026 秋冬米兰时装周日程公布', description: 'Camera Moda 公布米兰时装周日程，Gucci、Prada、Bottega Veneta 等 65 个品牌参展，新增 8 个数字化呈现品牌。', category: 'runway', source: 'Vogue Italia', impact: 88, hours: 10 },
  { title: '复古极繁主义席卷 2026 春夏 T 台', description: '从巴黎到米兰，蕾丝、蝴蝶结、印花拼贴成为本季关键词，回应了对 Y2K 与 Boho 风的新一轮诠释。', category: 'trend', source: 'Harper\'s Bazaar', impact: 86, hours: 12 },
  { title: 'Hermès Birkin 二级市场价格再创新高', description: '苏富比拍卖会上，一只稀有喜马拉雅鳄鱼皮 Birkin 25 以 48 万美元成交，刷新该款公开拍卖最高纪录。', category: 'brand', source: 'Sotheby\'s', impact: 84, hours: 14 },
  { title: 'Dior 公布东京限定展览「Lady Dior As Seen By」', description: 'Dior 将于东京六本木之丘举办 Lady Dior 艺术展，集结 30 位日韩艺术家以 Lady Dior 手袋为媒介进行创作。', category: 'brand', source: 'Numéro Tokyo', impact: 82, hours: 16 },
  { title: '可持续时尚标准 ISO 59020 正式发布', description: '国际标准化组织发布纺织业循环经济标准，覆盖从原料到回收的全生命周期，预计 2027 年成为欧盟强制规范。', category: 'trend', source: 'The Business of Fashion', impact: 80, hours: 18 },
  { title: '安特卫普六君子 40 周年联合展启幕', description: '比利时安特卫普皇家美院在 MoMu 时装博物馆举办「安特卫普六君子」40 周年回顾展，Demeulemeester、Margiela 罕见同场。', category: 'runway', source: 'Dazed', impact: 78, hours: 20 },
  { title: '中国设计师品牌 SHUSHU/TONG 登陆巴黎时装周', description: '上海独立品牌 SHUSHU/TONG 首次进入巴黎时装周官方日程，发布 2026 春夏系列「少女的房间」。', category: 'runway', source: 'Vogue China', impact: 76, hours: 22 },
  { title: 'Balenciaga 新款 Le City 包发售即售罄', description: 'Demna 操刀回归的 Le City 经典包型在全球 Balenciaga 门店与官网同步发售，多色 24 小时内售罄。', category: 'brand', source: 'Hypebeast', impact: 74, hours: 6 },
  { title: '机能美学持续渗透高级时装领域', description: '从 Sacai 到 Junya Watanabe，户外机能元素深度融入高定语境，工装口袋、防水拉链成为常规设计语汇。', category: 'trend', source: 'i-D', impact: 72, hours: 9 },
  { title: 'Tiffany 在京都开设全球首家茶屋概念店', description: 'Tiffany & Co 与京都老铺一保堂合作开设茶屋概念店，融合美国珠宝美学与日本茶道精神。', category: 'brand', source: 'Vogue Japan', impact: 70, hours: 11 },
  { title: '低饱和度配色将主导 2026 秋冬', description: '色彩研究机构 Pantone 与 WGSN 联合预测，奶油白、灰豆沙、雾蓝将成为下一季关键色，回应消费者「安静奢华」需求。', category: 'trend', source: 'Pantone', impact: 68, hours: 13 },
  { title: '安特卫普 Walter Van Beirendonck 宣布退休', description: 'Walter Van Beirendonck 在最新系列谢幕时宣布将于 2026 年底退休，告别 40 年时装创作生涯。', category: 'brand', source: 'AnOther Magazine', impact: 66, hours: 15 },
  { title: 'Acne Studios 推出全循环再生牛仔系列', description: 'Acne Studios 与瑞典再生材料公司 Renewcell 合作推出 100% 再生纤维牛仔裤，售价较常规款上浮 15%。', category: 'trend', source: 'Vogue Scandinavia', impact: 64, hours: 17 },
  { title: '日本设计师森永邦彦获得 ANDAM 大奖', description: 'Anrealage 主理人森永邦彦凭借光感变色技术系列获得 2026 ANDAM 时装大奖，奖金 30 万欧元用于品牌国际化拓展。', category: 'runway', source: 'WWD Japan', impact: 62, hours: 19 },
  { title: '老花复兴：Logo Mania 强势回归', description: 'Coach、Fendi、Gucci 等品牌在新季纷纷重启经典 Logo 印花，回应 Gen Z 对显性 Logo 的重新偏爱。', category: 'trend', source: 'Business of Fashion', impact: 60, hours: 21 },
  { title: 'Burberry 在上海外滩开设全球旗舰店', description: 'Burberry 在上海外滩 27 号开设亚洲最大旗舰店，融入英国苏格兰格纹与海派建筑元素，全球高定服务首次落地中国。', category: 'brand', source: '界面新闻', impact: 58, hours: 23 },
  { title: '巴黎奥运后效应：运动鞋市场全面回暖', description: '2026 年第一季度，全球高端运动鞋销售同比增长 18%，其中 New Balance、Onitsuka Tiger 增速领先。', category: 'trend', source: 'Hypebeast', impact: 56, hours: 24 },
].map((a) => ({
  ...a,
  publishedAt: new Date(Date.now() - 3600000 * a.hours).toISOString(),
  url: `https://news.google.com/search?q=${encodeURIComponent(a.title)}&hl=zh-CN`,
  region: 'global',
}));

// ============================================================
// DOM 工具
// ============================================================
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// ============================================================
// 初始化
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  startBgRotation();
  startThemeWatcher();
  setCurrentDate();
  bindEvents();
  loadNews();
  scheduleDailyRefresh();
});

function setCurrentDate() {
  const now = new Date();
  const options = { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' };
  $('#currentDate').textContent = now.toLocaleDateString('zh-CN', options);
}

function bindEvents() {
  // 主题切换
  $('#themeToggle').addEventListener('click', () => {
    const next = STATE.themeMode === 'light' ? 'dark' : 'light';
    setTheme(next, { auto: false });
    showToast(next === 'light' ? '已切换至日间模式' : '已切换至夜间模式');
  });

  // 页面切换 (全球 / 时尚)
  $$('.page-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const page = tab.dataset.page;
      if (page === STATE.page) return;
      $$('.page-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      STATE.page = page;
      switchPage();
    });
  });

  // 全球筛选标签
  $$('#filterBar .filter-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      $$('#filterBar .filter-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      STATE.filter = tab.dataset.filter;
      renderNews();
    });
  });

  // 时尚筛选标签
  $$('#fashionFilterBar .filter-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      $$('#fashionFilterBar .filter-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      STATE.fashionFilter = tab.dataset.fashionFilter;
      renderNews();
    });
  });

  // 重试
  $('#retryBtn').addEventListener('click', loadNews);

  // 新闻卡片点击
  $('#newsList').addEventListener('click', (e) => {
    const card = e.target.closest('.news-card');
    if (card) {
      const url = card.dataset.url;
      if (url && url !== '#') window.open(url, '_blank');
    }
  });
}

function switchPage() {
  if (STATE.page === 'fashion') {
    $('#filterBar').style.display = 'none';
    $('#fashionFilterBar').style.display = 'flex';
  } else {
    $('#filterBar').style.display = 'flex';
    $('#fashionFilterBar').style.display = 'none';
  }
  loadNews();
}

// ============================================================
// Toast
// ============================================================
function showToast(msg) {
  let toast = $('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 2000);
}

// ============================================================
// 加载新闻
// ============================================================
function loadNews(forceRefresh = false) {
  // 单飞:并发调用共享同一 Promise,防止重复抓取
  if (_loadInflight) return _loadInflight;
  _loadInflight = _loadNewsInner(forceRefresh).finally(() => { _loadInflight = null; });
  return _loadInflight;
}

async function _loadNewsInner(forceRefresh) {
  // —— 时尚页: 本地策划 demo (vvhan 无对应源) ——
  if (STATE.page === 'fashion') {
    const cached = !forceRefresh && loadFreshCache(CACHE_KEY_FASHION);
    if (cached) {
      STATE.fashionArticles = cached.articles;
      renderNews();
      updateFooter('每日策划', new Date(cached.fetchedAt).toISOString());
      return;
    }
    STATE.fashionArticles = DEMO_FASHION;
    saveCache(CACHE_KEY_FASHION, DEMO_FASHION);
    renderNews();
    updateFooter('每日策划', new Date().toISOString());
    return;
  }

  // —— 全球新闻 ——

  // 优先级 1: 同源 data.json (部署侧 CI/cron 预先生成,零 API 调用)
  if (!forceRefresh) {
    const shared = await tryLoadSharedData();
    if (shared) {
      console.info('[loadNews] 使用同源 data.json');
      STATE.articles = shared.articles;
      renderNews();
      updateFooter('部署预生成', new Date(shared.fetchedAt || Date.now()).toISOString());
      return;
    }
  }

  // 优先级 2: 当前 5 点边界内的新鲜缓存
  if (!forceRefresh) {
    const cached = loadFreshCache(CACHE_KEY_GLOBAL);
    if (cached) {
      console.info('[loadNews] 使用缓存 (上次抓取于', new Date(cached.fetchedAt).toLocaleString('zh-CN'), ')');
      STATE.articles = cached.articles;
      renderNews();
      updateFooter('韩小韩聚合 API', new Date(cached.fetchedAt).toISOString());
      return;
    }
  }

  // 优先级 3: 乐观渲染 — 先用 stale/demo 让首屏立即可用
  const stale = loadAnyCache(CACHE_KEY_GLOBAL);
  if (stale && Array.isArray(stale.articles) && stale.articles.length) {
    STATE.articles = stale.articles;
    renderNews();
    updateFooter('韩小韩聚合 (历史缓存 · 更新中)', new Date(stale.fetchedAt).toISOString());
  } else {
    STATE.articles = DEMO_GLOBAL;
    renderNews();
    updateFooter('演示数据 (更新中...)', new Date().toISOString());
  }
  hideError();

  // 优先级 4: 后台抓取 vvhan,完成后无感更新
  // 自然访问时叠 0~1.5s 抖动,把 100 用户对 vvhan 的 burst 摊平
  if (!forceRefresh) {
    await new Promise((r) => setTimeout(r, Math.floor(Math.random() * 1500)));
  }

  try {
    const { asia, west } = await fetchFromVvhan();
    if (asia.length === 0 && west.length === 0) throw new Error('all-empty');
    STATE.articles = composeGlobalArticles(asia, west);
    saveCache(CACHE_KEY_GLOBAL, STATE.articles);
    renderNews();
    updateFooter('韩小韩聚合 API', new Date().toISOString());
    console.info('[loadNews] 实时抓取成功');
  } catch (err) {
    console.error('[loadNews] 实时抓取失败,沿用乐观渲染结果:', err);
    // 乐观渲染已上屏,只在彻底无数据时显示错误
    if (!stale) {
      showError('实时数据暂不可用,当前显示演示数据。控制台有详细诊断日志。');
    }
  }
}

// ============================================================
// 韩小韩聚合 API (api.vvhan.com) — 内置数据源,中国大陆友好
// 东亚 = 微博/百度/知乎/抖音 (国内搜索排行)
// 欧美/国际 = GitHub trending + 爱范儿快讯 + 36氪 + 网易新闻
//
// 三级容错策略 (解决 file:// 协议、限流、单点故障):
//   1. 直连 api.vvhan.com
//   2. 经 corsproxy.io 中转
//   3. 经 allorigins.win 中转
// ============================================================
const VVHAN_BASE = 'https://api.vvhan.com/api/hotlist';

const VVHAN_SOURCES = {
  asia: [
    { id: 'weibo',  name: '微博热搜' },
    { id: 'baidu',  name: '百度热点' },
    { id: 'zhihu',  name: '知乎热榜' },
    { id: 'douyin', name: '抖音热搜' },
  ],
  west: [
    { id: 'github',       name: 'GitHub Trending' },
    { id: 'ifanr',        name: '爱范儿快讯' },
    { id: '36Ke',         name: '36氪' },
    { id: 'netease_news', name: '网易新闻' },
  ],
};

// URL 包装器
const STRAT_DIRECT = { name: 'direct', wrap: (u) => u };
const STRAT_PROXIES = [
  { name: 'corsproxy',  wrap: (u) => `https://corsproxy.io/?${encodeURIComponent(u)}` },
  { name: 'allorigins', wrap: (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}` },
];

// 直连第一(最快路径),代理顺序在会话内随机(100 用户中一半先打 corsproxy 一半先打 allorigins,分散代理压力)
const FETCH_STRATEGIES = [STRAT_DIRECT, ...[...STRAT_PROXIES].sort(() => Math.random() - 0.5)];

// 依次尝试三种策略,返回首个成功的 JSON;全部失败返回 null
async function resilientFetchJSON(url) {
  for (const strat of FETCH_STRATEGIES) {
    const target = strat.wrap(url);
    try {
      const res = await fetch(target, { method: 'GET', mode: 'cors' });
      if (!res.ok) {
        console.warn(`[fetch ${strat.name}] HTTP ${res.status} for ${url}`);
        continue;
      }
      const json = await res.json();
      if (strat.name !== 'direct') console.info(`[fetch] 通过 ${strat.name} 代理成功:`, url);
      return json;
    } catch (err) {
      console.warn(`[fetch ${strat.name}] ${err.message} — ${url}`);
    }
  }
  return null;
}

async function fetchFromVvhan() {
  const fetchOne = async (src, region) => {
    const url = `${VVHAN_BASE}?type=${encodeURIComponent(src.id)}`;
    const json = await resilientFetchJSON(url);
    if (!json || !json.success || !Array.isArray(json.data)) return [];
    return json.data.slice(0, 10).map((item) => ({
      title: item.title || '',
      description: item.desc || (item.hot ? `热度: ${item.hot}` : ''),
      url: item.url || item.mobilUrl || item.mobileUrl || '#',
      source: { name: src.name },
      publishedAt: tryParseDate(json.update_time),
      _region: region,
      _hot: item.hot,
    }));
  };

  const [asiaResults, westResults] = await Promise.all([
    Promise.all(VVHAN_SOURCES.asia.map((s) => fetchOne(s, 'asia'))),
    Promise.all(VVHAN_SOURCES.west.map((s) => fetchOne(s, 'west'))),
  ]);

  return {
    asia: dedupeArticles(asiaResults.flat()),
    west: dedupeArticles(westResults.flat()),
  };
}

// vvhan 的 update_time 可能是 "YYYY-MM-DD HH:mm:ss"(BJ 时间) / ISO / 时间戳;均做防御性解析
function tryParseDate(v) {
  if (!v) return new Date().toISOString();
  if (typeof v === 'number') return new Date(v).toISOString();
  // "YYYY-MM-DD HH:mm:ss" → 视为东八区时间
  if (typeof v === 'string') {
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/);
    if (m) {
      const utcMs = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) - BJ_TZ_OFFSET_MS;
      return new Date(utcMs).toISOString();
    }
    const d = new Date(v);
    if (!isNaN(d.getTime())) return d.toISOString();
  }
  return new Date().toISOString();
}

function dedupeArticles(articles) {
  const seen = new Set();
  return articles.filter((a) => {
    const key = a.title?.substring(0, 60);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ============================================================
// 组合 20 条全球新闻:东亚前 10 + 欧美前 10
// 若欧美中有与东亚重复,按影响力从后递补
// ============================================================
function composeGlobalArticles(asiaRaw, westRaw) {
  const POL = /politic|president|election|minister|diplomat|war|military|sanction|vote|congress|parliament|government|ukraine|gaza|nato|security|conflict|protest|coup|总统|大选|外交|战|制裁|国会|政府|议会|协议|峰会/i;
  const ECON = /economy|market|stock|inflation|gdp|trade|tariff|oil|energy|bank|rate|fed|finance|dollar|yuan|euro|bond|budget|debt|revenue|growth|经济|股|通胀|贸易|关税|油|能源|银行|利率|金融|美元|人民币|预算|债|增长/i;

  const normalize = (a, region, idx, baseImpact) => {
    const title = a.title || '无标题';
    const isPol = POL.test(title);
    const isEcon = ECON.test(title);
    let category;
    if (isPol && isEcon) category = 'mixed';
    else if (isPol) category = 'politics';
    else if (isEcon) category = 'economics';
    else category = 'mixed'; // 未匹配关键词的热搜默认归为政经交叉,避免误标

    return {
      title,
      description: a.description || '暂无摘要',
      category,
      region,
      source: a.source?.name || '未知来源',
      publishedAt: a.publishedAt || new Date().toISOString(),
      url: a.url || '#',
      impact: Math.round(baseImpact - idx * 1.2 + Math.random() * 3),
    };
  };

  // 影响力降序后取前若干
  const asiaSorted = asiaRaw.slice().sort((a, b) => 0); // API 返回顺序已是排行
  const westSorted = westRaw.slice().sort((a, b) => 0);

  // 东亚取前 10
  const top10Asia = asiaSorted.slice(0, 10).map((a, i) => normalize(a, 'asia', i, 96));

  // 欧美按顺序逐个取,跳过与东亚重复的,直到凑足 10
  const asiaTitleSet = new Set(top10Asia.map((a) => a.title.substring(0, 40).toLowerCase()));
  const top10West = [];
  for (const a of westSorted) {
    if (top10West.length >= 10) break;
    const key = (a.title || '').substring(0, 40).toLowerCase();
    if (!key || asiaTitleSet.has(key)) continue;
    top10West.push(normalize(a, 'west', top10West.length, 94));
    asiaTitleSet.add(key);
  }

  return [...top10Asia, ...top10West];
}

// ============================================================
// 渲染
// ============================================================
function renderNews() {
  const isFashion = STATE.page === 'fashion';
  const source = isFashion ? STATE.fashionArticles : STATE.articles;
  const filterKey = isFashion ? STATE.fashionFilter : STATE.filter;
  const filtered = filterKey === 'all' ? source : source.filter((a) => a.category === filterKey);

  const countEl = isFashion ? $('#fashionCount') : $('#eventCount');
  countEl.textContent = `${filtered.length} 条${isFashion ? '时尚' : '事件'}`;

  if (filtered.length === 0) {
    $('#newsList').innerHTML = `
      <div style="text-align:center;padding:60px 0;color:var(--text3);">
        该分类下暂无内容
      </div>`;
    return;
  }

  $('#newsList').innerHTML = filtered.map((a, i) => renderCard(a, i, isFashion)).join('');
}

function renderCard(a, i, isFashion) {
  const rankClass = i < 3 ? ` rank-${i + 1}` : '';
  const regionBadge = !isFashion && a.region
    ? `<span class="card-region">${a.region === 'asia' ? '东亚' : '欧美'}</span>`
    : '';

  return `
    <div class="news-card${rankClass}" data-url="${escapeHtml(a.url)}">
      <div class="rank-badge">${i + 1}</div>
      <div class="card-body">
        <div class="card-title">${escapeHtml(a.title)}</div>
        <div class="card-desc">${escapeHtml(a.description)}</div>
        <div class="card-meta">
          <span class="card-category cat-${a.category}">${categoryLabel(a.category)}</span>
          ${regionBadge}
          <span class="card-source">${escapeHtml(a.source)}</span>
          <span class="card-time">${formatTime(a.publishedAt)}</span>
          <span class="card-external-link">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
            查看原文
          </span>
        </div>
      </div>
      <div class="card-impact">
        <span class="impact-score">${a.impact}</span>
        <span class="impact-label">影响力</span>
      </div>
    </div>`;
}

function categoryLabel(cat) {
  const map = {
    politics: '政治', economics: '经济', mixed: '政经交叉',
    runway: '时装秀', brand: '品牌动态', trend: '潮流趋势',
  };
  return map[cat] || cat;
}

function formatTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now - d;
  const diffH = Math.floor(diffMs / 3600000);

  if (diffH < 1) return `${Math.max(1, Math.floor(diffMs / 60000))} 分钟前`;
  if (diffH < 24) return `${diffH} 小时前`;
  return `${Math.floor(diffH / 24)} 天前`;
}

function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

function updateFooter(source, time) {
  $('#sourceName').textContent = source;
  $('#updateTime').textContent = new Date(time).toLocaleString('zh-CN');
}

// ============================================================
// Loading / Error 控制
// ============================================================
function showLoading(show) {
  $('#loading').style.display = show ? 'block' : 'none';
}

function showError(msg) {
  $('#error').style.display = 'block';
  $('#errorMsg').textContent = msg;
}

function hideError() {
  $('#error').style.display = 'none';
}
