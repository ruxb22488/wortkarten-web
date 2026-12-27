# -*- coding: utf-8 -*-
"""第五批：从 43 本书语料里提取出的新词（63 个）。"""
import json, os

ROOT = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(ROOT, "data", "LEX.json")
LEX = json.load(open(P, encoding="utf-8"))
heads = {r[0] for r in LEX}

# 名词：de, 复数, 中文, 例句德, 例句中, 单元, 主题, emoji, kind
N = [
 ("die Blüte", "die Blüten", "花；花朵；开花期", "Die Blüte duftet stark.", "这朵花香味很浓。", "A2-4", "nature", "🌺", "basic"),
 ("die Frucht", "die Früchte", "果实；水果", "Diese Frucht schmeckt süß.", "这种果实很甜。", "A1-10", "food", "🍇", "basic"),
 ("der Blumenkohl", "die Blumenkohle", "花椰菜；菜花", "Blumenkohl ist gesund.", "花椰菜很健康。", "A1-10", "food", "🥦", "basic"),
 ("der Wecker", "die Wecker", "闹钟", "Der Wecker klingelt um sechs.", "闹钟六点响。", "A1-5", "time", "⏰", "tool"),
 ("die Maus", "die Mäuse", "老鼠；鼠标", "Die Maus frisst den Käse.", "老鼠在吃奶酪。", "A1-11", "nature", "🐭", "basic"),
 ("die DVD", "die DVDs", "DVD 光盘", "Wir sehen eine DVD.", "我们看 DVD。", "A2-5", "media", "📀", "tool"),
 ("die Socke", "die Socken", "袜子", "Wo sind meine Socken?", "我的袜子在哪？", "A1-11", "clothes", "🧦", "basic"),
 ("der Spiegel", "die Spiegel", "镜子", "Der Spiegel hängt im Bad.", "镜子挂在浴室里。", "A2-7", "home", "🪞", "basic"),
 ("die Anzeige", "die Anzeigen", "广告；告示", "In der Zeitung steht eine Anzeige.", "报纸上有一则广告。", "A2-5", "media", "📢", "abstract"),
 ("die Kuh", "die Kühe", "奶牛", "Die Kuh gibt Milch.", "奶牛产奶。", "A1-11", "nature", "🐄", "basic"),
 ("die Tastatur", "die Tastaturen", "键盘", "Die Tastatur ist kaputt.", "键盘坏了。", "A2-12", "tech", "⌨️", "tool"),
 ("der Gürtel", "die Gürtel", "腰带", "Der Gürtel ist zu eng.", "腰带太紧了。", "A1-11", "clothes", "🪢", "basic"),
 ("der Querschnitt", "die Querschnitte", "横截面；剖面", "Die Zeichnung zeigt einen Querschnitt.", "这张图是横截面。", "B1-9", "study", "📐", "abstract"),
 ("der Längsschnitt", "die Längsschnitte", "纵截面；纵向研究", "Der Längsschnitt zeigt den Verlauf.", "纵截面展示了过程。", "B1-9", "study", "📊", "abstract"),
 ("die Verkäuferin", "die Verkäuferinnen", "女售货员", "Die Verkäuferin ist freundlich.", "女售货员很友好。", "A1-7", "work", "🛍️", "person"),
 ("das Motorrad", "die Motorräder", "摩托车", "Er fährt Motorrad.", "他骑摩托车。", "A1-9", "travel", "🏍️", "basic"),
 ("der Parkplatz", "die Parkplätze", "停车场", "Der Parkplatz ist voll.", "停车场满了。", "A1-6", "city", "🅿️", "basic"),
 ("die Schublade", "die Schubladen", "抽屉", "Die Schlüssel sind in der Schublade.", "钥匙在抽屉里。", "A2-7", "home", "🗄️", "basic"),
 ("der Löwe", "die Löwen", "狮子", "Der Löwe ist stark.", "狮子很强壮。", "A1-11", "nature", "🦁", "basic"),
 ("der Schatz", "die Schätze", "宝贝；宝藏", "Du bist mein Schatz!", "你是我的宝贝！", "A2-1", "people", "💎", "basic"),
 ("das Zelt", "die Zelte", "帐篷", "Wir schlafen im Zelt.", "我们睡在帐篷里。", "A1-9", "travel", "⛺", "basic"),
 ("die Richtung", "die Richtungen", "方向", "In welche Richtung geht es?", "往哪个方向走？", "A1-6", "city", "🧭", "abstract"),
 ("der Stamm", "die Stämme", "树干；词干；部落", "Der Stamm des Baums ist dick.", "树干很粗。", "B1-9", "study", "🌳", "abstract"),
 ("der Präfix", "die Präfixe", "前缀", "Der Präfix ändert die Bedeutung.", "前缀改变词义。", "B1-9", "language", "🔤", "abstract"),
 ("der Aussagesatz", "die Aussagesätze", "陈述句", "Ein Aussagesatz endet mit einem Punkt.", "陈述句以句号结尾。", "B1-9", "language", "📝", "abstract"),
 ("die Negation", "die Negationen", "否定", "Die Negation erfolgt mit „nicht“.", "否定用 nicht。", "B1-9", "language", "🚫", "abstract"),
 ("der Kasus", "die Kasus", "格（语法）", "Im Deutschen gibt es vier Kasus.", "德语有四个格。", "B1-9", "language", "🔢", "abstract"),
 ("das Passiv", "die Passive", "被动语态", "Das Passiv wird oft in Texten benutzt.", "被动语态常用于文章中。", "B1-9", "language", "🔄", "abstract"),
 ("das Relativpronomen", "die Relativpronomen", "关系代词", "Das Relativpronomen bezieht sich auf ein Nomen.", "关系代词指代名词。", "B1-9", "language", "🔗", "abstract"),
 ("der Komparativ", "die Komparative", "比较级", "„Größer“ ist der Komparativ von „groß“.", "größer 是 groß 的比较级。", "B1-9", "language", "📈", "abstract"),
 ("der Imperativ", "die Imperative", "命令式", "Der Imperativ von „lesen“ ist „lies!“.", "lesen 的命令式是 lies!。", "B1-9", "language", "📢", "abstract"),
 ("die Satzklammer", "die Satzklammern", "框型结构（动词框）", "Die Satzklammer umschließt den Satz.", "框型结构把句子框起来。", "B1-9", "language", "🖇️", "abstract"),
 ("die Reihenfolge", "die Reihenfolgen", "顺序", "Die Reihenfolge ist wichtig.", "顺序很重要。", "A2-1", "study", "🔢", "abstract"),
 ("die Ortsangabe", "die Ortsangaben", "地点说明", "Ortsangaben antworten auf „wo?“.", "地点说明回答 wo。", "B1-9", "language", "📍", "abstract"),
 ("das Verbindungsadverb", "die Verbindungsadverbien", "连接副词", "Verbindungsadverbien verbinden Sätze.", "连接副词连接句子。", "B1-9", "language", "🔗", "abstract"),
 ("die Redewiedergabe", "die Redewiedergaben", "转述", "Die Redewiedergabe nutzt den Konjunktiv.", "转述用虚拟式。", "B1-9", "language", "💬", "abstract"),
 ("der Textzusammenhang", "die Textzusammenhänge", "上下文；文章脉络", "Der Textzusammenhang hilft beim Verstehen.", "上下文有助于理解。", "B1-9", "language", "🧩", "abstract"),
 ("das Leseverstehen", "Pl. 仅单数", "阅读理解", "Das Leseverstehen ist ein Teil der Prüfung.", "阅读理解是考试的一部分。", "B1-9", "study", "📖", "abstract"),
 ("das Hörverstehen", "Pl. 仅单数", "听力理解", "Das Hörverstehen fällt mir schwer.", "听力理解对我来说很难。", "B1-9", "study", "🎧", "abstract"),
 ("der Akkusativ", "die Akkusative", "第四格；宾格", "Der Akkusativ antwortet auf „wen?“.", "第四格回答 wen。", "B1-9", "language", "4️⃣", "abstract"),
 ("der Dativ", "die Dative", "第三格；与格", "Der Dativ antwortet auf „wem?“.", "第三格回答 wem。", "B1-9", "language", "3️⃣", "abstract"),
 ("der Nominativ", "die Nominative", "第一格；主格", "Der Nominativ ist die Grundform.", "第一格是基本形式。", "B1-9", "language", "1️⃣", "abstract"),
 ("das Subjekt", "die Subjekte", "主语", "Das Subjekt steht meist am Satzanfang.", "主语通常在句首。", "B1-9", "language", "🅰️", "abstract"),
 ("das Prädikat", "die Prädikate", "谓语", "Das Prädikat enthält das Verb.", "谓语包含动词。", "B1-9", "language", "🅱️", "abstract"),
 ("das Hilfsverb", "die Hilfsverben", "助动词", "„Haben“ ist ein Hilfsverb.", "haben 是助动词。", "B1-9", "language", "🧩", "abstract"),
 ("das Modalverb", "die Modalverben", "情态动词", "Modalverben drücken Möglichkeiten aus.", "情态动词表达可能性。", "B1-9", "language", "🎛️", "abstract"),
 ("der Infinitiv", "die Infinitive", "不定式", "Der Infinitiv steht am Satzende.", "不定式位于句末。", "B1-9", "language", "📘", "abstract"),
 ("das Partizip", "die Partizipien", "分词", "Das Partizip II bildet das Perfekt.", "第二分词构成完成时。", "B1-9", "language", "📗", "abstract"),
 ("das Pronomen", "die Pronomen", "代词", "Pronomen ersetzen ein Nomen.", "代词代替名词。", "B1-9", "language", "🔁", "abstract"),
 ("die Endung", "die Endungen", "词尾", "Die Endung ändert sich je nach Kasus.", "词尾随格变化。", "B1-9", "language", "🔚", "abstract"),
 ("der Superlativ", "die Superlative", "最高级", "„Am größten“ ist der Superlativ.", "am größten 是最高级。", "B1-9", "language", "🏆", "abstract"),
 ("der Konjunktiv", "die Konjunktive", "虚拟式", "Der Konjunktiv II drückt Wünsche aus.", "第二虚拟式表达愿望。", "B1-9", "language", "🌙", "abstract"),
 ("das Adjektiv", "die Adjektive", "形容词", "Das Adjektiv beschreibt das Nomen.", "形容词修饰名词。", "B1-9", "language", "🎨", "abstract"),
 ("das Substantiv", "die Substantive", "名词", "Substantive schreibt man groß.", "名词首字母大写。", "B1-9", "language", "📕", "abstract"),
 ("das Fragewort", "die Fragewörter", "疑问词", "Fragewörter stehen am Satzanfang.", "疑问词在句首。", "B1-9", "language", "❓", "abstract"),
 ("das Satzglied", "die Satzglieder", "句子成分", "Ein Satz besteht aus mehreren Satzgliedern.", "一个句子由多个句子成分组成。", "B1-9", "language", "🧱", "abstract"),
]

V = [
 ("einkaufen", "kaufte ein, hat eingekauft", "购物", "Ich kaufe samstags ein.", "我周六购物。", "A1-6", "money", "🛒", "verb_sep"),
 ("anrufen", "rief an, hat angerufen", "打电话（给某人）", "Ich rufe dich heute Abend an.", "我今晚给你打电话。", "A2-5", "media", "📞", "verb_sep"),
 ("markieren", "markierte, hat markiert", "标记；标出", "Markiere die wichtigen Wörter!", "把重要的词标出来！", "A2-1", "study", "🖍️", "basic"),
]

A = [
 ("wohin", "去哪里", "Wohin fährst du?", "你去哪儿？", "A1-6", "city", "🧭", "adv", "basic"),
 ("meistens", "大多数时候", "Meistens trinke ich Tee.", "我大多数时候喝茶。", "A2-1", "general", "🔁", "adv", "basic"),
 ("trotzdem", "尽管如此", "Es regnet, trotzdem gehe ich spazieren.", "下雨了，我还是去散步。", "A2-1", "general", "🔀", "adv", "basic"),
 ("öfter", "更经常", "Ich gehe jetzt öfter joggen.", "我现在更经常去慢跑。", "A2-1", "general", "🔁", "adv", "basic"),
 ("drüben", "在那边", "Das Café ist drüben.", "咖啡馆在那边。", "A1-6", "city", "📍", "adv", "basic"),
]

def push(row, tag):
    if row[0] in heads:
        print("skip", row[0]); return 0
    LEX.append(row); heads.add(row[0]); return 1

n = 0
for x in N:
    n += push([x[0], x[1], x[2], x[3], x[4], x[5], x[6], x[7], "", "n", x[8]], "n")
for x in V:
    n += push([x[0], x[1], x[2], x[3], x[4], x[5], x[6], x[7], "", "v", x[8]], "v")
for x in A:
    n += push([x[0], "—", x[1], x[2], x[3], x[4], x[5], x[6], "", x[7], x[8]], "a")

json.dump(LEX, open(P, "w", encoding="utf-8"), ensure_ascii=False)
print("added", n, "LEX", len(LEX))
