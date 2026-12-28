# Wortkarten 词卡 · 德语学习离线 App（HTML 网页版）

[中文](#中文) · [English](#english) · [Deutsch](#deutsch)

---

## 中文

**Wortkarten 词卡** 是一个德语学习离线应用。这个仓库是 **HTML 网页版**：一个单文件 `deutsch-wortkarten.html`，双击就能用，不需要安装、不需要联网。

### 功能

| 模块 | 内容 |
|---|---|
| 词库 | 6573 个德语词条（A1–B2）：中文释义、例句、词性、主题、发音 |
| 语法 | 63 个语法主题 / 215 道题，另有 43 条语法手册 |
| 课程 | 50 个单元，视频要点 426 条（含逐句转写） |
| 资料库 | 42 本电子书正文（约 713 万字），其中 25 本带 **2748 张页面图** |
| 拍立得词卡 | `#/tiles`：挂在绳上的拍立得（挂绳 + 木夹，略微歪斜），点卡翻面，✓ 会 / ✗ 忘了 评分；正面等级 / 词形 / 🔊 听读音，背面词性·类型·主题·出自单元、德语例句 + 中文 + 详解，以及**动词变位**（现在时六个人称 + 过去式 + 第二分词 + 变化规则） |
| 阅读器 | `#/read/<书序号>`：全屏阅读，自动保存进度，字号可调（A− / A＋） |
| 看图 | 亮度 +25%，双击 / 双指缩放（100%–500%），放大后可拖动，记住页码 |
| 每日 20 词 | 到期复习词 + 新词，当天稳定；可设置每次学 5 / 10 / 15 / 20 词 |
| 拼写测试 | 看中文写德语，支持提示 / 听发音 / 看答案 / 错词重测 |
| 情景交际 | 16 个 A1–B1 生活场景，含对话、句型与选择题 |
| Dino 听力 | `#/dino`：听后选择。7 本短篇故事（70 章）配套朗读，每章听完做 3 选 1 理解题，共 538 题；网页版把 `audio/dino/` 放在 HTML 旁边即可播放 |

### 使用

1. 下载 `deutsch-wortkarten.html`
2. 双击用浏览器打开（Chrome / Edge / Firefox / Safari 都可以，离线可用）
3. 「看图」功能需要把 `img/` 文件夹放在 HTML 同目录（`img/lib/<书序号>/<页>.webp`）
4. 听发音：网页版用浏览器的德语语音（系统 TTS）；安卓 App 内置离线语音
5. 「Dino 听力」需要把 `audio/dino/` 文件夹放在 HTML 同目录（70 段 opus，79 MB；APK 已内置）

### 构建

```powershell
python _cards/build_data.py     # 数据 → _cards/src/data.js
python _cards/build.py          # → deutsch-wortkarten.html
node _cards/test/engine.test.cjs
```

### 说明

- 本仓库为 **public**（公开）：`img/` 里的书页扫描来自公开出版的图书，版权归原作者与出版社所有，仅供个人学习使用，请勿商用或再分发。
- 另有原生安卓版（Java 原生控件，无 WebView）：仓库 `wortkarten-android`。

---

## English

**Wortkarten** is an offline German-learning app. This repository is the **HTML (web) edition**: a single file, `deutsch-wortkarten.html`, that runs by double-clicking — no install, no network needed.

### Features

| Module | What it does |
|---|---|
| Vocabulary | 6,573 German entries (A1–B2): Chinese meaning, example sentence, part of speech, topic, pronunciation |
| Grammar | 63 grammar topics / 215 exercises, plus a 43-entry grammar handbook |
| Course | 50 units, 426 video key points (with sentence-by-sentence transcripts) |
| Library | Full text of 42 e-books (~7.13 million characters); 25 of them with **2,748 page images** |
| Polaroid word cards | `#/tiles`: polaroids hanging on a string (string + wooden clip, slightly tilted), tap to flip, ✓ known / ✗ forgot; front: level / forms / 🔊 pronunciation; back: part of speech, type, topic, source unit, German example + Chinese + notes, and **verb conjugation** (present tense for six persons + past + past participle + rule hint) on the back |
| Reader | `#/read/<book>`: full-screen reading, reading progress is saved automatically, adjustable font size (A− / A＋) |
| Image viewer | Brightness +25%, double-tap / pinch zoom (100%–500%), pan when zoomed, remembers the page |
| Daily 20 words | Due review words + new words, stable for the day; choose 5 / 10 / 15 / 20 words per session |
| Spelling test | Type the German for a Chinese prompt; hints, audio, show answer, retry wrong words |
| Everyday scenes | 16 A1–B1 situations with dialogues, sentence patterns and multiple-choice questions |
| Dino listening | `#/dino`: listen then choose. 7 short-story books (70 chapters) with narration and 538 three-way comprehension questions; put `audio/dino/` next to the HTML |

### How to use

1. Download `deutsch-wortkarten.html`
2. Open it in a browser (Chrome / Edge / Firefox / Safari — works offline)
3. The image viewer needs the `img/` folder next to the HTML file (`img/lib/<book>/<page>.webp`)
4. Pronunciation: the web edition uses the browser's German voice (system TTS); the Android app ships offline audio
5. Dino listening needs the `audio/dino/` folder next to the HTML (70 opus files, 79 MB; already built into the APK)

### Build

```powershell
python _cards/build_data.py     # data → _cards/src/data.js
python _cards/build.py          # → deutsch-wortkarten.html
node _cards/test/engine.test.cjs
```

### Notes

- This repository is **public**: the page scans in `img/` come from published books and remain copyrighted by their authors and publishers — for personal study only, no commercial use or redistribution.
- There is also a native Android edition (Java native views, no WebView): repository `wortkarten-android`.

---

## Deutsch

**Wortkarten** ist eine Offline-App zum Deutschlernen. Dieses Repository enthält die **HTML-Version (Web)**: eine einzige Datei, `deutsch-wortkarten.html`, die per Doppelklick läuft — ohne Installation, ohne Internet.

### Funktionen

| Modul | Inhalt |
|---|---|
| Wortschatz | 6.573 deutsche Einträge (A1–B2): chinesische Bedeutung, Beispielsatz, Wortart, Thema, Aussprache |
| Grammatik | 63 Grammatikthemen / 215 Übungen, dazu ein Grammatikhandbuch mit 43 Einträgen |
| Kurs | 50 Lektionen, 426 Videokernpunkte (mit satzweiser Transkription) |
| Bibliothek | Volltexte von 42 E-Books (~7,13 Mio. Zeichen); 25 davon mit **2.748 Seitenbildern** |
| Polaroid-Wortkarten | `#/tiles`: an einer Schnur hängende Polaroids (Schnur + Holzklipp, leicht schief), antippen zum Umdrehen, ✓ gewusst / ✗ vergessen; vorn: Niveau / Formen / 🔊 Aussprache; hinten: Wortart, Typ, Thema, Quellenlektion, deutsches Beispiel + Chinesisch + Erklärungen und **Konjugation** (Präsens für sechs Personen + Präteritum + Partizip II + Regelzeile)isch + Erklärungen hinten |
| Leser | `#/read/<Buch>`: Vollbild-Lesen, Lesefortschritt wird automatisch gespeichert, Schriftgröße einstellbar (A− / A＋) |
| Bildbetrachter | Helligkeit +25 %, Doppeltippen / Pinch-Zoom (100 %–500 %), Verschieben beim Zoomen, merkt sich die Seite |
| Täglich 20 Wörter | Fällige Wiederholungen + neue Wörter, für den Tag stabil; 5 / 10 / 15 / 20 Wörter pro Runde wählbar |
| Diktat-Test | Deutsch zu chinesischer Vorgabe schreiben; Hinweis, Aussprache, Lösung anzeigen, falsche Wörter wiederholen |
| Alltagsszenen | 16 Situationen (A1–B1) mit Dialogen, Satzmustern und Multiple-Choice-Fragen |
| Dino Hörverstehen | `#/dino`: Hören und auswählen. 7 Kurzgeschichten-Bände (70 Kapitel) mit Vertonung und 538 Dreifach-Verständnisfragen; Web-Version: `audio/dino/` neben die HTML legen |

### Verwendung

1. `deutsch-wortkarten.html` herunterladen
2. Im Browser öffnen (Chrome / Edge / Firefox / Safari — funktioniert offline)
3. Für den Bildbetrachter muss der Ordner `img/` neben der HTML-Datei liegen (`img/lib/<Buch>/<Seite>.webp`)
4. Aussprache: Die Web-Version nutzt die deutsche Browser-Stimme (System-TTS); die Android-App bringt Offline-Audio mit

### Build

```powershell
python _cards/build_data.py     # Daten → _cards/src/data.js
python _cards/build.py          # → deutsch-wortkarten.html
node _cards/test/engine.test.cjs
```

### Hinweise

- Dieses Repository ist **öffentlich**: Die Seiten-Scans in `img/` stammen aus veröffentlichten Büchern und sind weiterhin urheberrechtlich geschützt (Autoren und Verlage) — nur für den persönlichen Gebrauch, keine kommerzielle Nutzung und keine Weitergabe.
- Es gibt außerdem eine native Android-Version (Java, keine WebView): Repository `wortkarten-android`.
