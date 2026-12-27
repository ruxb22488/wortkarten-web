# -*- coding: utf-8 -*-
"""第六批：从 33 本 OCR 教材（Hörtext / Modelltest / Wortliste 等教学用词）里抽出的新词。"""
import json, os

ROOT = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(ROOT, "data", "LEX.json")
LEX = json.load(open(P, encoding="utf-8"))
heads = {r[0] for r in LEX}

ROWS = [
 ["die Sprecherin", "die Sprecherinnen", "女播音员；女发言人", "Die Sprecherin liest den Text langsam vor.", "女播音员慢慢地朗读课文。", "B1-5", "media", "🎙️", "", "n", "person"],
 ["der Lesetext", "die Lesetexte", "阅读课文", "Der Lesetext ist nicht schwer.", "这篇阅读课文不难。", "B2-11", "language", "📖", "", "n", "abstract"],
 ["der Modelltest", "die Modelltests", "模拟测试", "Der Modelltest dauert eine Stunde.", "模拟测试要一个小时。", "B2-16", "study", "📝", "", "n", "abstract"],
 ["die Wortliste", "die Wortlisten", "单词表", "Die Wortliste steht am Ende des Buches.", "单词表在书的末尾。", "B2-11", "language", "📋", "", "n", "abstract"],
 ["der Sprecher", "die Sprecher", "说话人；播音员", "Der Sprecher spricht sehr deutlich.", "播音员说得很清楚。", "B1-5", "media", "🗣️", "", "n", "person"],
 ["die Ruhe", "Pl. 仅单数", "安静", "Ich brauche Ruhe zum Lernen.", "我学习需要安静。", "A2-4", "leisure", "🤫", "", "n", "abstract"],
 ["die Transkription", "die Transkriptionen", "转写；抄录", "Die Transkription hilft beim Hörverstehen.", "转写有助于听力理解。", "B2-11", "language", "📝", "", "n", "abstract"],
 ["der Wunsch", "die Wünsche", "愿望", "Mein Wunsch ist ein eigenes Zimmer.", "我的愿望是有一间自己的房间。", "B1-8", "society", "🌠", "", "n", "abstract"],
 ["der Gott", "die Götter", "神；上帝", "Die alten Griechen glaubten an viele Götter.", "古希腊人信仰许多神。", "B2-9", "culture", "🛕", "", "n", "abstract"],
 ["der Signalton", "die Signaltöne", "提示音", "Der Signalton zeigt das Ende der Übung.", "提示音表示练习结束。", "A2-12", "tech", "🔔", "", "n", "tool"],
 ["der Ausflug", "die Ausflüge", "郊游；短途出游", "Wir machen am Samstag einen Ausflug.", "我们周六去郊游。", "A2-4", "leisure", "🧺", "", "n", "abstract"],
 ["die Vorbereitungszeit", "die Vorbereitungszeiten", "准备时间", "Die Vorbereitungszeit beträgt zehn Minuten.", "准备时间是十分钟。", "B1-9", "study", "⏳", "", "n", "abstract"],
 ["die Sprechzeit", "die Sprechzeiten", "说话时间；答题时间", "Die Sprechzeit ist sehr kurz.", "答题时间很短。", "B1-9", "study", "⏱️", "", "n", "abstract"],
 ["das Wortfeld", "die Wortfelder", "语义场（相关词群）", "Das Wortfeld „Wohnen“ enthält viele Wörter.", "“居住”语义场包含许多词。", "B2-11", "language", "🧩", "", "n", "abstract"],
 ["die Hochschule", "die Hochschulen", "高校；大学", "Sie studiert an einer Hochschule.", "她在一所高校读书。", "B1-9", "study", "🏫", "", "n", "abstract"],
 ["die Chemie", "Pl. 仅单数", "化学", "Chemie ist mein Lieblingsfach.", "化学是我最喜欢的科目。", "B2-15", "tech", "⚗️", "", "n", "abstract"],
 ["der Fußball", "die Fußbälle", "足球", "Die Kinder spielen Fußball.", "孩子们在踢足球。", "A2-4", "leisure", "⚽", "", "n", "tool"],
 ["die Chance", "die Chancen", "机会", "Das ist eine gute Chance für mich.", "这对我来说是个好机会。", "B1-8", "society", "🍀", "", "n", "abstract"],
 ["die Verständnishilfe", "die Verständnishilfen", "理解提示（帮助理解的辅助说明）", "Die Verständnishilfe steht in der Randspalte.", "理解提示在边栏里。", "B2-11", "language", "💡", "", "n", "abstract"],
 ["die Musterprüfung", "die Musterprüfungen", "模拟考试", "Die Musterprüfung ähnelt der echten Prüfung.", "模拟考试和真题很像。", "B2-16", "study", "🗂️", "", "n", "abstract"],
 ["der Hörtext", "die Hörtexte", "听力文本", "Der Hörtext wird zweimal gesprochen.", "听力文本读两遍。", "B2-11", "language", "🎧", "", "n", "abstract"],
 ["das Gespräch", "die Gespräche", "谈话；对话", "Das Gespräch dauert zehn Minuten.", "对话持续十分钟。", "B1-5", "media", "💬", "", "n", "abstract"],
 ["der Studierende", "die Studierenden", "大学生", "Der Studierende schreibt eine Hausarbeit.", "这名大学生在写课程论文。", "B1-9", "study", "🎓", "", "n", "person"],
 ["sich entschuldigen", "entschuldigte sich, hat sich entschuldigt", "道歉", "Ich entschuldige mich für die Verspätung.", "我为迟到道歉。", "B1-8", "society", "🙇", "", "v", "basic"],
 ["bilden", "bildete, hat gebildet", "形成；构成", "Die Kinder bilden eine Gruppe.", "孩子们组成一个小组。", "B2-16", "study", "🧱", "", "v", "basic"],
 ["ausdrücken", "drückte aus, hat ausgedrückt", "表达", "Ich kann meine Meinung gut ausdrücken.", "我能很好地表达自己的观点。", "B2-11", "language", "💬", "", "v", "verb_sep"],
 ["stimmen", "stimmte, hat gestimmt", "正确；相符", "Das stimmt nicht.", "这不对。", "B1-9", "study", "✅", "", "v", "basic"],
 ["nutzen", "nutzte, hat genutzt", "利用", "Wir nutzen die Zeit gut.", "我们好好利用时间。", "B2-15", "tech", "🛠️", "", "v", "basic"],
 ["schonen", "schonte, hat geschont", "爱护；节省", "Wir sollen die Umwelt schonen.", "我们应该爱护环境。", "B1-6", "nature", "🌿", "", "v", "basic"],
 ["schlagen", "schlug, hat geschlagen", "打；击", "Das Herz schlägt schneller.", "心跳得更快了。", "A2-4", "leisure", "🥊", "", "v", "basic"],
 ["wiedersehen", "sah wieder, hat wiedergesehen", "再见到", "Ich freue mich, dich wiederzusehen.", "我很高兴再见到你。", "A2-2", "family", "🤗", "", "v", "verb_sep"],
 ["baden", "badete, hat gebadet", "洗澡；游泳", "Die Kinder baden im See.", "孩子们在湖里游泳。", "A2-3", "travel", "🏊", "", "v", "basic"],
 ["urheberrechtlich", "—", "著作权的", "Der Text ist urheberrechtlich geschützt.", "该文本受著作权保护。", "B2-9", "culture", "⚖️", "", "adj", "abstract"],
 ["allerdings", "—", "不过；当然", "Das ist allerdings teuer.", "不过这个很贵。", "B1-8", "society", "🤔", "", "adv", "basic"],
 ["fern", "—", "远的", "Er wohnt fern von der Stadt.", "他住在离城市很远的地方。", "A1-6", "city", "📍", "", "adj", "basic"],
 ["schlimm", "—", "糟糕的；严重的", "Das Wetter ist schlimm.", "天气很糟糕。", "B1-8", "society", "😟", "", "adj", "basic"],
 ["rosa", "—", "粉红色的", "Sie trägt ein rosa Kleid.", "她穿着一条粉色连衣裙。", "A1-11", "clothes", "🌸", "", "adj", "basic"],
 ["unbedingt", "—", "一定；绝对", "Du musst das unbedingt sehen.", "你一定要看看这个。", "B1-9", "study", "❗", "", "adv", "basic"],
]
n = 0
for r in ROWS:
    if r[0] in heads: continue
    LEX.append(r); heads.add(r[0]); n += 1
json.dump(LEX, open(P, "w", encoding="utf-8"), ensure_ascii=False)
print("added", n, "LEX", len(LEX))
