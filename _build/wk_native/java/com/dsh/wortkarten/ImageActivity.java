package com.dsh.wortkarten;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.ColorMatrix;
import android.graphics.ColorMatrixColorFilter;
import android.graphics.Matrix;
import android.os.Bundle;
import android.text.TextUtils;
import android.view.GestureDetector;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.ScaleGestureDetector;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

import java.io.InputStream;

/** 看图：assets/img/lib/<bi>/<page>.webp，点击左右翻页，双击/双指缩放，拖动，亮度 +25% */
public class ImageActivity extends Activity {
    private int bi, pages, page;
    private ImageView iv;
    private TextView pos;
    private float scale = 1f, tx = 0f, ty = 0f, baseScale = 1f;
    private ScaleGestureDetector scaleDet;
    private GestureDetector gest;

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
        try {
            pages = Integer.parseInt(book == null ? "0" : book.optString("img", "0"));
        } catch (Exception e) {
            pages = 0;
        }
        if (pages <= 0) { finish(); return; }
        page = Data.prefs(this).getInt("img_" + bi, 1);
        if (page < 1) page = 1;
        if (page > pages) page = pages;

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xFF17181A);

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

        TextView t1 = new TextView(this);
        t1.setText(title);
        t1.setTextSize(13);
        t1.setTextColor(0xFF2F2A20);
        t1.setSingleLine(true);
        t1.setEllipsize(TextUtils.TruncateAt.END);
        t1.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        t1.setPadding(dp(8), 0, dp(8), 0);
        top.addView(t1);

        pos = new TextView(this);
        pos.setText(page + " / " + pages);
        pos.setTextSize(13);
        pos.setTextColor(0xFF7A6F5C);
        pos.setPadding(dp(6), 0, dp(6), 0);
        top.addView(pos);

        Button prev = smallBtn("◀");
        prev.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { go(-1); }
        });
        top.addView(prev);
        Button next = smallBtn("▶");
        next.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { go(1); }
        });
        top.addView(next);
        root.addView(top);

        iv = new ImageView(this);
        iv.setScaleType(ImageView.ScaleType.MATRIX);
        iv.setBackgroundColor(0xFF17181A);
        try {
            ColorMatrix cm = new ColorMatrix(new float[]{
                    1.25f, 0, 0, 0, 0,
                    0, 1.25f, 0, 0, 0,
                    0, 0, 1.25f, 0, 0,
                    0, 0, 0, 1, 0});
            iv.setColorFilter(new ColorMatrixColorFilter(cm));
        } catch (Exception e) { }
        root.addView(iv, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        setContentView(root);
        iv.addOnLayoutChangeListener(new View.OnLayoutChangeListener() {
            @Override public void onLayoutChange(View v, int l, int t, int r, int b, int ol, int ot, int or, int ob) {
                clampPan();
                applyMatrix();
            }
        });

        scaleDet = new ScaleGestureDetector(this, new ScaleGestureDetector.SimpleOnScaleGestureListener() {
            @Override
            public boolean onScale(ScaleGestureDetector d) {
                zoomTo(scale * d.getScaleFactor(), d.getFocusX(), d.getFocusY());
                return true;
            }
        });

        gest = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            @Override
            public boolean onSingleTapUp(MotionEvent e) {
                if (scale <= 1.01f) {
                    if (e.getX() < iv.getWidth() / 2f) go(-1); else go(1);
                }
                return true;
            }

            @Override
            public boolean onScroll(MotionEvent e1, MotionEvent e2, float dx, float dy) {
                if (scale > 1.01f) {
                    tx -= dx;
                    ty -= dy;
                    clampPan();
                    applyMatrix();
                    return true;
                }
                return false;
            }

            @Override
            public boolean onDoubleTap(MotionEvent e) {
                if (scale > 1.5f) {
                    scale = 1f; tx = 0f; ty = 0f;
                    applyMatrix();
                } else {
                    zoomTo(2.2f, e.getX(), e.getY());
                }
                return true;
            }
        });

        show(page);
    }

    /** 铺满屏幕的基准倍率：min(屏宽/图宽, 屏高/图高)，1 倍时整页都在屏幕里 */
    void computeBase() {
        android.graphics.drawable.Drawable dr = iv.getDrawable();
        int vw = iv.getWidth(), vh = iv.getHeight();
        if (dr == null || vw == 0 || vh == 0) return;
        float dw = dr.getIntrinsicWidth(), dh = dr.getIntrinsicHeight();
        if (dw > 0 && dh > 0) baseScale = Math.min(vw / dw, vh / dh);
    }

    /** 以屏幕坐标 (fx, fy) 为焦点缩放到 ns 倍（ns 是相对「整页铺满」的倍率） */
    void zoomTo(float ns, float fx, float fy) {
        if (ns < 1f) ns = 1f;
        if (ns > 5f) ns = 5f;
        computeBase();
        android.graphics.drawable.Drawable dr = iv.getDrawable();
        int vw = iv.getWidth(), vh = iv.getHeight();
        if (dr == null || vw == 0 || vh == 0) { scale = ns; return; }
        float dw = dr.getIntrinsicWidth(), dh = dr.getIntrinsicHeight();
        if (dw <= 0 || dh <= 0) { scale = ns; return; }
        float s = baseScale * scale;
        float px = (fx - (vw - dw * s) / 2f - tx) / s;
        float py = (fy - (vh - dh * s) / 2f - ty) / s;
        scale = ns;
        float s2 = baseScale * scale;
        tx = fx - (vw - dw * s2) / 2f - s2 * px;
        ty = fy - (vh - dh * s2) / 2f - s2 * py;
        if (scale <= 1.001f) { scale = 1f; tx = 0f; ty = 0f; }
        clampPan();
        applyMatrix();
    }

    void clampPan() {
        computeBase();
        android.graphics.drawable.Drawable dr = iv.getDrawable();
        if (dr == null) return;
        float s = baseScale * scale;
        float maxX = Math.max(0f, (dr.getIntrinsicWidth() * s - iv.getWidth()) / 2f);
        float maxY = Math.max(0f, (dr.getIntrinsicHeight() * s - iv.getHeight()) / 2f);
        if (tx > maxX) tx = maxX;
        if (tx < -maxX) tx = -maxX;
        if (ty > maxY) ty = maxY;
        if (ty < -maxY) ty = -maxY;
    }

    void applyMatrix() {
        computeBase();
        android.graphics.drawable.Drawable dr = iv.getDrawable();
        if (dr == null) return;
        int vw = iv.getWidth(), vh = iv.getHeight();
        if (vw == 0 || vh == 0) return;
        float dw = dr.getIntrinsicWidth(), dh = dr.getIntrinsicHeight();
        if (dw <= 0 || dh <= 0) return;
        float s = baseScale * scale;
        Matrix m = new Matrix();
        m.setScale(s, s);
        m.postTranslate((vw - dw * s) / 2f + tx, (vh - dh * s) / 2f + ty);
        iv.setImageMatrix(m);
    }

    void go(int d) {
        int p = page + d;
        if (p < 1 || p > pages) return;
        scale = 1f; tx = 0f; ty = 0f;
        show(p);
    }

    void show(final int p) {
        page = p;
        pos.setText(p + " / " + pages);
        Data.prefs(this).edit().putInt("img_" + bi, p).apply();
        new Thread(new Runnable() {
            @Override public void run() {
                Bitmap bm = null;
                try {
                    InputStream in = getAssets().open("img/lib/" + bi + "/" + p + ".webp");
                    BitmapFactory.Options b0 = new BitmapFactory.Options();
                    b0.inJustDecodeBounds = true;
                    BitmapFactory.decodeStream(in, null, b0);
                    in.close();
                    int sample = 1;
                    int mxd = Math.max(b0.outWidth, b0.outHeight);
                    while (mxd / sample > 4096) sample *= 2;
                    in = getAssets().open("img/lib/" + bi + "/" + p + ".webp");
                    BitmapFactory.Options b1 = new BitmapFactory.Options();
                    b1.inSampleSize = sample;
                    bm = BitmapFactory.decodeStream(in, null, b1);
                    in.close();
                } catch (Exception e) { }
                final Bitmap f = bm;
                runOnUiThread(new Runnable() {
                    @Override public void run() {
                        if (isFinishing()) return;
                        if (f != null) {
                            iv.setImageBitmap(f);
                            applyMatrix();
                        }
                    }
                });
            }
        }).start();
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        scaleDet.onTouchEvent(e);
        gest.onTouchEvent(e);
        return true;
    }
}
