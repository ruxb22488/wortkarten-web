# -*- coding: utf-8 -*-
"""生成动词变位表 CONJ.json（键 = 词在 LEX 里的下标）

LEX 里动词的 forms 不可靠：有些只有 "过去式, 第二分词"；有些带现在时但被截断在 91 字，
而且源数据的现在时错误不少（halten→haltest、fangen→fangst、sitzen→sitzst、setzen→setzst …）。
所以这里**全部自己按规则生成**现在时（换音表 + 词尾规则 + 情态/不规则表），
过去式/第二分词只在 forms 是 "X, hat/ist Y" 形式时才取。

字段：p = [ich, du, er/sie/es, wir, ihr, sie/Sie]，pr = 过去式，pp = 第二分词，r = 规则提示
"""
import io
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEX = json.load(io.open(os.path.join(ROOT, "_cards", "data", "LEX.json"), encoding="utf-8"))
OUT = os.path.join(ROOT, "_cards", "data", "CONJ.json")

REFL = ["mich", "dich", "sich", "uns", "euch", "sich"]

VERBS = set(w[0] for w in LEX if len(w) > 9 and w[9] == "v")
VERBS |= set(w[0][5:] for w in LEX if len(w) > 9 and w[9] == "v" and w[0].startswith("sich "))

# 可分动词前缀（长的在前；不含 durch/über/unter 这些可分可不分的）
PREFIXES = ["zurück", "zusammen", "gegenüber", "entgegen", "herunter", "hinunter", "hinauf", "herauf",
            "dahinter", "hinterher", "vorbei", "zurecht", "weiter", "wieder", "sicher", "schwarz",
            "heraus", "herein", "hervor", "hinein", "voraus", "vorüber", "vorweg", "herüber", "hinüber",
            "herum", "dahin", "heran", "hinzu", "voran", "heim",
            "ab", "an", "auf", "aus", "bei", "ein", "mit", "nach", "vor", "zu", "um", "her", "hin",
            "los", "fest", "statt", "teil", "fern", "hoch", "klar", "weg", "frei", "gut", "acht",
            "fehl", "inne", "irre", "kalt", "leer", "nahe", "satt", "still", "tot", "warm", "wirr", "wett"]

# kind 标成 verb_sep 但实际不可分的（源数据误标）
NON_SEP = {"antworten", "analysieren", "abonnieren", "einigen", "hinterlassen", "hinterlegen",
           "herrschen", "umarmen", "abgebaut", "dahinterkommen", "hinterfragen", "herumhängen"}
# kind 不是 verb_sep 但确实可分的
FORCE_SEP = {"auswirken": "aus", "beitreten": "bei", "aberkennen": "ab", "einberufen": "ein"}

# 现在时换音（a→ä, e→i/ie, au→äu）：换音后的词干
VOWEL = {
    # e → i
    "bergen": "birg", "bersten": "birst", "brechen": "brich", "dreschen": "drisch", "empfehlen": "empfiehl",
    "essen": "iss", "fressen": "friss", "geben": "gib", "gelten": "gilt", "geschehen": "geschieh",
    "helfen": "hilf", "nehmen": "nimm", "messen": "miss", "sprechen": "sprich", "stechen": "stich",
    "stehlen": "stiehl", "sterben": "stirb", "treffen": "triff", "treten": "tritt", "vergessen": "vergiss",
    "werfen": "wirf", "werben": "wirb", "verderben": "verdirb", "befehlen": "befiehl", "fechten": "ficht",
    "flechten": "flicht", "melken": "milk", "quellen": "quill", "schmelzen": "schmilz", "schwellen": "schwill",
    # e → ie
    "lesen": "lies", "sehen": "sieh",
    # a → ä
    "backen": "bäck", "blasen": "bläs", "braten": "brät", "fahren": "fähr", "fallen": "fäll",
    "fangen": "fäng", "halten": "hält", "laden": "läd", "lassen": "läss", "raten": "rät",
    "schlafen": "schläf", "schlagen": "schläg", "tragen": "träg", "wachsen": "wächs", "waschen": "wäsch",
    # au → äu
    "laufen": "läuf", "saufen": "säuf", "stoßen": "stöß",
}

# 完全不规则（直接给 6 个人称）
FULL = {
    "sein": ["bin", "bist", "ist", "sind", "seid", "sind"],
    "haben": ["habe", "hast", "hat", "haben", "habt", "haben"],
    "werden": ["werde", "wirst", "wird", "werden", "werdet", "werden"],
    "tun": ["tue", "tust", "tut", "tun", "tut", "tun"],
    "wissen": ["weiß", "weißt", "weiß", "wissen", "wisst", "wissen"],
    "können": ["kann", "kannst", "kann", "können", "könnt", "können"],
    "müssen": ["muss", "musst", "muss", "müssen", "müsst", "müssen"],
    "dürfen": ["darf", "darfst", "darf", "dürfen", "dürft", "dürfen"],
    "sollen": ["soll", "sollst", "soll", "sollen", "sollt", "sollen"],
    "wollen": ["will", "willst", "will", "wollen", "wollt", "wollen"],
    "mögen": ["mag", "magst", "mag", "mögen", "mögt", "mögen"],
    "möchten": ["möchte", "möchtest", "möchte", "möchten", "möchtet", "möchten"],
}

MODALS = {"können", "müssen", "dürfen", "sollen", "wollen", "mögen", "möchten"}


def strip_sich(term):
    return term[5:] if term.startswith("sich ") else term


def split_prefix(t):
    """可分前缀：前缀 + 已知动词"""
    for p in PREFIXES:
        if t.startswith(p) and len(t) - len(p) >= 3:
            rest = t[len(p):]
            if rest in VERBS or (rest + "en") in VERBS:
                return p
    return ""


def needs_e(stem):
    if stem.endswith(("t", "d")):
        return True
    if stem.endswith(("m", "n")):
        prev = stem[-2]
        if prev in "aeiouäöü":
            return False
        if prev in "lr":
            return False
        if prev == stem[-1]:
            return False
        if stem.endswith("hn") and not stem.endswith("chn"):
            return False
        if stem.endswith("hm"):
            return False
        return True
    return False


def vowel_of(base):
    v = VOWEL.get(base)
    if v:
        return v
    # 带不可分前缀的强变化动词（hinterlassen / verlassen / erfahren …）
    for q in ("hinter", "wider", "unter", "über", "miss", "voll", "emp", "ent", "zer", "ver", "er", "be", "ge"):
        if base.startswith(q) and base[len(q):] in VOWEL:
            return q + VOWEL[base[len(q):]]
    return None


def gen_present(base, p, refl=False):
    """按规则生成现在时 6 个人称（base = 去掉前缀的动词原形）"""
    if base in FULL:
        forms = list(FULL[base])
    elif base.endswith("tun") and len(base) > 3:
        forms = [x + " " + base[:-3] for x in FULL["tun"]]
    else:
        if base.endswith(("ern", "eln")):
            stem = base[:-1]
        elif base.endswith("en"):
            stem = base[:-2]
        elif base.endswith("n"):
            stem = base[:-1]
        else:
            stem = base
        v = vowel_of(base)
        if v:
            du = v + ("t" if v.endswith(("s", "ß", "z", "x")) else "st")
            er = v if v.endswith("t") else v + "t"
        else:
            du = stem + ("est" if needs_e(stem) else ("t" if stem.endswith(("s", "ß", "z", "x")) else "st"))
            er = stem + ("et" if needs_e(stem) else "t")
        ihr = stem + ("et" if needs_e(stem) else "t")
        forms = [stem + "e", du, er, base, ihr, base]
    if refl:
        forms = [f + " " + REFL[k] for k, f in enumerate(forms)]
    if p:
        forms = [f + " " + p for f in forms]
    return forms


def rule_text(base, p, kind, term):
    if base in ("sein", "haben", "werden", "tun", "wissen") or base.endswith("tun"):
        return "现在时：不规则，逐个记"
    if base in MODALS or term in MODALS:
        return "现在时：情态动词，单数第一、三人称同形"
    if p:
        return "现在时：可分动词，前缀 " + p + " 放句末"
    if vowel_of(base):
        return "现在时：强变化，du / er 换音"
    if base.endswith(("ern", "eln")):
        return "现在时：词干 + e / st / t / n / t / n（-ern/-eln 少一个 e）"
    stem = base[:-2] if base.endswith("en") else (base[:-1] if base.endswith("n") else base)
    if needs_e(stem):
        return "现在时：词干以 -t/-d/-m/-n 结尾，du / er / ihr 多一个 e"
    if stem.endswith(("s", "ß", "z", "x")):
        return "现在时：词干以 -s/-ß 结尾，du 只加 -t"
    return "现在时：规则变化，词干 + e / st / t / en / t / en"


def main():
    out = {}
    skipped = []
    for i, w in enumerate(LEX):
        if len(w) < 10 or w[9] != "v":
            continue
        term, forms, kind = w[0], (w[1] or ""), (w[10] or "basic")
        if forms == "—":
            forms = ""
        refl = term.startswith("sich ")
        t = strip_sich(term)
        if not t.endswith("n"):
            skipped.append(term)      # "ist" / "hat" / "gibt" 这类不是原形的词条
            continue
        p = ""
        if t in NON_SEP:
            p = ""
        elif t in FORCE_SEP:
            p = FORCE_SEP[t]
        elif kind == "verb_sep":
            for pre in PREFIXES:
                if t.startswith(pre) and len(t) - len(pre) >= 3:
                    p = pre
                    break
        if not p:
            p = split_prefix(t)
        base = t[len(p):] if p else t
        present = gen_present(base, p, refl)
        praet = ""
        part = ""
        if "," in forms:
            a, b = forms.split(",", 1)
            praet = a.strip()
            part = b.strip()
        out[str(i)] = {
            "p": present,
            "pr": praet,
            "pp": part,
            "r": rule_text(base, p, kind, term),
        }
    io.open(OUT, "w", encoding="utf-8").write(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print("CONJ.json", len(out), "verbs | skipped", len(skipped), skipped[:12])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
