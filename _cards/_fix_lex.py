# -*- coding: utf-8 -*-
"""词汇复审修复：词性（pos）标注、主题、明显误收条目。
输出 data/LEX.json（原文件备份 LEX.json.bak）。
"""
import json, os, shutil

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
P = os.path.join(D, "LEX.json")
LEX = json.load(open(P, encoding="utf-8"))
UNITS = json.load(open(os.path.join(D, "UNITS.json"), encoding="utf-8"))
utheme = {u["id"]: u["theme"] for u in UNITS}
if not os.path.exists(P + ".bak"):
    shutil.copyfile(P, P + ".bak")

log = {"pos_other_to_n": 0, "theme": 0, "renamed": 0, "verb": 0, "adj": 0, "adv": 0, "deleted": 0, "other_fix": 0, "proper": 0}

# ---------- 1. 带冠词的 pos=other → n ----------
for r in LEX:
    if r[9] == "other" and r[0].split(" ")[0] in ("der", "die", "das"):
        r[9] = "n"; log["pos_other_to_n"] += 1

# ---------- 2. theme=transport 不在 THEMES 里 → 跟所属单元主题 ----------
for r in LEX:
    if r[6] == "transport":
        r[6] = utheme.get(r[5], "travel"); log["theme"] += 1

# ---------- 3. 62 个“小写名词”误标条目 ----------
# de -> (新 de, 新复数, 新 pos, 新 kind) ；None 表示删除
FIX = {
 "das japanisch": ("das Japanisch", "Pl. 词典未标注", "n", "basic"),
 "die workshops": ("die Workshops", "Pl. Workshops", "n", "basic"),
 "das wenig": ("wenig", "—", "other", "function"),
 "das sein": ("das Sein", "Pl. 仅单数", "n", "abstract"),
 "das beendet": None,
 "das programme": ("das Programm", "Pl. Programme", "n", "basic"),
 "bisschen": ("bisschen", "—", "other", "function"),
 "das nass": ("das Nass", "Pl. 仅单数", "n", "basic"),
 "die buchstaben": ("die Buchstaben", "Pl. 仅复数", "n", "basic"),
 "das finnisch": ("das Finnisch", "Pl. 词典未标注", "n", "basic"),
 "der seiten": None,
 "das stars": ("die Stars", "Pl. Stars", "n", "basic"),
 "die nummern": ("die Nummern", "Pl. 仅复数", "n", "basic"),
 "das gegenüber": ("das Gegenüber", "Pl. 词典未标注", "n", "person"),
 "das mobil": ("das Mobil", "Pl. 词典未标注", "n", "basic"),
 "das einfügen": ("das Einfügen", "Pl. 词典未标注", "n", "basic"),
 "die faxen": ("die Faxen", "Pl. 仅复数", "n", "basic"),
 "die beschädigen": ("beschädigen", "—", "v", "verb_insep"),
 "die anschaffen": ("anschaffen", "—", "v", "verb_sep"),
 "das jedes": ("jedes", "—", "other", "function"),
 "die ankündigen": ("ankündigen", "—", "v", "verb_sep"),
 "die abatement": None,
 "das auskommen": ("das Auskommen", "Pl. 仅单数", "n", "abstract"),
 "die locken": ("locken", "—", "v", "basic"),
 "das anlegen": ("das Anlegen", "Pl. 词典未标注", "n", "basic"),
 "das zusammentragen": ("das Zusammentragen", "Pl. 词典未标注", "n", "basic"),
 "der stapfen": ("stapfen", "—", "v", "basic"),
 "das staunen": ("das Staunen", "Pl. 仅单数", "n", "abstract"),
 "die einliefern": ("einliefern", "—", "v", "verb_sep"),
 "die abfertigen": ("abfertigen", "—", "v", "verb_sep"),
 "die durchfuhr": ("die Durchfuhr", "Pl. 词典未标注", "n", "basic"),
 "die aberkennen": ("aberkennen", "—", "v", "verb_insep"),
 "das flott": None,
 "das objektiv": ("das Objektiv", "Pl. -e", "n", "tool"),
 "das ultraviolett": ("das Ultraviolett", "Pl. 词典未标注", "n", "basic"),
 "das starren": ("das Starren", "Pl. 词典未标注", "n", "basic"),
 "der durchweg": ("durchweg", "—", "adv", "basic"),
 "der gehorsam": ("der Gehorsam", "Pl. 仅单数", "n", "abstract"),
 "die ihrerseits": ("ihrerseits", "—", "adv", "basic"),
 "das verlernen": ("das Verlernen", "Pl. 词典未标注", "n", "basic"),
 "das sprudeln": ("das Sprudeln", "Pl. 词典未标注", "n", "basic"),
 "die einberufen": ("einberufen", "—", "v", "verb_insep"),
 "der irre": ("der Irre", "Pl. 词典未标注", "n", "person"),
 "die derjenige": ("derjenige", "—", "other", "function"),
 "das entzücken": ("das Entzücken", "Pl. 仅单数", "n", "abstract"),
 "die schädigen": ("schädigen", "—", "v", "verb_insep"),
 "das boxen": ("das Boxen", "Pl. 词典未标注", "n", "basic"),
 "das betrachten": ("das Betrachten", "Pl. 词典未标注", "n", "basic"),
 "der fernbleiben": ("fernbleiben", "—", "v", "verb_sep"),
 "die schaben": None,
 "die umgestalten": ("umgestalten", "—", "v", "verb_sep"),
 "die umrechnen": ("umrechnen", "—", "v", "verb_sep"),
 "der abgeordneten": ("der Abgeordnete", "Pl. 词典未标注", "n", "person"),
 "der abhängige": ("der Abhängige", "Pl. 词典未标注", "n", "person"),
 "der abholschein": ("der Abholschein", "Pl. 词典未标注", "n", "basic"),
 "das abkommen": ("das Abkommen", "Pl. 词典未标注", "n", "abstract"),
 "die abkürzen": ("abkürzen", "—", "v", "verb_sep"),
 "die abmagern": ("abmagern", "—", "v", "verb_sep"),
 "das abperlen": ("das Abperlen", "Pl. 词典未标注", "n", "basic"),
 "die abrüsten": ("abrüsten", "—", "v", "verb_sep"),
 "die abschätzen": ("abschätzen", "—", "v", "verb_sep"),
 "das absegeln": ("das Absegeln", "Pl. 词典未标注", "n", "basic"),
 "das jetzt": ("jetzt", "—", "adv", "basic"),
 "das violett": ("das Violett", "Pl. 未标注", "n", "basic"),
 "die welche": ("welche", "—", "other", "function"),
 "der unter": ("unter", "—", "other", "function"),
}

# ---------- 4. 195 个 pos=other 重新归类 ----------
VERBS = ["bestellen", "lernen", "fragen", "sprechen", "kommen", "wohnen", "gehen", "fahren", "verdienen",
         "besuchen", "reisen", "essen", "schmecken", "aufwachsen", "reservieren", "hören", "sehen",
         "sich beeilen", "sich erholen", "recherchieren", "recyceln", "schützen", "sich engagieren",
         "untersuchen", "fördern", "aufarbeiten", "prägen", "hinterfragen", "sich beteiligen",
         "unterstützen", "zusammenfassen", "vermutten", "kritisieren", "sich auswirken"]
ADJ = ["kalt", "krank", "gesund", "qualifiziert", "erneuerbar", "notwendig", "geeignet", "überzeugend",
       "schlüssig", "komplex", "vielfältig", "wirtschaftlich", "politisch", "technisch", "persönlich",
       "begeistert", "südlich", "spät", "grau", "weiß", "dunkelblau",
       "erste", "zweite", "dritte", "Vierte", "Fünfte", "Sechste", "siebte", "achte", "zehnte",
       "Dreizehnte", "zwanzigste", "sechzigste", "achtzigste", "neunzigste"]
ADV = ["heute", "morgen", "links", "mindestens", "fast", "ebenfalls", "auch", "deswegen", "ohnehin",
       "lediglich", "ferner", "erstens", "zweitens", "drittens", "viertens", "einmal", "zweimal",
       "dreimal", "viermal", "halb", "montags", "mittwochs", "freitags", "sonntags", "gestern",
       "übermorgen", "unten", "hinten", "zurück", "heraus", "geradeaus", "vorne", "wann", "wie"]
PROPER = ["Deutschland", "Vietnam", "Spanien", "Neuseeland", "Australien", "Portugal", "Türkei",
          "Indien", "Mexiko", "Ungarn", "Argentinien", "Norwegen", "Luxemburg", "Brasilien",
          "Ukraine", "Uganda", "Syrien"]
OTHER = ["jede", "man", "wir", "ein", "sich", "unser", "weil", "dass", "oder", "wenn", "jedoch",
         "bevor", "indem", "alles", "mehrere", "obgleich", "sämtlich", "soviel", "einander",
         "ihresgleichen", "dergleichen", "ehe", "obschon", "inwieweit", "inwiefern", "solange",
         "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf",
         "zwölf", "dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn", "achtzehn", "zwanzig",
         "dreißig", "vierzig", "fünfzig", "sechzig", "achtzig", "neunzig", "Hundert", "tausend",
         "Million", "Milliarde", "Billion", "Billiarde", "Hälfte", "Drittel", "Viertel", "Achtel",
         "wem", "welcher", "an", "von", "neben", "für", "gegen", "ohne", "über", "hinter", "mit",
         "hallo", "danke", "willkommen"]
VMAP = {}
for w in VERBS: VMAP[w] = "v"
for w in ADJ: VMAP[w] = "adj"
for w in ADV: VMAP[w] = "adv"
for w in OTHER: VMAP[w] = "other"
for w in PROPER: VMAP[w] = "n"

out = []
for r in LEX:
    if r[0] in FIX:
        f = FIX[r[0]]
        if f is None:
            log["deleted"] += 1
            continue
        r[0], r[1], r[9], r[10] = f
        log["renamed"] += 1
    elif r[9] == "other" and r[0] in VMAP:
        r[9] = VMAP[r[0]]
        log["other_fix"] += 1
    out.append(r)

# 去重（改名后可能撞车）
seen, ded = set(), []
for r in out:
    k = r[0].strip().lower()
    if k in seen:
        continue
    seen.add(k); ded.append(r)

json.dump(ded, open(P, "w", encoding="utf-8"), ensure_ascii=False)
print("LEX", len(LEX), "->", len(ded), log)
import collections
print("pos:", collections.Counter(r[9] for r in ded).most_common())
left = [r[0] for r in ded if r[9] == "other" and r[0].split(" ")[0] in ("der", "die", "das")]
print("still other-with-article:", len(left), left[:5])
left2 = [r[0] for r in ded if r[9] == "n" and r[0].split(" ")[-1][:1].islower()]
print("still lowercase noun:", len(left2), left2[:5])
