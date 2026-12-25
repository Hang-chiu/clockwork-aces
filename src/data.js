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
    { kind: 0, name: "茶壺霸王·紅鍋鐵衛", color: "#e64833", core: "#ffd34d", taunt: "滾水開噴，小心燙手！" },
    { kind: 1, name: "發條智者·時鐘梟",   color: "#9b59ff", core: "#7fe4ff", taunt: "齒輪轉動，時間靜止！" },
    { kind: 2, name: "糖霜要塞·千層蛋糕", color: "#ff6ea8", core: "#fff0a8", taunt: "嚐嚐高糖粉紅彈幕吧！" },
    { kind: 3, name: "鐵顎鱷霸·雲海巨鱷", color: "#68b849", core: "#ffe066", taunt: "把愛心彈吞下去試試！" },
    { kind: 4, name: "日月機神·雙星齒輪", color: "#eab43d", core: "#ff6b4a", taunt: "白晝烈焰與極夜降臨！" },
    { kind: 5, name: "幽影傀儡·紅帽飛艇", color: "#c93b2b", core: "#d5b8ff", taunt: "全體艦砲——解放！！" },
  ];

  const CHAPTERS = [
    { id: 1, code: "1-1", title: "翡翠浮島啟航", waves: 5, timeLimit: 180, pinkGoal: 4, bossKind: 0, pos: [0.22, 0.80], bg: ["#1d3d4a", "#2b5e6b", "#172d38"], theme: "晴朗浮雲與第一座發條哨站", lines: [{ sp: "艾克", txt: "全機檢查！鬆手就能吸粉紅彈幕反擊！" }, { sp: "總部無線電", txt: "茶壺鐵衛正在前方航道聚集，準備迎戰！" }] },
    { id: 2, code: "1-2", title: "茶會雲海奇襲", waves: 5, timeLimit: 195, pinkGoal: 6, bossKind: 1, pos: [0.56, 0.73], bg: ["#24334d", "#395273", "#192336"], theme: "鐘樓峽谷與狂鐘貓頭鷹", lines: [{ sp: "喬伊", txt: "中段小王關會掉落 Lucky Wheel 幸運輪盤！" }, { sp: "艾克", txt: "先配好武器與插件，直取 ★EVO 超武！" }] },
    { id: 3, code: "1-3", title: "糖霜浮空市集", waves: 6, timeLimit: 210, pinkGoal: 8, bossKind: 2, pos: [0.78, 0.62], bg: ["#47283b", "#6e3d59", "#2c1724"], theme: "粉色甜點群島與高密度粉彈雨", lines: [{ sp: "艾爾莎", txt: "蛋糕要塞最愛噴粉紅泡泡彈——正是充能大好機會！" }, { sp: "艾克", txt: "記得留著 SWITCH 搭檔無敵躲開扇形齊射！" }] },
    { id: 4, code: "2-1", title: "霧沼銅鐵河谷", waves: 6, timeLimit: 225, pinkGoal: 10, bossKind: 3, pos: [0.42, 0.54], bg: ["#203b2a", "#325c42", "#13241a"], theme: "鱷魚艦隊巡弋的翠綠高空", lines: [{ sp: "菲尼克斯", txt: "見到發光愛心粉彈千萬別躲，吸起來會雙倍反擊！" }, { sp: "喬伊", txt: "收到，火力跟準心膠囊我都掃進去了！" }] },
    { id: 5, code: "2-2", title: "雙星鐘樓遺跡", waves: 7, timeLimit: 240, pinkGoal: 12, bossKind: 4, pos: [0.20, 0.44], bg: ["#3f321e", "#634e2c", "#241c10"], theme: "日月交錯的黃金天象機構", lines: [{ sp: "希爾瓦娜", txt: "左右翼出現紅色警報條時表示魔王要放招牌技了。" }, { sp: "艾克", txt: "看準黃色瞄準預告線閃進安全帶！" }] },
    { id: 6, code: "2-3", title: "傀儡木偶劇場", waves: 7, timeLimit: 255, pinkGoal: 14, bossKind: 5, pos: [0.62, 0.37], bg: ["#2f1d3d", "#4a2e61", "#1b1024"], theme: "暗紫聚光燈下的高階巡演", lines: [{ sp: "文森特", txt: "魔王有三層彩色血條，每次破管記得抓空檔換氣！" }, { sp: "艾爾莎", txt: "我的狂熱彈幕已經上膛，直接衝吧！" }] },
    { id: 7, code: "3-1", title: "冰冠穹頂走廊", waves: 8, timeLimit: 270, pinkGoal: 16, bossKind: 1, pos: [0.80, 0.27], bg: ["#1d384f", "#2f5778", "#112233"], theme: "極地寒風與雙重菁英圍攻", lines: [{ sp: "希爾瓦娜", txt: "寒冰走廊的空投補給箱能大幅補充 XP 與搭檔能量！" }, { sp: "菲尼克斯", txt: "用我的雙螺旋火焰融化這些發條貓頭鷹！" }] },
    { id: 8, code: "3-2", title: "煉獄熔爐雲海", waves: 8, timeLimit: 285, pinkGoal: 18, bossKind: 3, pos: [0.46, 0.20], bg: ["#4a201b", "#75332a", "#2b110e"], theme: "灼熱蒸汽與密集彈鏈考驗", lines: [{ sp: "喬伊", txt: "建議這關至少湊出一門 ★EVO 超武再進王關！" }, { sp: "文森特", txt: "颶風護盾已開啟，容錯交給我。" }] },
    { id: 9, code: "3-3", title: "發條深空祭壇", waves: 9, timeLimit: 300, pinkGoal: 20, bossKind: 4, pos: [0.24, 0.13], bg: ["#242042", "#3b356b", "#141126"], theme: "近乎無間斷彈雨的總前哨", lines: [{ sp: "艾克", txt: "只差一步就能重返核心發條塔了！" }, { sp: "全員", txt: "全員王牌就緒，啟動聯合終極技！" }] },
    { id: 10, code: "4-EX", title: "黃金總樞紐決戰", waves: 10, timeLimit: 330, pinkGoal: 24, bossKind: 5, pos: [0.58, 0.08], bg: ["#331926", "#5c2b3d", "#1b0b12"], theme: "最終總決戰・奪回雲端世界 Cloudia", lines: [{ sp: "總指揮官", txt: "大傀儡總艦啟動三階段完全武裝，願運氣與你同在！" }, { sp: "艾克", txt: "看我們一路吸到底、放一場最美的金色煙火吧！" }] },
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
