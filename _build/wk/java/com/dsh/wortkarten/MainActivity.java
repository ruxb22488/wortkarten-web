package com.dsh.wortkarten;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.Charset;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/**
 * Wortkarten 词卡容器：
 *  - assets 里的单文件页面，完全离线
 *  - 系统德语 TTS（AndroidTTS 桥）
 *  - 局域网同步小服务（8787 端口，AndroidSync 桥）
 *
 * 注意：所有内部类都写成 static，javac 21 + d8 8.2 对非静态内部类的
 * this$0 字段会触发 R8 内部 NPE，这里统一用显式 act 引用绕开。
 */
public class MainActivity extends Activity implements TextToSpeech.OnInitListener {

    private static final int SYNC_PORT = 8787;
    private static final Charset UTF8 = Charset.forName("UTF-8");

    private WebView web;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private boolean ttsInitialized = false;
    private boolean ttsFailed = false;
    private long ttsStartedAt = 0L;

    private ServerSocket server;
    private Thread serverThread;
    private volatile boolean srvRunning = false;
    private volatile String published = null;
    private volatile String pending = null;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        window.setStatusBarColor(Color.parseColor("#F1E6D0"));
        window.setNavigationBarColor(Color.parseColor("#F1E6D0"));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            window.getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }

        ttsStartedAt = System.currentTimeMillis();
        tts = new TextToSpeech(this, this);

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#F1E6D0"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadsImagesAutomatically(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            s.setSafeBrowsingEnabled(false);
        }
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new Chrome(this));
        web.addJavascriptInterface(new TtsBridge(this), "AndroidTTS");
        web.addJavascriptInterface(new SyncBridge(this), "AndroidSync");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    /* ---------------- 对话框 ---------------- */

    private static class Chrome extends WebChromeClient {
        private final MainActivity act;

        Chrome(MainActivity a) {
            this.act = a;
        }

        @Override
        public boolean onJsConfirm(WebView view, String url, String message, final JsResult result) {
            new AlertDialog.Builder(act)
                    .setTitle("请确认")
                    .setMessage(message)
                    .setPositiveButton("确定", new YesClick(result))
                    .setNegativeButton("取消", new NoClick(result))
                    .setOnCancelListener(new CancelClick(result))
                    .show();
            return true;
        }

        @Override
        public boolean onJsAlert(WebView view, String url, String message, final JsResult result) {
            new AlertDialog.Builder(act)
                    .setMessage(message)
                    .setPositiveButton("好", new YesClick(result))
                    .setOnCancelListener(new CancelClick(result))
                    .show();
            return true;
        }
    }

    private static class YesClick implements DialogInterface.OnClickListener {
        private final JsResult r;

        YesClick(JsResult r) {
            this.r = r;
        }

        public void onClick(DialogInterface d, int w) {
            r.confirm();
        }
    }

    private static class NoClick implements DialogInterface.OnClickListener {
        private final JsResult r;

        NoClick(JsResult r) {
            this.r = r;
        }

        public void onClick(DialogInterface d, int w) {
            r.cancel();
        }
    }

    private static class CancelClick implements DialogInterface.OnCancelListener {
        private final JsResult r;

        CancelClick(JsResult r) {
            this.r = r;
        }

        public void onCancel(DialogInterface d) {
            r.cancel();
        }
    }

    /* ---------------- TTS ---------------- */

    @Override
    public void onInit(int status) {
        ttsInitialized = true;
        if (status != TextToSpeech.SUCCESS || tts == null) {
            ttsFailed = true;
            return;
        }
        int r = tts.setLanguage(Locale.GERMAN);
        if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) {
            r = tts.setLanguage(Locale.GERMANY);
        }
        ttsReady = (r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED);
        if (ttsReady) {
            try {
                tts.setSpeechRate(0.9f);
                tts.setPitch(1.0f);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    tts.setAudioAttributes(new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                            .build());
                }
            } catch (Exception ignored) {
            }
        }
    }

    private static class TtsBridge {
        private final MainActivity act;

        TtsBridge(MainActivity a) {
            this.act = a;
        }

        @JavascriptInterface
        public boolean speak(String text) {
            return speak(text, 0.9);
        }

        @JavascriptInterface
        public boolean speak(String text, double rate) {
            if (act.tts == null || !act.ttsReady || text == null || text.trim().isEmpty()) {
                return false;
            }
            try {
                act.tts.stop();
                act.tts.setSpeechRate((float) Math.max(0.4, Math.min(1.6, rate)));
                int res = act.tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "de-utterance");
                return res == TextToSpeech.SUCCESS;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public String status() {
            if (act.ttsFailed) return "error";
            if (!act.ttsInitialized) {
                return (System.currentTimeMillis() - act.ttsStartedAt > 6000L) ? "error" : "loading";
            }
            return act.ttsReady ? "ok" : "missing";
        }

        @JavascriptInterface
        public void openSettings() {
            try {
                Intent i = new Intent("com.android.settings.TTS_SETTINGS");
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                act.startActivity(i);
            } catch (Exception e) {
                try {
                    Intent i2 = new Intent(android.provider.Settings.ACTION_SETTINGS);
                    i2.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    act.startActivity(i2);
                } catch (Exception ignored) {
                }
            }
        }

        @JavascriptInterface
        public boolean available() {
            return act.ttsReady;
        }
    }

    /* ---------------- 局域网同步 ---------------- */

    private String localIp() {
        try {
            List<NetworkInterface> ifs = Collections.list(NetworkInterface.getNetworkInterfaces());
            for (NetworkInterface ni : ifs) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (a instanceof Inet4Address && a.isSiteLocalAddress()) {
                        return a.getHostAddress();
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return "127.0.0.1";
    }

    private void startSyncServer() {
        if (srvRunning) return;
        serverThread = new Thread(new ServerLoop(this));
        serverThread.setDaemon(true);
        serverThread.start();
    }

    private void stopSyncServer() {
        srvRunning = false;
        if (server != null) {
            try {
                server.close();
            } catch (Exception ignored) {
            }
            server = null;
        }
    }

    private static class ServerLoop implements Runnable {
        private final MainActivity act;

        ServerLoop(MainActivity a) {
            this.act = a;
        }

        public void run() {
            try {
                act.server = new ServerSocket(SYNC_PORT);
                act.srvRunning = true;
                while (act.srvRunning) {
                    Socket c = act.server.accept();
                    Thread t = new Thread(new ClientLoop(act, c));
                    t.setDaemon(true);
                    t.start();
                }
            } catch (Exception e) {
                act.srvRunning = false;
            }
        }
    }

    private static class ClientLoop implements Runnable {
        private final MainActivity act;
        private final Socket socket;

        ClientLoop(MainActivity a, Socket s) {
            this.act = a;
            this.socket = s;
        }

        public void run() {
            act.handle(socket);
        }
    }

    private static class SyncBridge {
        private final MainActivity act;

        SyncBridge(MainActivity a) {
            this.act = a;
        }

        @JavascriptInterface
        public String start(String json) {
            act.published = json;
            act.startSyncServer();
            return act.srvRunning ? (act.localIp() + ":" + SYNC_PORT) : "";
        }

        @JavascriptInterface
        public void stop() {
            act.stopSyncServer();
        }

        @JavascriptInterface
        public boolean running() {
            return act.srvRunning;
        }

        @JavascriptInterface
        public String address() {
            return act.srvRunning ? (act.localIp() + ":" + SYNC_PORT) : "";
        }

        @JavascriptInterface
        public String ip() {
            return act.localIp();
        }

        @JavascriptInterface
        public void publish(String json) {
            act.published = json;
        }

        @JavascriptInterface
        public String takePending() {
            String p = act.pending;
            act.pending = null;
            return p == null ? "" : p;
        }
    }

    private static String readLine(InputStream in) throws Exception {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        int c;
        while ((c = in.read()) != -1) {
            if (c == '\n') break;
            if (c != '\r') bos.write(c);
            if (bos.size() > 8192) break;
        }
        return new String(bos.toByteArray(), UTF8);
    }

    private void handle(Socket c) {
        try {
            c.setSoTimeout(8000);
            InputStream in = c.getInputStream();
            String req = readLine(in);
            if (req == null || req.isEmpty()) return;
            String[] parts = req.split(" ");
            String method = parts.length > 0 ? parts[0] : "GET";
            String path = parts.length > 1 ? parts[1] : "/";
            int len = 0;
            String line;
            while ((line = readLine(in)) != null && !line.isEmpty()) {
                String low = line.toLowerCase(Locale.US);
                if (low.startsWith("content-length:")) {
                    try {
                        len = Integer.parseInt(line.substring(15).trim());
                    } catch (Exception ignored) {
                    }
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
                body = new String(buf, 0, off, UTF8);
            }

            if ("OPTIONS".equals(method)) {
                write(c, 204, "");
            } else if ("GET".equals(method) && path.startsWith("/state")) {
                write(c, 200, published == null ? "{\"v\":1,\"rec\":{}}" : published);
            } else if ("POST".equals(method) && path.startsWith("/state")) {
                if (body != null && body.contains("\"rec\"")) {
                    pending = body;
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
            try {
                c.close();
            } catch (Exception ignored) {
            }
        }
    }

    private void write(Socket c, int code, String body) {
        try {
            byte[] b = body == null ? new byte[0] : body.getBytes(UTF8);
            OutputStream out = c.getOutputStream();
            String head = "HTTP/1.1 " + code + " " + (code == 200 ? "OK" : code == 204 ? "No Content" : "Error") + "\r\n"
                    + "Content-Type: application/json; charset=utf-8\r\n"
                    + "Access-Control-Allow-Origin: *\r\n"
                    + "Access-Control-Allow-Headers: *\r\n"
                    + "Access-Control-Allow-Methods: GET,POST,OPTIONS\r\n"
                    + "Cache-Control: no-store\r\n"
                    + "Content-Length: " + b.length + "\r\n"
                    + "Connection: close\r\n\r\n";
            out.write(head.getBytes(UTF8));
            if (b.length > 0) out.write(b);
            out.flush();
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        stopSyncServer();
        if (tts != null) {
            try {
                tts.stop();
            } catch (Exception ignored) {
            }
            tts.shutdown();
            tts = null;
        }
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
