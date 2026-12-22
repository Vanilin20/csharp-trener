package io.github.vanilin20.trener;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;

/** Дотик до віджета: відкрити тренажер. Якщо він доданий на головний екран, відкриється він, інакше браузер. */
public class Open extends Activity {
  @Override protected void onCreate(Bundle b) { super.onCreate(b); Sync.soon(this); show(this, ""); finish(); }
  static void show(Activity a, String hash) { try { a.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Store.APP + hash)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (ActivityNotFoundException e) { } }
}
