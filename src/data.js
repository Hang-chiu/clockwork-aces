(() => {
  "use strict";

  const PAL = {
    INK: "#21150f",
    PAPER: "#fbf0d2",
    CARD: "#f4e5c0",
    SUN: "#eab43d",
    RED: "#c93b2b",
    TEAL: "#5fa89b",
    PINK: "#ff4fa3",
    CYAN: "#5ce1ff",
    MUTED: "#6d5943",
  };

  const PILOTS = [
    {
      id: "ace", name: "艾克 Aces", tier: "A", title: "雲海王牌領隊", index: 0,
      color: "#d94e34", bulletTint: "#ffd34d", gun: "雙聯發條機砲",
      stunt: "爆燃火球連彈", ult: "太陽閃焰清屏大砲",
      desc: "攻守均衡的新人王牌，吸粉轉化追蹤火球極易上手。",
      baseCost: 0, fireRate: 1.0, dmgMul: 1.0, ultKind: "flare",
    },
    {
      id: "joey", name: "喬伊 Joey", tier: "S", title: "穿甲鑽頭專家", index: 1,
      color: "#43a36d", bulletTint: "#9dff8a", gun: "連發綠光高速砲",
      stunt: "雙鑽追蹤突刺", ult: "黃金鑽頭風暴",
      desc: "每吸 3 顆粉彈觸發免費追蹤雙鑽，清雜兵與壓血頂尖。",
      baseCost: 800, fireRate: 1.1, dmgMul: 1.05, ultKind: "drills",
    },
    {
      id: "elsa", name: "艾爾莎 Elsa", tier: "S", title: "冰霜皇冠女爵", index: 2,
      color: "#4b8be8", bulletTint: "#8ee6ff", gun: "皇家穿甲扇彈",
      stunt: "狂熱交叉彈幕", ult: "極凍紅心齊射",
      desc: "吸收粉彈累積狂熱狀態，期間交叉齊射火力翻倍。",
      baseCost: 1100, fireRate: 1.05, dmgMul: 1.1, ultKind: "crimson",
    },
    {
      id: "phoenix", name: "菲尼克斯 Phoenix", tier: "SS", title: "不滅烈焰凰翼", index: 3,
      color: "#ff6b3d", bulletTint: "#ffae42", gun: "雙螺旋火焰砲",
      stunt: "鳳凰焚燒衝擊", ult: "天火雙螺旋極光柱",
      desc: "雙螺旋烈焰貫穿全場，搭配燃燒持續重創高血量魔王。",
      baseCost: 1800, fireRate: 1.12, dmgMul: 1.18, ultKind: "helix",
    },
    {
      id: "silvanna", name: "希爾瓦娜 Silvanna", tier: "S", title: "秘法星紋貓頭鷹", index: 4,
      color: "#b896ff", bulletTint: "#d5b8ff", gun: "星紋冰藍光束",
      stunt: "秘法新月斬", ult: "星陣幾何破魔斬",
      desc: "鎖王中心施展幾何奧術陣並以斜向紫雷射一刀清場。",
      baseCost: 1400, fireRate: 1.02, dmgMul: 1.14, ultKind: "arcane",
    },
    {
      id: "vincent", name: "文森特 Vincent", tier: "SS", title: "蒼穹翡翠鷹王", index: 5,
      color: "#52d1a0", bulletTint: "#7effcc", gun: "翡翠疾風矢束",
      stunt: "風暴羽翼護盾", ult: "蒼穹大颶風漩渦",
      desc: "開局自帶雙重護盾，大招召喚全場級翡翠龍捲碎彈殺敵。",
      baseCost: 2200, fireRate: 1.15, dmgMul: 1.2, ultKind: "cyclone",
    },
  ];

  // 4 武器格 + 4 插件格與對應 ★EVO 進化公式（完全比照 60 支實機影片統合規則）
  const TECHS = {
    tesla: {
      id: "tesla", kind: "weapon", icon: "⚡", name: "特斯拉電球", evoName: "反物質奇點砲",
      pairPlugin: "hourglass", color: "#5ce1ff",
      desc: ["緩速貫穿電球電擊周遭", "雙發電球＋擴大電擊弧", "電量再強化，配【沙漏】觸發 ★EVO！"],
      evoDesc: "★EVO 巨型紫黑奇點電漿球＋連鎖紫電融王！",
    },
    orbit: {
      id: "orbit", kind: "weapon", icon: "🪐", name: "迴轉行星", evoName: "雙軌流星環",
      pairPlugin: "armor", color: "#ffd34d",
      desc: ["召喚 2 顆公轉星球撞敵", "增至 3 顆高速公轉星球", "公轉擴大，配【護甲】觸發 ★EVO！"],
      evoDesc: "★EVO 4 顆流星環高速清碎敵彈護體！",
    },
    fireworks: {
      id: "fireworks", kind: "weapon", icon: "🎆", name: "追蹤煙花", evoName: "滿天星終曲",
      pairPlugin: "fuel", color: "#ff7cb8",
      desc: ["定時發射 2 枚追蹤煙花", "增至 3 枚大範圍爆裂煙花", "火藥倍增，配【高能燃料】觸發 ★EVO！"],
      evoDesc: "★EVO 5 枚滿天星齊射全場彩爆清屏！",
    },
    bouncer: {
      id: "bouncer", kind: "weapon", icon: "🔮", name: "彈射電球", evoName: "高壓連鎖電球",
      pairPlugin: "armor", color: "#7effb2",
      desc: ["發射於四邊反彈的高速球", "彈跳增至 4 次＋連鎖追蹤", "彈速狂飆，配【護甲】觸發 ★EVO！"],
      evoDesc: "★EVO 雙發 6 連跳躍高壓電球割草！",
    },
    airstrike: {
      id: "airstrike", kind: "weapon", icon: "✈️", name: "精準空襲", evoName: "毀滅者地毯轟炸",
      pairPlugin: "pinkstar", color: "#ff6b4a",
      desc: ["紅線預警鎖王呼叫高爆空襲", "縮短冷卻＋擴大衝擊爆破", "鎖定強化，配【粉星核心】觸發 ★EVO！"],
      evoDesc: "★EVO 連續 3 發重型地毯轟炸瞬間破甲！",
    },
  };

  const PLUGINS = {
    hourglass: {
      id: "hourglass", kind: "plugin", icon: "⏳", name: "發條沙漏", pairWeapon: "tesla", color: "#ffd34d",
      desc: "大招／搭檔充能加速 +18%（EVO: 特斯拉電球）",
    },
    armor: {
      id: "armor", kind: "plugin", icon: "🛡️", name: "防護裝甲", pairWeapon: "orbit", color: "#7fe4ff",
      desc: "護盾 +1 並延長受擊無敵（EVO: 迴轉行星 / 彈射球）",
    },
    fuel: {
      id: "fuel", kind: "plugin", icon: "🧪", name: "高能燃料", pairWeapon: "fireworks", color: "#ff7cb8",
      desc: "全武器與超武傷害 +16%（EVO: 追蹤煙花）",
    },
    pinkstar: {
      id: "pinkstar", kind: "plugin", icon: "🌟", name: "粉星核心", pairWeapon: "airstrike", color: "#ff5ca8",
      desc: "定期召喚可吸收粉星＋擴吸程（EVO: 精準空襲）",
    },
  };

  const BASE_UPGRADES = [
    { id: "spread", kind: "core", icon: "💥", name: "多向散彈", desc: "主砲齊射數 +2", cap: (p) => p.spread < 3, apply: (p) => { p.spread++; } },
    { id: "rapid",  kind: "core", icon: "⚡", name: "射速增壓", desc: "主砲連射頻率 +18%", cap: (p) => p.rapid < 5, apply: (p) => { p.rapid++; } },
    { id: "power",  kind: "core", icon: "🔺", name: "彈頭鍛造", desc: "基礎子彈威力 +25%", cap: (p) => p.power < 5, apply: (p) => { p.power++; } },
    { id: "wing",   kind: "core", icon: "🛩️", name: "側翼僚機", desc: "增加成對同步開火僚機", cap: (p) => p.wings < 2, apply: (p) => { p.wings++; } },
    { id: "heal",   kind: "core", icon: "❤️", name: "機體修復", desc: "生命 +1 並回復護盾", cap: (p) => p.lives < p.maxLives, apply: (p) => { p.lives = Math.min(p.maxLives, p.lives + 1); p.shield = Math.min(3, p.shield + 1); } },
  ];

  const BOSSES = [
    { kind: 0, name: "茶壺霸王·紅鍋鐵衛", color: "#e64833", core: "#ffd34d", taunt: "航道已封鎖——零號機不准跨過這條雲線！" },
    { kind: 1, name: "發條智者·時鐘梟",   color: "#9b59ff", core: "#7fe4ff", taunt: "時間停在三年前的那七秒，別再撥動指針！" },
    { kind: 2, name: "糖霜要塞·千層蛋糕", color: "#ff6ea8", core: "#fff0a8", taunt: "把痛苦交給糖霜，就能永遠微笑下去！" },
    { kind: 3, name: "鐵顎鱷霸·雲海巨鱷", color: "#68b849", core: "#ffe066", taunt: "黑盒子埋在深淵裡，吞下你們就沒人記得了！" },
    { kind: 4, name: "日月機神·雙星齒輪", color: "#eab43d", core: "#ff6b4a", taunt: "雙星一碎，整片天空都會墜落！" },
    { kind: 5, name: "幽影傀儡·紅帽飛艇", color: "#c93b2b", core: "#d5b8ff", taunt: "提線已全部收緊——迎接永恆的發條樂園！" },
  ];

  const CHAPTERS = [
    {
      id: 1, code: "1-1", act: "第一幕 · 違令升空", title: "翡翠浮島・靜默封鎖",
      waves: 5, timeLimit: 180, pinkGoal: 4, bossKind: 0, pos: [0.22, 0.80],
      bg: ["#1d3d4a", "#2b5e6b", "#172d38"],
      theme: "違抗禁飛令升空，攔截來自三年前的求救頻率",
      lines: [
        { sp: "總部無線電", role: "hq", mood: "alert", sfx: "BZZZT—", txt: "全空域發布靜默封鎖令！01 號機艾克，你沒有起飛許可，立刻返航！" },
        { sp: "艾克", role: "pilot", pilotId: "ace", mood: "tense", txt: "聽到了嗎？這條加密求救波是師父的呼號——零號機克羅諾斯三年前根本沒墜海！" },
        { sp: "總部無線電", role: "hq", mood: "tense", txt: "……那是發條雜訊。既然你執意前進，就順手清掉前方失控的茶壺衛隊吧。" },
        { sp: "茶壺霸王·紅鍋鐵衛", role: "boss", mood: "alert", sfx: "CLANG!!", txt: "警報！偵測到『逆流吸收核心』——零號機的繼承者，絕不能放你進內環！" },
        { sp: "艾克", role: "pilot", pilotId: "ace", mood: "shock", txt: "等等，它射出的粉紅彈幕裡……居然夾著人聲？不管了，把這些碎片全吸進來解碼！" },
      ],
      bossBarks: [
        "零號機的繼承者……我絕不能放你越界！",
        "鍋爐過載！那道門背後不是你能承受的真相！",
        "就算燒毀核心……也得守住第一道閥門！！",
      ],
      epilogue: "【黑盒殘段 #01】吸收的粉紅粒子吐出一段嘶啞錄音：『……總樞紐的停擺不是意外，快查鐘樓的七秒紀錄……』",
    },
    {
      id: 2, code: "1-2", act: "第一幕 · 違令升空", title: "鐘樓峽谷・七秒斷層",
      waves: 5, timeLimit: 195, pinkGoal: 6, bossKind: 1, pos: [0.56, 0.73],
      bg: ["#24334d", "#395273", "#192336"],
      theme: "前塔心機械師現身，揭開三年前消失的七秒鐘",
      lines: [
        { sp: "喬伊", role: "ally", pilotId: "joey", mood: "tense", sfx: "WHOOSH!", txt: "艾克，別再往峽谷深處飛了！前面是總樞紐的校時鐘樓，連軍方都不敢碰。" },
        { sp: "艾克", role: "pilot", pilotId: "ace", mood: "tense", txt: "喬伊，三年前你就在塔心機房值班！那停擺的七秒裡到底發生了什麼？" },
        { sp: "喬伊", role: "ally", pilotId: "joey", mood: "shock", txt: "……塔心根本沒壞。是我親手接到密令，把整座主機房從外面反鎖的……" },
        { sp: "發條智者·時鐘梟", role: "boss", mood: "alert", sfx: "TICK-TOCK!", txt: "違規查閱『零秒檔案』者，全數抹除。時間將在此刻為你們靜止！" },
        { sp: "喬伊", role: "ally", pilotId: "joey", mood: "climax", txt: "該死，它要把這段航道徹底銷毀！艾克，我用穿甲鑽替你開路，別被指針掃中！" },
      ],
      bossBarks: [
        "那七秒屬於禁忌——齒輪轉動，時間靜止！",
        "你們連自己在幫誰開鎖都不知道……可悲！",
        "時針歸零！把所有記憶一同絞碎吧！！",
      ],
      epilogue: "【鐘樓殘骸解密】時鐘梟熄火前閃出最後一行文字：『克羅諾斯並未死亡。他正在黃金塔裡，替你們扛著天空。』",
    },
    {
      id: 3, code: "1-3", act: "第一幕 · 違令升空", title: "糖霜市集・空城微笑",
      waves: 6, timeLimit: 210, pinkGoal: 8, bossKind: 2, pos: [0.78, 0.62],
      bg: ["#47283b", "#6e3d59", "#2c1724"],
      theme: "寂靜無聲的甜點浮島，滿街居民在粉霧中凝固微笑",
      lines: [
        { sp: "艾爾莎", role: "ally", pilotId: "elsa", mood: "tense", txt: "奉議會之命，艾克中尉，你已被列為越界目標——等等，下方市集怎麼完全沒有聲音？" },
        { sp: "艾克", role: "pilot", pilotId: "ace", mood: "shock", sfx: "SHIVER...", txt: "看甲板廣場！幾千名居民全都定在原地望著天空微笑……一動也不動！" },
        { sp: "艾爾莎", role: "ally", pilotId: "elsa", mood: "shock", sfx: "CRACK!", txt: "那個站在鐘塔下的人……是父親？！他們的記憶正被抽成粉紅霧吸進那座要塞！" },
        { sp: "糖霜要塞·千層蛋糕", role: "boss", mood: "alert", txt: "歡迎來到『樂園協議』試點區～忘掉戰爭與悲傷，甜美的粉霧會永遠溫柔地包住你們！" },
        { sp: "艾爾莎", role: "ally", pilotId: "elsa", mood: "climax", txt: "什麼狗屁樂園！艾克，逮捕令作廢——幫我轟碎這座怪物，把父親的記憶奪回來！" },
      ],
      bossBarks: [
        "多美啊～把所有痛苦都熬成粉紅糖霜吧！",
        "你們竟敢把奪走的記憶又吸回去？！",
        "那就撐死在百萬份甜蜜遺忘裡吧！！",
      ],
      epilogue: "【市集甦醒】千層蛋糕崩解，粉紅光霧散落街頭，居民陸續驚醒痛哭；艾爾莎紅著眼正式脫離議會，加入王牌小隊。",
    },
    {
      id: 4, code: "2-1", act: "第二幕 · 裂痕與陷阱", title: "霧沼河谷・黑盒信號",
      waves: 6, timeLimit: 225, pinkGoal: 10, bossKind: 3, pos: [0.42, 0.54],
      bg: ["#203b2a", "#325c42", "#13241a"],
      theme: "總部下達滅口式銷毀令，三年前唯一生還者現身攔截",
      lines: [
        { sp: "總部無線電", role: "hq", mood: "alert", sfx: "PRIORITY!", txt: "緊急指令：霧沼河谷發現重度汙染的巨鱷運輸艦。擊沉後立刻徹底焚毀殘骸，嚴禁回收任何零件！" },
        { sp: "菲尼克斯", role: "ally", pilotId: "phoenix", mood: "tense", sfx: "ROAR!!", txt: "呵，『嚴禁回收』？總指揮官怕的不是汙染，是那條鱷魚肚子裡吞著的零號機黑盒子！" },
        { sp: "艾克", role: "pilot", pilotId: "ace", mood: "shock", txt: "你是三年前事件唯一活下來的王牌——菲尼克斯？！你半邊機身都在冒火……" },
        { sp: "菲尼克斯", role: "ally", pilotId: "phoenix", mood: "tense", txt: "這把火是我從塔心爬出來時留下的債。想查真相就跟緊我，別讓總部把證據燒光！" },
        { sp: "鐵顎鱷霸·雲海巨鱷", role: "boss", mood: "alert", sfx: "SNAP!!", txt: "吼——！黑盒是我的胃袋之物，連你們的機翼也一併嚼碎！" },
      ],
      bossBarks: [
        "想搶肚子裡的黑盒子？先過我這副鐵顎！",
        "裝甲裂了……吞下去的粉紅記憶在暴走！",
        "全顎咬合——把你們連同秘密一起葬進霧沼！！",
      ],
      epilogue: "【零號機黑盒回收】從巨鱷腹艙撈出焦黑的飛行紀錄器，外殼鎖死在加密層，唯獨側邊刻著師父的親筆字跡：『別相信總部頻率』。",
    },
    {
      id: 5, code: "2-2", act: "第二幕 · 裂痕與陷阱", title: "雙星遺跡・倒數星盤",
      waves: 7, timeLimit: 240, pinkGoal: 12, bossKind: 4, pos: [0.20, 0.44],
      bg: ["#3f321e", "#634e2c", "#241c10"],
      theme: "天文觀測官揭露恐怖真相：黃金塔正在倒數格式化全城",
      lines: [
        { sp: "希爾瓦娜", role: "ally", pilotId: "silvanna", mood: "tense", txt: "把黑盒子接上雙星天象儀……天啊，你們快看這組脈衝波形。" },
        { sp: "喬伊", role: "ally", pilotId: "joey", mood: "shock", txt: "這不是故障報告，這是倒數計時器！每當我們擊毀一座魔王要塞，倒數就往前跳一大截！" },
        { sp: "希爾瓦娜", role: "ally", pilotId: "silvanna", mood: "alert", sfx: "BEEP-BEEP!", txt: "黃金總樞紐正在準備覆寫整片雲海的意識——它要用『永恆美夢』取代真實世界！" },
        { sp: "日月機神·雙星齒輪", role: "boss", mood: "alert", sfx: "RUMBLE!!", txt: "無知的飛蛾！我們每轉一圈都是在壓制總樞紐——若在此擊碎雙星，你們將親手放魔鬼出籠！" },
        { sp: "艾克", role: "pilot", pilotId: "ace", mood: "shock", txt: "它在說什麼？！可是它已經鎖定希爾瓦娜的觀測站了——先撐過這波日蝕砲火再解碼！" },
      ],
      bossBarks: [
        "白晝焚盡盲信，極夜埋葬背叛！",
        "住手！再打破一層結界，塔心的鎖就要徹底崩開了！",
        "日月同蝕——既然說不聽，就一起墜落吧！！",
      ],
      epilogue: "【星盤異常】雙星齒輪碎裂的瞬間，遠方雲層深處的黃金巨塔亮起刺眼血紅光柱——六道安全鎖，已經斷了五道。",
    },
    {
      id: 6, code: "2-3", act: "第二幕 · 裂痕與陷阱", title: "傀儡劇場・背叛宣言",
      waves: 7, timeLimit: 255, pinkGoal: 14, bossKind: 5, pos: [0.62, 0.37],
      bg: ["#2f1d3d", "#4a2e61", "#1b1024"],
      theme: "黑盒終極解密！總指揮官撕下面具，揭露驚天騙局",
      lines: [
        { sp: "克羅諾斯（錄音）", role: "mentor", mood: "shock", sfx: "STATIC...", txt: "『……艾克，如果你聽到這段錄音，立刻調頭！那六座魔王不是叛軍，是我鎖死總指揮官的六道安全閥！』" },
        { sp: "艾克", role: "pilot", pilotId: "ace", mood: "shock", sfx: "GASP!!", txt: "什麼……？！我們一路上拼命打碎的，全都是師父留下的封印？！" },
        { sp: "總指揮官", role: "hq", mood: "alert", sfx: "HA-HA-HA!", txt: "太精彩了，王牌小隊。謝謝你們替我拔掉最棘手的五顆釘子——現在，只差最後一艘紅帽飛艇了。" },
        { sp: "文森特", role: "ally", pilotId: "vincent", mood: "climax", sfx: "SONIC BOOM!", txt: "老東西，你的戲演完了！艾克，退後！這艘傀儡飛艇已被他遠端奪權，必須在它合體前就地擊沉！" },
        { sp: "幽影傀儡·紅帽飛艇", role: "boss", mood: "alert", txt: "劇場謝幕！即刻起，第零王牌中隊全員列為叛國罪犯——格殺勿論！" },
      ],
      bossBarks: [
        "提線已經接管全艦——叛徒們，上斷頭台吧！",
        "總指揮官的意志不可違抗！第二幕砲火齊射！",
        "就算燒成灰，『樂園協議』也已正式啟動！！",
      ],
      epilogue: "【全空域通緝】飛艇雖被擊落，最後一道鎖鏈仍宣告斷裂。總指揮官啟動『淨空追獵』，六位王牌瞬間成為全雲海頭號通緝犯。",
    },
    {
      id: 7, code: "3-1", act: "第三幕 · 通緝犯的逆襲", title: "冰冠走廊・血色追獵",
      waves: 8, timeLimit: 270, pinkGoal: 16, bossKind: 1, pos: [0.80, 0.27],
      bg: ["#1d384f", "#2f5778", "#112233"],
      theme: "極地寒風中的格殺包圍網，被覆寫為處決機的時鐘梟再臨",
      lines: [
        { sp: "總指揮官", role: "hq", mood: "alert", sfx: "RED ALERT!", txt: "全聯邦聽令：六名叛軍已竄入極地冰冠。所有自動艦隊切換『血紅處決協議』，不留活口！" },
        { sp: "希爾瓦娜", role: "ally", pilotId: "silvanna", mood: "tense", txt: "雷達讀數不對……前方出現的時鐘梟核心完全沒有舊日代碼，它被強制洗白成了純粹的殺戮兵器！" },
        { sp: "菲尼克斯", role: "ally", pilotId: "phoenix", mood: "tense", txt: "連替克羅諾斯守門的忠犬都被改造成劊子手了嗎……這筆帳，我用天火連本帶利討回來！" },
        { sp: "發條智者·處決型", role: "boss", mood: "alert", sfx: "OVERRIDE!!", txt: "【系統覆寫完畢】情感模組已刪除。偵測到叛國目標——執行秒殺處決。" },
        { sp: "艾克", role: "pilot", pilotId: "ace", mood: "climax", txt: "我們錯手毀了師父的防線，但還來得及親手終結這場惡夢——全隊突圍！" },
      ],
      bossBarks: [
        "【處決指令 01】目標鎖定，凍結逃生航道。",
        "【警告】外殼損毀 35%，解除武器安全上限！",
        "【最終處決】不計機體熔毀——抹除所有叛徒！！",
      ],
      epilogue: "【突破封鎖】撕裂極地包圍網後，希爾瓦娜鎖定黃金塔的地下副能源線：只要炸毀煉獄熔爐，格式化就能被迫延後。",
    },
    {
      id: 8, code: "3-2", act: "第三幕 · 通緝犯的逆襲", title: "煉獄熔爐・斷翼誓言",
      waves: 8, timeLimit: 285, pinkGoal: 18, bossKind: 3, pos: [0.46, 0.20],
      bg: ["#4a201b", "#75332a", "#2b110e"],
      theme: "冒死切斷總樞紐副爐，喬伊坦白過往罪孽與絕地掩護",
      lines: [
        { sp: "喬伊", role: "ally", pilotId: "joey", mood: "tense", txt: "這裡就是三年前我簽字封死的熔爐閘門……如果當年我多猶豫一秒，克羅諾斯就不會被困在裡面。" },
        { sp: "喬伊", role: "ally", pilotId: "joey", mood: "shock", sfx: "WARNING!", txt: "前方高溫火牆只有一架機體能硬闖進去切斷總閥。艾克，你們繞道上塔——這條命算我還他的！" },
        { sp: "文森特", role: "ally", pilotId: "vincent", mood: "climax", sfx: "CLANG!!", txt: "閉嘴，臭小子！我開翡翠護盾頂在最前面！想贖罪就活著把最後那扇塔門撬開，少跟我演悲情英雄！" },
        { sp: "鐵顎鱷霸·熔核型", role: "boss", mood: "alert", sfx: "ERUPTION!", txt: "【爐心守護啟動】敢碰主能源閥的蟲子，全都融進鋼水裡吧！" },
        { sp: "喬伊", role: "ally", pilotId: "joey", mood: "climax", txt: "……謝謝你，上校！鑽頭全開——我們一起把這座地獄熔爐掀翻！" },
      ],
      bossBarks: [
        "爐溫飆升至三千度——把你們烤成焦鐵！",
        "副爐管線破裂！改用過載熔岩彈幕清場！",
        "就算整座煉獄塌陷，也不准你們靠近主塔半步！！",
      ],
      epilogue: "【副爐癱瘓】煉獄熔爐轟然斷電，總樞紐格式化倒數卡死在 00:07——通往深空祭壇的最後防線已經敞開。",
    },
    {
      id: 9, code: "3-3", act: "第三幕 · 通緝犯的逆襲", title: "深空祭壇・零號真相",
      waves: 9, timeLimit: 300, pinkGoal: 20, bossKind: 4, pos: [0.24, 0.13],
      bg: ["#242042", "#3b356b", "#141126"],
      theme: "總指揮官亮出最殘酷的底牌：主控核心裡封印的究竟是誰",
      lines: [
        { sp: "總指揮官", role: "hq", mood: "calm", txt: "真令人佩服，六隻斷翼的鳥竟然能飛到深空祭壇。但在你們開火前，先聽聽主控核心的心跳吧。" },
        { sp: "希爾瓦娜", role: "ally", pilotId: "silvanna", mood: "shock", sfx: "BZZZT—", txt: "不……這不可能！黃金塔主控艦裡的生物腦波波形……和零號機克羅諾斯完全重合！" },
        { sp: "總指揮官", role: "hq", mood: "shock", txt: "三年前若不是他自願把意識焊進大傀儡總艦，整座克勞迪亞早就墜毀了。現在，他就是我的永動機。" },
        { sp: "艾克", role: "pilot", pilotId: "ace", mood: "shock", sfx: "CRACK!!", txt: "你把師父當成電池囚禁了整整三年……還想拿他去格式化所有人的靈魂？！" },
        { sp: "日月機神·覺醒型", role: "boss", mood: "alert", txt: "想見零號機嗎？那就踏過雙星祭壇的屍骸，親手去決定你師父的生死吧！" },
      ],
      bossBarks: [
        "看清楚了！你們要毀掉的，是支撐雲海的最後一根支柱！",
        "雙星逆轉！凡人沒資格決定神域的黎明！",
        "在星辰崩落的光輝裡——見證零號協議的誕生！！",
      ],
      epilogue: "【直指塔心】雙星祭壇化為碎光，黃金總樞紐的大門緩緩開啟——陰影中，掛滿發條絲線的巨型紅帽總艦正發出熟悉的呼號。",
    },
    {
      id: 10, code: "4-EX", act: "終幕 · 奪回真實天空", title: "黃金總樞紐・零秒終曲",
      waves: 10, timeLimit: 330, pinkGoal: 24, bossKind: 5, pos: [0.58, 0.08],
      bg: ["#331926", "#5c2b3d", "#1b0b12"],
      theme: "最終總決戰——在淚光中擊碎束縛師父的發條鎖鏈，歸還整片雲海",
      lines: [
        { sp: "總指揮官", role: "hq", mood: "climax", sfx: "OVERDRIVE!", txt: "『大傀儡總艦·零號完全體』啟動！艾克，你敢對自己師父的靈魂扣下板機嗎？" },
        { sp: "艾克", role: "pilot", pilotId: "ace", mood: "shock", txt: "師父……這架總艦裡真的還是你嗎？！我的手……根本按不下發射鈕……" },
        { sp: "克羅諾斯（零號機）", role: "mentor", mood: "climax", sfx: "SNAP!!", txt: "『別發抖，小鬼！我從系統裡替你咬出最後三十秒破綻了——打碎我的發條，別讓整片雲海永遠活在假夢裡！』" },
        { sp: "艾爾莎 & 喬伊", role: "ally", pilotId: "elsa", mood: "climax", txt: "我們全部陪你一起扛！這不是殺死他——我們是在帶零號機隊長回家！" },
        { sp: "艾克", role: "pilot", pilotId: "ace", mood: "climax", sfx: "ALL WINGS!", txt: "收到，師父……最後一次編隊起飛！全員王牌，用這場最亮的金色煙火——把真實的天空還給克勞迪亞！！" },
      ],
      bossBarks: [
        "【總指揮官】零號機已徹底同步，在永恆樂園裡沉睡吧！",
        "【克羅諾斯】幹得好小鬼！主裝甲裂了——別停手，繼續轟！！",
        "【克羅諾斯】就是現在！！把我的鎖鏈連同這座假塔一起粉碎吧！！",
      ],
      epilogue: "【真結局 · 黎明歸還】大傀儡總艦化為漫天金色光雨，所有被囚禁的粉紅記憶重返人間。風中傳來最後一聲輕笑：『飛得不錯，新任王牌領隊。』",
    },
  ];

  const SKINS = [
    { id: "classic",       name: "經典復古塗裝", tier: "free",    cost: 0,    priceNT: 0,   tint: null,      aura: null,      desc: "原版 1930s 賽璐珞手工噴漆" },
    { id: "mint_vintage",  name: "薄荷蘇打機身", tier: "points",  cost: 450,  priceNT: 0,   tint: "#6be6c4", aura: "ring",    desc: "清爽薄荷汽水琺瑯塗裝" },
    { id: "jazz_cobalt",   name: "爵士藍調夜行", tier: "points",  cost: 650,  priceNT: 0,   tint: "#5899ff", aura: "notes",   desc: "午夜藍調俱樂部專屬塗裝" },
    { id: "sunset_copper", name: "黃昏赤銅蒸氣", tier: "points",  cost: 900,  priceNT: 0,   tint: "#e67e45", aura: "gears",   desc: "銅器光澤與暖橘高光" },
    { id: "sakura_ace",    name: "櫻粉王牌彩繪", tier: "points",  cost: 1200, priceNT: 0,   tint: "#ff85bd", aura: "stars",   desc: "粉星閃爍慶典塗裝" },
    { id: "amber_retro",   name: "老膠片琥珀金", tier: "points",  cost: 1500, priceNT: 0,   tint: "#eab43d", aura: "ring",    desc: "懷舊金燦賽璐珞銀鹽質感" },
    { id: "obsidian_pro",  name: "黑曜王牌特仕", tier: "points",  cost: 1900, priceNT: 0,   tint: "#8e7dff", aura: "gears",   desc: "暗紫高壓霓虹滾邊" },
    { id: "clockwork_king",name: "發條女皇陛下", tier: "premium", cost: 0,    priceNT: 170, tint: "#ffd34d", aura: "royal",   desc: "純金齒輪光環＋玫瑰金特效" },
    { id: "phoenix_crown", name: "熾焰鳳凰聖衣", tier: "premium", cost: 0,    priceNT: 230, tint: "#ff5c38", aura: "flame",   desc: "燃燒羽翼與熾熱星火環繞" },
    { id: "aurora_prism",  name: "極光稜鏡幻影", tier: "premium", cost: 0,    priceNT: 330, tint: "#6cf2ff", aura: "prism",   desc: "變色稜鏡虹彩雙重結界" },
    { id: "starlight_s",   name: "星辰典藏旗艦", tier: "premium", cost: 0,    priceNT: 490, tint: "#ff9ed0", aura: "royal",   desc: "傳說級全特效皇冠＋音樂音符軌跡" },
  ];

  const BUNDLES = [
    { id: "starter_gift", name: "新手啟航見面禮", kind: "free",  pts: 600,  stars: 20, skinId: null,             priceNT: 0,   desc: "免費領取 600 積分＋20 星幣！" },
    { id: "daily_gift",   name: "雲海每日補給箱", kind: "daily", pts: 300,  stars: 10, skinId: null,             priceNT: 0,   desc: "每天免費領取一次巡邏物資" },
    { id: "ace_pack",     name: "王牌起飛特惠包", kind: "paid",  pts: 1200, stars: 30, skinId: "sunset_copper",  priceNT: 90,  desc: "內含赤銅塗裝＋1200 積分＋30 星幣" },
    { id: "royal_pack",   name: "皇家齒輪豪華箱", kind: "paid",  pts: 2500, stars: 60, skinId: "clockwork_king", priceNT: 290, desc: "內含發條女皇塗裝＋2500 積分" },
    { id: "stars_vip",    name: "星辰大禮包 100", kind: "stars", pts: 1500, stars: 0,  skinId: "sakura_ace",     priceNT: 0,   costStars: 50, desc: "50 星幣兌換櫻粉塗裝＋1500 積分" },
    { id: "legend_box",   name: "傳說旗艦典藏包", kind: "paid",  pts: 5000, stars: 150,skinId: "starlight_s",    priceNT: 590, desc: "旗艦塗裝＋海量積分一次打包" },
  ];

  // 108 項分類成就（戰鬥 / 吸粉 / 超武 / 劇情 / 挑戰 / 收藏）
  const ACH_CATS = ["全部", "戰鬥", "吸粉", "超武", "劇情", "挑戰", "收藏"];
  const ACHIEVEMENTS = (() => {
    const list = [];
    const add = (id, cat, title, desc, pts, check) => list.push({ id, cat, title, desc, pts, check });
    [1, 10, 25, 50, 100, 200, 350, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000, 7500, 10000, 15000].forEach((n, i) =>
      add("k_" + n, "戰鬥", "雲海清道夫 " + (i + 1), "累積擊毀 " + n + " 架敵機", 40 + i * 10, (s) => s.kills >= n)
    );
    [1, 3, 5, 10, 15, 25, 40, 60, 80, 100, 150, 200, 250, 300, 400, 500, 650, 800].forEach((n, i) =>
      add("p_" + n, "吸粉", "粉彈鑑賞師 " + (i + 1), "累積吸收 " + n + " 顆粉紅彈幕", 45 + i * 12, (s) => s.pinks >= n)
    );
    [1, 2, 3, 5, 8, 12, 18, 25, 35, 50, 70, 90, 120, 150, 200, 260, 330, 420].forEach((n, i) =>
      add("e_" + n, "超武", "發條改裝狂 " + (i + 1), "累積施放戰技/超武升級 " + n + " 次", 50 + i * 12, (s) => s.drafts >= n)
    );
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].forEach((ch) =>
      add("ch_" + ch, "劇情", "征服第 " + ch + " 章", "通關劇情模式第 " + ch + " 章", 100 + ch * 20, (s) => s.clearedChapters >= ch)
    );
    [3, 6, 9, 12, 15, 20, 25, 30].forEach((st, i) =>
      add("st_" + st, "劇情", "星辰評鑑 " + (i + 1), "劇情累計獲得 " + st + " 顆過關星", 80 + i * 25, (s) => s.storyStars >= st)
    );
    [2, 4, 6, 8, 10, 12, 15, 18, 20, 25, 30, 35, 40, 50, 60, 75, 90, 100].forEach((w, i) =>
      add("w_" + w, "挑戰", "無盡天際線 " + (i + 1), "挑戰模式抵達第 " + w + " 波", 60 + i * 15, (s) => s.maxWave >= w)
    );
    [1, 2, 3, 5, 7, 10, 15, 20, 25, 30, 40, 50, 65, 80, 100, 130, 160, 200].forEach((b, i) =>
      add("b_" + b, "挑戰", "魔王剋星 " + (i + 1), "累積擊破 " + b + " 艘魔王艦", 75 + i * 15, (s) => s.bosses >= b)
    );
    // Remaining 10 collection & special milestones -> exact 108!
    add("col_skin_1",  "收藏", "初換新裝", "擁有第 2 款機體塗裝", 80,  (s) => s.skins >= 2);
    add("col_skin_3",  "收藏", "王牌衣櫥", "擁有 3 款機體塗裝", 150, (s) => s.skins >= 3);
    add("col_skin_6",  "收藏", "復古展覽館", "擁有 6 款機體塗裝", 260, (s) => s.skins >= 6);
    add("col_pilot_2", "收藏", "雙機編隊", "解鎖第 2 位王牌飛行員", 120, (s) => s.pilots >= 2);
    add("col_pilot_4", "收藏", "空中特攻隊", "解鎖 4 位王牌飛行員", 220, (s) => s.pilots >= 4);
    add("col_pilot_6", "收藏", "Cloudia 全明星", "解鎖全部 6 位飛行員", 400, (s) => s.pilots >= 6);
    add("col_evo_1",   "超武", "初次超武進化", "場上首次進化出 ★EVO 超武", 150, (s) => s.evos >= 1);
    add("col_evo_5",   "超武", "兵器博士", "累積觸發 5 次 ★EVO 超武進化", 280, (s) => s.evos >= 5);
    add("col_switch",  "戰鬥", "完美雙機接力", "發動 SWITCH 搭檔接力助戰", 100, (s) => s.switches >= 1);
    add("col_wheel",   "收藏", "電視輪盤手氣王", "轉動過 Lucky Wheel 幸運輪盤", 120, (s) => s.wheels >= 1);
    return list;
  })();

  const store = {
    get(k, d) { try { const v = localStorage.getItem("ca_" + k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("ca_" + k, String(v)); } catch (e) {} },
    json(k, d) { try { const v = this.get(k, ""); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  };

  const Meta = {
    points: parseInt(store.get("points", "450"), 10) || 0,
    stars: parseInt(store.get("stars", "15"), 10) || 0,
    highScore: parseInt(store.get("high", "0"), 10) || 0,
    selectedPilot: store.get("pilot", "ace"),
    equippedSkin: store.get("skin", "classic"),
    pilots: new Set(store.json("pilots", ["ace"])),
    pilotLevels: store.json("pilotLvs", { ace: 1 }),
    skins: new Set(store.json("skins", ["classic"])),
    bundlesClaimed: new Set(store.json("bundles", [])),
    dailyClaimDate: store.get("dailyDate", ""),
    chapterStars: store.json("chapStars", {}),
    unlockedAch: new Set(store.json("achs", [])),
    stats: store.json("stats", { kills: 0, pinks: 0, drafts: 0, bosses: 0, maxWave: 0, evos: 0, switches: 0, wheels: 0 }),
    patrolAt: parseInt(store.get("patrolAt", String(Date.now() - 180000)), 10) || Date.now(),
    theme: store.get("theme", "cyber") === "retro" ? "retro" : "cyber",
    tutorialDone: store.get("tutorialDone", "") === "1",
    daily: store.json("daily", { date: "", streak: 0, lastClear: "", bestScore: 0, missions: null }),
    toastQueue: [],
    _dirty: false,
    _flushAcc: 0,

    inCombatHot() {
      const st = typeof window !== "undefined" && window.CA_COMBAT && window.CA_COMBAT.G
        ? window.CA_COMBAT.G.state : "";
      return st === "playing" || st === "levelup" || st === "wheel";
    },

    save() {
      if (!Number.isFinite(this.points)) this.points = 0;
      if (!Number.isFinite(this.stars)) this.stars = 0;
      if (!Number.isFinite(this.highScore)) this.highScore = 0;
      store.set("points", Math.round(this.points));
      store.set("stars", this.stars);
      store.set("high", this.highScore);
      store.set("pilot", this.selectedPilot);
      store.set("skin", this.equippedSkin);
      store.set("pilots", JSON.stringify([...this.pilots]));
      store.set("pilotLvs", JSON.stringify(this.pilotLevels));
      store.set("skins", JSON.stringify([...this.skins]));
      store.set("bundles", JSON.stringify([...this.bundlesClaimed]));
      store.set("dailyDate", this.dailyClaimDate);
      store.set("chapStars", JSON.stringify(this.chapterStars));
      store.set("achs", JSON.stringify([...this.unlockedAch]));
      store.set("stats", JSON.stringify(this.stats));
      store.set("patrolAt", this.patrolAt);
      store.set("theme", this.theme);
      store.set("tutorialDone", this.tutorialDone ? "1" : "0");
      store.set("daily", JSON.stringify(this.daily || {}));
      this._dirty = false;
      this._flushAcc = 0;
    },
    toggleTheme() {
      this.theme = this.theme === "cyber" ? "retro" : "cyber";
      this.save();
      return this.theme;
    },
    flush() {
      if (this._dirty) this.save();
    },
    noteFrame(dt) {
      if (!this._dirty) return;
      if (this.inCombatHot()) {
        this._flushAcc += dt;
        if (this._flushAcc >= 1) this.save();
      } else {
        this.save();
      }
    },
    pilotDef(id) { return PILOTS.find((p) => p.id === (id || this.selectedPilot)) || PILOTS[0]; },
    skinDef(id) { return SKINS.find((s) => s.id === (id || this.equippedSkin)) || SKINS[0]; },
    pilotLevel(id) { return this.pilotLevels[id || this.selectedPilot] || 1; },
    upgradeCost(id) { return 180 + (this.pilotLevel(id) - 1) * 140; },
    unlockedChaptersCount() {
      let c = 1;
      for (const ch of CHAPTERS) { if ((this.chapterStars[ch.id] || 0) > 0 && ch.id >= c) c = Math.min(CHAPTERS.length, ch.id + 1); }
      return c;
    },
    totalStoryStars() {
      return Object.values(this.chapterStars).reduce((a, b) => a + (b || 0), 0);
    },
    clearedChaptersCount() {
      return Object.values(this.chapterStars).filter((v) => v > 0).length;
    },
    patrolPending() {
      const mins = Math.max(0, Math.floor((Date.now() - this.patrolAt) / 60000));
      const mult = 1 + this.clearedChaptersCount() * 0.25;
      return { mins, pts: Math.min(900, Math.round(mins * 35 * mult)) };
    },
    claimPatrol() {
      const { pts } = this.patrolPending();
      if (pts < 30) return 0;
      this.points += pts;
      this.patrolAt = Date.now();
      this.save();
      this.checkAch();
      return pts;
    },
    buyOrUpgradePilot(id) {
      const pf = this.pilotDef(id);
      if (!this.pilots.has(id)) {
        if (this.points < pf.baseCost) return false;
        this.points -= pf.baseCost;
        this.pilots.add(id);
        this.pilotLevels[id] = 1;
        this.selectedPilot = id;
        this.save();
        this.checkAch();
        return "unlock";
      }
      const lv = this.pilotLevel(id);
      const cost = this.upgradeCost(id);
      if (lv >= 10 || this.points < cost) return false;
      this.points -= cost;
      this.pilotLevels[id] = lv + 1;
      this.save();
      return "upgrade";
    },
    incStat(k, v = 1) {
      this.stats[k] = (this.stats[k] || 0) + v;
      this._dirty = true;
      this.checkAch({ persist: !this.inCombatHot() });
      if (!this.inCombatHot()) this.save();
    },
    maxStat(k, v) {
      if (v > (this.stats[k] || 0)) {
        this.stats[k] = v;
        this._dirty = true;
        this.checkAch({ persist: !this.inCombatHot() });
        if (!this.inCombatHot()) this.save();
      }
    },
    checkAch(opts = {}) {
      const persist = opts.persist !== false;
      const snap = {
        ...this.stats,
        clearedChapters: this.clearedChaptersCount(),
        storyStars: this.totalStoryStars(),
        skins: this.skins.size,
        pilots: this.pilots.size,
      };
      let unlocked = false;
      for (const a of ACHIEVEMENTS) {
        if (!this.unlockedAch.has(a.id) && a.check(snap)) {
          this.unlockedAch.add(a.id);
          this.points += a.pts;
          this.toastQueue.push({ title: a.title, pts: a.pts, t: 3.0 });
          unlocked = true;
        }
      }
      if (unlocked) this._dirty = true;
      if (!persist) return;
      if (this.inCombatHot()) {
        if (unlocked) this._dirty = true;
        return;
      }
      this.save();
    },
  };

  window.CA_DATA = {
    PAL, PILOTS, TECHS, PLUGINS, BASE_UPGRADES, BOSSES, CHAPTERS, SKINS, BUNDLES, ACH_CATS, ACHIEVEMENTS, Meta,
  };
})();
