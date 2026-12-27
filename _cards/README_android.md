# Wortkarten 词卡 · 原生安卓版

[中文](#中文) · [English](#english) · [Deutsch](#deutsch)

---

## 中文

**Wortkarten 词卡** 是一个德语学习离线 App。这个仓库是 **原生安卓版**：用 Java + 原生控件（View / LinearLayout / ScrollView / ImageView …）写的，**没有 WebView**，也没有任何第三方库。

### 下载安装

- 到 [Releases](../../releases) 下载 `Wortkarten-1.6.0.apk`
- 包名 `com.dsh.wortkarten`，minSdk 23（Android 6.0+），targetSdk 34
- 和旧版（WebView 套壳）同一个签名，可以直接覆盖安装

### 功能

| 页签 | 内容 |
|---|---|
| 今日 | 每天 20 词（到期复习最多 8 个 + 新词补齐），进度条 + 今日词表 |
| 词卡 | 挂在绳上的拍立得（挂绳 + 木夹，卡片略微歪斜）；点一下翻面；🔊 听读音 / 听例句（内置离线 opus，缺失时退回系统德语 TTS）；背面有词性 / 类型 / 主题 / 出自单元、例句 + 中文、详解，以及**动词变位**：现在时六个人称 + 过去式 + 第二分词 + 一句变化规则；✓ 会 / ✗ 忘了 |
| 学习 | 9 个入口：**测验**（4 选 1，10 题）、**拼写测试**（看中文写德语，今天 20 词，提示 / 听音 / 看答案 / 错词重测）、**情景交际**（16 个场景：对话 + 句型 + 小测验）、**语法练习**（105 题填空 + 选择，带讲解）、**语法手册**（43 条）、**待复习**、**课程**（50 个单元 + 426 条视频要点 + 逐句转写）、**词库**（6573 词：搜索 / 按等级 A1–B2 / 按 25 个主题，点词听读音）、**同步**（同一 WiFi 下 8787 端口互传进度） |
| 资料库 | 42 本：文字书进阅读器（字号 A− / A＋、进度记忆）；有图的进看图（点左右翻页、双击 / 双指缩放、拖动、亮度 +25%） |
| 我的 | 已掌握 / 待复习 / 今日已学统计，自动朗读开关、语速滑条、重置进度 |

### 特点

- **只申请一个权限**：`INTERNET`，只给「学习 → 同步」的局域网互传用（8787 端口）；不联网也完全能用
- **完全离线**：6573 个词条、42 本书、2748 张页面图、11617 条离线语音全部在 APK 里
- 词库在后台线程加载，首屏不卡

### 工程结构

```
app/src/main/AndroidManifest.xml
app/src/main/java/com/dsh/wortkarten/
    MainActivity.java      五个页签：今日 / 词卡 / 学习 / 资料库 / 我的
    StudyActivity.java     学习页：拼写 / 情景交际 / 语法练习 / 语法手册 / 待复习 / 课程 / 词库 / 同步
    Sync.java              局域网同步：8787 端口小服务 + 拉取/推送客户端
    Data.java              读 assets/wk.json，SharedPreferences 存进度
    Speaker.java           离线 opus 播放（MediaPlayer）+ 系统 TTS 兜底
    ReaderActivity.java    文字阅读器（字号、进度）
    ImageActivity.java     看图（缩放、拖动、翻页、亮度）
app/src/main/assets/wk.json  词库 + 书库（6573 词 / 42 本）
app/src/main/assets/sg.json  视频逐句转写（426 条，打开视频时懒加载）
tools/build_native_data.py   由 data/*.json 生成 wk.json + sg.json
tools/build_apk.ps1          aapt2 → javac → d8 → zipalign → apksigner
tools/strip_enclosing.py     构建辅助（去掉 MethodParameters，见下）
```

### 构建

需要 Android SDK build-tools 34、platforms/android-34 和 JDK 21。

```powershell
python tools/build_native_data.py     # 生成 app/src/main/assets/wk.json
powershell -File tools/build_apk.ps1  # → Wortkarten-1.6.0.apk
```

- 还需要 `app/src/main/assets/img/`（2748 张 webp）和 `app/src/main/assets/audio/`（11617 条 opus）——体积大，没放进仓库，APK 里已包含。
- `tools/build_apk.ps1` 里的路径是按作者机器写的，换机器要改。
- 小提示：本机 build-tools 34 的 d8（R8 8.2.2-dev）遇到「非静态内部类 / 实例里的匿名类」会 NPE（合成参数在 MethodParameters 里名字为空），`strip_enclosing.py` 会删掉这个纯元数据属性再交给 d8。

### 说明

- 旧版（WebView 套壳）的学习进度存在 WebView 的 localStorage 里，原生版读不到，升级后学习进度从新开始。
- 词库与书页图来自公开出版物的整理，仅供个人学习使用。
- 网页版（单文件 HTML）在另一个仓库：`wortkarten-web`。

---

## English

**Wortkarten** is an offline German-learning app. This repository is the **native Android edition**: written in Java with native views (View / LinearLayout / ScrollView / ImageView …), **no WebView**, no third-party libraries.

### Download & install

- Get `Wortkarten-1.6.0.apk` from [Releases](../../releases)
- Package `com.dsh.wortkarten`, minSdk 23 (Android 6.0+), targetSdk 34
- Signed with the same key as the previous (WebView-shell) version, so it installs as an in-place upgrade

### Features

| Tab | What it does |
|---|---|
| Today | 20 words per day (up to 8 due reviews + new words), progress bar and today's word list |
| Cards | Polaroids hanging on a string (string + wooden clip, slightly tilted); tap to flip; 🔊 word / example pronunciation (offline opus, falls back to system German TTS); back shows part of speech / type / topic / source unit, example + Chinese, notes, and **verb conjugation**: present tense for all six persons + past + past participle + a one-line rule hint; ✓ known / ✗ forgot |
| Study | 9 entries: **Quiz** (4-choice, 10 questions), **Spelling test** (Chinese → German, today's 20 words, hint / audio / reveal / retry wrong words), **Scenes** (16 everyday situations: dialogue + phrases + mini quiz), **Grammar practice** (105 fill-in + choice questions with explanations), **Grammar handbook** (43 entries), **To review**, **Course** (50 units + 426 video key points + sentence-by-sentence transcripts), **Vocabulary** (6,573 words: search / by level A1–B2 / by 25 topics, tap to listen), **Sync** (share progress over the same Wi-Fi, port 8787) |
| Library | 42 books: text books open in the reader (font A− / A＋, progress remembered); illustrated books open the image viewer (tap to turn pages, double-tap / pinch zoom, pan, brightness +25%) |
| Me | Mastered / to-review / learned-today stats, auto-read switch, speech-rate slider, reset progress |

### Highlights

- **One permission only** — `INTERNET`, used solely by the LAN sync under Study → Sync (port 8787); the app works fully offline without it
- **Fully offline**: 6,573 entries, 42 books, 2,748 page images and 11,617 audio clips are all inside the APK
- Vocabulary is loaded on a background thread, so the first screen stays responsive

### Project layout

```
app/src/main/AndroidManifest.xml
app/src/main/java/com/dsh/wortkarten/
    MainActivity.java      five tabs: Today / Cards / Study / Library / Me
    StudyActivity.java     study pages: spelling / scenes / grammar / handbook / review / course / vocabulary / sync
    Sync.java              LAN sync: tiny server on port 8787 + pull/push client
    Data.java              loads assets/wk.json, keeps progress in SharedPreferences
    Speaker.java           offline opus playback (MediaPlayer) + system TTS fallback
    ReaderActivity.java    text reader (font size, progress)
    ImageActivity.java     image viewer (zoom, pan, page turn, brightness)
app/src/main/assets/wk.json  vocabulary + library (6,573 words / 42 books)
app/src/main/assets/sg.json  video transcripts (426 clips, loaded lazily)
tools/build_native_data.py   builds wk.json + sg.json from data/*.json
tools/build_apk.ps1          aapt2 → javac → d8 → zipalign → apksigner
tools/strip_enclosing.py     build helper (strips MethodParameters, see below)
```

### Build

Requires Android SDK build-tools 34, platforms/android-34 and JDK 21.

```powershell
python tools/build_native_data.py     # → app/src/main/assets/wk.json
powershell -File tools/build_apk.ps1  # → Wortkarten-1.6.0.apk
```

- You also need `app/src/main/assets/img/` (2,748 webp) and `app/src/main/assets/audio/` (11,617 opus) — too large for the repo, already bundled in the APK.
- Paths inside `tools/build_apk.ps1` are written for the author's machine; adjust them elsewhere.
- Note: the d8 (R8 8.2.2-dev) in build-tools 34 crashes with an NPE on non-static inner classes / anonymous classes in instance context (synthetic parameters have an empty name in MethodParameters). `strip_enclosing.py` removes that pure-metadata attribute before d8 runs.

### Notes

- Learning progress from the previous (WebView) version lives in WebView's localStorage and cannot be read by the native app, so progress starts fresh after upgrading.
- Vocabulary and page images are compiled from publicly available publications, for personal study only.
- The web edition (single-file HTML) lives in a separate repository: `wortkarten-web`.

---

## Deutsch

**Wortkarten** ist eine Offline-App zum Deutschlernen. Dieses Repository enthält die **native Android-Version**: in Java mit nativen Views (View / LinearLayout / ScrollView / ImageView …) geschrieben, **ohne WebView**, ohne Fremdbibliotheken.

### Download & Installation

- `Wortkarten-1.6.0.apk` unter [Releases](../../releases) herunterladen
- Paket `com.dsh.wortkarten`, minSdk 23 (Android 6.0+), targetSdk 34
- Mit demselben Schlüssel signiert wie die vorherige (WebView-)Version — installiert sich als Update

### Funktionen

| Tab | Inhalt |
|---|---|
| Heute | 20 Wörter pro Tag (bis zu 8 fällige Wiederholungen + neue Wörter), Fortschrittsbalken und Wortliste des Tages |
| Karten | An einer Schnur hängende Polaroids (Schnur + Holzklipp, leicht schief); antippen zum Umdrehen; 🔊 Wort / Beispiel (Offline-Opus, sonst System-TTS); Rückseite mit Wortart / Typ / Thema / Quellenlektion, Beispiel + Chinesisch, Erklärungen und **Konjugation**: Präsens für alle sechs Personen + Präteritum + Partizip II + eine Regelzeile; ✓ gewusst / ✗ vergessen |
| Lernen | 9 Einträge: **Test** (4 Optionen, 10 Fragen), **Diktat** (Chinesisch → Deutsch, 20 Wörter des Tages, Hinweis / Aussprache / Lösung / falsche Wörter wiederholen), **Szenen** (16 Alltagssituationen: Dialog + Sätze + Mini-Quiz), **Grammatik** (105 Lücken- und Auswahlfragen mit Erklärung), **Grammatikhandbuch** (43 Einträge), **Zu wiederholen**, **Kurs** (50 Lektionen + 426 Videokernpunkte + Satz-für-Satz-Transkript), **Wortschatz** (6.573 Wörter: Suche / nach Niveau A1–B2 / nach 25 Themen, antippen zum Hören), **Sync** (Fortschritt im selben WLAN austauschen, Port 8787) |
| Bibliothek | 42 Bücher: Textbücher im Leser (Schrift A− / A＋, Fortschritt wird gemerkt); Bildbände im Bildbetrachter (Tippen zum Blättern, Doppeltippen / Pinch-Zoom, Verschieben, Helligkeit +25 %) |
| Ich | Statistik „gewusst / zu wiederholen / heute gelernt“, Auto-Vorlesen, Sprechtempo, Fortschritt zurücksetzen |

### Highlights

- **Nur eine Berechtigung** — `INTERNET`, ausschließlich für die LAN-Synchronisierung unter Lernen → Sync (Port 8787); offline funktioniert alles ohne sie
- **Komplett offline**: 6.573 Einträge, 42 Bücher, 2.748 Seitenbilder und 11.617 Audioclips stecken in der APK
- Der Wortschatz wird in einem Hintergrund-Thread geladen, der erste Bildschirm bleibt flüssig

### Projektstruktur

```
app/src/main/AndroidManifest.xml
app/src/main/java/com/dsh/wortkarten/
    MainActivity.java      fünf Tabs: Heute / Karten / Lernen / Bibliothek / Ich
    StudyActivity.java     Lernseiten: Diktat / Szenen / Grammatik / Handbuch / Wiederholen / Kurs / Wortschatz / Sync
    Sync.java              LAN-Sync: kleiner Server auf Port 8787 + Pull-/Push-Client
    Data.java              lädt assets/wk.json, Fortschritt in SharedPreferences
    Speaker.java           Offline-Opus-Wiedergabe (MediaPlayer) + System-TTS
    ReaderActivity.java    Textleser (Schriftgröße, Fortschritt)
    ImageActivity.java     Bildbetrachter (Zoom, Verschieben, Blättern, Helligkeit)
app/src/main/assets/wk.json  Wortschatz + Bibliothek (6.573 Wörter / 42 Bücher)
app/src/main/assets/sg.json  Video-Transkripte (426 Clips, werden bei Bedarf geladen)
tools/build_native_data.py   erzeugt wk.json + sg.json aus data/*.json
tools/build_apk.ps1          aapt2 → javac → d8 → zipalign → apksigner
tools/strip_enclosing.py     Build-Helfer (entfernt MethodParameters, siehe unten)
```

### Build

Benötigt Android SDK build-tools 34, platforms/android-34 und JDK 21.

```powershell
python tools/build_native_data.py     # → app/src/main/assets/wk.json
powershell -File tools/build_apk.ps1  # → Wortkarten-1.6.0.apk
```

- Außerdem werden `app/src/main/assets/img/` (2.748 WebP) und `app/src/main/assets/audio/` (11.617 Opus) gebraucht — zu groß fürs Repository, in der APK bereits enthalten.
- Die Pfade in `tools/build_apk.ps1` sind auf den Rechner des Autors zugeschnitten; anderswo anpassen.
- Hinweis: Das d8 (R8 8.2.2-dev) in build-tools 34 stürzt bei nicht-statischen inneren Klassen / anonymen Klassen im Instanzkontext mit einer NPE ab (synthetische Parameter haben in MethodParameters einen leeren Namen). `strip_enclosing.py` entfernt dieses reine Metadaten-Attribut vor d8.

### Hinweise

- Der Lernfortschritt der vorherigen (WebView-)Version liegt im localStorage der WebView und ist für die native App nicht lesbar — der Fortschritt beginnt nach dem Update von vorn.
- Wortschatz und Seitenbilder stammen aus öffentlich zugänglichen Publikationen und sind nur für den persönlichen Gebrauch bestimmt.
- Die Web-Version (einzelne HTML-Datei) liegt in einem eigenen Repository: `wortkarten-web`.
