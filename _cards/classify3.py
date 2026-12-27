# -*- coding: utf-8 -*-
"""v3：从 412 个精讲词 + 50 个单元描述里自动学出「中文片段 → 主题」词典，
   再用它给扩展词归类；德语侧用复合词词头补召回。
"""
import json, io, os, re, collections, random, math

ROOT = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
D = os.path.join(ROOT, "_cards", "data") + "\\"
LEX = json.load(io.open(D + "LEX.json", encoding="utf-8"))
THEMES = json.load(io.open(D + "THEMES.json", encoding="utf-8"))
UNITS = json.load(io.open(D + "UNITS.json", encoding="utf-8"))

HAN_RUN = re.compile(r"[\u4e00-\u9fff]+")
NOISE = re.compile(r"（[^）]*）|\([^)]*\)|【[^】]*】|〔[^〕]*〕|\[[^\]]*\]")

def clean(s):
    s = NOISE.sub("", s or "")
    return s

def toks(s, n=(2, 3)):
    out = []
    for run in HAN_RUN.findall(clean(s)):
        for k in n:
            for i in range(len(run) - k + 1):
                out.append(run[i:i + k])
    return out

# ---------- 1. 从种子学词典 ----------
votes = collections.defaultdict(collections.Counter)
def add_vote(text, theme, w=1):
    for t in set(toks(text)):
        votes[t][theme] += w

for r in LEX:
    if r[5].startswith("X-"):
        continue
    add_vote(r[2], r[6], 2)          # 精讲词释义
    if r[4]:
        add_vote(r[4], r[6], 1)      # 例句中文
for u in UNITS:
    add_vote(u["zh"], u["theme"], 3)  # 单元课程描述

LEXICON = {}
for t, c in votes.items():
    total = sum(c.values())
    if total < 2:
        continue
    th, n = c.most_common(1)[0]
    share = n / total
    if share >= 0.6 and n >= 2:
        LEXICON[t] = (th, share * math.log(1 + total))

print("学到词条数", len(LEXICON))

# ---------- 2. 德语复合词词头 ----------
HEAD_MAP = {}
for line in """
haus home|wohnung home|zimmer home|möbel home|fenster home|garten home|küche home|bad home
bett home|dach home|tür home|treppe home|heizung home|wohn home|miete home|umzug home
arzt health|krankheit health|kranken health|medizin health|therapie health|pflege health
schmerz health|klinik health|apotheke health|impf health|arznei health|heil health
schule study|prüfung study|student study|lehrer study|studium study|bildung study
universität study|unterricht study|abitur study|pädagog study|didaktik study|absolvent study
arbeit work|beruf work|firma work|chef work|büro work|gehalt work|stelle work|vertrag work
kollege work|arbeitslos work|bewerbung work|praktikum work|karriere work|betrieb work
zeit time|jahr time|tag time|woche time|monat time|stunde time|minute time|uhr time
datum time|frist time|dauer time|termin time|kalender time
geld money|preis money|kosten money|bank money|markt money|steuer money|rechnung money
wirtschaft money|kredit money|kapital money|gewinn money|handel money|finanz money|budget money
straße city|platz city|bahn city|verkehr city|brücke city|stadt city|park city|gebäude city
viertel city|bezirk city|rathaus city|baustelle city|ampel city
reise travel|flug travel|zug travel|hotel travel|urlaub travel|fahrkarte travel
flughafen travel|gepäck travel|tourismus travel|bahnsteig travel|fernweh travel
essen food|brot food|fleisch food|speise food|gericht food|restaurant food|kuchen food
suppe food|käse food|wurst food|nahrung food|küch food|back food|koch food
wein drink|bier drink|kaffee drink|wasser drink|saft drink|getränk drink|durst drink
kleid clothes|hose clothes|schuh clothes|mantel clothes|hemd clothes|mode clothes|stoff clothes
wäsche clothes|pullover clothes|jacke clothes|anzug clothes
wetter weather|regen weather|schnee weather|sturm weather|wind weather|sonne weather
wolke weather|temperatur weather|gewitter weather|frost weather|hitze weather
baum nature|wald nature|tier nature|pflanze nature|umwelt nature|klima nature|fluss nature
berg nature|meer nature|energie nature|müll nature|luft nature|ökolog nature|boden nature
gift nature|art nature|wald nature
medien media|zeitung media|nachricht media|fernsehen media|werbung media|presse media
sendung media|radio media|journal media|redakt media|verlag media
kunst culture|musik culture|film culture|theater culture|museum culture|literatur culture
buch culture|geschichte culture|kultur culture|religion culture|kirche culture|maler culture
regisseur culture|orchester culture|gedicht culture|roman culture|bühne culture
gesellschaft society|politik society|staat society|gesetz society|recht society|wahl society
bürger society|regierung society|partei society|migration society|bevölkerung society
gemeinde society|verein society|sozial society|demokrat society|parlament society
technik tech|technologie tech|maschine tech|computer tech|software tech|daten tech|netz tech
system tech|gerät tech|erfind tech|digital tech|robot tech|elektro tech|motor tech|werkzeug tech
sprache language|wort language|satz language|grammatik language|sprach language|schrift language
übersetz language|silbe language|dialekt language|vokabel language
ethik ethics|moral ethics|verantwort ethics|gewissen ethics|würde ethics|gerecht ethics
freiheit ethics|schuld ethics|tugend ethics|menschenrecht ethics
familie family|kind family|eltern family|mutter family|vater family|ehe family|bruder family
schwester family|verwandt family|geburt family|erziehung family
freund people|mensch people|person people|leute people|gast people|nachbar people|kollege people
körper body|kopf body|hand body|herz body|zahn body|auge body|bein body|haut body|blut body
magen body|nerv body|muskel body|knochen body|atem body
sport leisure|spiel leisure|freizeit leisure|hobby leisure|feier leisure|fest leisure
verein leisure|unterhalt leisure|party leisure|wander leisure|schwimm leisure
grüß greet|willkommen greet|dank greet|gruß greet|servus greet
""".strip().split("|"):
    parts = line.strip().split()
    if len(parts) == 2:
        HEAD_MAP[parts[0]] = parts[1]

def head_hit(term):
    t = re.sub(r"^(der|die|das)\s+", "", (term or "").lower())
    t = re.sub(r"[^a-zäöüß]", "", t)
    for k in sorted(HEAD_MAP, key=len, reverse=True):
        if len(k) >= 4 and k in t:
            return HEAD_MAP[k]
    return None

# ---------- 3. 归类 ----------
def classify(term, meaning, ex_zh):
    sc = collections.defaultdict(float)
    for t in set(toks(meaning)):
        if t in LEXICON:
            th, w = LEXICON[t]
            sc[th] += w
    for t in set(toks(ex_zh or "")):
        if t in LEXICON:
            th, w = LEXICON[t]
            sc[th] += w * 0.5
    h = head_hit(term)
    if h:
        sc[h] += 1.2
    if not sc:
        return "general", 0
    th, v = max(sc.items(), key=lambda kv: kv[1])
    return (th, v) if v >= 1.0 else ("general", v)

stat = collections.Counter()
detail = []
for r in LEX:
    if not r[5].startswith("X-"):
        stat["_core"] += 1
        continue
    th, sc = classify(r[0], r[2], r[4])
    r[6] = th
    stat[th] += 1
    detail.append((r, th, sc))

json.dump(LEX, io.open(D + "LEX.json", "w", encoding="utf-8"), ensure_ascii=False)
ext = sum(v for k, v in stat.items() if k != "_core")
print("扩展词", ext, "已归类", ext - stat["general"], "综合", stat["general"],
      "覆盖率 %.1f%%" % ((ext - stat["general"]) / ext * 100))
print()
for k, v in stat.most_common():
    if k == "_core":
        continue
    print("  %-9s %-12s %5d" % (k, THEMES.get(k, {}).get("zh", "综合"), v))

random.seed(5)
print("\n=== 抽样 10 个/主题 ===")
for th in [t for t in THEMES if t != "vocab"] + ["general"]:
    rows = [d for d in detail if d[1] == th]
    if not rows:
        continue
    print("\n[%s %s] n=%d" % (th, THEMES.get(th, {}).get("zh", "综合"), len(rows)))
    for r, t, sc in random.sample(rows, min(10, len(rows))):
        print("   %-22s %-34s %.1f" % (r[0], (r[2] or "")[:32], sc))
