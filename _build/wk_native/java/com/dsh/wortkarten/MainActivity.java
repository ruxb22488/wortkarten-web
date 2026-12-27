package com.dsh.wortkarten;

import android.app.Activity;
import org.json.JSONArray;
import android.animation.ValueAnimator;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.LayerDrawable;
import android.os.Bundle;
import android.text.TextUtils;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.AccelerateInterpolator;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.OvershootInterpolator;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.CompoundButton;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.TextView;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

/**
 * Wortkarten 原生安卓版主界面（Java 原生控件，不用 WebView）。
 * 五个页签：今日 / 词卡 / 测验 / 资料库 / 我的
 */
public class MainActivity extends Activity {
    static final int C_PAPER = 0xFFF1E6D0;
    static final int C_CARD = 0xFFFFFDF7;
    static final int C_INK = 0xFF2F2A20;
    static final int C_MUTED = 0xFF7A6F5C;
    static final int C_ACCENT = 0xFFB08D4F;
    static final int C_GREEN = 0xFF2C4A3B;
    static final int C_RED = 0xFF9B3B3B;
    static final int C_WHITE = 0xFFFFFFFF;

    private FrameLayout content;
    private LinearLayout nav;
    private TextView[] navLabels = new TextView[8];
    private Speaker speaker;
    private int tab = 0;
    private boolean studyQuiz = false;

    // 词卡状态
    private int cardPos = 0;
    private boolean showingBack = false;
    private View cardView = null;
    private boolean navHidden = false;
    private int[] cardOrder = null;
    private View hair = null;
    private boolean todayListOpen = false;
    private ScrollView cardFace = null;

    // 测验状态
    private int[] quizIds = null;
    private int quizPos = 0;
    private int quizScore = 0;
    private int quizChosen = -1;
    private String[] quizOpts = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        speaker = new Speaker(this);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackground(paperBg());

        content = new FrameLayout(this);
        root.addView(content, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        nav = new LinearLayout(this);
        nav.setOrientation(LinearLayout.HORIZONTAL);
        nav.setBackgroundColor(0xFFF7EFDD);
        // 底部导航和网页版一致：今日 / 课程 / 词库 / 复习 / 语法 / 拼写 / 情景 / 统计
        String[] names = {"今日", "课程", "词库", "复习", "语法", "拼写", "情景", "统计"};
        final String[] modes = {"", "course", "vocab", "review", "grammar", "spell", "scenes", ""};
        for (int i = 0; i < names.length; i++) {
            final int idx = i;
            TextView t = new TextView(this);
            t.setText(names[i]);
            t.setTextSize(11);
            t.setGravity(Gravity.CENTER);
            t.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1f));
            t.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    if (idx == 0) { setTab(0); return; }
                    if (idx == 7) { setTab(4); return; }
                    navMark(idx);
                    openStudy(modes[idx]);
                }
            });
            nav.addView(t);
            navLabels[i] = t;
        }
        hair = new View(this);
        hair.setBackgroundColor(0x1A6B5330);
        root.addView(hair, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(1)));
        root.addView(nav, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(52)));

        setContentView(root);
        // 9.5MB 的 wk.json 放后台读，读完再画首页（避免首屏卡顿）
        content.removeAllViews();
        TextView loading = tv("正在加载词库…", 16, C_MUTED, false);
        loading.setGravity(Gravity.CENTER);
        content.addView(loading);
        new Thread(new Runnable() {
            @Override
            public void run() {
                Data.load(MainActivity.this);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        if (!isFinishing()) setTab(0);
                    }
                });
            }
        }).start();
    }

    @Override
    protected void onDestroy() {
        if (speaker != null) speaker.release();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (tab != 0) {
            setTab(0);
            return;
        }
        super.onBackPressed();
    }

    // ---------------- 小工具 ----------------
    int dp(float v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }

    TextView tv(String s, float sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setLineSpacing(dp(2), 1f);
        return t;
    }

    LinearLayout col() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }

    LinearLayout row() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.HORIZONTAL);
        l.setGravity(Gravity.CENTER_VERTICAL);
        return l;
    }

    LinearLayout.LayoutParams lp(int w, int h, int topMargin) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(w, h);
        p.topMargin = topMargin;
        return p;
    }

    GradientDrawable rounded(int fill, float radiusDp, int stroke) {
        GradientDrawable g = new GradientDrawable();
        g.setCornerRadius(dp(radiusDp));
        g.setColor(fill);
        if (stroke != 0) g.setStroke(dp(1), stroke);
        return g;
    }

    Button button(String text, int bg, int fg) {
        Button b = new Button(this);
        b.setText(text);
        b.setTextSize(15);
        b.setTextColor(fg);
        b.setAllCaps(false);
        b.setBackground(rounded(bg, 12, 0));
        // 不裁字：允许换行，不设最小宽度/高度，内边距收紧一点
        b.setSingleLine(false);
        b.setMaxLines(3);
        b.setEllipsize(null);
        b.setMinHeight(0);
        b.setMinimumHeight(0);
        b.setMinWidth(0);
        b.setMinimumWidth(0);
        b.setPadding(dp(8), dp(4), dp(8), dp(4));
        return b;
    }

    void openTest(String mode) {
        android.content.Intent it = new android.content.Intent(this, TestActivity.class);
        it.putExtra("mode", mode);
        startActivity(it);
    }

    void toast(String s) {
        android.widget.Toast.makeText(this, s, android.widget.Toast.LENGTH_SHORT).show();
    }

    // ---------------- 页签 ----------------
    void navMark(int idx) {
        for (int i = 0; i < navLabels.length; i++) {
            navLabels[i].setTextColor(i == idx ? C_GREEN : C_MUTED);
            navLabels[i].setTypeface(i == idx ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (navLabels != null) navMark(tab == 0 ? 0 : (tab == 4 ? 7 : -1));
    }

    void setTab(int t) {
        tab = t;
        nav.setVisibility(t == 1 ? View.GONE : View.VISIBLE);
        if (hair != null) hair.setVisibility(t == 1 ? View.GONE : View.VISIBLE);
        showNavInstant();
        navMark(t == 0 ? 0 : (t == 4 ? 7 : -1));
        content.removeAllViews();
        if (Data.count() == 0) {
            TextView loading = tv("正在加载词库…", 16, C_MUTED, false);
            loading.setGravity(Gravity.CENTER);
            content.addView(loading);
            return;
        }
        View v;
        if (t == 0) v = buildToday();
        else if (t == 1) v = buildCards();
        else if (t == 2) v = studyQuiz ? buildQuiz() : buildStudy();
        else if (t == 3) v = buildLibrary();
        else v = buildMe();
        content.addView(v);
        if (t != 1) {
            v.setAlpha(0f);
            v.setTranslationY(dp(8));
            v.animate().alpha(1f).translationY(0f).setDuration(190).start();
        }
    }

    // ---------------- 学习中心 ----------------
    void openStudy(String mode) {
        Intent it = new Intent(this, StudyActivity.class);
        it.putExtra("mode", mode);
        startActivity(it);
    }

    void studyCard(LinearLayout ll, String emoji, String title, String desc, final String mode, final boolean quiz) {
        final boolean isTest = "listen".equals(mode) || "reading".equals(mode);
        LinearLayout card = row();
        card.setPadding(dp(14), dp(14), dp(14), dp(14));
        card.setBackground(rounded(C_CARD, 16, 0xFFE2D6BD));
        card.addView(tv(emoji, 26, C_INK, false));
        LinearLayout mid = col();
        mid.setPadding(dp(12), 0, 0, 0);
        mid.addView(tv(title, 18, C_INK, true));
        mid.addView(tv(desc, 12, C_MUTED, false));
        mid.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        card.addView(mid);
        card.addView(tv("›", 24, C_MUTED, false));
        card.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (quiz) {
                    openTest("word");
                } else if (isTest) {
                    openTest(mode);
                } else {
                    openStudy(mode);
                }
            }
        });
        ll.addView(card, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(10)));
    }

    View buildStudy() {
        ScrollView sv = new ScrollView(this);
        LinearLayout ll = col();
        ll.setPadding(dp(18), dp(18), dp(18), dp(28));
        ll.addView(tv("学习", 26, C_INK, true));
        ll.addView(tv("测验 · 拼写 · 情景交际 · 语法 · 课程 · 词库", 13, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(2)));

        studyCard(ll, "✎", "测验", "看德语选中文，10 题计分", "", true);
        studyCard(ll, "🎧", "听力测试", "三层：听单词 → 听例句 → 听音选拼写", "listen", false);
        studyCard(ll, "📖", "阅读理解", "三层：读对话，回答理解题", "reading", false);
        studyCard(ll, "🔤", "拼写测试", "看中文写德语，今天 20 词", "spell", false);
        studyCard(ll, "💬", "情景交际", "16 个生活场景：对话 / 句型 / 小测验", "scenes", false);
        studyCard(ll, "📐", "语法练习", "105 题填空 + 选择，带讲解", "grammar", false);
        studyCard(ll, "📖", "语法手册", "43 条语法点，带表格", "handbook", false);
        studyCard(ll, "🔁", "待复习", "忘了的词都在这里", "review", false);
        studyCard(ll, "🎬", "课程", "50 个单元 + 视频要点", "course", false);
        studyCard(ll, "📚", "词库", Data.count() + " 词，搜索 + 听读音", "vocab", false);
        studyCard(ll, "🔄", "同步", "同一个 WiFi，两台设备互传进度（8787）", "sync", false);

        ll.addView(tv("更多功能正在陆续搬进原生版。", 12, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(16)));
        sv.addView(ll);
        autoHideNav(sv);
        return sv;
    }

    // ---------------- 今日 ----------------
    String greeting() {
        int h = java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY);
        if (h < 5) return "夜深了";
        if (h < 11) return "早上好";
        if (h < 14) return "中午好";
        if (h < 18) return "下午好";
        return "晚上好";
    }

    View buildToday() {
        ScrollView sv = new ScrollView(this);
        LinearLayout ll = col();
        ll.setPadding(dp(18), dp(14), dp(18), dp(28));

        final int[] ids = Data.dailyIds(this);
        int done = Data.doneCount(this);
        int total = ids.length;
        int mastered = Data.masteredCount(this);
        int review = Data.reviewCount(this);

        // 和网页版首页同一套结构：问候 → 标题 → 说明 → 主按钮（单词测试）
        ll.addView(tv(greeting() + " · " + Data.today(), 12, C_MUTED, false));
        ll.addView(tv("今天学一点德语", 26, C_INK, true));
        ll.addView(tv("每天固定 20 个词：先选词义，再看语境，最后裸回忆。点满三颗光点就算“熟记”，之后按间隔复习。", 13, C_MUTED, false),
                lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(6)));

        Button b1 = button("▶ 开始今天的单词测试", C_GREEN, C_WHITE);
        b1.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openTest("word");
            }
        });
        ll.addView(b1, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(50), dp(14)));

        LinearLayout r2 = row();
        Button bRev = button("复习 " + review + " 词", 0xFF8A6A2F, C_WHITE);
        bRev.setLayoutParams(new LinearLayout.LayoutParams(0, dp(46), 1f));
        if (review <= 0) bRev.setAlpha(0.45f);
        bRev.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (Data.reviewCount(MainActivity.this) > 0) openStudy("review");
            }
        });
        Button bTile = button("📸 拍立得词卡", 0xFF8A6A2F, C_WHITE);
        bTile.setLayoutParams(new LinearLayout.LayoutParams(0, dp(46), 1f));
        bTile.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                cardPos = 0;
                showingBack = false;
                setTab(1);
            }
        });
        r2.addView(bRev);
        View gap = new View(this);
        r2.addView(gap, new LinearLayout.LayoutParams(dp(8), 1));
        r2.addView(bTile);
        ll.addView(r2, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));

        // ---- 卡片：今日 20 词 ----
        LinearLayout c1 = col();
        c1.setPadding(dp(14), dp(14), dp(14), dp(14));
        c1.setBackground(rounded(C_CARD, 16, 0xFFE2D6BD));
        c1.addView(tv("Tagesplan · 今日 20 词", 11, C_MUTED, false));
        c1.addView(tv(done + " / " + total + " 词", 24, C_INK, true), lp(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(2)));
        ProgressBar pb = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        pb.setMax(Math.max(1, total));
        pb.setProgress(Math.min(done, total));
        c1.addView(pb, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(8), dp(10)));
        c1.addView(tv("今日列表 " + total + " 词 · 还剩 " + Math.max(0, total - done) + " 词 · 熟记 " + mastered + " 词", 11, C_MUTED, false));
        LinearLayout r3 = row();
        Button bSpell = button("✍️ 拼写今日词", C_CARD, C_INK);
        bSpell.setBackground(rounded(0xFFF3EBD8, 10, 0xFFE2D6BD));
        bSpell.setLayoutParams(new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, dp(36), 0f));
        bSpell.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) { openStudy("spell"); }
        });
        r3.addView(bSpell);
        c1.addView(r3, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(10)));
        ll.addView(c1, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(14)));

        // ---- 卡片：总进度 ----
        LinearLayout c2 = col();
        c2.setPadding(dp(14), dp(14), dp(14), dp(14));
        c2.setBackground(rounded(C_CARD, 16, 0xFFE2D6BD));
        c2.addView(tv("Fortschritt · 总进度", 11, C_MUTED, false));
        LinearLayout st = row();
        st.setPadding(0, dp(10), 0, 0);
        st.addView(statCol(String.valueOf(mastered), "熟记词"));
        st.addView(statCol(String.valueOf(review), "待复习"));
        st.addView(statCol(String.valueOf(Data.count()), "词库"));
        c2.addView(st);
        ll.addView(c2, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(12)));

        // ---- 卡片：学习工具（和网页版首页 Werkzeuge 一块对应）----
        LinearLayout c3 = col();
        c3.setPadding(dp(14), dp(14), dp(14), dp(14));
        c3.setBackground(rounded(C_CARD, 16, 0xFFE2D6BD));
        c3.addView(tv("Werkzeuge · 学习工具", 11, C_MUTED, false));
        final String[][] tools = {
                {"✍️ 拼写测试", "spell"}, {"💬 情景交际", "scenes"},
                {"📐 语法练习", "grammar"}, {"📖 语法手册", "handbook"},
                {"🔁 待复习", "review"}, {"🎬 课程", "course"},
                {"📚 词库", "vocab"}, {"🔄 同步", "sync"}
        };
        for (int k = 0; k < tools.length; k += 2) {
            LinearLayout tr = row();
            for (int j = 0; j < 2; j++) {
                final int m = k + j;
                Button tb = button(tools[m][0], 0xFFF3EBD8, C_INK);
                tb.setBackground(rounded(0xFFF3EBD8, 10, 0xFFE2D6BD));
                tb.setTextSize(12);
                tb.setLayoutParams(new LinearLayout.LayoutParams(0, dp(40), 1f));
                if (j == 0) ((LinearLayout.LayoutParams) tb.getLayoutParams()).rightMargin = dp(8);
                tb.setOnClickListener(new View.OnClickListener() {
                    @Override
                    public void onClick(View v) { openStudy(tools[m][1]); }
                });
                tr.addView(tb);
            }
            c3.addView(tr, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));
        }
        Button libBtn = button("📚 资料库 · " + Data.books.length() + " 本书", 0xFFF3EBD8, C_INK);
        libBtn.setBackground(rounded(0xFFF3EBD8, 10, 0xFFE2D6BD));
        libBtn.setTextSize(12);
        libBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) { setTab(3); }
        });
        c3.addView(libBtn, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(40), dp(8)));
        ll.addView(c3, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(12)));

        // ---- 今日 20 词（默认折叠）----
        LinearLayout head = row();
        head.setPadding(0, dp(14), 0, dp(4));
        TextView ht = tv("今日 " + total + " 词", 16, C_INK, true);
        ht.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        head.addView(ht);
        final TextView toggle = tv(todayListOpen ? "收起 ▴" : "展开 ▾", 12, C_MUTED, false);
        head.addView(toggle);
        final LinearLayout listBox = col();
        listBox.setVisibility(todayListOpen ? View.VISIBLE : View.GONE);
        head.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                todayListOpen = !todayListOpen;
                listBox.setVisibility(todayListOpen ? View.VISIBLE : View.GONE);
                toggle.setText(todayListOpen ? "收起 ▴" : "展开 ▾");
            }
        });
        ll.addView(head);

        listBox.addView(tv("点一个词看它的拍立得词卡", 12, C_MUTED, false));
        for (final int i : ids) {
            LinearLayout r = row();
            r.setPadding(0, dp(7), 0, dp(7));
            TextView a = tv(Data.term(i), 16, C_INK, true);
            a.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
            r.addView(a);
            TextView z = tv(Data.zh(i), 13, C_MUTED, false);
            z.setMaxWidth(dp(150));
            z.setEllipsize(TextUtils.TruncateAt.END);
            z.setSingleLine(true);
            r.addView(z);
            if (Data.isDone(this, i)) r.addView(tv("  ✓", 14, C_GREEN, true));
            r.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    for (int k = 0; k < Data.dailyIds(MainActivity.this).length; k++) {
                        if (Data.dailyIds(MainActivity.this)[k] == i) {
                            cardPos = k;
                            showingBack = false;
                            setTab(1);
                            return;
                        }
                    }
                }
            });
            listBox.addView(r);
        }
        ll.addView(listBox);

        sv.addView(ll);
        autoHideNav(sv);
        return sv;
    }

    /** 总进度里的「大数字 + 小标签」 */
    LinearLayout statCol(String num, String label) {
        LinearLayout c = col();
        c.setPadding(0, 0, dp(22), 0);
        c.addView(tv(num, 26, C_INK, true));
        c.addView(tv(label, 11, C_MUTED, false));
        return c;
    }

    // ---------------- 词卡 ----------------
    int articleColor(String art) {
        if ("der".equals(art)) return 0xFF3B6EA5;
        if ("die".equals(art)) return 0xFFB5485A;
        if ("das".equals(art)) return 0xFF3F8A5F;
        return C_INK;
    }

    TextView chip(String s) {
        TextView t = tv(s, 10, 0xFF5C4A2A, false);
        t.setBackground(rounded(0x1F78613A, 12, 0));
        t.setPadding(dp(7), dp(4), dp(7), dp(4));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        p.rightMargin = dp(5);
        t.setLayoutParams(p);
        return t;
    }

    // ---------------- 外屏 / 小屏适配 ----------------
    boolean compact() {
        DisplayMetrics dm = getResources().getDisplayMetrics();
        return dm.heightPixels / dm.density < 560;
    }

    // ---------------- 纸纹背景（渐变 + 噪点平铺） ----------------
    Drawable paperBg() {
        GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{0xFFF9F2E3, 0xFFF1E6D0, 0xFFE9DCC3});
        int w = dp(72), h = dp(72);
        Bitmap bm = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bm);
        Random r = new Random(20261225L);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        for (int i = 0; i < 420; i++) {
            p.setColor(r.nextBoolean() ? 0x0E7A5A2E : 0x18FFFFFF);
            c.drawCircle(r.nextInt(w), r.nextInt(h), 0.5f + r.nextFloat() * 1.4f, p);
        }
        BitmapDrawable tile = new BitmapDrawable(getResources(), bm);
        tile.setTileModeXY(Shader.TileMode.REPEAT, Shader.TileMode.REPEAT);
        return new LayerDrawable(new Drawable[]{g, tile});
    }

    // ---------------- 滑动时自动隐藏底部导航栏 ----------------
    void hideNav(boolean hide) {
        if (hide == navHidden) return;
        navHidden = hide;
        final int from = nav.getLayoutParams().height;
        final int to = hide ? 0 : dp(52);
        ValueAnimator va = ValueAnimator.ofInt(from, to);
        va.setDuration(180);
        va.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() {
            @Override public void onAnimationUpdate(ValueAnimator a) {
                ViewGroup.LayoutParams p = nav.getLayoutParams();
                p.height = (Integer) a.getAnimatedValue();
                nav.setLayoutParams(p);
            }
        });
        va.start();
    }

    void showNavInstant() {
        navHidden = false;
        ViewGroup.LayoutParams p = nav.getLayoutParams();
        if (p.height != dp(52)) { p.height = dp(52); nav.setLayoutParams(p); }
    }

    void autoHideNav(ScrollView sv) {
        sv.setOnScrollChangeListener(new View.OnScrollChangeListener() {
            @Override public void onScrollChange(View v, int sx, int sy, int ox, int oy) {
                int dy = sy - oy;
                if (sy <= dp(4)) { hideNav(false); return; }
                if (dy > dp(5)) hideNav(true);
                else if (dy < -dp(5)) hideNav(false);
            }
        });
    }

    View buildCards() {
        final boolean cm = compact();
        LinearLayout root = col();
        root.setClipChildren(false);
        root.setPadding(dp(cm ? 8 : 14), dp(cm ? 4 : 10), dp(cm ? 8 : 14), dp(cm ? 6 : 12));

        int[] ids = cardOrder != null ? cardOrder : Data.dailyIds(this);
        int total = ids.length;

        // 顶栏（和网页版一样）：统计 + 打乱 + 退出，不放标题
        LinearLayout top = row();
        TextView stat = tv("已会 " + Data.masteredCount(this) + " · 今日 " + Data.doneCount(this) + "/" + total, cm ? 10 : 12, C_MUTED, false);
        stat.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        top.addView(stat);
        TextView shuf = tv("🔀", cm ? 13 : 16, C_MUTED, false);
        shuf.setPadding(dp(7), 0, dp(7), 0);
        shuf.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { shuffleCards(); }
        });
        top.addView(shuf);
        TextView xit = tv("✕", cm ? 13 : 16, C_MUTED, false);
        xit.setPadding(dp(4), 0, dp(2), 0);
        xit.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { setTab(0); }
        });
        top.addView(xit);
        root.addView(top);

        ProgressBar pb = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        pb.setMax(Math.max(1, total));
        pb.setProgress(Math.min(Data.doneCount(this), total));
        root.addView(pb, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(8), dp(cm ? 3 : 6)));

        if (ids.length == 0) {
            TextView e = tv("词库是空的", 18, C_INK, true);
            e.setGravity(Gravity.CENTER);
            root.addView(e, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
            return root;
        }

        if (cardPos >= ids.length) {
            LinearLayout fin = col();
            fin.setGravity(Gravity.CENTER);
            fin.addView(tv("🎉 今天的 " + ids.length + " 词学完了", cm ? 18 : 22, C_INK, true));
            fin.addView(tv("已掌握 " + Data.masteredCount(this) + " 词 · 待复习 " + Data.reviewCount(this) + " 词", cm ? 12 : 14, C_MUTED, false));
            Button again = button("再学一轮", C_GREEN, C_WHITE);
            again.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    cardPos = 0;
                    showingBack = false;
                    setTab(1);
                }
            });
            fin.addView(again, lp(dp(180), dp(cm ? 40 : 46), dp(cm ? 12 : 18)));
            Button goQuiz = button("去测验", 0xFF8A6A2F, C_WHITE);
            goQuiz.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    initQuiz();
                    setTab(2);
                }
            });
            fin.addView(goQuiz, lp(dp(180), dp(cm ? 40 : 46), dp(8)));
            root.addView(fin, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
            return root;
        }

        final int idx = ids[cardPos];

        // 挂绳
        View strView = new View(this);
        strView.setBackgroundColor(0x55805A2E);
        LinearLayout.LayoutParams strLp = new LinearLayout.LayoutParams(dp(2), dp(cm ? 9 : 18));
        strLp.gravity = Gravity.CENTER_HORIZONTAL;
        root.addView(strView, strLp);

        // 卡片盒子：拍立得 + 木夹
        FrameLayout box = new FrameLayout(this) {
            float x0, y0;
            int sc0;
            @Override
            public boolean dispatchTouchEvent(MotionEvent ev) {
                int act = ev.getActionMasked();
                if (act == MotionEvent.ACTION_DOWN) {
                    x0 = ev.getX(); y0 = ev.getY();
                    sc0 = cardFace == null ? 0 : cardFace.getScrollY();
                } else if (act == MotionEvent.ACTION_UP) {
                    float dx = ev.getX() - x0, dy = ev.getY() - y0;
                    boolean scrolled = cardFace != null && Math.abs(cardFace.getScrollY() - sc0) > dp(6);
                    if (Math.abs(dx) > dp(40) && Math.abs(dx) > Math.abs(dy)) {
                        flipCard();                      // 左右滑：翻面
                    } else if (Math.abs(dy) > dp(50) && Math.abs(dy) > Math.abs(dx) && !scrolled) {
                        if (dy < 0) prevCard(); else nextCard();   // 上滑上一张，下滑下一张
                    }
                }
                return super.dispatchTouchEvent(ev);
            }
        };
        box.setClipChildren(false);
        box.setPadding(0, dp(cm ? 7 : 10), 0, 0);

        LinearLayout card = col();
        card.setPadding(dp(cm ? 6 : 10), dp(cm ? 6 : 10), dp(cm ? 6 : 10), dp(cm ? 4 : 6));
        card.setBackground(rounded(0xFFFFFDF7, 4, 0));
        card.setElevation(dp(cm ? 5 : 8));
        card.setRotation((cardPos % 2 == 0 ? 1 : -1) * (cm ? 0.7f : 1.0f) * (1.0f + (cardPos % 3) * 0.6f));
        cardView = card;

        ScrollView face = new ScrollView(this);
        face.setFillViewport(true);
        face.setVerticalScrollBarEnabled(false);
        cardFace = face;
        LinearLayout body = col();
        body.setGravity(showingBack ? Gravity.CENTER_HORIZONTAL : Gravity.CENTER);
        body.setPadding(dp(2), dp(cm ? 4 : 8), dp(2), dp(cm ? 4 : 6));

        if (!showingBack) {
            TextView lv = tv(Data.levelOf(idx), cm ? 9 : 10, 0xFF5C4A2A, true);
            lv.setBackground(rounded(0x99FFFFFF, 4, 0));
            lv.setPadding(dp(5), dp(1), dp(5), dp(1));
            body.addView(lv, lp(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0));

            TextView em = tv(Data.emoji(idx), cm ? 26 : 48, C_INK, false);
            em.setGravity(Gravity.CENTER);
            body.addView(em, lp(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 2 : 8)));

            String term = Data.term(idx);
            String art = "", rest = term;
            if (term.startsWith("der ")) { art = "der"; rest = term.substring(4); }
            else if (term.startsWith("die ")) { art = "die"; rest = term.substring(4); }
            else if (term.startsWith("das ")) { art = "das"; rest = term.substring(4); }
            LinearLayout tr = row();
            tr.setGravity(Gravity.CENTER);
            if (art.length() > 0) tr.addView(tv(art, cm ? 15 : 22, articleColor(art), true));
            TextView rt = tv(rest, cm ? 22 : 34, C_INK, true);
            rt.setGravity(Gravity.CENTER);
            tr.addView(rt);
            body.addView(tr, lp(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 1 : 4)));

            String f0 = Data.forms(idx);
            if (f0.length() > 0) {
                TextView ft0 = tv(f0, cm ? 10 : 12, 0xFF4C4030, false);
                ft0.setGravity(Gravity.CENTER);
                body.addView(ft0, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 3 : 6)));
            }

            TextView st = tv(Data.isDone(this, idx) ? "✓ 已会" : "还没学", cm ? 9 : 11, 0xFF8A7452, false);
            body.addView(st, lp(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 4 : 8)));

            TextView say = tv("🔊 听读音", cm ? 10 : 12, 0xFF5B4A30, false);
            say.setBackground(rounded(0x99FFFFFF, 16, 0));
            say.setPadding(dp(cm ? 9 : 12), dp(cm ? 3 : 6), dp(cm ? 9 : 12), dp(cm ? 3 : 6));
            say.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { if (speaker != null) speaker.speakWord(idx); }
            });
            body.addView(say, lp(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 5 : 10)));

            TextView hint = tv("左右滑翻面 · 上滑上一张 · 下滑下一张", cm ? 10 : 12, 0xFFB0A48E, false);
            hint.setGravity(Gravity.CENTER);
            body.addView(hint, lp(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 5 : 12)));

            // 卡片出现时 emoji 弹一下
            em.setScaleX(0.6f); em.setScaleY(0.6f);
            em.animate().scaleX(1f).scaleY(1f).setDuration(320).setInterpolator(new OvershootInterpolator(2.2f)).start();
        } else {
            TextView z = tv(Data.zh(idx), cm ? 16 : 22, 0xFF5D2130, true);
            z.setGravity(Gravity.CENTER);
            body.addView(z);

            // 词性 / 类型 / 主题
            String pz = Data.posZh(Data.w(idx, 9)), kz = Data.kindZh(Data.w(idx, 10));
            String thz = "";
            JSONObject th = Data.themes.optJSONObject(Data.w(idx, 6));
            if (th != null) thz = th.optString("zh", "");
            if (pz.length() > 0 || kz.length() > 0 || thz.length() > 0) {
                LinearLayout chips = row();
                chips.setGravity(Gravity.CENTER);
                if (pz.length() > 0) chips.addView(chip(pz));
                if (kz.length() > 0) chips.addView(chip(kz));
                if (thz.length() > 0) chips.addView(chip(thz));
                body.addView(chips, lp(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 5 : 8)));
            }

            // 变位
            JSONObject cj = Data.conjOf(idx);
            if (cj != null) {
                org.json.JSONArray cp = cj.optJSONArray("p");
                if (cp != null && cp.length() == 6) {
                    LinearLayout cb = col();
                    cb.setPadding(dp(cm ? 7 : 10), dp(cm ? 5 : 8), dp(cm ? 7 : 10), dp(cm ? 5 : 8));
                    cb.setBackground(rounded(0x99FFFFFF, 8, 0xFFDDD0B4));
                    cb.addView(tv("现在时变位", cm ? 9 : 11, 0xFF6B4F1E, true));
                    String rule = cj.optString("r", "");
                    if (rule.length() > 0) cb.addView(tv(rule, cm ? 9 : 10, 0xFF94825F, false));
                    String[] pr = {"ich", "du", "er/sie/es", "wir", "ihr", "sie/Sie"};
                    for (int k = 0; k < 6; k++) {
                        LinearLayout r = row();
                        TextView a = tv(pr[k], cm ? 9 : 11, 0xFF9A8A6C, false);
                        a.setLayoutParams(new LinearLayout.LayoutParams(dp(cm ? 50 : 62), LinearLayout.LayoutParams.WRAP_CONTENT));
                        r.addView(a);
                        r.addView(tv(cp.optString(k), cm ? 11 : 13, 0xFF2A2114, true));
                        cb.addView(r);
                    }
                    String praet = cj.optString("pr", ""), pp = cj.optString("pp", "");
                    if (praet.length() > 0 || pp.length() > 0) {
                        String s2 = (praet.length() > 0 ? "过去式 " + praet : "") + (pp.length() > 0 ? (praet.length() > 0 ? " · " : "") + "第二分词 " + pp : "");
                        cb.addView(tv(s2, cm ? 9 : 11, 0xFF6F6147, false));
                    }
                    body.addView(cb, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 5 : 8)));
                }
            }

            String f = Data.forms(idx);
            if (f.length() > 0) {
                TextView ft = tv(f, cm ? 10 : 12, C_MUTED, false);
                ft.setGravity(Gravity.CENTER);
                body.addView(ft, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 4 : 6)));
            }
            String ex = Data.ex(idx);
            if (ex.length() > 0) {
                TextView et = tv(ex, cm ? 12 : 15, C_INK, false);
                et.setGravity(Gravity.CENTER);
                et.setTypeface(Typeface.defaultFromStyle(Typeface.ITALIC));
                body.addView(et, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 6 : 10)));
                TextView ez = tv(Data.exZh(idx), cm ? 11 : 13, C_MUTED, false);
                ez.setGravity(Gravity.CENTER);
                body.addView(ez, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 2 : 4)));
            }
            JSONObject sd = Data.senses.optJSONObject(Data.term(idx));
            if (sd != null) {
                JSONArray ss = sd.optJSONArray("s");
                if (ss != null && ss.length() > 0) {
                    TextView st = tv("一词多义", cm ? 10 : 12, 0xFF8A6A2F, true);
                    st.setGravity(Gravity.CENTER);
                    body.addView(st, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 6 : 10)));
                    for (int k = 0; k < ss.length(); k++) {
                        JSONArray x = ss.optJSONArray(k);
                        if (x == null) continue;
                        TextView szh = tv(x.optString(0, ""), cm ? 11 : 13, C_INK, true);
                        szh.setGravity(Gravity.CENTER);
                        body.addView(szh, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 3 : 5)));
                        TextView sde = tv(x.optString(1, ""), cm ? 11 : 13, C_MUTED, false);
                        sde.setGravity(Gravity.CENTER);
                        sde.setTypeface(Typeface.defaultFromStyle(Typeface.ITALIC));
                        body.addView(sde, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(1)));
                        String z2 = x.optString(2, "");
                        if (z2.length() > 0) {
                            TextView szh2 = tv(z2, cm ? 10 : 12, C_MUTED, false);
                            szh2.setGravity(Gravity.CENTER);
                            body.addView(szh2, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(1)));
                        }
                    }
                }
                JSONArray ee = sd.optJSONArray("e");
                if (ee != null && ee.length() > 0) {
                    TextView mexTitle = tv("更多例句", cm ? 10 : 12, 0xFF8A6A2F, true);
                    mexTitle.setGravity(Gravity.CENTER);
                    body.addView(mexTitle, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 6 : 10)));
                    for (int k = 0; k < ee.length(); k++) {
                        JSONArray x = ee.optJSONArray(k);
                        if (x == null) continue;
                        TextView mexDe = tv(x.optString(0, ""), cm ? 11 : 13, C_INK, false);
                        mexDe.setGravity(Gravity.CENTER);
                        mexDe.setTypeface(Typeface.defaultFromStyle(Typeface.ITALIC));
                        body.addView(mexDe, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 4 : 6)));
                        TextView mexZh = tv(x.optString(1, ""), cm ? 10 : 12, C_MUTED, false);
                        mexZh.setGravity(Gravity.CENTER);
                        body.addView(mexZh, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(1)));
                    }
                }
            }
            String d = Data.detail(idx);
            if (d.length() > 0) {
                TextView dt = tv("详解 · " + d, cm ? 10 : 12, C_MUTED, false);
                dt.setGravity(Gravity.CENTER);
                body.addView(dt, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 6 : 10)));
            }
            JSONObject un = Data.unit(idx);
            if (un != null) {
                String uz = un.optString("zh", "");
                if (uz.length() > 0) {
                    TextView ut = tv("出自 " + Data.w(idx, 5) + " · " + uz, cm ? 9 : 11, 0xFFA09070, false);
                    ut.setGravity(Gravity.CENTER);
                    body.addView(ut, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 5 : 8)));
                }
            }
            TextView say2 = tv("🔊 听例句", cm ? 10 : 12, 0xFF5B4A30, false);
            say2.setBackground(rounded(0x99FFFFFF, 16, 0));
            say2.setPadding(dp(cm ? 9 : 12), dp(cm ? 3 : 6), dp(cm ? 9 : 12), dp(cm ? 3 : 6));
            say2.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { if (speaker != null) speaker.speakExample(idx); }
            });
            body.addView(say2, lp(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 6 : 10)));

            TextView hint = tv("左右滑翻回 · 上滑上一张 · 下滑下一张", cm ? 10 : 12, 0xFFB0A48E, false);
            hint.setGravity(Gravity.CENTER);
            body.addView(hint, lp(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 6 : 12)));

        }

        face.addView(body);
        card.addView(face, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
        // 点卡片翻面：ScrollView（face）会吃掉触摸，所以三层都绑上
        View.OnClickListener flip = new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                flipCard();
            }
        };
        card.setOnClickListener(flip);
        face.setOnClickListener(flip);
        body.setOnClickListener(flip);

        box.addView(card, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        // 木夹压在卡片上沿
        View clip = new View(this);
        clip.setBackground(rounded(0xFFB8843F, 4, 0));
        clip.setElevation(dp(10));
        FrameLayout.LayoutParams clipLp = new FrameLayout.LayoutParams(dp(cm ? 20 : 26), dp(cm ? 17 : 22));
        clipLp.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        box.addView(clip, clipLp);

        root.addView(box, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        LinearLayout foot = row();
        TextView prev = tv("‹", cm ? 16 : 20, C_INK, false);
        prev.setPadding(dp(10), 0, dp(10), 0);
        prev.setAlpha(cardPos <= 0 ? 0.25f : 1f);
        prev.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                if (cardPos > 0) { cardPos--; showingBack = false; setTab(1); }
            }
        });
        TextView pos = tv((cardPos + 1) + " / " + total + " 张 · 共 " + total + " 词", cm ? 10 : 11, C_MUTED, false);
        pos.setGravity(Gravity.CENTER);
        pos.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        TextView next = tv("›", cm ? 16 : 20, C_INK, false);
        next.setPadding(dp(10), 0, dp(10), 0);
        next.setAlpha(cardPos >= total - 1 ? 0.25f : 1f);
        next.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                if (cardPos < total - 1) { cardPos++; showingBack = false; setTab(1); }
            }
        });
        foot.addView(prev);
        foot.addView(pos);
        foot.addView(next);
        root.addView(foot, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(cm ? 2 : 6)));

        return root;
    }

    /** 打乱顺序 */
    void shuffleCards() {
        int[] a = (cardOrder != null ? cardOrder : Data.dailyIds(this)).clone();
        Random r = new Random();
        for (int i = a.length - 1; i > 0; i--) {
            int j = r.nextInt(i + 1);
            int tmp = a[i]; a[i] = a[j]; a[j] = tmp;
        }
        cardOrder = a;
        cardPos = 0;
        showingBack = false;
        setTab(1);
    }

    /** 下滑：下一张 */
    void nextCard() {
        int[] ids = cardOrder != null ? cardOrder : Data.dailyIds(this);
        if (cardPos < ids.length - 1) {
            cardPos++;
            showingBack = false;
            setTab(1);
        }
    }

    /** 上滑：上一张 */
    void prevCard() {
        if (cardPos > 0) {
            cardPos--;
            showingBack = false;
            setTab(1);
        }
    }

    /** 翻面：先横向压扁，换面后再展开（和网页版 tileFlip 一个思路） */
    void flipCard() {
        final View c = cardView;
        if (c == null) { showingBack = !showingBack; setTab(1); return; }
        c.animate().scaleX(0.06f).setDuration(120).setInterpolator(new AccelerateInterpolator())
                .withEndAction(new Runnable() {
                    @Override
                    public void run() {
                        showingBack = !showingBack;
                        setTab(1);
                        final View n = cardView;
                        if (n != null) {
                            n.setScaleX(0.06f);
                            n.animate().scaleX(1f).setDuration(170).setInterpolator(new DecelerateInterpolator()).start();
                        }
                    }
                }).start();
    }

    // ---------------- 测验 ----------------
    void initQuiz() {
        studyQuiz = true;
        int[] ids = Data.dailyIds(this);
        List<Integer> l = new ArrayList<Integer>();
        for (int i : ids) l.add(i);
        Collections.shuffle(l);
        int n = Math.min(10, l.size());
        quizIds = new int[n];
        for (int i = 0; i < n; i++) quizIds[i] = l.get(i);
        quizPos = 0;
        quizScore = 0;
        buildQuizOptions();
    }

    void buildQuizOptions() {
        quizChosen = -1;
        if (quizIds == null || quizPos >= quizIds.length) {
            quizOpts = new String[0];
            return;
        }
        int idx = quizIds[quizPos];
        String correct = Data.zh(idx);
        Set<String> used = new HashSet<String>();
        used.add(correct);
        List<String> opts = new ArrayList<String>();
        opts.add(correct);
        Random rnd = new Random();
        int guard = 0;
        while (opts.size() < 4 && guard++ < 300 && Data.count() > 4) {
            int j = rnd.nextInt(Data.count());
            String z = Data.zh(j);
            if (z.length() == 0 || used.contains(z)) continue;
            used.add(z);
            opts.add(z);
        }
        Collections.shuffle(opts);
        quizOpts = opts.toArray(new String[0]);
    }

    View buildQuiz() {
        ScrollView sv = new ScrollView(this);
        sv.addView(buildQuizInner());
        autoHideNav(sv);
        return sv;
    }

    View buildQuizInner() {
        if (quizIds == null || quizIds.length == 0) initQuiz();

        LinearLayout root = col();
        root.setPadding(dp(16), dp(14), dp(16), dp(16));

        Button back = button("← 学习", C_CARD, C_INK);
        back.setBackground(rounded(C_CARD, 12, 0xFFE2D6BD));
        back.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                studyQuiz = false;
                setTab(2);
            }
        });
        root.addView(back, lp(dp(96), dp(38), 0));

        if (quizIds == null || quizIds.length == 0) {
            root.addView(tv("今天没有词可以测", 18, C_INK, true));
            return root;
        }

        if (quizPos >= quizIds.length) {
            LinearLayout fin = col();
            fin.setGravity(Gravity.CENTER);
            fin.addView(tv("测验完成", 24, C_INK, true));
            fin.addView(tv("答对 " + quizScore + " / " + quizIds.length, 18, C_GREEN, true));
            Button again = button("再来一次", C_GREEN, C_WHITE);
            again.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    initQuiz();
                    setTab(2);
                }
            });
            fin.addView(again, lp(dp(180), dp(46), dp(18)));
            root.addView(fin, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
            return root;
        }

        final int idx = quizIds[quizPos];
        root.addView(tv("测验 · 第 " + (quizPos + 1) + " / " + quizIds.length + " 题 · 得分 " + quizScore, 13, C_MUTED, false));

        TextView q = tv("「" + Data.term(idx) + "」的中文是？", 24, C_INK, true);
        q.setGravity(Gravity.CENTER);
        root.addView(q, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(26)));

        for (int i = 0; i < quizOpts.length; i++) {
            final int k = i;
            Button b = button(quizOpts[i], C_CARD, C_INK);
            b.setBackground(rounded(C_CARD, 12, 0xFFE2D6BD));
            b.setTextSize(16);
            b.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    if (quizChosen >= 0) return;
                    quizChosen = k;
                    boolean qok = quizOpts[k].equals(Data.zh(idx));
                    if (qok) quizScore++;
                    Data.mark(MainActivity.this, idx, qok);
                    setTab(2);
                }
            });
            root.addView(b, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(52), dp(10)));
        }

        if (quizChosen >= 0) {
            boolean ok = quizChosen < quizOpts.length && quizOpts[quizChosen].equals(Data.zh(idx));
            TextView fb = tv(ok ? "✓ 答对了" : "✗ 正确答案：" + Data.zh(idx), 16, ok ? C_GREEN : C_RED, true);
            fb.setGravity(Gravity.CENTER);
            root.addView(fb, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(14)));
            Button nx = button("下一题", C_GREEN, C_WHITE);
            nx.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    quizPos++;
                    buildQuizOptions();
                    setTab(2);
                }
            });
            root.addView(nx, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(48), dp(12)));
        }

        if (quizChosen >= 0) {
            Button ex = button("🔊 听读音", 0xFF8A6A2F, C_WHITE);
            ex.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    speaker.speakWord(idx);
                }
            });
            root.addView(ex, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(44), dp(12)));
        }
        return root;
    }

    // ---------------- 资料库 ----------------
    void openBook(int bi) {
        JSONObject b = Data.books.optJSONObject(bi);
        if (b == null) return;
        String img = b.optString("img", "");
        Intent it;
        if (img.length() > 0 && !"0".equals(img)) {
            it = new Intent(this, ImageActivity.class);
        } else {
            it = new Intent(this, ReaderActivity.class);
        }
        it.putExtra("bi", bi);
        startActivity(it);
    }

    View buildLibrary() {
        ScrollView sv = new ScrollView(this);
        LinearLayout ll = col();
        ll.setPadding(dp(14), dp(16), dp(14), dp(24));

        ll.addView(tv("资料库", 24, C_INK, true));
        ll.addView(tv("共 " + Data.books.length() + " 本 · 有图的点开是「看图」，其余是「阅读」", 12, C_MUTED, false));

        for (int i = 0; i < Data.books.length(); i++) {
            final int bi = i;
            JSONObject b = Data.books.optJSONObject(i);
            if (b == null) continue;
            String img = b.optString("img", "");
            boolean hasImg = img.length() > 0 && !"0".equals(img);
            LinearLayout card = col();
            card.setPadding(dp(14), dp(11), dp(14), dp(11));
            card.setBackground(rounded(C_CARD, 14, 0xFFE2D6BD));
            card.addView(tv(b.optString("t", ""), 15, C_INK, true));
            String meta = b.optString("cat", "") + " · " + b.optString("p", "") + " 页 · " + (hasImg ? "🖼 看图 " + img + " 页" : "📖 阅读");
            card.addView(tv(meta, 12, C_MUTED, false));
            card.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    openBook(bi);
                }
            });
            ll.addView(card, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));
        }
        sv.addView(ll);
        autoHideNav(sv);
        return sv;
    }

    // ---------------- 我的 ----------------
    View buildMe() {
        ScrollView sv = new ScrollView(this);
        LinearLayout ll = col();
        ll.setPadding(dp(18), dp(18), dp(18), dp(30));

        ll.addView(tv("我的", 24, C_INK, true));

        LinearLayout statCard = col();
        statCard.setPadding(dp(16), dp(14), dp(16), dp(14));
        statCard.setBackground(rounded(C_CARD, 14, 0xFFE2D6BD));
        statCard.addView(tv("已掌握 " + Data.masteredCount(this) + " 词", 17, C_GREEN, true));
        statCard.addView(tv("待复习 " + Data.reviewCount(this) + " 词 · 今日已学 " + Data.doneCount(this) + " 词 · 词库共 " + Data.count() + " 词", 13, C_MUTED, false));
        ll.addView(statCard, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(12)));

        ll.addView(tv("设置", 16, C_INK, true), lp(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(18)));

        CheckBox cb = new CheckBox(this);
        cb.setText("点 🔊 时朗读（内置离线语音）");
        cb.setTextSize(14);
        cb.setTextColor(C_INK);
        cb.setChecked(Data.ttsOn(this));
        cb.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(CompoundButton b, boolean v) {
                Data.prefs(MainActivity.this).edit().putBoolean("tts", v).apply();
            }
        });
        ll.addView(cb, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));

        ll.addView(tv("语速 " + String.format("%.1f", Data.rate(this)) + "×", 14, C_INK, false), lp(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(10)));
        SeekBar sb = new SeekBar(this);
        sb.setMax(100);
        sb.setProgress((int) ((Data.rate(this) - 0.5f) * 100));
        sb.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar s, int v, boolean fromUser) {
                float r = 0.5f + v / 100f;
                Data.prefs(MainActivity.this).edit().putFloat("rate", r).apply();
            }
            @Override public void onStartTrackingTouch(SeekBar s) { }
            @Override public void onStopTrackingTouch(SeekBar s) { setTab(4); }
        });
        ll.addView(sb, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(4)));

        Button reset = button("重置学习进度", C_RED, C_WHITE);
        reset.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                new AlertDialog.Builder(MainActivity.this)
                        .setTitle("重置学习进度")
                        .setMessage("会清空「已掌握 / 待复习 / 今日词表」，确定吗？")
                        .setNegativeButton("取消", null)
                        .setPositiveButton("确定", new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface d, int w) {
                                Data.reset(MainActivity.this);
                                cardPos = 0;
                                showingBack = false;
                                quizIds = null;
                                toast("已重置");
                                setTab(0);
                            }
                        }).show();
            }
        });
        ll.addView(reset, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(46), dp(22)));

        ll.addView(tv("Wortkarten 6.0 · 原生安卓版（Java 原生控件）\n词库 " + Data.count() + " 词 · 资料库 " + Data.books.length() + " 本 · 内置离线语音", 12, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(24)));

        sv.addView(ll);
        autoHideNav(sv);
        return sv;
    }
}
