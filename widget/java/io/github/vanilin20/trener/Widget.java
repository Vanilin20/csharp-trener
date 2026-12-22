package io.github.vanilin20.trener;

import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.widget.RemoteViews;

public class Widget extends AppWidgetProvider {
  static final int[] DAY = { R.id.d0, R.id.d1, R.id.d2, R.id.d3, R.id.d4, R.id.d5, R.id.d6 };

  @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { draw(c); Sync.now(c); }
  @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { draw(c); }

  static void draw(Context c) {
    AppWidgetManager m = AppWidgetManager.getInstance(c);
    for (int id : m.getAppWidgetIds(new ComponentName(c, Widget.class))) try { m.updateAppWidget(id, view(c, m.getAppWidgetOptions(id))); } catch (Exception e) { Log.e("trener", "draw", e); }
  }
  static int photo(String mood) {
    switch (mood) { case "proud": return R.drawable.proud; case "desk": return R.drawable.desk; case "night": return R.drawable.night; case "door": return R.drawable.door; case "floor": return R.drawable.floor; default: return R.drawable.day; }
  }
  static RemoteViews view(Context c, Bundle size) throws Exception {
    boolean wide = size.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250) >= 220; int h = size.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 110);
    Store s = new Store(c); Days d = s.days(); boolean linked = !s.code().isEmpty();
    RemoteViews v = new RemoteViews(c.getPackageName(), wide ? R.layout.wide : R.layout.small);
    v.setImageViewResource(R.id.cat, photo(linked ? d.mood : "door"));
    v.setTextViewText(R.id.streak, linked ? d.count() : "Ще не з'єднано"); v.setTextViewText(R.id.say, !linked ? "Торкнись, щоб почати" : wide ? d.say : d.done ? "Сьогодні готово" : "Задача чекає");
    v.setTextColor(R.id.say, c.getColor(linked && !d.done ? R.color.hot : R.color.dim));
    if (wide) {
      v.setViewVisibility(R.id.week, linked && h >= 100 ? View.VISIBLE : View.GONE); int now = d.today.getDayOfWeek().getValue() - 1;
      for (int i = 0; i < 7; i++) { v.setInt(DAY[i], "setBackgroundResource", d.week[i] ? R.drawable.on : i == now ? R.drawable.now : R.drawable.off); v.setTextColor(DAY[i], d.week[i] ? 0xff10262b : c.getColor(R.color.dim)); }
    }
    Intent i = new Intent(c, linked ? Open.class : Link.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(c, linked ? 1 : 2, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)); return v;
  }
}
