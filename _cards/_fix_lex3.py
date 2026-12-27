# -*- coding: utf-8 -*-
"""LEX 复审第三步：补写空释义、解析“参见”条目、修正个别词形。"""
import json, os, re

ROOT = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(ROOT, "data", "LEX.json")
LEX = json.load(open(P, encoding="utf-8"))
by = {r[0]: r for r in LEX}

MANUAL = {
 "zuordnen": "归类；把……归入；给……分配",
 "die Bewohnerin": "女住户；女居民",
 "die Strukturierung": "结构化；组织；编排",
 "die Erzeugung": "生产；制造；产生",
 "die Verschwendung": "浪费；挥霍",
 "die Begleiterin": "女陪同者；女伴",
 "die Auszeit": "暂停；休息期；休整期",
 "die Gehilfin": "女助手；女帮手",
 "schrumpfen": "缩小；收缩；减少",
 "die Verzweiflung": "绝望",
 "ihretwillen": "为了她；看在她的份上",
 "der Zacken": "尖角；锯齿；尖齿",
 "das Polo": "马球（运动）",
 "die Ultrakurzwelle": "超短波（UKW）",
 "der Sprit": "燃油；汽油；酒精",
 "die Eingliederung": "融入；纳入；整合",
 "die Flak": "高射炮；高射炮部队",
 "der Abflussreinige": "下水道疏通器；管道疏通剂",
 "das Abgeld": "折扣；贴水；折价",
 "die Abmagerung": "消瘦；变瘦；减肥",
 "das Abperlen": "（水珠）滚落；滑落",
 "jede": "每个；每一（jeder 的阴性单数/复数形式）",
 "drin": "在里面（= darin / drinnen，口语）",
 "die Aasblume": "腐肉花（散发腐臭味、靠苍蝇传粉的植物）",
 "der Aasgeier": "秃鹫；食腐猛禽（转义：趁火打劫者）",
 "drauf": "在上面；对此（= darauf，口语）",
 "bang": "害怕的；担心的（= bange）",
 "die Verteilung": "分配；分发；分布",
 "das Urteilsvermögen": "判断力",
 "Denksportaufgabe": "思维训练题；脑筋急转弯题",
 "die Sonnencreme": "防晒霜",
 "die Oktav": "八开（纸张开本）",
 "die Befragung": "询问；调查（问卷）",
 "die Verstopfung": "堵塞；便秘",
 "circa": "大约（= zirka）",
 "der Same": "种子（= Samen）",
 "die Abnutzung": "磨损；损耗",
 "die Verknüpfung": "连接；关联；结合",
 "das Labyrinth": "迷宫；迷津",
 "gezielt": "有针对性的；有目的的",
 "geschliffen": "打磨过的；磨快的；（转义）精炼的",
 "die Ablichtung": "复印；复制（文件）",
 "der Abpfiff": "（裁判）鸣哨结束",
}
RENAME = {"der Abflussreinige": "der Abflussreiniger", "Denksportaufgabe": "die Denksportaufgabe"}

n = 0
for r in LEX:
    if r[0] in MANUAL and (not re.search(r"[\u4e00-\u9fff]", r[2]) or re.match(r"^[（(]参见", r[2])):
        r[2] = MANUAL[r[0]]; n += 1
print("manual filled:", n)

res = 0
for r in LEX:
    m = re.match(r"^[（(]参见[：:]\s*([^）)]+)[）)]", r[2])
    if not m:
        continue
    t = m.group(1).strip()
    hit = None
    for c in (t, "der " + t, "die " + t, "das " + t):
        if c in by and c != r[0]:
            hit = c; break
    if not hit:
        for k in by:
            if k != r[0] and k.endswith(" " + t):
                hit = k; break
    if hit and re.search(r"[\u4e00-\u9fff]", by[hit][2]):
        r[2] = by[hit][2]; res += 1
print("crossref resolved:", res)

for r in LEX:
    if r[0] in RENAME:
        r[0] = RENAME[r[0]]
json.dump(LEX, open(P, "w", encoding="utf-8"), ensure_ascii=False)
left = [r[0] for r in LEX if not re.search(r"[\u4e00-\u9fff]", r[2])]
print("still no CJK:", len(left), left[:10])
left2 = [r[0] for r in LEX if re.match(r"^[（(]参见", r[2])]
print("still crossref:", len(left2), left2[:10])
