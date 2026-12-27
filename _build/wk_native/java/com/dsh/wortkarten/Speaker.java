package com.dsh.wortkarten;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.MediaPlayer;
import android.speech.tts.TextToSpeech;

import java.util.Locale;

/**
 * 发音：优先播放内置离线音频（assets/audio/w/<词序号>.opus、e/<词序号>.opus），
 * 没有就用系统德语 TTS 兜底。
 */
public class Speaker {
    private MediaPlayer mp;
    private TextToSpeech tts;
    private boolean ttsOk = false;
    private final Context app;

    public Speaker(Context c) {
        app = c.getApplicationContext();
        try {
            tts = new TextToSpeech(app, new TextToSpeech.OnInitListener() {
                @Override
                public void onInit(int status) {
                    if (status == TextToSpeech.SUCCESS) {
                        try {
                            int r = tts.setLanguage(Locale.GERMAN);
                            ttsOk = (r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED);
                        } catch (Exception e) { }
                    }
                }
            });
        } catch (Exception e) { }
    }

    public void speakWord(int idx) {
        play("audio/w/" + idx + ".opus", Data.term(idx));
    }

    public void speakExample(int idx) {
        String ex = Data.ex(idx);
        if (ex == null || ex.length() == 0) ex = Data.term(idx);
        play("audio/e/" + idx + ".opus", ex);
    }

    public void speakText(String text) {
        ttsSpeak(text);
    }

    /** 单元常用句型（audio/p/<n>.opus） */
    public void speakP(int n, String text) {
        if (n < 0) { ttsSpeak(text); return; }
        play("audio/p/" + n + ".opus", text);
    }

    /** 情景交际台词 / 句型（audio/s/<n>.opus） */
    public void speakS(int n, String text) {
        if (n < 0) { ttsSpeak(text); return; }
        play("audio/s/" + n + ".opus", text);
    }

    public void stop() {
        if (mp != null) {
            try { mp.stop(); } catch (Exception e) { }
            try { mp.release(); } catch (Exception e) { }
            mp = null;
        }
    }

    public void release() {
        stop();
        if (tts != null) {
            try { tts.shutdown(); } catch (Exception e) { }
            tts = null;
        }
    }

    private void play(String asset, String fallback) {
        stop();
        try {
            AssetFileDescriptor afd = app.getAssets().openFd(asset);
            MediaPlayer m = new MediaPlayer();
            m.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
            afd.close();
            m.setOnCompletionListener(new MediaPlayer.OnCompletionListener() {
                @Override
                public void onCompletion(MediaPlayer x) {
                    try { x.release(); } catch (Exception e) { }
                }
            });
            m.prepare();
            try {
                float r = Data.rate(app);
                if (r < 0.5f) r = 0.5f;
                if (r > 1.5f) r = 1.5f;
                m.setPlaybackParams(m.getPlaybackParams().setSpeed(r));
            } catch (Exception e) { }
            m.start();
            mp = m;
        } catch (Exception e) {
            ttsSpeak(fallback);
        }
    }

    private void ttsSpeak(String text) {
        if (text == null || text.length() == 0) return;
        try {
            if (ttsOk && tts != null) tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "wk");
        } catch (Exception e) { }
    }
}
