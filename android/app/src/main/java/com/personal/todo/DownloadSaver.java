package com.personal.todo;

import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Saves text files straight into the device's public Downloads folder.
 *
 * Android 10+ (API 29+) uses MediaStore so no storage permission prompt is needed
 * and scoped storage restrictions do not block access to Downloads.
 * Older Android versions write to the public Downloads directory directly.
 */
@CapacitorPlugin(name = "DownloadSaver")
public class DownloadSaver extends Plugin {

    @PluginMethod
    public void saveToDownloads(PluginCall call) {
        String filename = call.getString("filename", "todo-export.md");
        String content = call.getString("content", "");

        if (filename == null || filename.isEmpty()) {
            filename = "todo-export.md";
        }
        // Strip path separators so the file lands directly in Downloads.
        filename = filename.replace("/", "_").replace("\\", "_");
        if (!filename.endsWith(".md")) {
            filename = filename + ".md";
        }

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, filename);
                values.put(MediaStore.Downloads.MIME_TYPE, "text/markdown");
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                values.put(MediaStore.Downloads.IS_PENDING, 1);

                Uri collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
                Uri itemUri = getContext().getContentResolver().insert(collection, values);
                if (itemUri == null) {
                    call.reject("Could not create the export file in Downloads");
                    return;
                }

                OutputStream out = getContext().getContentResolver().openOutputStream(itemUri);
                if (out == null) {
                    getContext().getContentResolver().delete(itemUri, null, null);
                    call.reject("Could not open the export file for writing");
                    return;
                }

                try {
                    out.write(content.getBytes(StandardCharsets.UTF_8));
                    out.flush();
                } catch (Exception writeErr) {
                    try { out.close(); } catch (Exception ignored) {}
                    getContext().getContentResolver().delete(itemUri, null, null);
                    throw writeErr;
                }
                out.close();

                values.clear();
                values.put(MediaStore.Downloads.IS_PENDING, 0);
                getContext().getContentResolver().update(itemUri, values, null, null);

                JSObject result = new JSObject();
                result.put("filename", filename);
                result.put("location", "Downloads/" + filename);
                call.resolve(result);
                return;
            }

            File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            if (!downloadsDir.exists() && !downloadsDir.mkdirs()) {
                call.reject("Could not access the Downloads folder");
                return;
            }
            File target = new File(downloadsDir, filename);
            FileOutputStream out = new FileOutputStream(target);
            try {
                out.write(content.getBytes(StandardCharsets.UTF_8));
                out.flush();
            } finally {
                out.close();
            }

            JSObject result = new JSObject();
            result.put("filename", filename);
            result.put("location", target.getAbsolutePath());
            call.resolve(result);
        } catch (Exception e) {
            String message = e.getMessage() != null ? e.getMessage() : "Unknown error";
            call.reject("Could not save to Downloads: " + message, e);
        }
    }
}
