package com.dsh.wortkarten;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.util.Enumeration;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Map;
import java.util.Set;

/**
 * 局域网同步（端口 8787，协议和网页版一致）：
 *   GET  /ping   → {"ok":true,"app":"wortkarten"}
 *   GET  /state  → 本机进度（JSON）
 *   POST /state  → 对方推来的进度，立刻合并
 * 载荷同时带两套字段：
 *   mastered / review / read / img  —— 原生版自己用
 *   rec（网页版格式 [p,stage,due,last,n,k,f,u]）—— 给 HTML 版合并用
 */
public class Sync {
    public static final int PORT = 8787;

    private static ServerSocket server;
    private static Thread thread;
    public static volatile boolean running = false;
    public static volatile String published = "";
    public static volatile String lastMsg = "";

    // ---------------- 打包 ----------------
    public static String payload(Context c) {
        try {
            SharedPreferences p = Data.prefs(c);
            JSONObject o = new JSONObject();
            o.put("v", 2);
            o.put("app", "wortkarten");
            o.put("at", System.currentTimeMillis());

            Set<String> m = p.getStringSet("mastered", new HashSet<String>());
            Set<String> r = p.getStringSet("review", new HashSet<String>());
            JSONArray ma = new JSONArray();
            for (String s : m) ma.put(s);
            JSONArray ra = new JSONArray();
            for (String s : r) ra.put(s);
            o.put("mastered", ma);
            o.put("review", ra);

            // 网页版格式：rec[id] = [p, stage, due, last, n, k, f, u]
            JSONObject rec = new JSONObject();
            long now = System.currentTimeMillis();
            for (String s : m) {
                JSONArray a = new JSONArray();
                a.put(3); a.put(3); a.put(now + 7L * 86400000L); a.put(now);
                a.put(1); a.put(3); a.put(0); a.put(0);
                rec.put(s, a);
            }
            for (String s : r) {
                if (m.contains(s)) continue;
                JSONArray a = new JSONArray();
                a.put(0); a.put(0); a.put(now); a.put(0);
                a.put(1); a.put(0); a.put(1); a.put(0);
                rec.put(s, a);
            }
            o.put("n", rec.length());
            o.put("rec", rec);
            o.put("grec", new JSONObject());
            o.put("spell", new JSONObject());
            JSONObject st = new JSONObject();
            st.put("days", 0);
            st.put("last", "");
            o.put("streak", st);
            JSONObject td = new JSONObject();
            td.put("key", Data.today());
            td.put("words", Data.DAILY);
            td.put("xp", 0);
            td.put("queues", new JSONObject());
            td.put("wids", new JSONArray());
            o.put("today", td);

            // 阅读 / 看图进度
            JSONObject read = new JSONObject();
            JSONObject img = new JSONObject();
            Map<String, ?> all = p.getAll();
            for (String k : all.keySet()) {
                Object v = all.get(k);
                if (!(v instanceof Integer)) continue;
                if (k.startsWith("read_")) read.put(k.substring(5), v);
                else if (k.startsWith("img_")) img.put(k.substring(4), v);
            }
            o.put("read", read);
            o.put("img", img);
            return o.toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    // ---------------- 合并 ----------------
    /** 返回合并后的 已掌握+待复习 总条数；出错返回 -1 */
    public static int apply(Context c, String json) {
        try {
            JSONObject o = new JSONObject(json);
            SharedPreferences p = Data.prefs(c);
            Set<String> m = new HashSet<String>(p.getStringSet("mastered", new HashSet<String>()));
            Set<String> r = new HashSet<String>(p.getStringSet("review", new HashSet<String>()));
            int wordsBefore = m.size() + r.size();
            int readAdded = 0;

            JSONArray ma = o.optJSONArray("mastered");
            if (ma != null) {
                for (int i = 0; i < ma.length(); i++) {
                    String s = ma.optString(i, "");
                    if (s.length() > 0) { m.add(s); r.remove(s); }
                }
            }
            JSONArray ra = o.optJSONArray("review");
            if (ra != null) {
                for (int i = 0; i < ra.length(); i++) {
                    String s = ra.optString(i, "");
                    if (s.length() > 0 && !m.contains(s)) r.add(s);
                }
            }

            // 网页版格式
            JSONObject rec = o.optJSONObject("rec");
            if (rec != null) {
                Iterator<String> it = rec.keys();
                while (it.hasNext()) {
                    String id = it.next();
                    JSONArray a = rec.optJSONArray(id);
                    if (a == null) continue;
                    int pts = a.optInt(0, 0);
                    if (pts >= 3) { m.add(id); r.remove(id); }
                    else if (a.optInt(4, 0) > 0 && !m.contains(id)) r.add(id);
                }
            }

            SharedPreferences.Editor e = p.edit();
            e.putStringSet("mastered", m).putStringSet("review", r);

            JSONObject read = o.optJSONObject("read");
            if (read != null) {
                Iterator<String> it = read.keys();
                while (it.hasNext()) {
                    String k = it.next();
                    int v = read.optInt(k, 0);
                    if (v > p.getInt("read_" + k, 0)) { e.putInt("read_" + k, v); readAdded++; }
                }
            }
            JSONObject img = o.optJSONObject("img");
            if (img != null) {
                Iterator<String> it = img.keys();
                while (it.hasNext()) {
                    String k = it.next();
                    int v = img.optInt(k, 0);
                    if (v > p.getInt("img_" + k, 0)) { e.putInt("img_" + k, v); readAdded++; }
                }
            }
            e.apply();
            lastMsg = "合并完成：词 " + (m.size() + r.size() - wordsBefore) + " 条新增，阅读/看图 " + readAdded + " 条";
            return m.size() + r.size();
        } catch (Exception ex) {
            lastMsg = "数据格式不对：" + ex.getMessage();
            return -1;
        }
    }

    // ---------------- 本机 IP ----------------
    public static String localIp() {
        try {
            Enumeration<NetworkInterface> es = NetworkInterface.getNetworkInterfaces();
            while (es.hasMoreElements()) {
                NetworkInterface ni = es.nextElement();
                if (!ni.isUp() || ni.isLoopback()) continue;
                Enumeration<InetAddress> as = ni.getInetAddresses();
                while (as.hasMoreElements()) {
                    InetAddress a = as.nextElement();
                    if (a instanceof Inet4Address && !a.isLoopbackAddress()) {
                        String ip = a.getHostAddress();
                        if (ip != null && ip.startsWith("192.168.")) return ip;
                    }
                }
            }
            es = NetworkInterface.getNetworkInterfaces();
            while (es.hasMoreElements()) {
                NetworkInterface ni = es.nextElement();
                if (!ni.isUp() || ni.isLoopback()) continue;
                Enumeration<InetAddress> as = ni.getInetAddresses();
                while (as.hasMoreElements()) {
                    InetAddress a = as.nextElement();
                    if (a instanceof Inet4Address && !a.isLoopbackAddress()) return a.getHostAddress();
                }
            }
        } catch (Exception e) { }
        return "";
    }

    public static String address() {
        String ip = localIp();
        return ip.length() == 0 ? "" : ip + ":" + PORT;
    }

    // ---------------- 接收服务 ----------------
    public static synchronized void start(final Context ctx) {
        if (running) return;
        running = true;
        final Context app = ctx.getApplicationContext();
        published = payload(app);
        thread = new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    server = new ServerSocket(PORT);
                    while (running) {
                        final Socket s = server.accept();
                        Thread t = new Thread(new Runnable() {
                            @Override
                            public void run() { handle(app, s); }
                        });
                        t.setDaemon(true);
                        t.start();
                    }
                } catch (Exception e) {
                    running = false;
                }
            }
        });
        thread.setDaemon(true);
        thread.start();
    }

    public static synchronized void stop() {
        running = false;
        if (server != null) {
            try { server.close(); } catch (Exception e) { }
            server = null;
        }
    }

    private static String readLine(InputStream in) throws Exception {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        int ch;
        while ((ch = in.read()) != -1) {
            if (ch == '\n') break;
            if (ch != '\r') bos.write(ch);
            if (bos.size() > 8192) break;
        }
        return new String(bos.toByteArray(), "UTF-8");
    }

    private static void handle(Context app, Socket c) {
        try {
            c.setSoTimeout(8000);
            InputStream in = c.getInputStream();
            String req = readLine(in);
            if (req == null || req.length() == 0) return;
            String[] parts = req.split(" ");
            String method = parts.length > 0 ? parts[0] : "GET";
            String path = parts.length > 1 ? parts[1] : "/";
            int len = 0;
            String line;
            while ((line = readLine(in)) != null && line.length() > 0) {
                String low = line.toLowerCase();
                if (low.startsWith("content-length:")) {
                    try { len = Integer.parseInt(line.substring(15).trim()); } catch (Exception ignored) { }
                }
            }
            String body = "";
            if (len > 0) {
                byte[] buf = new byte[len];
                int off = 0;
                while (off < len) {
                    int n = in.read(buf, off, len - off);
                    if (n <= 0) break;
                    off += n;
                }
                body = new String(buf, 0, off, "UTF-8");
            }

            if ("OPTIONS".equals(method)) {
                write(c, 204, "");
            } else if ("GET".equals(method) && path.startsWith("/state")) {
                write(c, 200, payload(app));
            } else if ("POST".equals(method) && path.startsWith("/state")) {
                if (body != null && body.contains("\"rec\"")) {
                    apply(app, body);
                    write(c, 200, "{\"ok\":true}");
                } else {
                    write(c, 400, "{\"ok\":false,\"error\":\"bad payload\"}");
                }
            } else if ("GET".equals(method) && (path.startsWith("/ping") || path.equals("/"))) {
                write(c, 200, "{\"ok\":true,\"app\":\"wortkarten\"}");
            } else {
                write(c, 404, "{\"ok\":false}");
            }
        } catch (Exception ignored) {
        } finally {
            try { c.close(); } catch (Exception ignored) { }
        }
    }

    private static void write(Socket c, int code, String body) {
        try {
            byte[] b = body == null ? new byte[0] : body.getBytes("UTF-8");
            OutputStream out = c.getOutputStream();
            String head = "HTTP/1.1 " + code + " " + (code == 200 ? "OK" : code == 204 ? "No Content" : "Error") + "\r\n"
                    + "Content-Type: application/json; charset=utf-8\r\n"
                    + "Access-Control-Allow-Origin: *\r\n"
                    + "Access-Control-Allow-Headers: *\r\n"
                    + "Access-Control-Allow-Methods: GET,POST,OPTIONS\r\n"
                    + "Cache-Control: no-store\r\n"
                    + "Content-Length: " + b.length + "\r\n"
                    + "Connection: close\r\n\r\n";
            out.write(head.getBytes("UTF-8"));
            out.write(b);
            out.flush();
        } catch (Exception ignored) { }
    }

    // ---------------- 客户端 ----------------
    static String urlOf(String host) {
        String h = host == null ? "" : host.trim();
        if (h.startsWith("http://")) h = h.substring(7);
        if (h.endsWith("/")) h = h.substring(0, h.length() - 1);
        if (h.indexOf(':') < 0) h = h + ":" + PORT;
        return "http://" + h;
    }

    public static String pull(String host) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(urlOf(host) + "/state").openConnection();
        c.setConnectTimeout(5000);
        c.setReadTimeout(10000);
        c.setRequestMethod("GET");
        try {
            int code = c.getResponseCode();
            if (code != 200) throw new Exception("HTTP " + code);
            return readAll(c.getInputStream());
        } finally {
            c.disconnect();
        }
    }

    public static void push(String host, String payload) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(urlOf(host) + "/state").openConnection();
        c.setConnectTimeout(5000);
        c.setReadTimeout(10000);
        c.setRequestMethod("POST");
        c.setDoOutput(true);
        c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
        byte[] b = payload.getBytes("UTF-8");
        c.setFixedLengthStreamingMode(b.length);
        OutputStream out = c.getOutputStream();
        out.write(b);
        out.flush();
        out.close();
        int code = c.getResponseCode();
        if (code != 200) throw new Exception("HTTP " + code);
        c.disconnect();
    }

    static String readAll(InputStream in) throws Exception {
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
        in.close();
        return new String(bo.toByteArray(), "UTF-8");
    }
}
