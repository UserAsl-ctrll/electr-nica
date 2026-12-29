package app.destripa;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/** Muestra la web que viaja dentro de la app y le presta lo que un WebView no sabe hacer: copiar, guardar e imprimir. */
public class MainActivity extends Activity {
    /** Origen propio y fijo: de él cuelga el progreso guardado, así que no debe cambiar nunca. */
    private static final String HOME = "https://destripa.localhost/";
    private static final int SAVE = 1;
    private static final Map<String, String> TYPES = Map.of(
        "html", "text/html", "js", "text/javascript", "css", "text/css", "svg", "image/svg+xml",
        "webp", "image/webp", "woff2", "font/woff2", "woff", "font/woff", "json", "application/json");

    private WebView web;
    private String pending;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.tinta));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new LocalFiles());

        // Deja sitio a las barras del sistema, a la cámara y al teclado.
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(getColor(R.color.tinta));
        frame.addView(web);
        frame.setOnApplyWindowInsetsListener(this::pad);
        setContentView(frame);

        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME + "index.html");
    }

    @SuppressWarnings("deprecation")
    private WindowInsets pad(View v, WindowInsets in) {
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsets.CONSUMED;
        }
        v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
        return in.consumeSystemWindowInsets();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != SAVE || result != RESULT_OK || data == null || pending == null) return;
        try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
            out.write(pending.getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            say("No se ha podido guardar el archivo.");
        }
        pending = null;
    }

    private void say(String text) {
        Toast.makeText(this, text, Toast.LENGTH_LONG).show();
    }

    /** Sirve los archivos de la app. Cualquier otra dirección queda fuera. */
    private class LocalFiles extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            String url = request.getUrl().toString();
            if (!url.startsWith(HOME)) return null;
            String path = request.getUrl().getPath().substring(1);
            String type = TYPES.getOrDefault(path.substring(path.lastIndexOf('.') + 1), "application/octet-stream");
            try {
                return new WebResourceResponse(type, type.startsWith("text") ? "utf-8" : null, getAssets().open(path));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "No existe", Map.of(), null);
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            return !url.toString().startsWith(HOME);
        }

        /** Android puede cerrar el motor web para liberar memoria: se vuelve a abrir donde estaba. */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (detail.didCrash()) return false;
            recreate();
            return true;
        }
    }

    /** Lo que la web puede pedir. Su otra mitad está en src/ui/native.ts. */
    private class Bridge {
        @JavascriptInterface
        public void copy(String text) {
            runOnUiThread(() -> getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Destripa", text)));
        }

        @JavascriptInterface
        public void print(String name) {
            runOnUiThread(() -> getSystemService(PrintManager.class)
                .print(name, web.createPrintDocumentAdapter(name), new PrintAttributes.Builder().build()));
        }

        @JavascriptInterface
        public void save(String name, String text) {
            runOnUiThread(() -> {
                pending = text;
                Intent pick = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/octet-stream")
                    .putExtra(Intent.EXTRA_TITLE, name);
                try {
                    startActivityForResult(pick, SAVE);
                } catch (ActivityNotFoundException e) {
                    say("Este dispositivo no tiene selector de archivos. Usa «Copiar».");
                }
            });
        }
    }
}
