# -*- coding: utf-8 -*-
"""给扩展词按释义关键词归入课程主题（25 个 Themen 之一）。

只做"高置信"匹配：命中的关键词至少 2 个汉字，取命中关键词最长的那一个主题；
匹配不到就留在 general。结果写到 _cards/data/THEME_MAP.json，由 build_data.py 应用。
"""
import json, io, os, collections

ROOT = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
D = os.path.join(ROOT, "_cards", "data") + "\\"

# 主题 -> 释义里出现的关键词（越长越优先）
KW = {
 "greet": ["你好", "您好", "再见", "谢谢", "感谢", "抱歉", "对不起", "请问", "欢迎", "问候", "招呼", "致意", "告别", "介绍", "祝"],
 "people": ["男人", "女人", "男孩子", "女孩子", "朋友", "同事", "邻居", "先生", "女士", "客人", "陌生人", "人质", "青年", "少年", "老人", "成年人", "主角", "名人"],
 "family": ["父亲", "母亲", "爸爸", "妈妈", "儿子", "女儿", "兄弟", "姐妹", "爷爷", "奶奶", "祖父", "祖母", "叔叔", "阿姨", "舅舅", "丈夫", "妻子", "家人", "家庭", "亲戚", "婚姻", "结婚", "离婚", "孩子", "婴儿", "父母", "子女", "夫妻"],
 "food": ["面包", "牛奶", "肉", "鱼", "鸡蛋", "米饭", "面条", "蔬菜", "水果", "苹果", "土豆", "汤", "早餐", "午餐", "晚餐", "厨师", "厨房", "餐厅", "味道", "甜", "咸", "酸", "苦", "辣", "饿", "饱", "食谱", "食品", "菜谱"],
 "drink": ["饮料", "咖啡", "茶叶", "啤酒", "葡萄酒", "果汁", "矿泉水", "喝水", "杯子", "瓶子", "酒馆"],
 "home": ["房子", "房间", "厨房", "浴室", "卧室", "家具", "桌子", "椅子", "床", "窗户", "房租", "搬家", "公寓", "客厅", "住宅", "居住", "钥匙", "楼梯", "地毯", "灯"],
 "study": ["学习", "学校", "老师", "学生", "课程", "考试", "作业", "大学", "专业", "词典", "练习", "图书馆", "年级", "学期", "成绩", "毕业", "知识", "教授", "讲座", "课堂", "论文", "同学"],
 "work": ["工作", "职业", "公司", "老板", "工资", "招聘", "应聘", "辞职", "会议", "项目", "客户", "办公室", "职位", "加班", "员工", "企业", "面试", "同事", "任务", "上司"],
 "time": ["时间", "小时", "分钟", "秒钟", "今天", "明天", "昨天", "早上", "中午", "晚上", "星期", "月份", "年份", "季节", "春天", "夏天", "秋天", "冬天", "现在", "以后", "以前", "假期", "周末", "时钟", "日期", "时刻", "世纪", "年代"],
 "city": ["城市", "街道", "广场", "车站", "地铁", "公交车", "银行", "邮局", "商店", "超市", "市场", "公园", "警察", "交通", "马路", "桥梁", "大楼", "市区", "红绿灯", "十字路口", "市政"],
 "travel": ["旅行", "旅游", "飞机", "火车", "酒店", "旅馆", "行李", "护照", "车票", "签证", "机场", "度假", "地图", "导游", "景点", "出发", "到达", "预订", "航班", "旅途", "观光"],
 "body": ["眼睛", "耳朵", "鼻子", "嘴巴", "手指", "头发", "肚子", "身体", "肩膀", "牙齿", "舌头", "皮肤", "骨头", "血液", "喉咙", "肌肉", "大脑", "胃"],
 "health": ["生病", "医院", "医生", "药", "疼痛", "感冒", "发烧", "健康", "治疗", "护士", "病人", "手术", "锻炼", "睡眠", "疾病", "诊断", "康复", "症状", "疫苗"],
 "clothes": ["衣服", "裤子", "裙子", "鞋子", "帽子", "外套", "衬衫", "袜子", "穿着", "尺寸", "布料", "手套", "围巾", "时装", "领带", "夹克", "大衣"],
 "weather": ["天气", "下雨", "下雪", "刮风", "太阳", "云", "温度", "摄氏度", "寒冷", "炎热", "晴朗", "阴天", "雷", "雾", "气候", "预报", "风暴"],
 "nature": ["自然", "树木", "花朵", "草地", "森林", "山峰", "河流", "湖泊", "海洋", "动物", "鸟", "狗", "猫", "环境", "污染", "能源", "空气", "地球", "植物", "野生", "田野"],
 "media": ["电视", "电影", "新闻", "报纸", "杂志", "广播", "网络", "手机", "电脑", "节目", "广告", "媒体", "记者", "报道", "社交", "视频", "频道", "摄影"],
 "tech": ["技术", "电脑", "软件", "程序", "数据", "互联网", "机器", "系统", "电子", "应用", "科技", "智能", "数字", "设备", "算法", "服务器", "自动化"],
 "money": ["价格", "便宜", "昂贵", "付款", "购买", "买卖", "银行", "账户", "工资", "费用", "税务", "保险", "贷款", "存款", "欧元", "现金", "消费", "预算", "收入", "支出", "钱"],
 "society": ["社会", "国家", "政府", "法律", "政策", "公民", "选举", "福利", "人口", "宗教", "组织", "社区", "公共", "制度", "议会", "民主", "权利"],
 "culture": ["文化", "艺术", "音乐", "文学", "绘画", "剧院", "博物馆", "传统", "节日", "历史", "作家", "诗人", "展览", "音乐会", "小说", "诗歌", "雕塑", "歌剧", "建筑"],
 "language": ["语言", "句子", "语法", "发音", "德语", "英语", "翻译", "字母", "拼写", "口音", "表达", "词汇", "方言", "语句", "称谓语"],
 "leisure": ["爱好", "运动", "足球", "游戏", "跳舞", "游泳", "休闲", "度假", "电影院", "派对", "聚会", "兴趣", "假期", "郊游", "演奏", "棋"],
 "ethics": ["道德", "价值", "责任", "诚信", "良心", "公平", "正义", "尊重", "义务", "伦理", "品格", "尊严", "信仰"],
}

# 德语词根（复合词很透明，直接子串匹配）
DE = {
 "food": ["Brot", "Milch", "Fleisch", "Fisch", "Reis", "Nudel", "Kartoffel", "Gemüse", "Obst", "Apfel", "Kuchen", "Torte", "Suppe", "Salz", "Zucker", "Butter", "Käse", "Wurst", "Schokolade", "Frühstück", "Mittagessen", "Abendessen", "Hunger", "Koch", "Küche", "Speise", "Menü", "Zwiebel", "Tomate", "Banane", "Salat", "Restaurant"],
 "drink": ["Getränk", "Kaffee", "Tee", "Bier", "Wein", "Saft", "Wasser", "Flasche", "Tasse", "Glas", "Durst", "trinken"],
 "home": ["Haus", "Wohnung", "Zimmer", "Möbel", "Tisch", "Stuhl", "Bett", "Fenster", "Miete", "Umzug", "Keller", "Balkon", "Garten", "Teppich", "Lampe", "Schrank", "Sofa", "Regal", "Heizung", "Schlüssel", "Bad", "Treppe"],
 "family": ["Vater", "Mutter", "Sohn", "Tochter", "Bruder", "Schwester", "Großvater", "Großmutter", "Opa", "Oma", "Onkel", "Tante", "Ehe", "heirat", "Kind", "Baby", "Eltern", "Familie", "Verwandt", "Scheidung"],
 "body": ["Kopf", "Auge", "Ohr", "Nase", "Mund", "Zahn", "Haar", "Hand", "Finger", "Arm", "Bein", "Fuß", "Bauch", "Rücken", "Schulter", "Haut", "Knochen", "Blut", "Hals", "Knie", "Herz", "Muskel", "Gehirn"],
 "health": ["Krank", "Arzt", "Ärztin", "Medikament", "Tablette", "Fieber", "Erkältung", "Schmerz", "Gesund", "Krankenhaus", "Therapie", "Pflege", "Patient", "Operation", "Impfung", "Symptom"],
 "clothes": ["Kleid", "Hose", "Rock", "Schuh", "Hut", "Mantel", "Hemd", "Socke", "Jacke", "Pullover", "Gürtel", "Handschuh", "Schal", "Stoff", "Mode", "Krawatte", "Anzug", "Tasche"],
 "weather": ["Wetter", "Regen", "Schnee", "Wind", "Sonne", "Wolke", "Temperatur", "Sturm", "Nebel", "Gewitter", "Klima", "Vorhersage", "kalt", "warm", "heiß"],
 "nature": ["Natur", "Baum", "Blume", "Wald", "Berg", "Fluss", "See", "Meer", "Tier", "Vogel", "Hund", "Katze", "Umwelt", "Luft", "Erde", "Pflanze", "Feld", "Wiese", "Insekt", "Verschmutzung", "Energie"],
 "city": ["Stadt", "Straße", "Bahnhof", "U-Bahn", "Supermarkt", "Markt", "Polizei", "Verkehr", "Brücke", "Gebäude", "Rathaus", "Ampel", "Kreuzung", "Bürgersteig", "Post", "Bank"],
 "travel": ["Reise", "Flugzeug", "Zug", "Hotel", "Gepäck", "Pass", "Fahrkarte", "Ticket", "Visum", "Flughafen", "Urlaub", "Führer", "Ausflug", "Abfahrt", "Ankunft", "buchen", "Tourismus", "Karte"],
 "study": ["Schule", "Lehrer", "Schüler", "Student", "Kurs", "Prüfung", "Hausaufgabe", "Universität", "Fach", "Wörterbuch", "Übung", "Bibliothek", "Abschluss", "Wissen", "Professor", "Vorlesung", "Seminar", "Studium", "Klasse", "Note"],
 "work": ["Arbeit", "Beruf", "Firma", "Chef", "Gehalt", "Bewerbung", "Kündigung", "Besprechung", "Projekt", "Kunde", "Büro", "Stelle", "Kollege", "Aufgabe", "Vertrag", "Mitarbeiter", "Unternehmen"],
 "time": ["Zeit", "Stunde", "Minute", "Sekunde", "Woche", "Monat", "Jahr", "Morgen", "Mittag", "Abend", "Nacht", "Frühling", "Sommer", "Herbst", "Winter", "Uhr", "Datum", "Feiertag", "Wochenende", "Jahrhundert", "gestern", "heute", "pünktlich"],
 "media": ["Fernsehen", "Film", "Nachricht", "Zeitung", "Zeitschrift", "Radio", "Internet", "Handy", "Computer", "Programm", "Werbung", "Medien", "Journalist", "Bericht", "Video", "Foto", "Kamera", "Sendung"],
 "tech": ["Technik", "Software", "Daten", "Maschine", "System", "digital", "Gerät", "Technologie", "intelligent", "Server", "automatisch", "Netzwerk"],
 "money": ["Geld", "Preis", "billig", "teuer", "bezahl", "kauf", "verkauf", "Konto", "Rechnung", "Kosten", "Steuer", "Versicherung", "Kredit", "Euro", "Bargeld", "Einkommen", "Währung", "Bank"],
 "society": ["Gesellschaft", "Staat", "Regierung", "Gesetz", "Politik", "Bürger", "Wahl", "Sozial", "Bevölkerung", "Organisation", "Gemeinschaft", "öffentlich", "Parlament", "Demokratie", "Recht"],
 "culture": ["Kultur", "Kunst", "Musik", "Literatur", "Theater", "Museum", "Tradition", "Fest", "Geschichte", "Schriftsteller", "Dichter", "Ausstellung", "Konzert", "Roman", "Gedicht", "Oper", "Architektur", "Maler", "Bild"],
 "language": ["Sprache", "Wort", "Satz", "Grammatik", "Aussprache", "Deutsch", "Englisch", "Übersetzung", "Buchstabe", "Silbe", "Ausdruck", "Dialekt", "Vokabel", "Bedeutung"],
 "leisure": ["Hobby", "Sport", "Fußball", "Spiel", "tanzen", "schwimmen", "Freizeit", "Kino", "Party", "Interesse", "Schach", "Wander", "Musik"],
 "people": ["Mann", "Frau", "Freund", "Kollege", "Nachbar", "Herr", "Dame", "Gast", "Mensch", "Jugend", "Erwachsen", "Person", "Fremde"],
 "ethics": ["Moral", "Wert", "Verantwortung", "Ehrlich", "Gewissen", "Gerechtigkeit", "Respekt", "Pflicht", "Ethik", "Charakter", "Würde", "Glaube"],
 "greet": ["Hallo", "Tschüss", "Danke", "Entschuldigung", "Willkommen", "Gruß", "Begrüßung", "Abschied", "vorstellen", "wünschen"],
}

# (关键词, 主题)，按关键词长度降序，长词优先；单字关键词一律丢弃（"苦"会命中"挖苦"）
FLAT = sorted(((k, t) for t, ks in KW.items() for k in ks if len(k) >= 2), key=lambda x: -len(x[0]))
FLAT_DE = sorted(((k.lower(), t) for t, ks in DE.items() for k in ks if len(k) >= 4),
                 key=lambda x: -len(x[0]))


# 德语只允许"词首/词尾"命中：experimentieren 不该因为含 Tier 算动物
DE_STOP = {"schalter", "schalten", "schale", "abenteuer", "vorhanden", "experiment"}


def de_hit(term, kw):
    if not term or kw in DE_STOP:
        return False
    return term.startswith(kw) or term.endswith(kw)


def strip_artikel(term):
    t = (term or "").strip()
    for a in ("der ", "die ", "das ", "den ", "dem ", "des "):
        if t.startswith(a):
            return t[len(a):]
    return t


def assign(gloss, term=""):
    g = gloss or ""
    for kw, theme in FLAT:
        if kw in g:
            return theme, kw
    t = strip_artikel(term).lower()
    if t and t not in DE_STOP:
        for kw, theme in FLAT_DE:
            if de_hit(t, kw):
                return theme, kw
    return None, None



def main():
    LEX = json.load(io.open(D + "LEX.json", encoding="utf-8"))
    THEMES = json.load(io.open(D + "THEMES.json", encoding="utf-8"))
    out, dist = {}, collections.Counter()
    for r in LEX:
        wid = str(r[5]) + "|" + r[0]
        if not str(r[5]).startswith("X-"):
            continue
        theme, kw = assign(r[2], r[0])
        if theme and theme in THEMES:
            out[wid] = theme
            dist[theme] += 1
    io.open(D + "THEME_MAP.json", "w", encoding="utf-8").write(
        json.dumps(out, ensure_ascii=False, indent=0))
    ext = sum(1 for r in LEX if str(r[5]).startswith("X-"))
    print("扩展词 %d，归入主题 %d（%.0f%%）" % (ext, len(out), len(out) * 100.0 / ext))
    for t, n in dist.most_common():
        print("  %-9s %4d  %s" % (t, n, THEMES[t]["zh"]))


if __name__ == "__main__":
    main()
