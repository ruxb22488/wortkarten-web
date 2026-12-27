# -*- coding: utf-8 -*-
"""给扩展词库的 5904 个词推断课程主题（25 个主题 + 综合）。
   精讲词保留原单元主题，不改。
   输出：data/LEX.json（row[6] 换成真实主题）、data/THEME_REPORT.txt
"""
import json, io, os, re, collections, random

ROOT = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
D = os.path.join(ROOT, "_cards", "data") + "\\"

LEX = json.load(io.open(D + "LEX.json", encoding="utf-8"))
THEMES = json.load(io.open(D + "THEMES.json", encoding="utf-8"))

# ---------- 关键词表 ----------
# 中文按“释义里出现该词”计 3 分；德语按“词条里出现该片段”计 2 分；例句 1 分
KW = {
    "greet": ["问候", "招呼", "您好", "再见", "欢迎", "感谢", "谢谢", "道歉", "对不起", "介绍", "认识",
              "打招呼", "祝贺", "恭喜", "劳驾", "告别", "称呼", "请柬", "邀请", "客气", "礼貌",
              "grüß", "willkommen", "tschüss", "danke", "bitte", "entschuldig", "vorstell", "begrüß", "servus"],
    "people": ["男人", "女人", "男孩", "女孩", "朋友", "客人", "陌生人", "成年人", "少年", "青年", "邻居",
               "同事", "同学", "伙伴", "个人", "人员", "人物", "主人", "客人", "乘客", "观众", "听众",
               "mensch", "mann", "frau", "freund", "gast", "nachbar", "kollege", "person", "leute", "kind"],
    "family": ["家庭", "父亲", "母亲", "父母", "儿子", "女儿", "兄弟", "姐妹", "丈夫", "妻子", "婚姻",
               "结婚", "离婚", "亲戚", "祖父", "祖母", "外公", "外婆", "孙子", "孙女", "婴儿", "家人",
               "叔叔", "阿姨", "舅舅", "表兄", "表姐", "婚礼", "怀孕", "双胞胎", "独身",
               "familie", "vater", "mutter", "eltern", "sohn", "tochter", "bruder", "schwester",
               "ehemann", "ehefrau", "heirat", "scheidung", "opa", "oma", "baby", "verwandt"],
    "food": ["食物", "面包", "肉", "菜", "饭菜", "餐", "餐厅", "饭店", "厨房", "厨师", "菜单", "早餐",
             "午餐", "晚餐", "汤", "奶酪", "香肠", "水果", "蔬菜", "鸡蛋", "蛋糕", "糖", "盐", "味道",
             "饿", "饱", "烹饪", "煮", "烤", "食谱", "小吃", "点心", "比萨", "面条", "米饭", "土豆",
             "黄油", "果酱", "巧克力", "冰淇淋", "素食", "调料", "开胃", "甜点", "食堂", "餐馆",
             "essen", "brot", "fleisch", "kuchen", "küche", "speise", "restaurant", "frühstück",
             "mittag", "abendessen", "suppe", "käse", "wurst", "obst", "gemüse", "ei ", "zucker",
             "salz", "schmecken", "kochen", "backen", "nahrung", "mahlzeit", "gericht"],
    "drink": ["饮料", "喝", "咖啡", "茶", "啤酒", "葡萄酒", "果汁", "牛奶", "酒杯", "瓶子", "渴",
              "干杯", "矿泉水", "香槟", "威士忌", "酒杯",
              "trinken", "kaffee", "tee", "bier", "wein", "saft", "milch", "durst", "getränk", "prost"],
    "home": ["房屋", "房子", "居住", "租", "公寓", "家具", "桌子", "椅子", "床", "沙发", "浴室",
             "门", "窗户", "花园", "搬家", "房租", "房东", "装修", "钥匙", "灯", "地毯", "柜子",
             "冰箱", "洗衣机", "阳台", "楼梯", "屋顶", "墙", "地板", "暖气", "家具", "住宅",
             "wohnung", "haus", "wohnen", "mieten", "möbel", "tisch", "stuhl", "bett", "sofa",
             "bad", "fenster", "garten", "umzug", "miete", "schlüssel", "lampe", "schrank", "kühlschrank"],
    "study": ["学习", "学校", "大学", "课程", "老师", "教师", "学生", "考试", "作业", "成绩", "毕业",
              "专业", "教材", "词典", "图书馆", "教育", "知识", "教学", "练习", "班级", "学期",
              "讲座", "教授", "论文", "博士", "硕士", "奖学金", "课堂", "黑板", "课程表", "培训",
              "schule", "universität", "kurs", "lehrer", "schüler", "student", "prüfung", "hausaufgabe",
              "note", "abschluss", "studium", "fach", "wörterbuch", "bibliothek", "bildung", "wissen",
              "unterricht", "üben", "semester", "vorlesung", "professor", "stipendium"],
    "work": ["工作", "职业", "上班", "公司", "老板", "雇员", "职员", "招聘", "应聘", "工资", "劳动",
             "办公室", "会议", "项目", "合同", "解雇", "实习", "简历", "行业", "岗位", "加班", "退休",
             "雇主", "同事", "秘书", "经理", "工会", "失业", "兼职", "全职", "面试", "业绩",
             "arbeit", "beruf", "firma", "chef", "angestellt", "bewerbung", "lohn", "gehalt",
             "büro", "sitzung", "projekt", "vertrag", "kündig", "praktikum", "karriere", "stelle",
             "überstunde", "rente", "arbeitslos", "kollege", "manager", "sekretär"],
    "time": ["时间", "钟点", "小时", "分钟", "秒钟", "今天", "明天", "昨天", "早上", "中午", "晚上",
             "夜晚", "星期", "月份", "日期", "季节", "准时", "迟到", "期间", "时刻", "周末", "世纪",
             "年代", "未来", "过去", "现在", "暂时", "永恒", "日历", "时钟", "手表", "假期",
             "zeit", "uhr", "stunde", "minute", "sekunde", "heute", "morgen", "gestern", "woche",
             "monat", "jahr", "datum", "pünktlich", "spät", "während", "wochenende", "jahrhundert",
             "zukunft", "vergangenheit", "gegenwart", "kalender", "uhrzeit"],
    "city": ["城市", "街道", "马路", "广场", "车站", "地铁", "公交", "交通", "桥梁", "公园", "市政",
             "建筑", "楼房", "市中心", "红绿灯", "人行道", "停车", "邮局", "警察", "消防", "城区",
             "郊区", "广场", "路口", "十字", "环岛", "路牌", "公交", "出租",
             "stadt", "straße", "platz", "bahnhof", "u-bahn", "bus", "verkehr", "brücke", "park",
             "gebäude", "zentrum", "ampel", "bürgersteig", "parken", "post", "polizei", "feuerwehr",
             "viertel", "vorort", "kreuzung"],
    "travel": ["旅行", "旅游", "度假", "酒店", "旅馆", "机票", "护照", "行李", "机场", "火车", "飞机",
               "车票", "行程", "导游", "景点", "海滩", "露营", "出发", "到达", "边境", "签证",
               "观光", "度假村", "背包", "航线", "航班", "时刻表", "换乘", "远足",
               "reise", "urlaub", "hotel", "flugzeug", "flughafen", "zug", "fahrkarte", "pass",
               "gepäck", "koffer", "rundfahrt", "strand", "camping", "abfahrt", "ankunft",
               "grenze", "visum", "tourist", "sehenswürdig", "reisebüro"],
    "body": ["身体", "头部", "眼睛", "耳朵", "鼻子", "嘴巴", "手", "脚", "腿", "手臂", "头发",
             "心脏", "胃", "背", "肩膀", "手指", "皮肤", "血液", "骨头", "牙齿", "舌头", "脸",
             "脖子", "肌肉", "神经", "大脑", "肺", "肝", "肾", "肚子", "膝盖", "脚趾",
             "körper", "kopf", "auge", "ohr", "nase", "mund", "hand", "fuß", "bein", "arm",
             "haar", "herz", "magen", "rücken", "schulter", "finger", "haut", "blut", "knochen",
             "zahn", "zunge", "gesicht", "hals", "muskel", "nerv", "gehirn", "lunge"],
    "health": ["健康", "生病", "疾病", "医生", "医院", "药物", "治疗", "疼痛", "感冒", "发烧",
               "手术", "护理", "病人", "症状", "检查", "康复", "疫苗", "护士", "急诊", "受伤",
               "残疾", "心理", "抑郁", "营养", "锻炼", "诊所", "处方", "感染", "病毒", "免疫",
               "gesund", "krank", "arzt", "krankenhaus", "medizin", "therapie", "schmerz",
               "erkält", "fieber", "operation", "pflege", "patient", "symptom", "untersuchung",
               "impf", "kranken", "notfall", "verletz", "behinder", "psych", "depress", "ernährung"],
    "clothes": ["衣服", "裤子", "裙子", "鞋子", "帽子", "外套", "衬衫", "毛衣", "袜子", "手套",
                "围巾", "穿衣", "脱下", "时尚", "布料", "口袋", "纽扣", "拉链", "尺码", "试衣",
                "西装", "大衣", "内衣", "泳衣", "皮带", "首饰", "眼镜", "背包",
                "kleid", "hose", "rock", "schuh", "hut", "mantel", "hemd", "pullover", "socke",
                "handschuh", "schal", "anziehen", "mode", "stoff", "tasche", "knopf", "reißverschluss",
                "größe", "anzug", "jacke", "wäsche", "schmuck", "brille"],
    "weather": ["天气", "下雨", "下雪", "刮风", "云", "晴朗", "阴天", "气温", "温度", "寒冷", "炎热",
                "暖和", "凉爽", "暴风", "雷", "闪电", "雾", "结冰", "霜", "预报", "雨季", "干燥",
                "wetter", "regen", "schnee", "wind", "wolke", "sonnig", "bewölk", "temperatur",
                "kalt", "heiß", "warm", "kühl", "sturm", "donner", "blitz", "nebel", "eis",
                "frost", "vorhersage"],
    "nature": ["自然", "环境", "树木", "花朵", "草地", "森林", "河流", "湖泊", "海洋", "山脉",
               "动物", "鸟类", "鱼类", "空气", "污染", "垃圾", "能源", "环保", "气候", "生态",
               "植物", "土壤", "石油", "太阳", "月亮", "星星", "物种", "野生", "森林", "二氧化碳",
               "natur", "umwelt", "baum", "blume", "wald", "fluss", "see ", "meer", "berg",
               "tier", "vogel", "fisch", "luft", "verschmutz", "müll", "energie", "klima",
               "ökolog", "pflanze", "boden", "öl", "sonne", "mond", "stern", "art ", "co2"],
    "media": ["媒体", "新闻", "报纸", "电视", "广播", "记者", "节目", "频道", "广告", "杂志",
              "文章", "报道", "采访", "播出", "观众", "读者", "舆论", "出版", "编辑", "直播",
              "社交", "网络", "影片", "摄影", "订阅", "头条",
              "medien", "nachricht", "zeitung", "fernsehen", "radio", "journalist", "sendung",
              "kanal", "werbung", "zeitschrift", "artikel", "bericht", "interview", "zuschauer",
              "leser", "öffentlichkeit", "verlag", "redaktion", "presse"],
    "culture": ["文化", "艺术", "音乐", "电影", "剧院", "博物馆", "绘画", "文学", "书籍", "作家",
                "诗人", "小说", "舞蹈", "乐器", "唱歌", "展览", "传统", "历史", "宗教", "风俗",
                "雕塑", "歌剧", "乐团", "画廊", "诗歌", "童话", "神话", "建筑艺术", "纪念",
                "kultur", "kunst", "musik", "film", "theater", "museum", "malen", "literatur",
                "buch", "autor", "dichter", "roman", "tanz", "instrument", "singen", "ausstellung",
                "tradition", "geschichte", "religion", "brauch", "skulptur", "oper", "orchester",
                "galerie", "gedicht", "märchen"],
    "society": ["社会", "公民", "政治", "国家", "政府", "政策", "选举", "法律", "权利", "义务",
                "移民", "融合", "人口", "社区", "团体", "协会", "志愿", "福利", "平等", "歧视",
                "民主", "政党", "议会", "宪法", "法院", "犯罪", "治安", "难民", "种族", "阶层",
                "gesellschaft", "bürger", "politik", "staat", "regierung", "gesetz", "recht",
                "wahl", "migration", "integration", "bevölkerung", "gemeinde", "verein",
                "freiwillig", "wohlfahrt", "gleichheit", "diskriminier", "demokratie", "partei",
                "parlament", "verfassung", "gericht", "kriminal", "flüchtling"],
    "money": ["金钱", "经济", "价格", "昂贵", "便宜", "购买", "出售", "支付", "账单", "银行",
              "账户", "税收", "成本", "利润", "市场", "投资", "贷款", "货币", "欧元", "预算",
              "保险", "债务", "通货膨胀", "贸易", "企业", "股份", "利息", "汇率", "收入", "支出",
              "geld", "wirtschaft", "preis", "teuer", "billig", "kaufen", "verkaufen", "bezahlen",
              "rechnung", "bank", "konto", "steuer", "kosten", "gewinn", "markt", "invest",
              "kredit", "währung", "euro", "budget", "versicherung", "schuld", "inflation",
              "handel", "unternehmen", "aktie", "zins", "einkommen"],
    "leisure": ["休闲", "业余", "爱好", "运动", "足球", "球类", "游泳", "骑自行车", "徒步", "游戏",
                "玩耍", "聚会", "派对", "俱乐部", "健身", "烧烤", "下棋", "钓鱼", "滑雪", "阅读",
                "娱乐", "消遣", "庆祝", "音乐会", "舞会", "郊游", "野餐", "慢跑", "瑜伽",
                "freizeit", "hobby", "sport", "fußball", "schwimmen", "radfahren", "wandern",
                "spiel", "party", "verein", "fitness", "grillen", "schach", "angeln", "ski",
                "unterhaltung", "feiern", "konzert", "picknick", "joggen", "yoga"],
    "tech": ["技术", "科技", "机器", "电脑", "手机", "互联网", "软件", "数据", "程序", "发明",
             "数字", "电子", "自动", "机器人", "网络", "系统", "芯片", "实验", "人工智能",
             "算法", "设备", "引擎", "屏幕", "电池", "打印", "卫星", "火箭", "研究",
             "technik", "technolog", "maschine", "computer", "handy", "internet", "software",
             "daten", "programm", "erfind", "digital", "elektro", "automat", "roboter", "netz",
             "system", "chip", "experiment", "künstliche intelligenz", "algorithmus", "gerät",
             "akku", "bildschirm", "drucker", "satellit", "rakete", "forschung"],
    "language": ["语言", "德语", "英语", "单词", "句子", "语法", "翻译", "说话", "发音", "字母",
                 "口音", "母语", "外语", "表达", "意思", "书写", "阅读", "对话", "交流", "方言",
                 "词汇", "词义", "名词", "动词", "形容词", "时态", "语序", "标点",
                 "sprache", "deutsch", "englisch", "wort", "satz", "grammatik", "übersetz",
                 "sprechen", "aussprache", "buchstabe", "akzent", "muttersprache", "fremdsprache",
                 "ausdruck", "bedeutung", "schreiben", "lesen", "dialog", "kommunikation", "dialekt",
                 "wortschatz", "silbe"],
    "ethics": ["伦理", "道德", "责任", "良心", "价值观", "公正", "公平", "尊重", "尊严", "信任",
               "罪", "自由", "人权", "善良", "邪恶", "牺牲", "同情", "诚实", "义务", "原则",
               "良心", "品德", "羞耻", "宽容", "正义",
               "ethik", "moral", "verantwort", "gewissen", "wert", "gerecht", "respekt",
               "würde", "vertrauen", "schuld", "freiheit", "menschenrecht", "gut ", "böse",
               "opfer", "mitleid", "ehrlich", "pflicht", "prinzip", "tugend", "scham", "toleranz"],
}
# 冲突时优先更“具体”的主题
PRIORITY = ["body", "health", "food", "drink", "clothes", "weather", "home", "family",
            "work", "study", "money", "tech", "media", "culture", "travel", "city",
            "nature", "language", "society", "ethics", "leisure", "time", "people", "greet"]

PAT = {t: [(k.lower(), 3 if re.search(r"[\u4e00-\u9fff]", k) else 2) for k in kws] for t, kws in KW.items()}

def score_word(term, meaning, example_zh):
    t = term.lower()
    m = meaning or ""
    e = example_zh or ""
    sc = collections.defaultdict(float)
    for th, pats in PAT.items():
        for k, w in pats:
            if re.search(r"[\u4e00-\u9fff]", k):
                if k in m:
                    sc[th] += w
                elif k in e:
                    sc[th] += 1
            else:
                if k in t:
                    sc[th] += w
    return sc

def pick(sc, threshold=3.0):
    if not sc:
        return None, 0
    best = max(sc.items(), key=lambda kv: (kv[1], -PRIORITY.index(kv[0]) if kv[0] in PRIORITY else -99))
    if best[1] < threshold:
        return None, best[1]
    # 并列时按 PRIORITY 选更具体的
    top = best[1]
    ties = [k for k, v in sc.items() if v == top]
    if len(ties) > 1:
        ties.sort(key=lambda k: PRIORITY.index(k) if k in PRIORITY else 99)
        return ties[0], top
    return best[0], top

# ---------- 执行 ----------
stat = collections.Counter()
conf = []
report_lines = []
changed = 0
for r in LEX:
    unit = r[5]
    if not unit.startswith("X-"):
        stat["精讲词(保留原主题)"] += 1
        continue
    th, sc = pick(score_word(r[0], r[2], r[4]))
    if th:
        r[6] = th
        stat[th] += 1
        changed += 1
    else:
        r[6] = "general"
        stat["general"] += 1
    conf.append((sc, th))

json.dump(LEX, io.open(D + "LEX.json", "w", encoding="utf-8"), ensure_ascii=False)

total_ext = sum(v for k, v in stat.items() if k not in ("精讲词(保留原主题)",))
print("扩展词总数", total_ext, "已归类", changed, "综合", stat["general"],
      "覆盖率 %.1f%%" % (changed / total_ext * 100))
print()
print("主题分布：")
for k, v in stat.most_common():
    name = THEMES.get(k, {}).get("zh", k)
    print("  %-10s %-14s %5d" % (k, name, v))

# 抽样检查
random.seed(7)
print("\n抽样（每个主题 6 个）：")
lines = []
for th in [t for t in THEMES if t != "vocab"] + ["general"]:
    idx = [i for i, r in enumerate(LEX) if r[6] == th and r[5].startswith("X-")]
    if not idx:
        continue
    print("\n[%s %s]" % (th, THEMES.get(th, {}).get("zh", "综合")))
    for i in random.sample(idx, min(6, len(idx))):
        r = LEX[i]
        print("   %-24s %s" % (r[0], (r[2] or "")[:46]))
