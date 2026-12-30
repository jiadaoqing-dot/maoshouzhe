package app.maoshouzhe;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

/** Lends the camera app one file to write the photo into. Serves nothing else. */
public class ShotProvider extends ContentProvider {
    static final Uri URI = Uri.parse("content://app.maoshouzhe.shot/shot.jpg");
    static File file(Context c) { return new File(c.getCacheDir(), "shot.jpg"); }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { return "image/jpeg"; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        if (!URI.equals(u)) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(file(getContext()), ParcelFileDescriptor.parseMode(mode));
    }
    @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) {
        MatrixCursor c = new MatrixCursor(p != null ? p : new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE });
        MatrixCursor.RowBuilder row = c.newRow();
        for (String n : c.getColumnNames()) row.add(OpenableColumns.DISPLAY_NAME.equals(n) ? "shot.jpg" : OpenableColumns.SIZE.equals(n) ? (Object) file(getContext()).length() : null);
        return c;
    }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
