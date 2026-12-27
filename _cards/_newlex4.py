# -*- coding: utf-8 -*-
"""第四批：语言名、职业、几个漏掉的基础词。"""
import json, os

ROOT = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(ROOT, "data", "LEX.json")
LEX = json.load(open(P, encoding="utf-8"))
heads = {r[0] for r in LEX}

ROWS = [
 ["das Deutsch", "Pl. 仅单数", "德语", "Ich lerne Deutsch.", "我在学德语。", "A1-3", "language", "🇩🇪", "", "n", "basic"],
 ["das Englisch", "Pl. 仅单数", "英语", "Englisch ist eine Weltsprache.", "英语是世界语言。", "A1-3", "language", "🇬🇧", "", "n", "basic"],
 ["das Französisch", "Pl. 仅单数", "法语", "Sie spricht Französisch.", "她说法语。", "A1-3", "language", "🇫🇷", "", "n", "basic"],
 ["das Spanisch", "Pl. 仅单数", "西班牙语", "Spanisch ist nicht schwer.", "西班牙语不难。", "A1-3", "language", "🇪🇸", "", "n", "basic"],
 ["das Italienisch", "Pl. 仅单数", "意大利语", "Er lernt Italienisch.", "他在学意大利语。", "A1-3", "language", "🇮🇹", "", "n", "basic"],
 ["das Chinesisch", "Pl. 仅单数", "中文", "Chinesisch ist meine Muttersprache.", "中文是我的母语。", "A1-3", "language", "🇨🇳", "", "n", "basic"],
 ["das Türkisch", "Pl. 仅单数", "土耳其语", "Sie spricht Türkisch.", "她说土耳其语。", "A1-3", "language", "🇹🇷", "", "n", "basic"],
 ["das Polnisch", "Pl. 仅单数", "波兰语", "Polnisch klingt weich.", "波兰语听起来很柔和。", "A1-3", "language", "🇵🇱", "", "n", "basic"],
 ["der Kellner", "die Kellner", "服务员（男）", "Der Kellner bringt die Rechnung.", "服务员拿来账单。", "A1-7", "work", "🤵", "", "n", "person"],
 ["der Ingenieur", "die Ingenieure", "工程师", "Mein Vater ist Ingenieur.", "我父亲是工程师。", "A1-7", "work", "👷", "", "n", "person"],
 ["der Programmierer", "die Programmierer", "程序员", "Er arbeitet als Programmierer.", "他是程序员。", "A1-7", "work", "💻", "", "n", "person"],
 ["der Zahnarzt", "die Zahnärzte", "牙医", "Ich gehe zum Zahnarzt.", "我去看牙医。", "A1-7", "health", "🦷", "", "n", "person"],
 ["der Friseur", "die Friseure", "理发师", "Der Friseur schneidet meine Haare.", "理发师给我剪头发。", "A1-7", "work", "💈", "", "n", "person"],
 ["der Apotheker", "die Apotheker", "药剂师", "Der Apotheker gibt mir die Medizin.", "药剂师把药给我。", "A1-7", "work", "💊", "", "n", "person"],
 ["der Erwachsene", "die Erwachsenen", "成年人", "Erwachsene müssen auch lernen.", "成年人也得学习。", "A2-1", "people", "🧑", "", "n", "person"],
 ["die Scheidung", "die Scheidungen", "离婚", "Die Scheidung war schwer.", "离婚很艰难。", "A2-2", "family", "💔", "", "n", "abstract"],
 ["der Tod", "Pl. 仅单数", "死亡", "Sein Tod kam plötzlich.", "他的死很突然。", "A2-1", "society", "🕯️", "", "n", "abstract"],
 ["die Farbe", "die Farben", "颜色", "Welche Farbe hat dein Auto?", "你的车是什么颜色？", "A1-11", "clothes", "🎨", "", "n", "basic"],
 ["das Mitglied", "die Mitglieder", "成员", "Er ist Mitglied im Verein.", "他是协会成员。", "A2-1", "society", "👥", "", "n", "person"],
 ["hundert", "—", "一百", "Das Buch kostet hundert Euro.", "这本书一百欧元。", "A1-5", "study", "💯", "", "other", "basic"],
]
n = 0
for r in ROWS:
    if r[0] in heads: continue
    LEX.append(r); heads.add(r[0]); n += 1
json.dump(LEX, open(P, "w", encoding="utf-8"), ensure_ascii=False)
print("added", n, "LEX", len(LEX))
