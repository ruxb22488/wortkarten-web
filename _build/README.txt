Deutsch A1–B2 · Android 打包工程（v2）
=========================================

产物：../Deutsch-A1-B2.apk
包名：com.dsh.deutscha1b2
版本：versionCode 7 / versionName 3.3
最低系统：Android 6.0（API 23）
目标 SDK：34（Android 14）
体积：约 638 KB

v3.3 Worttag 词书版
-----------
- 学习 Worttag 词书结构，导入 5904 条（去重后）
- 词库 6316 词：412 人工精讲 + 5904 Worttag（含例句/搭配）
- 新增三档复习（未知/模糊/已知 + 1/2/4/7/15/30/60/120/240 天）
- 词条弹窗显示搭配/语法提示
- 应用与 APK 仍不含 PDF、不含 OCR 原文

v3.2 5000 词版
-----------
- 词库从 412 扩充到 5000（412 人工精讲 + 4588 德中词典扩展）
- 扩展词按 A1/A2/B1/B2 分级，支持等级/主题/关键词筛选
- 词库列表分页（每页 120），避免一次渲染 5000 张卡
- 扩展词无例句时词卡自动隐藏例句区
- 应用与 APK 仍不含 PDF、不含 OCR 原文

v3.1 教材精讲版
-----------
- OCR 乱码原文已移除，不再内置教材全文
- 从 13 本教材提炼 124 个高频词并入核心词库（288 -> 412）
- 从语法教材提炼 12 个专题并入语法手册（31 -> 43）
- 新增词条均带变位/复数、中文释义、双语例句
- 应用与 APK 中不含 PDF、不含 OCR 原文

v3.0 教材文字版
-----------
- 13 本 PDF 共 3582 页全部 OCR 为文字，按书/页嵌入应用
- 新增「教材文库」逐页阅读与全文检索
- 词库新增 4000 条教材词条（OCR 自动提取，含页码）
- 语法新增教材语法专题
- 应用与 APK 中不再包含任何 PDF（已核验）

v2.1 修复
--------
- 词卡、例句、课程句型、词卡弹窗、阅读全文都加了独立发音按钮
- 安卓端重写 TTS 初始化：德语缺失/引擎失败可上报状态（ok/missing/error）
- 顶栏「语音」入口：状态检测、试听、一键打开系统 TTS 设置
- 播放失败时弹出提示，引导安装德语语音包

v2 内容
-------
- 50 个课程单元（A1 12 / A2 12 / B1 10 / B2 16），按主题与难度编排
- 288 个分级词汇，含冠词配色、图像符号、双语例句、课程出处
- 60 句构题：词块组句，B1 起混入干扰词
- 105 道语法题：填空 / 选择 / 判断，含规则提示
- 9 篇分级阅读（含德福 Ja / Nein / Nichts 题型）
- 多邻国式机制：5 颗心、连对加成、XP、连续天数、每日目标、关卡解锁、错词复习
- 语法手册 31 个专题；德福四大模块、句型库、写作示例与迷你模考

内容来源
--------
课程单元结构、重点句型与部分词汇参考 E:\德语 下的课程讲义与视频目录
（新东方欧标 A1/A2/B1 讲义、《交际德语教程》学生用书），再由人工整理为
应用内的分级数据；B2 单元按学术主题与德福场景编排。

签名
----
密钥文件：release.keystore
别名：deutsch
密码：deutsch2026
说明：以后更新并覆盖安装必须使用同一密钥，请妥善保管该文件与密码。

工程结构
--------
apk/AndroidManifest.xml        清单（无任何权限，纯离线）
apk/java/.../MainActivity.java  WebView 容器 + 德语 TTS 桥 + 返回键处理
apk/res/                       图标、主题、颜色、应用名
apk/assets/index.html          构建时从 ../../deutsch-a1-b2.html 复制

重新构建
--------
1) 准备 SDK 组件（解压到本目录 sdk/ 下）：
   https://dl.google.com/android/repository/build-tools_r34-windows.zip
     解压出的 android-14/ 重命名为 sdk/build-tools/34.0.0
   https://dl.google.com/android/repository/platform-34-ext12_r01.zip
     解压出的 android-34-ext12/ 重命名为 sdk/platforms/android-34

2) 安装 JDK 21（或修改 build.ps1 里的 JAVA_HOME）：
   默认路径 C:\Program Files\Java\jdk-21.0.10

3) 执行：
   powershell -ExecutionPolicy Bypass -File build.ps1

构建流程：aapt2 compile → aapt2 link → javac → d8 → 打包 dex →
zipalign → apksigner（v1+v2+v3 签名）。全程无需 Gradle / Android Studio。

页面源文件
----------
../deutsch-a1-b2.html 是单文件应用；_v2/ 下是它的分块源码与浏览器端测试脚本：
  build_html.py  把 head/css/body/数据/逻辑拼成单文件
  part6–9        单元、词库、句构与语法题数据
  part10–12      路径/课程/词库、练习引擎、其余页面
  test.js/test2.js  用无头 Edge 跑端到端断言

技术要点
--------
- 页面完全离线：assets 内置，无网络权限。
- 德语发音：JS 调用 AndroidTTS 桥，使用系统 TextToSpeech（de-DE）；
  设备未安装德语语音包时静默降级，不影响其他功能。
- 学习进度：WebView DOM Storage（localStorage）持久化。
- 返回键：优先 WebView 历史后退，退到底再退出应用。
- JS 的 confirm()/alert() 由自建 AlertDialog 接管，保证「重置进度」可用。
