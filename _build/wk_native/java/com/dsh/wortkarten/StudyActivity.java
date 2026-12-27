package com.dsh.wortkarten;

import android.app.Activity;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.Html;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * 学习页：拼写测试 / 情景交际 / 语法练习 / 课程 / 词库
 * 由 MainActivity 的「学习」页签按 mode 打开。
 */
public class StudyActivity extends Activity {
    static final int C_PAPER = 0xFFFBF5E6;
    static final int C_INK = 0xFF2B2418;
    static final int C_MUTED = 0xFF8A7F6A;
    static final int C_CARD = 0xFFFFFDF6;
    static final int C_GREEN = 0xFF5E8C4A;
    static final int C_RED = 0xFFB5544A;
    static final int C_GOLD = 0xFF8A6A2F;
    static final int C_LINE = 0xFFE2D6BD;

    String mode = "spell";
    Speaker spk;
    LinearLayout cur;
    FrameLayout body;
    TextView topTitle, topSub;

    // 拼写
    int[] spIds = new int[0];
    int spPos = 0, spOk = 0, spBad = 0;
    List<Integer> spWrong = new ArrayList<Integer>();
    boolean spChecked = false, spRevealed = false, spHint = false;
    String spInput = "";

    // 语法
    int grPos = 0, grOk = 0, grBad = 0, grChosen = -1;
    boolean grChecked = false;
    String grInput = "";

    // 情景
    int sceneIdx = -1;
    int[] sceneAns = null;

    // 课程
    int unitIdx = -1;
    boolean unitWordsView = false;
    int unitStep = 0;

    // 词库
    String vocabQuery = "";
    boolean vocabSearched = false;
    String vocabLevel = "";
    String vocabTheme = null;      // null = 不在主题浏览；"" = 主题列表；"food" = 该主题的词
    int vocabLimit = 200;

    // 视频逐句转写
    int vidIdx = -1;

    // 同步
    TextView syncStatus;
    TextView syncMsgView;
    int syncSeq = 0;
    String syncHost = "";
    String syncMsg = "";

    // 语法手册
    String hbLvl = null;
    int hbIdx = -1;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Data.load(this);
        spk = new Speaker(this);
        String m = getIntent().getStringExtra("mode");
        if (m != null && m.length() > 0) mode = m;

        LinearLayout root = col();
        root.setBackgroundColor(C_PAPER);

        LinearLayout bar = row();
        bar.setPadding(dp(8), dp(8), dp(12), dp(6));
        TextView back = tv("←", 24, C_INK, true);
        back.setPadding(dp(8), dp(2), dp(12), dp(2));
        back.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) { onBackPressed(); }
        });
        bar.addView(back);
        topTitle = tv("", 17, C_INK, true);
        topTitle.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        bar.addView(topTitle);
        topSub = tv("", 13, C_MUTED, false);
        bar.addView(topSub);
        root.addView(bar);

        body = new FrameLayout(this);
        root.addView(body, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
        setContentView(root);

        if ("spell".equals(mode)) spIds = Data.dailyIds(this);
        route();
    }

    @Override
    public void onBackPressed() {
        if ("scenes".equals(mode) && sceneIdx >= 0) {
            sceneIdx = -1;
            sceneAns = null;
            route();
            return;
        }
        if ("handbook".equals(mode) && hbLvl != null) {
            hbLvl = null;
            hbIdx = -1;
            route();
            return;
        }
        if ("course".equals(mode) && vidIdx >= 0) {
            vidIdx = -1;
            route();
            return;
        }
        if ("course".equals(mode) && unitIdx >= 0) {
            if (unitStep > 0) { unitStep--; route(); return; }
            unitWordsView = false;
            unitIdx = -1;
            route();
            return;
        }
        super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (spk != null) spk.release();
        super.onDestroy();
    }

    @Override
    protected void onPause() {
        if (spk != null) spk.stop();
        super.onPause();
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

    LinearLayout.LayoutParams lp(int w, int h, int top) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(w, h);
        p.topMargin = top;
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

    /** 开一个新页面（ScrollView + 竖向内容） */
    void startScreen() {
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(C_PAPER);
        cur = col();
        cur.setPadding(dp(14), dp(6), dp(14), dp(20));
        sv.addView(cur);
        body.removeAllViews();
        body.addView(sv, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
    }

    void route() {
        if ("spell".equals(mode)) showSpell();
        else if ("scenes".equals(mode)) {
            if (sceneIdx < 0) showSceneList(); else showScene(sceneIdx);
        } else if ("grammar".equals(mode)) showGrammar();
        else if ("handbook".equals(mode)) {
            if (hbLvl == null) showHandbook(); else showHandbookTopic(hbLvl, hbIdx);
        }
        else if ("review".equals(mode)) showReview();
        else if ("sync".equals(mode)) showSync();
        else if ("course".equals(mode)) {
            if (vidIdx >= 0) showTranscript();
            else if (unitIdx < 0) showUnitList(); else showUnit(unitIdx);
        } else showVocab();
    }

    // ================================================================ 拼写测试
    static String norm(String s) {
        if (s == null) s = "";
        s = s.trim().toLowerCase(Locale.GERMAN);
        s = s.replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss");
        s = s.replaceAll("\\s+", " ");
        return s;
    }

    static boolean sameSpelling(String input, String answer) {
        String x = norm(input), y = norm(answer);
        if (x.length() == 0) return false;
        if (x.equals(y)) return true;
        String[] arts = {"der ", "die ", "das "};
        for (int i = 0; i < arts.length; i++) {
            if (y.startsWith(arts[i]) && x.equals(y.substring(arts[i].length()))) return true;
        }
        return false;
    }

    static String hintOf(String term) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < term.length(); i++) {
            char ch = term.charAt(i);
            if (ch == ' ') { sb.append(' '); continue; }
            if (i == 0 || term.charAt(i - 1) == ' ') sb.append(ch);
            else sb.append('_');
        }
        return "提示：" + sb.toString();
    }

    void showSpell() {
        topTitle.setText("拼写测试");
        topSub.setText(spIds.length == 0 ? "" : Math.min(spPos + 1, spIds.length) + " / " + spIds.length);
        startScreen();

        if (spIds.length == 0) {
            cur.addView(tv("今天还没有词，先去「今日」看看。", 16, C_MUTED, false));
            return;
        }
        if (spPos >= spIds.length) {
            cur.addView(tv("拼写完成 🎉", 24, C_INK, true), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(30)));
            cur.addView(tv("拼对 " + spOk + " 个 · 拼错 " + spBad + " 个", 16, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));
            if (!spWrong.isEmpty()) {
                Button again = button("再测错的 " + spWrong.size() + " 个", C_GOLD, 0xFFFFFFFF);
                again.setOnClickListener(new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        int[] n = new int[spWrong.size()];
                        for (int i = 0; i < n.length; i++) n[i] = spWrong.get(i);
                        spIds = n; spPos = 0; spOk = 0; spBad = 0;
                        spWrong = new ArrayList<Integer>();
                        spChecked = false; spRevealed = false; spHint = false; spInput = "";
                        route();
                    }
                });
                cur.addView(again, lp(dp(200), dp(46), dp(18)));
            }
            Button all = button("再来一轮", C_GREEN, 0xFFFFFFFF);
            all.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    spIds = Data.dailyIds(StudyActivity.this);
                    spPos = 0; spOk = 0; spBad = 0;
                    spWrong = new ArrayList<Integer>();
                    spChecked = false; spRevealed = false; spHint = false; spInput = "";
                    route();
                }
            });
            cur.addView(all, lp(dp(200), dp(46), dp(8)));
            Button back = button("返回", C_MUTED, 0xFFFFFFFF);
            back.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) { finish(); }
            });
            cur.addView(back, lp(dp(200), dp(46), dp(8)));
            return;
        }

        final int id = spIds[spPos];
        LinearLayout card = col();
        card.setPadding(dp(16), dp(18), dp(16), dp(18));
        card.setBackground(rounded(C_CARD, 16, C_LINE));

        TextView zh = tv(Data.zh(id), 24, C_INK, true);
        zh.setGravity(Gravity.CENTER);
        card.addView(zh);
        TextView sub = tv(Data.emoji(id) + "  " + Data.detail(id), 12, C_MUTED, false);
        sub.setGravity(Gravity.CENTER);
        card.addView(sub, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(6)));
        if (spHint) {
            TextView h = tv(hintOf(Data.term(id)), 17, C_GOLD, true);
            h.setGravity(Gravity.CENTER);
            card.addView(h, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(10)));
        }
        if (spRevealed) {
            TextView a = tv("答案：" + Data.term(id), 19, C_GREEN, true);
            a.setGravity(Gravity.CENTER);
            card.addView(a, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(10)));
        }
        if (spChecked && !spRevealed) {
            boolean ok = sameSpelling(spInput, Data.term(id));
            TextView f = tv(ok ? "✓ 对了！" : "✗ 应该是：" + Data.term(id), 17, ok ? C_GREEN : C_RED, true);
            f.setGravity(Gravity.CENTER);
            card.addView(f, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(10)));
        }
        cur.addView(card, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(10)));

        final EditText et = new EditText(this);
        et.setText(spInput);
        et.setHint("看中文写德语…");
        et.setTextSize(18);
        et.setSingleLine(true);
        et.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        et.setEnabled(!spChecked);
        cur.addView(et, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(14)));

        LinearLayout tools = row();
        Button hint = button("💡 提示", C_CARD, C_INK);
        hint.setBackground(rounded(C_CARD, 12, C_LINE));
        hint.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                spInput = et.getText().toString();
                spHint = true;
                route();
            }
        });
        tools.addView(hint, new LinearLayout.LayoutParams(0, dp(44), 1f));

        Button say = button("🔊", C_CARD, C_INK);
        say.setBackground(rounded(C_CARD, 12, C_LINE));
        say.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) { spk.speakWord(id); }
        });
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(0, dp(44), 0.7f);
        slp.leftMargin = dp(8);
        tools.addView(say, slp);

        Button reveal = button("看答案", C_CARD, C_INK);
        reveal.setBackground(rounded(C_CARD, 12, C_LINE));
        reveal.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                spInput = Data.term(id);
                spRevealed = true;
                spChecked = true;
                spBad++;
                spWrong.add(id);
                route();
            }
        });
        LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(0, dp(44), 1f);
        rlp.leftMargin = dp(8);
        tools.addView(reveal, rlp);
        cur.addView(tools, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(12)));

        Button main = button(spChecked ? "下一题 →" : "检查", spChecked ? C_GOLD : C_GREEN, 0xFFFFFFFF);
        main.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (spChecked) {
                    spPos++;
                    spChecked = false; spRevealed = false; spHint = false; spInput = "";
                    route();
                } else {
                    spInput = et.getText().toString();
                    boolean ok = sameSpelling(spInput, Data.term(id));
                    spChecked = true;
                    if (ok) spOk++;
                    else { spBad++; spWrong.add(id); }
                    route();
                }
            }
        });
        cur.addView(main, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(50), dp(16)));

        cur.addView(tv("拼对 " + spOk + " · 拼错 " + spBad, 13, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(10)));
    }

    // ================================================================ 情景交际
    void showSceneList() {
        topTitle.setText("情景交际");
        topSub.setText(Data.scenes.length() + " 个场景");
        startScreen();
        for (int i = 0; i < Data.scenes.length(); i++) {
            final JSONObject o = Data.scene(i);
            if (o == null) continue;
            LinearLayout card = col();
            card.setPadding(dp(14), dp(12), dp(14), dp(12));
            card.setBackground(rounded(C_CARD, 14, C_LINE));
            LinearLayout top = row();
            top.addView(tv(o.optString("emoji", "💬"), 24, C_INK, false));
            TextView zh = tv(o.optString("zh", ""), 17, C_INK, true);
            zh.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
            zh.setPadding(dp(10), 0, 0, 0);
            top.addView(zh);
            top.addView(tv(o.optString("lvl", ""), 12, C_GOLD, true));
            card.addView(top);
            card.addView(tv(o.optString("de", ""), 13, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(4)));
            final int idx = i;
            card.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    sceneIdx = idx;
                    sceneAns = null;
                    route();
                }
            });
            cur.addView(card, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));
        }
    }

    void showScene(final int si) {
        final JSONObject s = Data.scene(si);
        if (s == null) { sceneIdx = -1; route(); return; }
        topTitle.setText(s.optString("zh", ""));
        topSub.setText(s.optString("lvl", ""));
        startScreen();

        cur.addView(tv(s.optString("de", ""), 14, C_MUTED, false));
        String goal = s.optString("goal", "");
        if (goal.length() > 0) {
            TextView g = tv(goal, 15, C_INK, false);
            g.setBackground(rounded(C_CARD, 12, C_LINE));
            g.setPadding(dp(12), dp(10), dp(12), dp(10));
            cur.addView(g, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));
        }

        cur.addView(tv("对话", 16, C_GOLD, true), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(18)));
        JSONArray lines = s.optJSONArray("lines");
        if (lines != null) {
            for (int j = 0; j < lines.length(); j++) {
                final JSONArray ln = lines.optJSONArray(j);
                if (ln == null) continue;
                final int lj = j;
                LinearLayout blk = col();
                blk.setPadding(dp(12), dp(8), dp(12), dp(8));
                blk.setBackground(rounded(C_CARD, 12, C_LINE));
                blk.addView(tv(ln.optString(0, ""), 12, C_GOLD, true));
                TextView de = tv("🔊 " + ln.optString(1, ""), 16, C_INK, false);
                de.setOnClickListener(new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        spk.speakS(Data.sceneLineIndex(si, lj), ln.optString(1, ""));
                    }
                });
                blk.addView(de, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(2)));
                blk.addView(tv(ln.optString(2, ""), 13, C_MUTED, false));
                cur.addView(blk, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));
            }
        }

        JSONArray phr = s.optJSONArray("phr");
        if (phr != null && phr.length() > 0) {
            cur.addView(tv("常用句型", 16, C_GOLD, true), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(18)));
            for (int j = 0; j < phr.length(); j++) {
                final JSONArray p = phr.optJSONArray(j);
                if (p == null) continue;
                final int pj = j;
                LinearLayout r = col();
                r.setPadding(dp(12), dp(8), dp(12), dp(8));
                r.setBackground(rounded(C_CARD, 12, C_LINE));
                TextView de = tv("🔊 " + p.optString(0, ""), 16, C_INK, true);
                de.setOnClickListener(new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        spk.speakS(Data.scenePhrIndex(si, pj), p.optString(0, ""));
                    }
                });
                r.addView(de);
                r.addView(tv(p.optString(1, ""), 13, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(2)));
                cur.addView(r, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));
            }
        }

        JSONArray quiz = s.optJSONArray("quiz");
        if (quiz != null && quiz.length() > 0) {
            cur.addView(tv("小测验", 16, C_GOLD, true), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(18)));
            if (sceneAns == null || sceneAns.length != quiz.length()) {
                sceneAns = new int[quiz.length()];
                for (int i = 0; i < sceneAns.length; i++) sceneAns[i] = -1;
            }
            for (int q = 0; q < quiz.length(); q++) {
                final int qi = q;
                final JSONObject qo = quiz.optJSONObject(q);
                if (qo == null) continue;
                LinearLayout card = col();
                card.setPadding(dp(12), dp(10), dp(12), dp(10));
                card.setBackground(rounded(C_CARD, 12, C_LINE));
                card.addView(tv(qo.optString("q", ""), 15, C_INK, true));
                JSONArray opts = qo.optJSONArray("opts");
                final int right = qo.optInt("a", 0);
                if (opts != null) {
                    for (int k = 0; k < opts.length(); k++) {
                        final int kk = k;
                        int col = C_INK;
                        String mark = "";
                        if (sceneAns[qi] >= 0) {
                            if (k == right) { col = C_GREEN; mark = " ✓"; }
                            else if (k == sceneAns[qi]) { col = C_RED; mark = " ✗"; }
                        }
                        Button ob = button(opts.optString(k, "") + mark, sceneAns[qi] < 0 ? C_PAPER : C_CARD, col);
                        ob.setBackground(rounded(sceneAns[qi] < 0 ? C_PAPER : C_CARD, 10, C_LINE));
                        ob.setOnClickListener(new View.OnClickListener() {
                            @Override
                            public void onClick(View v) {
                                if (sceneAns[qi] >= 0) return;
                                sceneAns[qi] = kk;
                                route();
                            }
                        });
                        card.addView(ob, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(6)));
                    }
                }
                if (sceneAns[qi] >= 0) {
                    String why = qo.optString("why", "");
                    if (why.length() > 0) card.addView(tv("💡 " + why, 13, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(6)));
                }
                cur.addView(card, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));
            }
        }

        Button back = button("← 返回情景列表", C_CARD, C_INK);
        back.setBackground(rounded(C_CARD, 12, C_LINE));
        back.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                sceneIdx = -1;
                sceneAns = null;
                route();
            }
        });
        cur.addView(back, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(46), dp(18)));
    }

    // ================================================================ 语法练习
    void showGrammar() {
        topTitle.setText("语法练习");
        topSub.setText(Data.gram.length() == 0 ? "" : Math.min(grPos + 1, Data.gram.length()) + " / " + Data.gram.length());
        startScreen();
        if (Data.gram.length() == 0) {
            cur.addView(tv("没有语法题", 16, C_MUTED, false));
            return;
        }
        if (grPos >= Data.gram.length()) {
            cur.addView(tv("语法练完了 🎉", 24, C_INK, true), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(30)));
            cur.addView(tv("答对 " + grOk + " · 答错 " + grBad, 16, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));
            Button again = button("再来一轮", C_GREEN, 0xFFFFFFFF);
            again.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    grPos = 0; grOk = 0; grBad = 0; grChosen = -1; grChecked = false; grInput = "";
                    route();
                }
            });
            cur.addView(again, lp(dp(200), dp(46), dp(18)));
            return;
        }

        final JSONObject g = Data.gram.optJSONObject(grPos);
        if (g == null) { grPos++; route(); return; }
        final boolean choice = "choice".equals(g.optString("k", "fill"));

        LinearLayout card = col();
        card.setPadding(dp(14), dp(14), dp(14), dp(14));
        card.setBackground(rounded(C_CARD, 14, C_LINE));
        card.addView(tv(g.optString("lvl", "") + " · " + g.optString("t", ""), 12, C_GOLD, true));
        card.addView(tv(g.optString("q", "").replace("___", " ______ "), 19, C_INK, true), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));
        cur.addView(card, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(10)));

        if (choice) {
            JSONArray opts = g.optJSONArray("opts");
            final int right = g.optInt("a", 0);
            if (opts != null) {
                for (int k = 0; k < opts.length(); k++) {
                    final int kk = k;
                    int col = C_INK;
                    String mark = "";
                    if (grChecked) {
                        if (k == right) { col = C_GREEN; mark = " ✓"; }
                        else if (k == grChosen) { col = C_RED; mark = " ✗"; }
                    }
                    Button ob = button(opts.optString(k, "") + mark, C_CARD, col);
                    ob.setBackground(rounded(C_CARD, 12, C_LINE));
                    ob.setOnClickListener(new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            if (grChecked) return;
                            grChosen = kk;
                            grChecked = true;
                            if (kk == right) grOk++; else grBad++;
                            route();
                        }
                    });
                    cur.addView(ob, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(46), dp(8)));
                }
            }
        } else {
            final EditText et = new EditText(this);
            et.setText(grInput);
            et.setHint("填进空里的词…");
            et.setTextSize(18);
            et.setSingleLine(true);
            et.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
            et.setEnabled(!grChecked);
            cur.addView(et, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(12)));

            if (!grChecked) {
                Button check = button("检查", C_GREEN, 0xFFFFFFFF);
                check.setOnClickListener(new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        grInput = et.getText().toString();
                        JSONArray ans = g.optJSONArray("a");
                        boolean ok = false;
                        if (ans != null) {
                            for (int i = 0; i < ans.length(); i++) {
                                if (sameSpelling(grInput, ans.optString(i, ""))) ok = true;
                            }
                        }
                        grChecked = true;
                        if (ok) grOk++; else grBad++;
                        route();
                    }
                });
                cur.addView(check, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(48), dp(14)));
            }
        }

        if (grChecked) {
            boolean ok = choice ? (grChosen == g.optInt("a", 0)) : grammarOk(g, grInput);
            String answerText = "";
            if (!ok) {
                if (choice) {
                    JSONArray opts = g.optJSONArray("opts");
                    answerText = "正确答案：" + (opts == null ? "" : opts.optString(g.optInt("a", 0), ""));
                } else {
                    JSONArray ans = g.optJSONArray("a");
                    answerText = "正确答案：" + (ans == null ? "" : ans.optString(0, ""));
                }
            }
            TextView fb = tv(ok ? "✓ 对了！" : "✗ " + answerText, 16, ok ? C_GREEN : C_RED, true);
            cur.addView(fb, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(12)));
            String why = g.optString("why", "");
            if (why.length() > 0) {
                cur.addView(tv("💡 " + why, 14, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(6)));
            }
            Button next = button("下一题 →", C_GOLD, 0xFFFFFFFF);
            next.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    grPos++; grChecked = false; grChosen = -1; grInput = "";
                    route();
                }
            });
            cur.addView(next, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(48), dp(16)));
        }
        cur.addView(tv("答对 " + grOk + " · 答错 " + grBad, 13, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(10)));
    }

    static boolean grammarOk(JSONObject g, String input) {
        JSONArray ans = g.optJSONArray("a");
        if (ans == null) return false;
        for (int i = 0; i < ans.length(); i++) {
            if (sameSpelling(input, ans.optString(i, ""))) return true;
        }
        return false;
    }

    // ================================================================ 语法手册
    void showHandbook() {
        topTitle.setText("语法手册");
        startScreen();
        String[] lvls = {"A1", "A2", "B1", "B2"};
        int total = 0;
        for (int i = 0; i < lvls.length; i++) {
            JSONArray a = Data.handbook.optJSONArray(lvls[i]);
            if (a != null) total += a.length();
        }
        topSub.setText(total + " 条");
        for (int li = 0; li < lvls.length; li++) {
            final String lv = lvls[li];
            final JSONArray a = Data.handbook.optJSONArray(lv);
            if (a == null || a.length() == 0) continue;
            cur.addView(tv(lv, 18, C_GOLD, true), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(16)));
            for (int i = 0; i < a.length(); i++) {
                final JSONObject o = a.optJSONObject(i);
                if (o == null) continue;
                final int ti = i;
                TextView t = tv("· " + o.optString("t", ""), 15, C_INK, false);
                t.setPadding(dp(12), dp(10), dp(12), dp(10));
                t.setBackground(rounded(C_CARD, 12, C_LINE));
                t.setOnClickListener(new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        hbLvl = lv;
                        hbIdx = ti;
                        route();
                    }
                });
                cur.addView(t, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(6)));
            }
        }
    }

    void showHandbookTopic(String lv, int idx) {
        JSONArray a = Data.handbook.optJSONArray(lv);
        JSONObject o = a == null ? null : a.optJSONObject(idx);
        if (o == null) { hbLvl = null; route(); return; }
        topTitle.setText(o.optString("t", ""));
        topSub.setText(lv);
        startScreen();
        TextView body = tv("", 15, C_INK, false);
        String html = o.optString("body", "");
        try {
            body.setText(Html.fromHtml(html));
        } catch (Exception e) {
            body.setText(html);
        }
        cur.addView(body);
        Button back = button("← 返回语法手册", C_CARD, C_INK);
        back.setBackground(rounded(C_CARD, 12, C_LINE));
        back.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                hbLvl = null;
                hbIdx = -1;
                route();
            }
        });
        cur.addView(back, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(46), dp(18)));
    }

    // ================================================================ 待复习
    void showReview() {
        topTitle.setText("待复习");
        startScreen();
        Set<String> s = Data.prefs(this).getStringSet("review", new HashSet<String>());
        List<Integer> ids = new ArrayList<Integer>();
        for (String x : s) {
            try {
                int i = Integer.parseInt(x);
                if (i >= 0 && i < Data.count()) ids.add(i);
            } catch (Exception e) { }
        }
        Collections.sort(ids);
        topSub.setText(ids.size() + " 词");
        if (ids.isEmpty()) {
            cur.addView(tv("现在没有待复习的词 👍", 16, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(20)));
            return;
        }
        cur.addView(tv("点词听读音；这些词会优先出现在明天的今日 20 词里。", 13, C_MUTED, false));
        for (int k = 0; k < ids.size(); k++) {
            final int w = ids.get(k);
            LinearLayout r = col();
            r.setPadding(dp(12), dp(10), dp(12), dp(10));
            r.setBackground(rounded(C_CARD, 12, C_LINE));
            r.addView(tv("🔊 " + Data.emoji(w) + " " + Data.term(w), 16, C_INK, true));
            r.addView(tv(Data.zh(w), 13, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(2)));
            r.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) { spk.speakWord(w); }
            });
            cur.addView(r, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));
        }
    }

    // ================================================================ 课程
    void showUnitList() {
        topTitle.setText("课程");
        topSub.setText(Data.units.length() + " 个单元");
        startScreen();
        for (int i = 0; i < Data.units.length(); i++) {
            final JSONObject u = Data.unit(i);
            if (u == null) continue;
            LinearLayout card = col();
            card.setPadding(dp(14), dp(12), dp(14), dp(12));
            card.setBackground(rounded(C_CARD, 14, C_LINE));
            LinearLayout top = row();
            top.addView(tv(u.optString("id", ""), 12, C_GOLD, true));
            TextView de = tv("  " + u.optString("de", ""), 17, C_INK, true);
            de.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
            top.addView(de);
            top.addView(tv(u.optString("lvl", ""), 12, C_MUTED, true));
            card.addView(top);
            card.addView(tv(u.optString("zh", ""), 14, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(4)));
            final int idx = i;
            card.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    unitIdx = idx;
                    unitWordsView = false;
                    unitStep = 0;
                    route();
                }
            });
            cur.addView(card, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));
        }
    }

    void openTest(String m, String unit) {
        android.content.Intent it = new android.content.Intent(this, TestActivity.class);
        it.putExtra("mode", m);
        if (unit != null) it.putExtra("unit", unit);
        startActivity(it);
    }

    void showUnit(final int ui) {
        final JSONObject u = Data.unit(ui);
        if (u == null) { unitIdx = -1; route(); return; }
        topTitle.setText(u.optString("de", ""));
        topSub.setText(u.optString("id", ""));
        startScreen();

        final int step = Math.max(0, Math.min(4, unitStep));
        final String[] stepNames = {"①词汇", "②句型", "③语法", "④练习", "⑤任务"};

        cur.addView(tv(u.optString("zh", ""), 18, C_INK, true));
        cur.addView(tv(u.optString("lvl", "") + " · " + u.optString("theme", ""), 12, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(4)));

        LinearLayout bar = row();
        for (int k = 0; k < 5; k++) {
            final int kk = k;
            Button b = button(stepNames[k], k == step ? C_GREEN : C_CARD, k == step ? 0xFFFFFFFF : C_INK);
            b.setTextSize(12);
            b.setPadding(dp(2), dp(4), dp(2), dp(4));
            b.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { unitStep = kk; route(); }
            });
            LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(0, dp(40), 1f);
            bp.topMargin = dp(8);
            if (k > 0) bp.leftMargin = dp(4);
            bar.addView(b, bp);
        }
        cur.addView(bar, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(4)));

        final int[] ws = Data.unitWords(u.optString("id", ""));
        final JSONArray phr = u.optJSONArray("phrases");

        if (step == 0) {
            cur.addView(tv("这一课的词（" + ws.length + "）", 16, C_GOLD, true), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(16)));
            for (int i = 0; i < ws.length; i++) {
                final int w = ws[i];
                LinearLayout r = col();
                r.setPadding(dp(12), dp(10), dp(12), dp(10));
                r.setBackground(rounded(C_CARD, 12, C_LINE));
                r.addView(tv("🔊 " + Data.emoji(w) + " " + Data.term(w), 17, C_INK, true));
                r.addView(tv(Data.zh(w), 14, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(2)));
                r.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) { spk.speakWord(w); }
                });
                cur.addView(r, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));
            }
        } else if (step == 1) {
            if (phr != null && phr.length() > 0) {
                cur.addView(tv("常用句型（" + phr.length() + "）", 16, C_GOLD, true), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(16)));
                for (int i = 0; i < phr.length(); i++) {
                    final JSONArray p = phr.optJSONArray(i);
                    if (p == null) continue;
                    final int pi = i;
                    LinearLayout r = col();
                    r.setPadding(dp(12), dp(8), dp(12), dp(8));
                    r.setBackground(rounded(C_CARD, 12, C_LINE));
                    TextView de = tv("🔊 " + p.optString(0, ""), 16, C_INK, true);
                    de.setOnClickListener(new View.OnClickListener() {
                        @Override public void onClick(View v) { spk.speakP(Data.phraseIndex(ui, pi), p.optString(0, "")); }
                    });
                    r.addView(de);
                    r.addView(tv(p.optString(1, ""), 13, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(2)));
                    cur.addView(r, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));
                }
            } else {
                cur.addView(tv("这一课没有句型卡。", 15, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(16)));
            }
        } else if (step == 2) {
            JSONArray grams = u.optJSONArray("gram");
            cur.addView(tv("语法点", 16, C_GOLD, true), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(16)));
            if (grams != null && grams.length() > 0) {
                for (int i = 0; i < grams.length(); i++) {
                    cur.addView(tv("· " + grams.optString(i, ""), 15, C_INK, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(4)));
                }
            } else {
                cur.addView(tv("这个单元没有关联的语法点。", 14, C_MUTED, false));
            }
            List<Integer> vs = Data.unitVideoIdx(u.optString("id", ""));
            if (!vs.isEmpty()) {
                cur.addView(tv("视频要点（" + vs.size() + "）", 16, C_GOLD, true), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(18)));
                for (int i = 0; i < vs.size(); i++) {
                    final int vi = vs.get(i);
                    JSONObject v = Data.videos.optJSONObject(vi);
                    if (v == null) continue;
                    LinearLayout r = col();
                    r.setPadding(dp(12), dp(10), dp(12), dp(10));
                    r.setBackground(rounded(C_CARD, 12, C_LINE));
                    r.addView(tv("🎬 " + v.optString("ti", ""), 15, C_INK, true));
                    r.addView(tv(v.optString("ut", "") + " · " + v.optString("uz", "") + " · " + Math.round(v.optDouble("du", 0)) + " 秒", 12, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(2)));
                    Button tr = button("📝 逐句转写", C_CARD, C_INK);
                    tr.setBackground(rounded(C_CARD, 12, C_LINE));
                    tr.setOnClickListener(new View.OnClickListener() {
                        @Override public void onClick(View vv) { vidIdx = vi; route(); }
                    });
                    r.addView(tr, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(40), dp(8)));
                    cur.addView(r, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));
                }
            }
        } else if (step == 3) {
            cur.addView(tv("三层测试", 16, C_GOLD, true), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(16)));
            cur.addView(tv("第一次 · 选词义\n第二次 · 看语境\n第三次 · 裸回忆\n三轮都过了才算熟记。", 14, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(6)));
            Button start = button("开始三层测试（" + ws.length + " 词）", C_GREEN, 0xFFFFFFFF);
            start.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { openTest("word", u.optString("id", "")); }
            });
            cur.addView(start, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(46), dp(16)));
            Button lst = button("🎧 听力测试这一课", C_CARD, C_INK);
            lst.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { openTest("listen", u.optString("id", "")); }
            });
            cur.addView(lst, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(44), dp(8)));
        } else {
            String w0 = "";
            for (int i = 0; i < Math.min(3, ws.length); i++) { if (i > 0) w0 += " / "; w0 += Data.term(ws[i]); }
            String p0 = (phr != null && phr.length() > 0) ? phr.optJSONArray(0) == null ? "" : phr.optJSONArray(0).optString(0, "") : "";
            cur.addView(tv("生活任务", 16, C_GOLD, true), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(16)));
            cur.addView(tv("① 用这几个词各说一句：" + w0 + "\n" + (p0.length() > 0 ? "② 用句型「" + p0 + "」跟人打个招呼 / 提个问题\n" : "") + "③ 读出声；读不顺就点 🔊 再听一遍", 14, C_INK, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(6)));
        }

        LinearLayout foot = row();
        Button prev = button("← 上一步", C_CARD, C_INK);
        prev.setEnabled(step > 0);
        prev.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { unitStep = Math.max(0, unitStep - 1); route(); }
        });
        Button next = button("下一步 →", C_GREEN, 0xFFFFFFFF);
        next.setEnabled(step < 4);
        next.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { unitStep = Math.min(4, unitStep + 1); route(); }
        });
        LinearLayout.LayoutParams p1 = new LinearLayout.LayoutParams(0, dp(44), 1f);
        p1.topMargin = dp(18);
        LinearLayout.LayoutParams p2 = new LinearLayout.LayoutParams(0, dp(44), 1f);
        p2.topMargin = dp(18);
        p2.leftMargin = dp(8);
        foot.addView(prev, p1);
        foot.addView(next, p2);
        cur.addView(foot);
    }

    // ================================================================ 视频逐句转写
    static String mmss(double sec) {
        int s = (int) Math.round(sec);
        int m = s / 60;
        int r = s % 60;
        return m + ":" + (r < 10 ? "0" : "") + r;
    }

    void showTranscript() {
        Data.loadSg(this);
        JSONObject v = Data.videos.optJSONObject(vidIdx);
        if (v == null) { vidIdx = -1; route(); return; }
        topTitle.setText(v.optString("ti", ""));
        topSub.setText(v.optString("lv", "") + " · " + v.optString("sc", ""));
        startScreen();

        cur.addView(tv(v.optString("ut", "") + " · " + v.optString("uz", ""), 18, C_INK, true));
        cur.addView(tv(Math.round(v.optDouble("du", 0)) + " 秒 · " + v.optString("cr", "") + " / " + v.optString("ls", ""), 12, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(4)));
        cur.addView(tv("视频里讲到的每句话（自动转写，可能有小错）", 12, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(2)));

        JSONArray sg = Data.sg == null ? null : Data.sg.optJSONArray(vidIdx);
        if (sg == null || sg.length() == 0) {
            cur.addView(tv("这条视频没有逐句转写。", 14, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(14)));
        } else {
            for (int i = 0; i < sg.length(); i++) {
                JSONArray ln = sg.optJSONArray(i);
                if (ln == null) continue;
                LinearLayout r = row();
                r.setPadding(dp(10), dp(8), dp(10), dp(8));
                r.setBackground(rounded(C_CARD, 12, C_LINE));
                TextView t = tv(mmss(ln.optDouble(0, 0)), 12, C_GOLD, true);
                t.setWidth(dp(46));
                r.addView(t);
                TextView tx = tv(ln.optString(2, ""), 15, C_INK, false);
                tx.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
                tx.setPadding(dp(6), 0, 0, 0);
                r.addView(tx);
                cur.addView(r, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(6)));
            }
        }

        Button back = button("← 返回视频要点", C_CARD, C_INK);
        back.setBackground(rounded(C_CARD, 12, C_LINE));
        back.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View vv) {
                vidIdx = -1;
                route();
            }
        });
        cur.addView(back, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(46), dp(18)));
    }

    // ================================================================ 同步
    String syncStatusText() {
        if (Sync.running) {
            String a = Sync.address();
            return "接收已开启 · " + (a.length() == 0 ? "（没连上 WiFi？）" : a);
        }
        return "接收未开启";
    }

    String syncMsgText() {
        String m = syncMsg;
        if (Sync.lastMsg != null && Sync.lastMsg.length() > 0) {
            if (m.length() > 0) m = m + "\n";
            m = m + Sync.lastMsg;
        }
        return m;
    }

    void showSync() {
        topTitle.setText("同步");
        topSub.setText("局域网 8787");
        startScreen();
        syncSeq++;
        final int seq = syncSeq;

        LinearLayout card = col();
        card.setPadding(dp(14), dp(14), dp(14), dp(14));
        card.setBackground(rounded(C_CARD, 14, C_LINE));
        card.addView(tv("本机作为接收端", 12, C_GOLD, true));
        syncStatus = tv(syncStatusText(), 16, C_INK, true);
        card.addView(syncStatus, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(6)));
        card.addView(tv("开启后本机在 8787 端口等对方推送。把上面的地址填到另一台设备的「对方地址」，点「推送给对方」。", 12, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(6)));
        cur.addView(card, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(10)));

        LinearLayout srow = row();
        Button on = button("开启接收", C_GREEN, 0xFFFFFFFF);
        on.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                Sync.start(StudyActivity.this);
                syncMsg = "接收已开启";
                route();
            }
        });
        srow.addView(on, new LinearLayout.LayoutParams(0, dp(44), 1f));
        Button off = button("关闭接收", C_CARD, C_INK);
        off.setBackground(rounded(C_CARD, 12, C_LINE));
        off.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                Sync.stop();
                syncMsg = "接收已关闭";
                route();
            }
        });
        LinearLayout.LayoutParams olp = new LinearLayout.LayoutParams(0, dp(44), 1f);
        olp.leftMargin = dp(8);
        srow.addView(off, olp);
        cur.addView(srow, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));

        cur.addView(tv("对方地址", 12, C_GOLD, true), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(16)));
        final EditText host = new EditText(this);
        host.setText(syncHost);
        host.setHint("192.168.1.23:8787");
        host.setTextSize(16);
        host.setSingleLine(true);
        host.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        cur.addView(host, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(4)));

        LinearLayout crow = row();
        Button pull = button("从对方拉取", C_GREEN, 0xFFFFFFFF);
        pull.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                final String h = host.getText().toString().trim();
                syncHost = h;
                if (h.length() == 0) { syncMsg = "先填对方地址"; route(); return; }
                syncMsg = "正在拉取…";
                route();
                new Thread(new Runnable() {
                    @Override
                    public void run() {
                        String err0;
                        int n = -1;
                        try {
                            String json = Sync.pull(h);
                            n = Sync.apply(StudyActivity.this, json);
                            err0 = null;
                        } catch (Exception e) {
                            err0 = e.getMessage();
                        }
                        final String err = err0;
                        final int fn = n;
                        runOnUiThread(new Runnable() {
                            @Override
                            public void run() {
                                if (err != null) syncMsg = "拉取失败：" + err;
                                else if (fn < 0) syncMsg = "对方数据格式不对";
                                else syncMsg = "拉取成功，现在共 " + fn + " 条进度";
                                if ("sync".equals(mode)) route();
                            }
                        });
                    }
                }).start();
            }
        });
        crow.addView(pull, new LinearLayout.LayoutParams(0, dp(44), 1f));
        Button push = button("推送给对方", C_GOLD, 0xFFFFFFFF);
        push.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                final String h = host.getText().toString().trim();
                syncHost = h;
                if (h.length() == 0) { syncMsg = "先填对方地址"; route(); return; }
                syncMsg = "正在推送…";
                route();
                new Thread(new Runnable() {
                    @Override
                    public void run() {
                        String err0;
                        try {
                            Sync.push(h, Sync.payload(StudyActivity.this));
                            err0 = null;
                        } catch (Exception e) {
                            err0 = e.getMessage();
                        }
                        final String err = err0;
                        runOnUiThread(new Runnable() {
                            @Override
                            public void run() {
                                if (err != null) syncMsg = "推送失败：" + err;
                                else syncMsg = "已推送给对方（对方需要先「开启接收」）";
                                if ("sync".equals(mode)) route();
                            }
                        });
                    }
                }).start();
            }
        });
        LinearLayout.LayoutParams plp = new LinearLayout.LayoutParams(0, dp(44), 1f);
        plp.leftMargin = dp(8);
        crow.addView(push, plp);
        cur.addView(crow, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(10)));

        syncMsgView = tv(syncMsgText(), 13, C_MUTED, false);
        cur.addView(syncMsgView, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(14)));

        cur.addView(tv("两台设备连同一个 WiFi：A 手机点「开启接收」并把地址念给 B，B 在「对方地址」填这个地址，点「从对方拉取」或「推送给对方」即可。同步只传学习进度，不传词库。", 12, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(10)));

        final android.os.Handler h = new android.os.Handler();
        Runnable r = new Runnable() {
            @Override
            public void run() {
                if (seq != syncSeq || isFinishing()) return;
                if (syncStatus != null) syncStatus.setText(syncStatusText());
                if (syncMsgView != null) syncMsgView.setText(syncMsgText());
                h.postDelayed(this, 1500);
            }
        };
        h.postDelayed(r, 1500);
    }

    // ================================================================ 词库
    void wordRow(int w) {
        final int ww = w;
        LinearLayout r = col();
        r.setPadding(dp(12), dp(9), dp(12), dp(9));
        r.setBackground(rounded(C_CARD, 12, C_LINE));
        r.addView(tv("🔊 " + Data.emoji(w) + " " + Data.term(w), 16, C_INK, true));
        r.addView(tv(Data.zh(w), 13, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(2)));
        r.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) { spk.speakWord(ww); }
        });
        cur.addView(r, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(6)));
    }

    void showVocab() {
        if (vocabTheme != null) { showThemeWords(); return; }
        topTitle.setText("词库");
        topSub.setText(Data.count() + " 词");
        startScreen();

        // 搜索
        LinearLayout sr = row();
        final EditText et = new EditText(this);
        et.setText(vocabQuery);
        et.setHint("搜德语或中文…");
        et.setTextSize(16);
        et.setSingleLine(true);
        et.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        sr.addView(et);
        Button go = button("搜索", C_GREEN, 0xFFFFFFFF);
        go.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                vocabQuery = et.getText().toString().trim();
                vocabSearched = true;
                vocabLimit = 200;
                route();
            }
        });
        LinearLayout.LayoutParams glp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, dp(44));
        glp.leftMargin = dp(8);
        sr.addView(go, glp);
        cur.addView(sr, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(6)));

        // 等级
        LinearLayout chips = row();
        final String[] lv = {"全部", "A1", "A2", "B1", "B2"};
        for (int i = 0; i < lv.length; i++) {
            final String code = i == 0 ? "" : lv[i];
            final boolean on = code.equals(vocabLevel);
            Button b = button(lv[i], on ? C_GREEN : C_CARD, on ? 0xFFFFFFFF : C_INK);
            b.setBackground(rounded(on ? C_GREEN : C_CARD, 12, C_LINE));
            b.setTextSize(14);
            b.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    vocabLevel = code;
                    vocabSearched = false;
                    vocabLimit = 200;
                    route();
                }
            });
            LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(0, dp(40), 1f);
            if (i > 0) cp.leftMargin = dp(6);
            chips.addView(b, cp);
        }
        cur.addView(chips, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(10)));

        Button th = button("📂 按主题浏览（" + Data.themes.length() + "）", C_CARD, C_INK);
        th.setBackground(rounded(C_CARD, 12, C_LINE));
        th.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                vocabTheme = "";
                vocabSearched = false;
                route();
            }
        });
        cur.addView(th, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(44), dp(10)));

        List<Integer> list = new ArrayList<Integer>();
        if (vocabSearched) {
            String q = vocabQuery.toLowerCase(Locale.GERMAN);
            if (q.length() == 0) {
                cur.addView(tv("请输入关键词", 14, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(14)));
                return;
            }
            for (int i = 0; i < Data.count(); i++) {
                if (Data.term(i).toLowerCase(Locale.GERMAN).contains(q) || Data.zh(i).contains(vocabQuery)) list.add(i);
            }
            cur.addView(tv("搜到 " + list.size() + " 个" + (list.size() > vocabLimit ? "（显示前 " + vocabLimit + " 个）" : ""), 13, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(12)));
        } else {
            list = Data.levelWords(vocabLevel);
            cur.addView(tv((vocabLevel.length() == 0 ? "全部" : vocabLevel) + " · " + list.size() + " 个词" + (list.size() > vocabLimit ? "（显示前 " + vocabLimit + " 个）" : ""), 13, C_MUTED, false), lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(12)));
        }
        int n = Math.min(vocabLimit, list.size());
        for (int k = 0; k < n; k++) wordRow(list.get(k));
        if (list.size() > n) {
            Button more = button("再看 200 个", C_GOLD, 0xFFFFFFFF);
            more.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    vocabLimit += 200;
                    route();
                }
            });
            cur.addView(more, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(46), dp(14)));
        }
    }

    void showThemeWords() {
        startScreen();
        if (vocabTheme.length() == 0) {
            topTitle.setText("按主题浏览");
            topSub.setText(Data.themes.length() + " 个主题");
            List<String> keys = new ArrayList<String>();
            Iterator<String> it = Data.themes.keys();
            while (it.hasNext()) keys.add(it.next());
            Collections.sort(keys);
            for (int i = 0; i < keys.size(); i++) {
                final String k = keys.get(i);
                JSONObject o = Data.themes.optJSONObject(k);
                if (o == null) continue;
                int cnt = Data.themeWords(k).size();
                LinearLayout r = row();
                r.setPadding(dp(14), dp(12), dp(14), dp(12));
                r.setBackground(rounded(C_CARD, 14, C_LINE));
                r.addView(tv(o.optString("emoji", "📘"), 22, C_INK, false));
                TextView zh = tv(" " + o.optString("zh", k), 16, C_INK, true);
                zh.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
                r.addView(zh);
                r.addView(tv(cnt + " 词 ›", 13, C_MUTED, false));
                r.setOnClickListener(new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        vocabTheme = k;
                        vocabLimit = 200;
                        route();
                    }
                });
                cur.addView(r, lp(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, dp(8)));
            }
        } else {
            JSONObject o = Data.themes.optJSONObject(vocabTheme);
            topTitle.setText(o == null ? vocabTheme : o.optString("zh", vocabTheme));
            List<Integer> list = Data.themeWords(vocabTheme);
            topSub.setText(list.size() + " 词");
            int n = Math.min(vocabLimit, list.size());
            for (int k = 0; k < n; k++) wordRow(list.get(k));
            if (list.size() > n) {
                Button more = button("再看 200 个", C_GOLD, 0xFFFFFFFF);
                more.setOnClickListener(new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        vocabLimit += 200;
                        route();
                    }
                });
                cur.addView(more, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(46), dp(14)));
            }
        }
        Button back = button("← 返回词库", C_CARD, C_INK);
        back.setBackground(rounded(C_CARD, 12, C_LINE));
        back.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                vocabTheme = null;
                route();
            }
        });
        cur.addView(back, lp(LinearLayout.LayoutParams.MATCH_PARENT, dp(46), dp(18)));
    }
}
