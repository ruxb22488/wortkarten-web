# -*- coding: utf-8 -*-
"""过滤 _newlex_candidates.txt：去掉英文、人名、排版噪声、语法术语，留下可能的德语新词。
用法：python _newlex_filter.py [topN]"""
import io, os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "_newlex_candidates.txt")
OUT = os.path.join(ROOT, "_newlex_candidates_de.txt")

EN = set("""a about above add after again against all am an and another any are as ask at back be because been before being below best better between big bit both but by call called can carry case cases change check choice circle clause clock come common copy correct could course day did different do does dog don done down each eat eating end endings english even evening every example find first five fill find for form forms four friend from full get give goes going good got great green had has have he her here him his home house how however ice ill in inside into is it its just key know learn learning left letter letters library like little long look looking made main make man many match may me mean means might missing more morning most much must my near need new next no not now number of old on one only or order other our out over own pair people picture pictures place play playing plural point polite prepositions present put question quiz read reading red regular remember repeat right room say school second see sentence set she short should show shown sing singing sit small so some something sound sounds speech still strong subject such suppose supposed take take talk talking tea tell ten than that the their them then there these they thing things this three time to top train tree try two under up use used uses using very vowel want was way we well were what when where which while who why will with without word words work would write writing yes you your yourself listen book cat bird tower blue table orange bread pink six hello cook wash taste island become either direct instead useful weak usually answers tenses wordlist display masculine object future past perfect present iii etc woman women boy girl red yellow black white brown grey gray children child men women mother father sister brother teacher student friend name names old new young happy sad hot cold warm cool fast slow easy hard beautiful ugly rich poor tired hungry thirsty busy free ready sorry glad sure true false wrong empty open closed left right big small long short high low near far early late first second third last next other same different whole half number numbers hundred thousand million week month year today tomorrow yesterday now then here there always never often sometimes usually again soon already still just only also too very much many few all every each both some any no none nothing something anything everything someone anyone everyone nobody please thanks thank sorry excuse hello goodbye hi bye good morning evening night day night week end minute hour o'clock money price cheap expensive shop store buy sell pay cost spend save earn lose win find look search ask answer tell speak talk say call name try need want like love hate hope wish feel think know understand remember forget learn teach study read write listen hear see watch look smell taste touch smell travel move live stay leave arrive return start stop begin finish continue wait meet visit invite send bring take carry put give get show borrow lend keep hold use make do work play run walk jump swim dance sing draw paint cook wash clean open close turn push pull cut break fix build grow plant pick choose decide plan prepare explain describe discuss argue agree disagree compare check correct repeat translate fill match circle underline cross tick write down look up look after look for look forward to""".split())

# 人名 / 书名 / 排版噪声 / 公司名
NAMES = set("""fifi henry zizi bill dee felix monika tanja erich toby sam max eva petra tobias stefan fred isa maribel bahr dair pgg indd korr gmbh www com junis bonn turmstadt blütenzweig fruchtzweig dermann iswearing likethe konnen fuir horverstehen sic""".split())

# 语法术语（课程语法卡已覆盖，不作为词汇补）
GRAM = set("""adjektiv adjektive adjektivs adverb adverbien akkusativ dativ genitiv nominativ kasus subjekt prädikat objekt hilfsverb modalverb infinitiv partizip pronomen pronomens artikel artikelwörter bestimmter unbestimmter possessivartikel relativpronomen reflexivpronomen personalpronomen indefinitpronomen fragewort satzglied satzklammer aussagesatz nebensatz hauptsatz satzverbindungen satzverbindung endung endungen stamm präfix suffix komparativ superlativ imperativ konjunktiv passiv präsens präteritum perfekt plusquamperfekt futur negationswort negation redewiedergabe ortsangaben richtungsangaben zeitangaben verbindungsadverbien textzusammenhang leseverstehen hörverstehen wortstellung umlaut trennbare untrennbar konjugierte konjugation deklination steigerung""".split())

rows = []
for line in io.open(SRC, encoding="utf-8"):
    line = line.strip()
    if not line:
        continue
    parts = line.split()
    w = parts[0]
    n = int(parts[1]) if len(parts) > 1 and parts[1].isdigit() else 0
    rows.append((w, n))

out = []
for w, n in rows:
    if w in EN or w in NAMES or w in GRAM:
        continue
    if len(w) < 3 or len(w) > 24:
        continue
    if not re.search(r"[a-zäöüß]", w):
        continue
    out.append((w, n))

N = int(sys.argv[1]) if len(sys.argv) > 1 else 400
with io.open(OUT, "w", encoding="utf-8") as f:
    for w, n in out[:N]:
        f.write("%s:%d\n" % (w, n))
print("kept", len(out), "of", len(rows), "written", min(N, len(out)))
print(" ".join(w for w, _ in out[:120]))
