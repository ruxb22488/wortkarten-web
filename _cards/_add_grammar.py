# -*- coding: utf-8 -*-
"""从教材/语法书里挑出课程缺的 12 个语法点，补写专题 + 题目，并挂到对应单元。
写 extra_grammar.json（topics/questions）和 UNITS.json（gram 里加专题名）。
"""
import json, os, shutil

ROOT = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(ROOT, "data")
P = os.path.join(ROOT, "extra_grammar.json")

ex = json.load(open(P, encoding="utf-8"))
UNITS = json.load(open(os.path.join(D, "UNITS.json"), encoding="utf-8"))
if not os.path.exists(P + ".bak"):
    shutil.copyfile(P, P + ".bak")
if not os.path.exists(os.path.join(D, "UNITS.json.bak")):
    shutil.copyfile(os.path.join(D, "UNITS.json"), os.path.join(D, "UNITS.json.bak"))

TOPICS = [
 ("A1", "序数词与日期", """<p>序数词由基数词加 <b>-te</b>（1–19）或 <b>-ste</b>（20 起）构成，前面用定冠词：der/die/das <b>erste</b>, <b>zweite</b>, <b>dritte</b>, <b>vierte</b> … <b>zwanzigste</b>。作状语时用 <b>am + -ten</b>。</p>
<div class="tbl-wrap"><table class="g">
<tr><th>数字</th><th>序数词</th><th>am …</th></tr>
<tr><td>1</td><td class="de">der erste</td><td class="de">am ersten</td></tr>
<tr><td>2</td><td class="de">der zweite</td><td class="de">am zweiten</td></tr>
<tr><td>3</td><td class="de">der dritte</td><td class="de">am dritten</td></tr>
<tr><td>7</td><td class="de">der siebte</td><td class="de">am siebten</td></tr>
<tr><td>8</td><td class="de">der achte</td><td class="de">am achten</td></tr>
<tr><td>20</td><td class="de">der zwanzigste</td><td class="de">am zwanzigsten</td></tr>
</table></div>
<p><b>日期</b>：书面写数字，口语读序数词——<span class="de">am 3. Mai = am dritten Mai</span>。<b>年份</b>：<span class="de">1990 = neunzehnhundertneunzig</span>，<span class="de">2024 = zweitausendvierundzwanzig</span>。</p>
<p>问日期：<span class="de">Der wievielte ist heute?</span> — <span class="de">Heute ist der 5. Juni.</span></p>"""),

 ("A2", "并列连词 und / aber / oder / denn / sondern", """<p>这五个连词都<b>不占句子成分</b>，后面接正常语序（主语 + 变位动词）：</p>
<div class="tbl-wrap"><table class="g">
<tr><th>连词</th><th>含义</th><th>例句</th></tr>
<tr><td class="de">und</td><td>和</td><td class="de">Ich kaufe Brot <b>und</b> ich kaufe Milch.</td></tr>
<tr><td class="de">aber</td><td>但是</td><td class="de">Ich möchte Tee, <b>aber</b> ich trinke lieber Kaffee.</td></tr>
<tr><td class="de">oder</td><td>或者</td><td class="de">Kommst du mit <b>oder</b> bleibst du hier?</td></tr>
<tr><td class="de">denn</td><td>因为</td><td class="de">Er kommt nicht, <b>denn</b> er ist krank.</td></tr>
<tr><td class="de">sondern</td><td>而是</td><td class="de">Das ist nicht mein Buch, <b>sondern</b> dein Buch.</td></tr>
</table></div>
<p><b>sondern</b> 只能接在否定之后，表示“不是……而是……”；单纯转折用 <b>aber</b>。注意 <b>denn</b> 后的语序与 <b>weil</b> 不同：<span class="de">…, denn er ist krank.</span> / <span class="de">…, weil er krank ist.</span></p>"""),

 ("B1", "时间从句：als / wenn / seit / während / bis", """<p>时间从句里变位动词放在<b>句末</b>；从句在前时，主句动词紧跟在逗号后（位置 2 被从句占据）。</p>
<div class="tbl-wrap"><table class="g">
<tr><th>连词</th><th>用法</th><th>例句</th></tr>
<tr><td class="de">als</td><td>过去的一次性事件</td><td class="de"><b>Als</b> ich ein Kind war, wohnten wir in Berlin.</td></tr>
<tr><td class="de">wenn</td><td>现在/将来/过去反复</td><td class="de"><b>Wenn</b> ich Zeit habe, rufe ich dich an.</td></tr>
<tr><td class="de">seit / seitdem</td><td>自从</td><td class="de"><b>Seitdem</b> wir uns kennen, sind wir Freunde.</td></tr>
<tr><td class="de">während</td><td>当……的时候（同时）</td><td class="de"><b>Während</b> ich koche, hört er Musik.</td></tr>
<tr><td class="de">bis</td><td>直到</td><td class="de">Warte hier, <b>bis</b> ich zurückkomme.</td></tr>
</table></div>
<p>口语里“过去反复”也常用 <b>wenn</b>：<span class="de">Immer wenn wir in Berlin waren, besuchten wir Oma.</span> 区分口诀：<b>als = 过去一次，wenn = 其余情况</b>。</p>"""),

 ("A2", "比较从句 als / wie", """<p><b>不同</b>用 <b>als</b>（前面是比较级），<b>相同</b>用 <b>wie</b>（前面是 so / genauso / ebenso）：</p>
<ul>
<li><span class="de">Er ist zwei Jahre <b>älter als</b> ich.</span>（他比我大两岁）</li>
<li><span class="de">Sie ist <b>genauso groß wie</b> ich.</span>（她和我一样高）</li>
<li><span class="de">Das Wetter ist heute <b>besser als</b> gestern.</span></li>
</ul>
<p>口语中 <b>als ich</b> 常被说成 <b>als wie ich</b>（不规范）；书面语只用 <b>als</b>。比较从句里也可以带动词：<span class="de">Er spricht besser Deutsch, <b>als</b> ich gedacht hatte.</span></p>"""),

 ("A2", "指示代词 dieser / jener / der", """<p><b>dieser</b>（这个）、<b>jener</b>（那个）的变格与定冠词词尾相同：</p>
<div class="tbl-wrap"><table class="g">
<tr><th></th><th>m.</th><th>f.</th><th>n.</th><th>Pl.</th></tr>
<tr><td>N</td><td class="de">dieser</td><td class="de">diese</td><td class="de">dieses</td><td class="de">diese</td></tr>
<tr><td>A</td><td class="de">diesen</td><td class="de">diese</td><td class="de">dieses</td><td class="de">diese</td></tr>
<tr><td>D</td><td class="de">diesem</td><td class="de">dieser</td><td class="de">diesem</td><td class="de">diesen</td></tr>
<tr><td>G</td><td class="de">dieses</td><td class="de">dieser</td><td class="de">dieses</td><td class="de">dieser</td></tr>
</table></div>
<p>口语里常用 <b>der/die/das</b> 作指示代词，语气更重：<span class="de"><b>Der</b> Mann da ist mein Lehrer.</span> / <span class="de"><b>Das</b> ist meine Schwester.</span></p>"""),

 ("A2", "不定代词 man / jemand / etwas", """<p><b>man</b> = “人们、有人”，只有第一格，动词永远用<b>第三人称单数</b>：</p>
<ul>
<li><span class="de"><b>Man</b> spricht hier Deutsch.</span>（这里说德语）</li>
<li><span class="de">Wie sagt <b>man</b> das auf Deutsch?</span></li>
</ul>
<div class="tbl-wrap"><table class="g">
<tr><th>词</th><th>含义</th><th>例句</th></tr>
<tr><td class="de">jemand / niemand</td><td>有人 / 没人</td><td class="de"><b>Niemand</b> ist zu Hause.</td></tr>
<tr><td class="de">etwas / nichts</td><td>某事 / 没什么</td><td class="de">Ich habe <b>etwas</b> Wichtiges zu sagen.</td></tr>
<tr><td class="de">alle / alles</td><td>所有人 / 一切</td><td class="de"><b>Alle</b> sind da. / <b>Alles</b> ist gut.</td></tr>
<tr><td class="de">viele / wenige</td><td>许多 / 少数</td><td class="de"><b>Viele</b> Studierende arbeiten nebenbei.</td></tr>
</table></div>
<p>man 的其他格用 <b>einem / einen / einer</b>：<span class="de">Man hilft <b>einem</b> Freund.</span></p>"""),

 ("B1", "形容词名词化", """<p>形容词/分词可以当名词用，<b>首字母大写</b>，变格照旧按形容词词尾：</p>
<div class="tbl-wrap"><table class="g">
<tr><th>类型</th><th>例</th><th>说明</th></tr>
<tr><td>指人（der/die）</td><td class="de">der Deutsche, ein Deutscher; der Erwachsene; der Bekannte</td><td>按形容词变格</td></tr>
<tr><td>指物（das）</td><td class="de">das Neue, das Beste, das Alte</td><td>中性，指抽象事物</td></tr>
<tr><td>不定代词 + 形容词</td><td class="de">etwas Kaltes, nichts Gutes, viel Neues</td><td>etwas/nichts/viel + -es</td></tr>
</table></div>
<ul>
<li><span class="de">Die <b>Alten</b> brauchen Hilfe.</span>（老人们需要帮助）</li>
<li><span class="de">Ich möchte etwas <b>Kaltes</b> trinken.</span></li>
<li><span class="de">Er ist <b>Deutscher</b>, sie ist <b>Deutsche</b>.</span></li>
</ul>
<p>注意与“形容词 + 名词”的区别：<span class="de">der deutsche Mann → der Deutsche</span>。</p>"""),

 ("B1", "过去完成时（Plusquamperfekt）", """<p>结构：<b>hatte / war + 过去分词（Partizip II）</b>，表示“过去的过去”，常与 <b>nachdem</b> 连用：</p>
<div class="tbl-wrap"><table class="g">
<tr><th></th><th>haben</th><th>sein</th></tr>
<tr><td>ich</td><td class="de">hatte</td><td class="de">war</td></tr>
<tr><td>du</td><td class="de">hattest</td><td class="de">warst</td></tr>
<tr><td>er/sie/es</td><td class="de">hatte</td><td class="de">war</td></tr>
<tr><td>wir</td><td class="de">hatten</td><td class="de">waren</td></tr>
<tr><td>ihr</td><td class="de">hattet</td><td class="de">wart</td></tr>
<tr><td>sie/Sie</td><td class="de">hatten</td><td class="de">waren</td></tr>
</table></div>
<ul>
<li><span class="de"><b>Nachdem</b> ich gegessen <b>hatte</b>, ging ich schlafen.</span></li>
<li><span class="de"><b>Als</b> wir ankamen, <b>war</b> der Zug schon <b>abgefahren</b>.</span></li>
</ul>
<p>用 haben 还是 sein，与现在完成时完全一致（移动/状态变化用 sein）。</p>"""),

 ("B1", "情态动词的完成时", """<p>情态动词的完成时用 <b>Ersatzinfinitiv（替代不定式）</b>：<b>haben + 实义动词不定式 + 情态动词原形</b>，不用过去分词。</p>
<ul>
<li><span class="de">Ich <b>habe</b> gestern nicht kommen <b>müssen</b>.</span>（我昨天不必来）</li>
<li><span class="de">Er <b>hat</b> das nicht tun <b>wollen</b>.</span></li>
<li><span class="de">Sie <b>hat</b> den Brief schreiben <b>müssen</b>.</span></li>
</ul>
<p>表<b>推测</b>时用普通分词：<span class="de">Er muss krank <b>gewesen sein</b>.</span>（他当时一定病了）/ <span class="de">Sie kann es <b>vergessen haben</b>.</span></p>
<p>注意语序：从句里替代不定式放最后——<span class="de">…, weil ich nicht habe kommen <b>können</b>.</span>（口语也可 <span class="de">…, weil ich nicht kommen <b>können habe</b>.</span>）</p>"""),

 ("B2", "分词作状语（Partizip I / II）", """<p><b>Partizip I</b>（不定式 + d）表<b>同时、主动</b>；<b>Partizip II</b> 表<b>被动、已完成</b>。它们可以单独作状语，也能带宾语/状语扩展：</p>
<ul>
<li><span class="de"><b>Lächelnd</b> sagte sie Guten Morgen.</span>（笑着）</li>
<li><span class="de"><b>Aus dem Fenster schauend</b> beobachtete sie die Straße.</span></li>
<li><span class="de"><b>Von den Eltern unterstützt</b>, konnte er studieren.</span>（在父母支持下）</li>
<li><span class="de"><b>In Berlin angekommen</b>, rief er seine Mutter an.</span></li>
</ul>
<p>分词状语可改写成从句：<span class="de">Weil er von den Eltern unterstützt wurde, konnte er studieren.</span> 学术写作里用它压缩句子，但主语必须与主句一致（否则成“垂悬分词”）。</p>"""),

 ("B1", "条件句 falls / sonst", """<p><b>falls</b> = wenn（如果），引导从句，动词句末；<b>sonst</b> = 否则，连接主句：</p>
<ul>
<li><span class="de"><b>Falls</b> es morgen regnet, bleiben wir zu Hause.</span></li>
<li><span class="de">Beeil dich, <b>sonst</b> kommen wir zu spät.</span></li>
<li><span class="de">Ich gehe mit, <b>falls</b> ich Zeit habe.</span></li>
</ul>
<p>非现实条件用虚拟式 II（已单独讲）：<span class="de">Wenn ich Zeit hätte, würde ich mitkommen.</span> <b>falls</b> 多用于真实、可能发生的条件，语气比 wenn 稍正式。</p>"""),

 ("A2", "名词性物主代词 meiner / deiner …", """<p>物主代词不带名词单独用时，词尾变化与形容词相同（阳性 -er，阴性 -e，中性 -es/-s）：</p>
<div class="tbl-wrap"><table class="g">
<tr><th></th><th>m.</th><th>f.</th><th>n.</th><th>Pl.</th></tr>
<tr><td>我的</td><td class="de">meiner</td><td class="de">meine</td><td class="de">meines / meins</td><td class="de">meine</td></tr>
<tr><td>你的</td><td class="de">deiner</td><td class="de">deine</td><td class="de">deines / deins</td><td class="de">deine</td></tr>
<tr><td>他的/她的</td><td class="de">seiner / ihrer</td><td class="de">seine / ihre</td><td class="de">seines / ihres</td><td class="de">seine / ihre</td></tr>
</table></div>
<ul>
<li><span class="de">Ist das dein Stift? — Ja, das ist <b>meiner</b>.</span></li>
<li><span class="de">Diese Tasche ist <b>meine</b>.</span></li>
<li><span class="de">Unser Auto ist kaputt. Kannst du <b>deins</b> leihen?</span></li>
</ul>
<p>口语里中性常用 <b>meins / deins / seins</b>（= meines / deines / seines）。</p>"""),
]

QUESTIONS = [
 ("A1", "序数词与日期", "cloze", "Heute ist der ___ (3.) Mai.", ["dritte"], None, None, "序数词 3 = dritte，前面用定冠词 der。"),
 ("A1", "序数词与日期", "cloze", "Ich wohne im ___ Stock (4.).", ["vierten"], None, None, "im = in dem（第三格），形容词词尾 -en：im vierten Stock。"),
 ("A1", "序数词与日期", "choice", "Am ___ Mai ist Feiertag.", ["ersten", "erste", "erstes", "erster"], "ersten", None, "am = an dem，第三格词尾 -en：am ersten Mai。"),
 ("A2", "并列连词 und / aber / oder / denn / sondern", "cloze", "Ich möchte Tee, ___ ich trinke lieber Kaffee.", ["aber"], None, None, "转折用 aber，后接正常语序。"),
 ("A2", "并列连词 und / aber / oder / denn / sondern", "cloze", "Er kommt nicht, ___ er ist krank.", ["denn"], None, None, "denn 表原因，后面主语 + 动词正常语序。"),
 ("A2", "并列连词 und / aber / oder / denn / sondern", "cloze", "Das ist nicht mein Buch, ___ dein Buch.", ["sondern"], None, None, "nicht … sondern … 表示“不是……而是……”。"),
 ("B1", "时间从句：als / wenn / seit / während / bis", "cloze", "___ ich ein Kind war, wohnten wir in Berlin.", ["Als"], None, None, "过去一次性的事件用 als。"),
 ("B1", "时间从句：als / wenn / seit / während / bis", "cloze", "___ ich Zeit habe, rufe ich dich an.", ["Wenn"], None, None, "现在/将来的条件或时间用 wenn。"),
 ("B1", "时间从句：als / wenn / seit / während / bis", "cloze", "___ wir uns kennengelernt haben, sind wir Freunde.", ["Seitdem"], None, None, "seitdem = 自从，从句动词句末。"),
 ("A2", "比较从句 als / wie", "cloze", "Er ist zwei Jahre älter ___ ich.", ["als"], None, None, "不同用比较级 + als。"),
 ("A2", "比较从句 als / wie", "cloze", "Sie ist genauso groß ___ ich.", ["wie"], None, None, "相同用 genauso … wie。"),
 ("A2", "比较从句 als / wie", "choice", "Das Wetter ist heute besser ___ gestern.", ["als", "wie", "so", "dass"], "als", None, "比较级 + als。"),
 ("A2", "指示代词 dieser / jener / der", "cloze", "___ Buch hier gehört mir.", ["Dieses"], None, None, "Buch 是中性，第一格用 dieses。"),
 ("A2", "指示代词 dieser / jener / der", "choice", "___ Frau dort ist meine Lehrerin.", ["Diese", "Dieser", "Dieses", "Diesen"], "Diese", None, "Frau 是阴性，第一格 diese。"),
 ("A2", "指示代词 dieser / jener / der", "cloze", "Mit ___ Bus fahre ich zur Arbeit.", ["diesem"], None, None, "mit 支配第三格，阳性 diesem。"),
 ("A2", "不定代词 man / jemand / etwas", "cloze", "___ spricht hier Deutsch.", ["Man"], None, None, "man 作主语，动词第三人称单数。"),
 ("A2", "不定代词 man / jemand / etwas", "cloze", "Ich habe ___ Wichtiges zu sagen.", ["etwas"], None, None, "etwas + 形容词 -es：etwas Wichtiges。"),
 ("A2", "不定代词 man / jemand / etwas", "choice", "___ ist niemand zu Hause.", ["Niemand", "Jemand", "Man", "Etwas"], "Niemand", None, "否定“没人”用 niemand。"),
 ("B1", "形容词名词化", "cloze", "Die ___ brauchen Hilfe.", ["Alten"], None, None, "die Alten = 老人们，形容词名词化按形容词变格。"),
 ("B1", "形容词名词化", "choice", "Ich möchte etwas ___ trinken.", ["Kaltes", "kalte", "kalt", "Kalte"], "Kaltes", None, "etwas + 形容词中性 -es：etwas Kaltes。"),
 ("B1", "形容词名词化", "cloze", "Er ist ___. (deutsch)", ["Deutscher"], None, None, "指人的形容词名词化：ein Deutscher / er ist Deutscher。"),
 ("B1", "过去完成时（Plusquamperfekt）", "cloze", "Nachdem ich gegessen ___, ging ich schlafen.", ["hatte"], None, None, "过去完成时 hatte + 过去分词。"),
 ("B1", "过去完成时（Plusquamperfekt）", "cloze", "Als wir ankamen, ___ der Zug schon abgefahren.", ["war"], None, None, "abfahren 用 sein：war … abgefahren。"),
 ("B1", "过去完成时（Plusquamperfekt）", "choice", "Sie ___ ihre Hausaufgaben gemacht, bevor sie ausging.", ["hatte", "hat", "war", "ist"], "hatte", None, "过去的过去用 hatte + 分词。"),
 ("B1", "情态动词的完成时", "cloze", "Ich habe gestern nicht kommen ___. (müssen)", ["müssen"], None, None, "情态动词完成时用替代不定式：haben + 不定式 + 情态动词原形。"),
 ("B1", "情态动词的完成时", "cloze", "Er muss krank ___ sein. (gewesen)", ["gewesen"], None, None, "表推测的完成时：muss … gewesen sein。"),
 ("B1", "情态动词的完成时", "choice", "Sie hat den Brief schreiben ___.", ["müssen", "muss", "musste", "müssen hat"], "müssen", None, "Ersatzinfinitiv：schreiben müssen。"),
 ("B2", "分词作状语（Partizip I / II）", "cloze", "___ (lächeln) sagte sie Guten Morgen.", ["Lächelnd"], None, None, "Partizip I：lächelnd 表同时、主动。"),
 ("B2", "分词作状语（Partizip I / II）", "choice", "___ von den Eltern unterstützt, konnte er studieren.", ["Unterstützt", "Unterstützend", "Unterstützen", "Unterstütztem"], "Unterstützt", None, "Partizip II 表被动：von den Eltern unterstützt。"),
 ("B2", "分词作状语（Partizip I / II）", "cloze", "___ (aus dem Fenster schauen) beobachtete sie die Straße.", ["Aus dem Fenster schauend"], None, None, "Partizip I 带状语：aus dem Fenster schauend。"),
 ("B1", "条件句 falls / sonst", "cloze", "___ es morgen regnet, bleiben wir zu Hause.", ["Falls"], None, None, "falls = wenn，引导条件从句。"),
 ("B1", "条件句 falls / sonst", "cloze", "Beeil dich, ___ kommen wir zu spät.", ["sonst"], None, None, "sonst = 否则。"),
 ("B1", "条件句 falls / sonst", "choice", "Ich gehe mit, ___ ich Zeit habe.", ["falls", "sonst", "denn", "aber"], "falls", None, "falls 引导条件从句，动词句末。"),
 ("A2", "名词性物主代词 meiner / deiner …", "cloze", "Ist das dein Stift? — Ja, das ist ___.", ["meiner"], None, None, "der Stift 阳性，meiner。"),
 ("A2", "名词性物主代词 meiner / deiner …", "choice", "Diese Tasche ist ___.", ["meine", "mein", "meiner", "meins"], "meine", None, "die Tasche 阴性，meine。"),
 ("A2", "名词性物主代词 meiner / deiner …", "cloze", "Unser Auto ist kaputt. Kannst du ___ leihen? (dein)", ["deins"], None, None, "das Auto 中性，口语用 deins。"),
]

UNIT_ADD = {
    "A1-5": ["序数词与日期"],
    "A2-1": ["并列连词 und / aber / oder / denn / sondern"],
    "B1-1": ["时间从句：als / wenn / seit / während / bis", "过去完成时（Plusquamperfekt）"],
    "A2-11": ["比较从句 als / wie"],
    "A2-2": ["指示代词 dieser / jener / der", "名词性物主代词 meiner / deiner …"],
    "A2-6": ["不定代词 man / jemand / etwas"],
    "B1-2": ["形容词名词化"],
    "B1-4": ["情态动词的完成时"],
    "B2-3": ["分词作状语（Partizip I / II）"],
    "B1-10": ["条件句 falls / sonst"],
}

have = {t["t"] for t in ex["topics"]}
for lvl, t, body in TOPICS:
    if t not in have:
        ex["topics"].append({"lvl": lvl, "t": t, "body": body})
        have.add(t)

qkey = lambda q: (q["t"], q.get("s") or q.get("q"))
haveq = {qkey(q) for q in ex["questions"]}
for lvl, t, kind, s, a, ans, opts, why in QUESTIONS:
    if (t, s) in haveq:
        continue
    if kind == "choice":
        ex["questions"].append({"lvl": lvl, "t": t, "kind": "choice", "s": s, "opts": a, "a": a.index(ans), "why": why})
    else:
        ex["questions"].append({"lvl": lvl, "t": t, "kind": "cloze", "s": s, "a": a, "why": why})

json.dump(ex, open(P, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("topics", len(ex["topics"]), "questions", len(ex["questions"]))

byid = {u["id"]: u for u in UNITS}
for uid, names in UNIT_ADD.items():
    for nm in names:
        if nm not in byid[uid]["gram"]:
            byid[uid]["gram"].append(nm)
json.dump(UNITS, open(os.path.join(D, "UNITS.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("units updated")
