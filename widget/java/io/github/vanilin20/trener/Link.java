package io.github.vanilin20.trener;

import android.app.*;
import android.appwidget.AppWidgetManager;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.widget.*;

/** Єдиний екран: приймає код із тренажера й ставить віджет. */
public class Link extends Activity {
  @Override protected void onCreate(Bundle b) { super.onCreate(b); setContentView(R.layout.link); if (b == null) take(getIntent()); show(); }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); take(i); show(); }

  private void take(Intent i) {
    Uri u = i.getData(); if (u == null) return; String code = Store.clean(u.getLastPathSegment());
    if (code.isEmpty()) { Toast.makeText(this, "Код у посиланні неправильний.", Toast.LENGTH_LONG).show(); return; }
    String now = new Store(this).code(); if (now.isEmpty() || now.equals(code)) { set(code); return; }
    new AlertDialog.Builder(this).setTitle("Показувати іншу серію?").setMessage("Віджет уже з'єднано. Посилання веде на інший код: якщо це не твій, лиши як є.").setPositiveButton("Замінити", (d, w) -> { set(code); show(); }).setNegativeButton("Лишити як є", null).show();
  }
  private void set(String code) { new Store(this).code(code); Sync.now(this); Widget.draw(this); }
  private void show() {
    boolean on = !new Store(this).code().isEmpty(); AppWidgetManager m = getSystemService(AppWidgetManager.class); boolean pin = m.isRequestPinAppWidgetSupported();
    ((ImageView) findViewById(R.id.cat)).setImageResource(on ? R.drawable.cat_proud : R.drawable.cat_peek);
    text(R.id.title, on ? "З'єднано" : "Ще один крок");
    text(R.id.text, !on ? "Відкрий у тренажері Налаштування, знайди «Віджет на телефон» і натисни «З'єднати віджет»." : pin ? "Шарпик знає про твою серію. Лишилося поставити його на головний екран." : "Шарпик знає про твою серію. Затисни порожнє місце на головному екрані, вибери «Віджети» і знайди Шарпика.");
    Button a = text(R.id.main, on && pin ? "Поставити віджет" : on ? "Відкрити тренажер" : "Відкрити налаштування"), z = text(R.id.more, on && pin ? "Відкрити тренажер" : ""); z.setVisibility(on && pin ? Button.VISIBLE : Button.GONE);
    a.setOnClickListener(v -> { if (on && pin) m.requestPinAppWidget(new ComponentName(this, Widget.class), null, null); else Open.show(this, on ? "" : "#/settings"); }); z.setOnClickListener(v -> Open.show(this, ""));
  }
  @SuppressWarnings("unchecked") private <T extends TextView> T text(int id, String s) { T t = (T) findViewById(id); t.setText(s); return t; }
}
