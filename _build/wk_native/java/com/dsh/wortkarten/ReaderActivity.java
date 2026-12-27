package com.dsh.wortkarten;

import android.app.Activity;
import android.graphics.Typeface;
import android.os.Bundle;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONObject;

/** 文字阅读器：全屏滚动 + 字号 A−/A＋ + 进度保存（SharedPreferences: read_<bi> 百分比） */
public class ReaderActivity extends Activity {
    private int bi;
    private float fontSp = 17f;
    private int pct = 0;
    private ScrollView sv;
    private TextView body;
    private TextView pctText;

    int dp(float v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }

    Button smallBtn(String s) {
        Button b = new Button(this);
        b.setText(s);
        b.setTextSize(14);
        b.setTextColor(0xFF2F2A20);
        b.setAllCaps(false);
        b.setBackgroundColor(0xFFE8DABF);
        b.setPadding(dp(10), dp(4), dp(10), dp(4));
        b.setMinimumWidth(dp(44));
        b.setMinimumHeight(dp(40));
        return b;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Data.load(this);
        bi = getIntent().getIntExtra("bi", 0);
        JSONObject book = Data.books.optJSONObject(bi);
        String title = book == null ? "" : book.optString("t", "");
        String text = book == null ? "" : book.optString("text", "");
        fontSp = Data.fontSize(this);
        pct = Data.prefs(this).getInt("read_" + bi, 0);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xFFF1E6D0);

        LinearLayout top = new LinearLayout(this);
        top.setOrientation(LinearLayout.HORIZONTAL);
        top.setGravity(Gravity.CENTER_VERTICAL);
        top.setPadding(dp(8), dp(6), dp(8), dp(6));
        top.setBackgroundColor(0xFFF7EFDD);

        Button back = smallBtn("←");
        back.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { finish(); }
        });
        top.addView(back);

        LinearLayout titles = new LinearLayout(this);
        titles.setOrientation(LinearLayout.VERTICAL);
        titles.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        titles.setPadding(dp(8), 0, dp(8), 0);
        TextView t1 = new TextView(this);
        t1.setText(title);
        t1.setTextSize(13);
        t1.setTextColor(0xFF2F2A20);
        t1.setTypeface(Typeface.DEFAULT_BOLD);
        t1.setSingleLine(true);
        t1.setEllipsize(TextUtils.TruncateAt.END);
        titles.addView(t1);
        pctText = new TextView(this);
        pctText.setTextSize(11);
        pctText.setTextColor(0xFF7A6F5C);
        pctText.setText("已读 " + pct + "%");
        titles.addView(pctText);
        top.addView(titles);

        Button minus = smallBtn("A−");
        minus.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { setFont(fontSp - 1f); }
        });
        top.addView(minus);
        Button plus = smallBtn("A＋");
        plus.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { setFont(fontSp + 1f); }
        });
        top.addView(plus);
        root.addView(top);

        sv = new ScrollView(this);
        body = new TextView(this);
        body.setText(text.length() > 0 ? text : "（这本书没有文字版，试试看图）");
        body.setTextSize(fontSp);
        body.setTextColor(0xFF2F2A20);
        body.setLineSpacing(dp(4), 1f);
        body.setPadding(dp(16), dp(14), dp(16), dp(30));
        sv.addView(body);
        root.addView(sv, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        setContentView(root);

        sv.getViewTreeObserver().addOnScrollChangedListener(new ViewTreeObserver.OnScrollChangedListener() {
            @Override public void onScrollChanged() { updatePct(); }
        });

        // 恢复上次位置
        sv.post(new Runnable() {
            @Override public void run() {
                if (pct > 0) {
                    int max = Math.max(0, sv.getChildAt(0).getHeight() - sv.getHeight());
                    sv.scrollTo(0, (int) (max * pct / 100f));
                }
            }
        });
    }

    void setFont(float sp) {
        if (sp < 12f) sp = 12f;
        if (sp > 30f) sp = 30f;
        fontSp = sp;
        body.setTextSize(fontSp);
        Data.prefs(this).edit().putInt("font", (int) fontSp).apply();
    }

    void updatePct() {
        if (sv == null || sv.getChildCount() == 0) return;
        int max = sv.getChildAt(0).getHeight() - sv.getHeight();
        int y = sv.getScrollY();
        int p = max <= 0 ? 100 : Math.min(100, Math.round(100f * y / max));
        if (p != pct) {
            pct = p;
            pctText.setText("已读 " + p + "%");
            Data.prefs(this).edit().putInt("read_" + bi, p).apply();
        }
    }
}
