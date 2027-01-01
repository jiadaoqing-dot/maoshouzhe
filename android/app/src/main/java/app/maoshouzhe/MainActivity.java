package app.maoshouzhe;

import java.util.Locale;
import android.content.res.Configuration;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.provider.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.JSONObject;

/** Shows the web app from the APK's own files and gives it what a browser page cannot do. */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net", START = "https://" + HOST + "/index.html";
    static final int PICK = 1, SAVE = 2, NOTIFY = 3;
    FrameLayout root;
    WebView web;
    ValueCallback<Uri[]> picking;
    boolean camera, loaded, saving, away;   // away: another app was opened from here
    String share = "", page = "", cat = "";

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        root = new FrameLayout(this);
        root.setBackgroundColor(getPreferences(0).getInt("color", 0xFFF6EEDC));
        root.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            return in.consumeSystemWindowInsets();
        });
        root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        setContentView(root);
        barIcons(getPreferences(0).getInt("color", 0xFFF6EEDC));
        if (b == null) take(getIntent());
        startWeb();
        Reminders.schedule(this);
    }

    /** Dark status and navigation icons on a light page, light ones on a dark page. */
    @SuppressWarnings("deprecation")
    void barIcons(int color) {
        View v = getWindow().getDecorView();
        int dark = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        v.setSystemUiVisibility(Color.luminance(color) > .4f ? v.getSystemUiVisibility() | dark : v.getSystemUiVisibility() & ~dark);
    }

    void startWeb() {
        try { web = new WebView(this); }
        catch (RuntimeException e) { say("手机缺少系统组件 Android System WebView，请在应用商店更新后再打开。"); return; }
        WebSettings s = web.getSettings();
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("Chrome/(\\d+)").matcher(s.getUserAgentString());
        if (m.find() && Integer.parseInt(m.group(1)) < 88) new AlertDialog.Builder(this).setTitle("网页组件太旧了").setMessage("画面可能会乱。请在应用商店更新“Android System WebView”或“Chrome”，再重新打开。").setPositiveButton("知道了", null).show();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "MaoNative");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return asset(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                if ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) {
                    away = true;
                    try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); }
                    catch (ActivityNotFoundException e) { away = false; say("没有能打开这个链接的应用。"); }
                }
                return true;
            }
            @Override public void onPageFinished(WebView v, String url) { loaded = true; pass(); }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                loaded = false; picking = null; root.removeAllViews(); v.destroy(); startWeb(); return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picking != null) picking.onReceiveValue(null);
                picking = cb; camera = p.isCaptureEnabled();
                boolean image = p.getAcceptTypes().length > 0 && p.getAcceptTypes()[0].startsWith("image");
                Intent i;
                if (camera) {
                    try (FileOutputStream f = new FileOutputStream(ShotProvider.file(MainActivity.this))) { } catch (IOException e) { /* the camera reports it */ }
                    i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, ShotProvider.URI).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    i.setClipData(ClipData.newRawUri("", ShotProvider.URI));
                } else i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(image ? "image/*" : "*/*");
                try { startActivityForResult(i, PICK); }
                catch (ActivityNotFoundException | SecurityException e) { picking = null; say(camera ? "没有找到相机应用。" : "没有能选文件的应用。"); return false; }
                return true;
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        web.loadUrl(START);
    }

    /** Files of the app only; everything else is answered with 404, never fetched. */
    WebResourceResponse asset(Uri u) {
        String path = u.getPath();
        if (HOST.equals(u.getHost()) && "/shot".equals(path) && ShotProvider.file(this).length() > 0) try {   // taken while the system had ended the app
            return new WebResourceResponse("image/jpeg", null, new FileInputStream(ShotProvider.file(this)));
        } catch (IOException e) { /* 404 below */ }
        if (HOST.equals(u.getHost()) && path != null && !path.contains("..")) try {
            String ext = path.substring(path.lastIndexOf('.') + 1);
            Map<String, String> types = Map.of("html", "text/html", "js", "text/javascript", "css", "text/css", "woff2", "font/woff2", "txt", "text/plain");
            boolean text = !ext.equals("woff2");
            return new WebResourceResponse(types.getOrDefault(ext, "application/octet-stream"), text ? "utf-8" : null, getAssets().open("www" + path));
        } catch (IOException e) { /* 404 below */ }
        if ("blob".equals(u.getScheme()) || "data".equals(u.getScheme())) return null;
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Map.of(), new ByteArrayInputStream(new byte[0]));
    }

    void js(String code) { if (web != null) web.evaluateJavascript(code, null); }
    void say(String t) { Toast.makeText(this, t, Toast.LENGTH_LONG).show(); }

    void take(Intent i) {
        if (i == null) return;
        if (Intent.ACTION_SEND.equals(i.getAction())) {
            CharSequence t = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
            if (t != null && t.length() > 0) share = t.length() > 20000 ? t.subSequence(0, 20000).toString() : t.toString();
        } else if (i.hasExtra("page")) page = String.valueOf(i.getStringExtra("page"));
    }
    void pass() {
        if (!loaded) return;
        if (page.matches("home|remind|item-[\\w-]{1,64}")) js("location.hash='" + page + "'");
        page = "";
        if (!share.isEmpty()) { js("window.appShare&&appShare(" + JSONObject.quote(share) + ")"); share = ""; }
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); take(i); pass(); }
    @Override protected void onResume() { super.onResume(); away = false; if (loaded) js("window.appResume&&appResume()"); }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        if (web == null || !loaded) { super.onBackPressed(); return; }
        web.evaluateJavascript("!!(window.appBack&&appBack())", v -> { if (!"true".equals(v)) moveTaskToBack(true); });
    }

    @Override protected void onActivityResult(int code, int result, Intent d) {
        if (code == PICK && picking != null) {
            // Some camera apps ignore the file they were given and return an address of their own
            Uri u = result != RESULT_OK ? null : camera && ShotProvider.file(this).length() > 0 ? ShotProvider.URI : d != null ? d.getData() : null;
            if (u != null && !"content".equals(u.getScheme())) u = null;
            if (u == null && result == RESULT_OK) say(camera ? "相机没有把照片交回来，请从相册选。" : "没有拿到文件，请再选一次。");
            picking.onReceiveValue(u == null ? null : new Uri[] { u });
            picking = null;
        }
        if (code == SAVE) {
            Uri u = result == RESULT_OK && d != null ? d.getData() : null;
            if (u == null) { saving = false; backup().delete(); js("window.appSaved&&appSaved(false)"); return; }
            new Thread(() -> {
                boolean ok = false;
                try (InputStream in = new FileInputStream(backup()); OutputStream out = getContentResolver().openOutputStream(u, "wt")) {
                    byte[] buf = new byte[65536]; for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
                    ok = true;
                } catch (IOException | RuntimeException e) { /* reported below */ }
                backup().delete();
                boolean done = ok; runOnUiThread(() -> { saving = false; js("window.appSaved&&appSaved(" + done + ")"); });
            }).start();
        }
    }
    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) { if (code == NOTIFY) js("window.appPermission&&appPermission(" + Reminders.manager(this).areNotificationsEnabled() + ")"); }

    File backup() { return new File(getCacheDir(), "backup.json"); }

    // The launcher icon follows the chosen character. Changed only when the app leaves the screen: some launchers close an app whose icon changes.
    @Override protected void onStop() {
        super.onStop();
        if (cat.isEmpty() || picking != null || saving || away) return;
        PackageManager m = getPackageManager();
        for (String pass : new String[] { "on", "off" }) for (String k : new String[] { "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l" }) {
            boolean want = k.equals(cat); if (want != pass.equals("on")) continue;
            ComponentName n = new ComponentName(this, "app.maoshouzhe.Icon_" + k);
            int now = m.getComponentEnabledSetting(n), to = want ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
            boolean isOn = now == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT ? k.equals("b") : now == PackageManager.COMPONENT_ENABLED_STATE_ENABLED;
            if (isOn != want) m.setComponentEnabledSetting(n, to, PackageManager.DONT_KILL_APP);
        }
    }

    /** Called by the page on a WebView thread. The page is always the app's own: nothing else can load. */
    class Bridge {
        @JavascriptInterface public String clipboard() {
            String[] out = { "" };
            java.util.concurrent.CountDownLatch l = new java.util.concurrent.CountDownLatch(1);
            runOnUiThread(() -> {
                // Another app's clip can be refused by the system: that is an empty clipboard, not a crash
                try {
                    ClipData c = getSystemService(ClipboardManager.class).getPrimaryClip();
                    if (c != null && c.getItemCount() > 0) out[0] = String.valueOf(c.getItemAt(0).coerceToText(MainActivity.this));
                } catch (RuntimeException e) { out[0] = ""; } finally { l.countDown(); }
            });
            try { l.await(3, java.util.concurrent.TimeUnit.SECONDS); } catch (InterruptedException e) { /* empty */ }
            return out[0];
        }
        @JavascriptInterface public void copy(String s) { runOnUiThread(() -> getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("猫收着", s))); }
        @JavascriptInterface public void photoDone() { ShotProvider.file(MainActivity.this).delete(); }
        @JavascriptInterface public void backupStart() { backup().delete(); }
        @JavascriptInterface public void backupPart(String s) throws IOException { try (FileOutputStream f = new FileOutputStream(backup(), true)) { f.write(s.getBytes(StandardCharsets.UTF_8)); } }
        @JavascriptInterface public void backupSave(String name) {
            runOnUiThread(() -> {
                saving = true;
                try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, name), SAVE); }
                catch (ActivityNotFoundException e) { saving = false; js("window.appSaved&&appSaved(false)"); }
            });
        }
        @JavascriptInterface public void setReminders(String json) { Reminders.prefs(MainActivity.this).edit().putString("list", json).apply(); }
        @JavascriptInterface public boolean notifyOn() { return Reminders.on(MainActivity.this) && Reminders.manager(MainActivity.this).areNotificationsEnabled(); }
        @JavascriptInterface public int notifyHour() { return Reminders.hour(MainActivity.this); }
        @JavascriptInterface public void setNotify(boolean on, int hour) {
            Reminders.prefs(MainActivity.this).edit().putBoolean("on", on).putInt("hour", Math.max(0, Math.min(23, hour))).apply();
            Reminders.schedule(MainActivity.this);
        }
        @JavascriptInterface public void askNotify() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && !Reminders.manager(MainActivity.this).areNotificationsEnabled()) requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, NOTIFY);
                else js("window.appPermission&&appPermission(" + Reminders.manager(MainActivity.this).areNotificationsEnabled() + ")");
            });
        }
        @JavascriptInterface public void openNotifySettings() { 
            runOnUiThread(() -> {
                away = true;
                try { startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())); }
                catch (ActivityNotFoundException | SecurityException e) { away = false; say("请到系统设置的应用列表里找“猫收着”。"); }
            });
        }
        @JavascriptInterface public void testNotify() { Reminders.show(MainActivity.this, "通知是通的", "东西快用完或快过期时，会这样叫你。", "remind"); }
        /** For the hidden Pixel look: whether the phone is dark, and the colours Android takes from the wallpaper (12 up). */
        @JavascriptInterface public String palette() {
            boolean dark = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
            StringBuilder s = new StringBuilder("{\"dark\":" + dark);
            if (Build.VERSION.SDK_INT >= 31) {
                String[] names = { "accent1", "accent2", "accent3", "neutral1", "neutral2" };
                int[] tones = { 0, 10, 50, 100, 200, 600, 700, 800, 900 };
                for (String n : names) for (int t : tones) {
                    int id = getResources().getIdentifier("system_" + n + "_" + t, "color", "android");
                    if (id != 0) s.append(String.format(Locale.ROOT, ",\"%c%c_%d\":\"#%06x\"", n.charAt(0), n.charAt(n.length() - 1), t, getColor(id) & 0xffffff));
                }
            }
            return s.append('}').toString();
        }
        @JavascriptInterface public void setLook(String color, String k) {
            if (!color.matches("#[0-9a-f]{6}") || !k.matches("[a-l]")) return;
            runOnUiThread(() -> { cat = k; int c = Color.parseColor(color); root.setBackgroundColor(c); barIcons(c); getPreferences(0).edit().putInt("color", c).apply(); });
        }
    }
}
