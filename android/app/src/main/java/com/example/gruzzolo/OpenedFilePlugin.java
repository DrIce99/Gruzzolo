package com.example.gruzzolo;

import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * "Apri con Gruzzolo": quando l'app viene aperta da un file CSV (ACTION_VIEW),
 * il testo resta in attesa finché la pagina web non lo chiede con consume().
 */
@CapacitorPlugin(name = "OpenedFile")
public class OpenedFilePlugin extends Plugin {
    private static final int MAX_BYTES = 20 * 1024 * 1024;
    private Uri pending;

    @Override
    public void load() {
        take(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (take(intent)) notifyListeners("fileOpened", new JSObject(), true);
    }

    private boolean take(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction()) || intent.getData() == null) return false;
        pending = intent.getData();
        // evita di reimportare lo stesso file dopo una rotazione o un riavvio dell'Activity
        getActivity().setIntent(new Intent(Intent.ACTION_MAIN));
        return true;
    }

    @PluginMethod
    public void consume(PluginCall call) {
        final Uri uri = pending;
        pending = null;
        if (uri == null) {
            call.resolve(new JSObject());
            return;
        }
        new Thread(() -> {
            try (InputStream in = getContext().getContentResolver().openInputStream(uri)) {
                if (in == null) throw new IllegalStateException("impossibile aprire il file");
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[16 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    if (out.size() > MAX_BYTES) throw new IllegalStateException("file troppo grande");
                }
                JSObject ret = new JSObject();
                ret.put("text", new String(out.toByteArray(), StandardCharsets.UTF_8));
                ret.put("name", displayName(uri));
                call.resolve(ret);
            } catch (Exception e) {
                call.reject(e.getMessage(), e);
            }
        }).start();
    }

    private String displayName(Uri uri) {
        try (Cursor c = getContext().getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst()) return c.getString(0);
        } catch (Exception ignored) {
        }
        return uri.getLastPathSegment();
    }
}
