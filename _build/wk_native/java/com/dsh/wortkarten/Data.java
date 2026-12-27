package com.dsh.wortkarten;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.AssetManager;
import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * 原生版数据层：从 assets/wk.json 读词库 / 书库，用 SharedPreferences 存学习进度。
 */
public class Data {
    public static JSONArray words = new JSONArray();
    public static JSONArray units = new JSONArray();
    public static JSONObject themes = new JSONObject();
    public static JSONArray books = new JSONArray();
    public static JSONArray scenes = new JSONArray();
    public static JSONArray gram = new JSONArray();
    public static JSONArray videos = new JSONArray();
    public static JSONObject handbook = new JSONObject();
    public static JSONObject conj = new JSONObject();
    public static JSONObject senses = new JSONObject();
    public static JSONArray lesen = new JSONArray();
    private static boolean loaded = false;

    public static final int DAILY = 20;

    public static synchronized void load(Context c) {
        if (loaded) return;
        loaded = true;
        try {
            AssetManager am = c.getAssets();
            InputStream in = am.open("wk.json");
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[1 << 16];
            int n;
            while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
            in.close();
            JSONObject root = new JSONObject(new String(bo.toByteArray(), "UTF-8"));
            JSONArray w = root.optJSONArray("words");
            JSONArray u = root.optJSONArray("units");
            JSONArray b = root.optJSONArray("books");
            JSONObject t = root.optJSONObject("themes");
            if (w != null) words = w;
            if (u != null) units = u;
            if (b != null) books = b;
            if (t != null) themes = t;
            JSONArray sc = root.optJSONArray("scenes");
            JSONArray gr = root.optJSONArray("gram");
            JSONArray vi = root.optJSONArray("videos");
            if (sc != null) scenes = sc;
            if (gr != null) gram = gr;
            if (vi != null) videos = vi;
            JSONObject hb = root.optJSONObject("handbook");
            if (hb != null) handbook = hb;
            JSONObject cj = root.optJSONObject("conj");
            if (cj != null) conj = cj;
            JSONObject sn = root.optJSONObject("senses");
            if (sn != null) senses = sn;
            JSONArray ls = root.optJSONArray("lesen");
            if (ls != null) lesen = ls;
        } catch (Exception e) {
            // 保持空数据，界面会显示 0 词
        }
    }

    // ---------------- 词 ----------------
    public static int count() { return words.length(); }

    public static String w(int idx, int col) {
        try {
            JSONArray a = words.getJSONArray(idx);
            String s = a.optString(col, "");
            return s == null ? "" : s;
        } catch (Exception e) {
            return "";
        }
    }

    public static String term(int i) { return w(i, 0); }
    public static String forms(int i) { String f = w(i, 1); return "—".equals(f) ? "" : f; }
    public static String zh(int i) { return w(i, 2); }
    public static String ex(int i) { return w(i, 3); }
    public static String exZh(int i) { return w(i, 4); }
    public static String emoji(int i) { return w(i, 7); }

    /** 动词变位：{p:[ich,du,er,wir,ihr,sie], pr:过去式, pp:第二分词, r:规则}；非动词返回 null */
    public static JSONObject conjOf(int i) { return conj.optJSONObject(String.valueOf(i)); }

    static String posZh(String p) {
        if ("n".equals(p)) return "名词";
        if ("v".equals(p)) return "动词";
        if ("adj".equals(p)) return "形容词";
        if ("adv".equals(p)) return "副词";
        if ("phrase".equals(p)) return "短语";
        if ("other".equals(p)) return "其他";
        return "";
    }

    static String kindZh(String k) {
        if ("verb_sep".equals(k)) return "可分动词";
        if ("verb_insep".equals(k)) return "不可分动词";
        if ("adj_suffix".equals(k)) return "带后缀形容词";
        if ("adj_un".equals(k)) return "un- 否定形容词";
        if ("person".equals(k)) return "人称名词";
        if ("phrase".equals(k)) return "固定短语";
        if ("abstract".equals(k)) return "抽象名词";
        return "";
    }

    /** 详解：优先词条 note；没有就用 词性/词形/主题 兜底 */
    public static String detail(int i) {
        String note = w(i, 8).trim();
        if (note.length() > 0) return note;
        StringBuilder sb = new StringBuilder();
        String kz = kindZh(w(i, 10)), pz = posZh(w(i, 9));
        if (kz.length() > 0 || pz.length() > 0) {
            sb.append(kz);
            if (kz.length() > 0 && pz.length() > 0) sb.append("（").append(pz).append("）");
            else sb.append(pz);
        }
        String f = forms(i);
        if (f.length() > 0) {
            if (sb.length() > 0) sb.append(" · ");
            sb.append(f);
        }
        try {
            JSONObject th = themes.optJSONObject(w(i, 6));
            if (th != null) {
                String z = th.optString("zh", "");
                if (z.length() > 0) {
                    if (sb.length() > 0) sb.append(" · ");
                    sb.append("主题：").append(z);
                }
            }
        } catch (Exception e) { }
        return sb.toString();
    }

    // ---------------- 偏好 ----------------
    public static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("wk", Context.MODE_PRIVATE);
    }

    public static String today() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    public static boolean ttsOn(Context c) { return prefs(c).getBoolean("tts", true); }
    public static float rate(Context c) { return prefs(c).getFloat("rate", 0.9f); }
    public static int fontSize(Context c) { return prefs(c).getInt("font", 17); }

    // ---------------- 今日 20 词 ----------------
    public static int[] dailyIds(Context c) {
        SharedPreferences p = prefs(c);
        String td = today();
        String raw = p.getString("daily", "");
        if (raw.length() > 0) {
            try {
                JSONObject o = new JSONObject(raw);
                if (td.equals(o.optString("d", ""))) {
                    JSONArray a = o.optJSONArray("ids");
                    if (a != null && a.length() > 0) {
                        int[] r = new int[a.length()];
                        for (int i = 0; i < r.length; i++) r[i] = a.optInt(i);
                        return r;
                    }
                }
            } catch (Exception e) { }
        }
        Set<String> mastered = p.getStringSet("mastered", new HashSet<String>());
        Set<String> review = p.getStringSet("review", new HashSet<String>());
        List<Integer> ids = new ArrayList<Integer>();
        List<Integer> rev = new ArrayList<Integer>();
        for (String s : review) {
            try {
                int i = Integer.parseInt(s);
                if (i >= 0 && i < count()) rev.add(i);
            } catch (Exception e) { }
        }
        Collections.sort(rev);
        for (int i : rev) {
            if (ids.size() >= 8) break;
            ids.add(i);
        }
        for (int i = 0; i < count() && ids.size() < DAILY; i++) {
            String k = String.valueOf(i);
            if (mastered.contains(k) || review.contains(k)) continue;
            if (ids.contains(Integer.valueOf(i))) continue;
            ids.add(i);
        }
        JSONArray a = new JSONArray();
        for (int i : ids) a.put(i);
        try {
            JSONObject o = new JSONObject();
            o.put("d", td);
            o.put("ids", a);
            o.put("done", new JSONArray());
            p.edit().putString("daily", o.toString()).apply();
        } catch (Exception e) { }
        int[] r = new int[ids.size()];
        for (int i = 0; i < r.length; i++) r[i] = ids.get(i);
        return r;
    }

    public static void mark(Context c, int idx, boolean known) {
        SharedPreferences p = prefs(c);
        Set<String> mastered = new HashSet<String>(p.getStringSet("mastered", new HashSet<String>()));
        Set<String> review = new HashSet<String>(p.getStringSet("review", new HashSet<String>()));
        String k = String.valueOf(idx);
        if (known) {
            mastered.add(k);
            review.remove(k);
        } else {
            review.add(k);
            mastered.remove(k);
        }
        String raw = p.getString("daily", "");
        try {
            JSONObject o = new JSONObject(raw);
            JSONArray done = o.optJSONArray("done");
            if (done == null) done = new JSONArray();
            boolean has = false;
            for (int i = 0; i < done.length(); i++) if (done.optInt(i) == idx) has = true;
            if (!has) done.put(idx);
            o.put("done", done);
            raw = o.toString();
        } catch (Exception e) { }
        p.edit().putStringSet("mastered", mastered).putStringSet("review", review)
                .putString("daily", raw).apply();
    }

    public static boolean isDone(Context c, int idx) {
        try {
            JSONObject o = new JSONObject(prefs(c).getString("daily", ""));
            JSONArray done = o.optJSONArray("done");
            if (done != null) for (int i = 0; i < done.length(); i++) if (done.optInt(i) == idx) return true;
        } catch (Exception e) { }
        return false;
    }

    public static int doneCount(Context c) {
        try {
            JSONObject o = new JSONObject(prefs(c).getString("daily", ""));
            JSONArray done = o.optJSONArray("done");
            return done == null ? 0 : done.length();
        } catch (Exception e) {
            return 0;
        }
    }

    public static int masteredCount(Context c) {
        return prefs(c).getStringSet("mastered", new HashSet<String>()).size();
    }

    public static int reviewCount(Context c) {
        return prefs(c).getStringSet("review", new HashSet<String>()).size();
    }

    public static void reset(Context c) {
        prefs(c).edit().remove("mastered").remove("review").remove("daily").apply();
    }

    // ---------------- 单元 / 情景 / 语法 辅助 ----------------
    public static JSONObject unit(int i) {
        try { return units.optJSONObject(i); } catch (Exception e) { return null; }
    }

    /** 这个单元里有哪些词（words[i][5] == unitId） */
    public static int[] unitWords(String unitId) {
        List<Integer> l = new ArrayList<Integer>();
        for (int i = 0; i < count(); i++) {
            if (unitId != null && unitId.equals(w(i, 5))) l.add(i);
        }
        int[] r = new int[l.size()];
        for (int i = 0; i < r.length; i++) r[i] = l.get(i);
        return r;
    }

    /** 单元常用句型在 audio/p/ 里的编号（units 顺序、phrases 顺序） */
    public static int phraseIndex(int unitIdx, int phrIdx) {
        int n = 0;
        for (int u = 0; u < units.length(); u++) {
            JSONObject o = unit(u);
            JSONArray p = o == null ? null : o.optJSONArray("phrases");
            int c = p == null ? 0 : p.length();
            if (u == unitIdx) return n + phrIdx;
            n += c;
        }
        return -1;
    }

    /** 情景台词在 audio/s/ 里的编号（每个情景：lines 再 phr，顺序同网页版 audioMap） */
    public static int sceneLineIndex(int sceneIdx, int lineIdx) {
        return sceneIndexBase(sceneIdx) + lineIdx;
    }

    public static int scenePhrIndex(int sceneIdx, int phrIdx) {
        int base = sceneIndexBase(sceneIdx);
        JSONObject sc = scene(sceneIdx);
        JSONArray lines = sc == null ? null : sc.optJSONArray("lines");
        return base + (lines == null ? 0 : lines.length()) + phrIdx;
    }

    private static int sceneIndexBase(int sceneIdx) {
        int n = 0;
        for (int s = 0; s < scenes.length(); s++) {
            JSONObject sc = scene(s);
            if (s == sceneIdx) return n;
            JSONArray lines = sc == null ? null : sc.optJSONArray("lines");
            JSONArray phr = sc == null ? null : sc.optJSONArray("phr");
            n += (lines == null ? 0 : lines.length()) + (phr == null ? 0 : phr.length());
        }
        return -1;
    }

    public static JSONObject scene(int i) {
        try { return scenes.optJSONObject(i); } catch (Exception e) { return null; }
    }

    /** 某个单元的视频要点（videos[i].un == unitId） */
    public static List<JSONObject> unitVideos(String unitId) {
        List<JSONObject> l = new ArrayList<JSONObject>();
        for (int i = 0; i < videos.length(); i++) {
            JSONObject v = videos.optJSONObject(i);
            if (v != null && unitId != null && unitId.equals(v.optString("un", ""))) l.add(v);
        }
        return l;
    }

    /** 同 unitVideos，但返回在 videos 里的下标（逐句转写按这个下标取） */
    public static List<Integer> unitVideoIdx(String unitId) {
        List<Integer> l = new ArrayList<Integer>();
        for (int i = 0; i < videos.length(); i++) {
            JSONObject v = videos.optJSONObject(i);
            if (v != null && unitId != null && unitId.equals(v.optString("un", ""))) l.add(i);
        }
        return l;
    }

    /** 词的等级：单元号 "A1-3" → A1；"X-B2" → B2（和网页版 scopeWords 一致） */
    public static String levelOf(int i) {
        String u = w(i, 5);
        if (u.startsWith("X-")) return u.substring(2);
        int k = u.indexOf('-');
        return k > 0 ? u.substring(0, k) : u;
    }

    /** 某等级的全部词下标 */
    public static List<Integer> levelWords(String lvl) {
        List<Integer> l = new ArrayList<Integer>();
        for (int i = 0; i < count(); i++) if (lvl == null || lvl.length() == 0 || lvl.equals(levelOf(i))) l.add(i);
        return l;
    }

    /** 某主题的全部词下标 */
    public static List<Integer> themeWords(String theme) {
        List<Integer> l = new ArrayList<Integer>();
        for (int i = 0; i < count(); i++) if (theme != null && theme.equals(w(i, 6))) l.add(i);
        return l;
    }

    // ---------------- 视频逐句转写（懒加载 assets/sg.json） ----------------
    public static JSONArray sg = null;

    public static synchronized void loadSg(Context c) {
        if (sg != null) return;
        try {
            AssetManager am = c.getAssets();
            InputStream in = am.open("sg.json");
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[1 << 16];
            int n;
            while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
            in.close();
            sg = new JSONArray(new String(bo.toByteArray(), "UTF-8"));
        } catch (Exception e) {
            sg = new JSONArray();
        }
    }
}
