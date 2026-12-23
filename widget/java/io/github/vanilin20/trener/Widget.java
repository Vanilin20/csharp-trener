package io.github.vanilin20.trener;

import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.graphics.*;
import android.os.Bundle;
import android.util.*;
import android.widget.RemoteViews;
import java.util.*;

/** Віджет: одна картинка від краю до краю, яку складає Scene під справжній розмір. */
public class Widget extends AppWidgetProvider {
  @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { draw(c); Sync.now(c); }
  @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { draw(c); }

  static void draw(Context c) {
    AppWidgetManager m = AppWidgetManager.getInstance(c);
    for (int id : m.getAppWidgetIds(new ComponentName(c, Widget.class))) try {
      Bundle o = m.getAppWidgetOptions(id); // телефон сторчма бере вузьку ширину й більшу висоту, боком навпаки
      RemoteViews up = view(c, o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)), side = view(c, o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH), o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT));
      m.updateAppWidget(id, new RemoteViews(side, up));
    } catch (Exception e) { Log.e("trener", "draw", e); }
  }
  static RemoteViews view(Context c, int wide, int high) throws Exception {
    Store s = new Store(c); boolean linked = !s.code().isEmpty(); Days d = s.days(); DisplayMetrics q = c.getResources().getDisplayMetrics();
    float w = (wide > 0 ? wide : 160) * q.density, h = (high > 0 ? high : 160) * q.density, k = (float) Math.min(1, Math.sqrt(q.widthPixels * (double) q.heightPixels * .5 / (w * h))); // дві картинки разом мають влізти в межу системи
    Bitmap b = Bitmap.createBitmap(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)), Bitmap.Config.ARGB_8888); Scene.draw(new Brush(c, new Canvas(b)), b.getWidth(), b.getHeight(), d);
    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.field); v.setImageViewBitmap(R.id.pic, b); v.setContentDescription(R.id.pic, linked ? d.aloud() : "Віджет ще не з'єднано з тренажером. Торкнись, щоб почати.");
    v.setOnClickPendingIntent(android.R.id.background, PendingIntent.getActivity(c, linked ? 1 : 2, new Intent(c, linked ? Open.class : Link.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)); return v;
  }

  /** Малює Scene на Canvas телефона. */
  static final class Brush implements Scene.Pen {
    private static final int[] D = { R.drawable.d0, R.drawable.d1, R.drawable.d2, R.drawable.d3, R.drawable.d4, R.drawable.d5, R.drawable.d6, R.drawable.d7, R.drawable.d8, R.drawable.d9 }, O = { R.drawable.o0, R.drawable.o1, R.drawable.o2, R.drawable.o3, R.drawable.o4, R.drawable.o5, R.drawable.o6, R.drawable.o7, R.drawable.o8, R.drawable.o9 };
    private final Context c; private final Canvas v; private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG); private final Map<String, Bitmap> got = new HashMap<>();
    Brush(Context c, Canvas v) { this.c = c; this.v = v; p.setTypeface(Typeface.create("sans-serif", Typeface.BOLD)); }
    private static int id(String n) {
      if (n.length() == 2) return (n.charAt(0) == 'd' ? D : O)[n.charAt(1) - '0'];
      switch (n) { case "paw": return R.drawable.paw; case "paw_done": return R.drawable.paw_done; case "cat_hi": return R.drawable.cat_hi; case "cat_reach": return R.drawable.cat_reach; case "cat_panic": return R.drawable.cat_panic; case "cat_last": return R.drawable.cat_last; case "cat_done": return R.drawable.cat_done; case "cat_flop": return R.drawable.cat_flop; case "cat_away": return R.drawable.cat_away; default: return R.drawable.cat_wait; }
    }
    private Bitmap im(String n) { Bitmap b = got.get(n); if (b == null) got.put(n, b = BitmapFactory.decodeResource(c.getResources(), id(n))); return b; }
    public void fill(int color) { v.drawColor(color); }
    public float ratio(String n) { return (float) im(n).getWidth() / im(n).getHeight(); }
    public void image(String n, float x, float y, float w, float h) { p.setColor(Scene.WHITE); v.drawBitmap(im(n), null, new RectF(x, y, x + w, y + h), p); }
    public float width(String s, float size) { p.setTextSize(size); return p.measureText(s); }
    public void text(String s, float x, float base, float size, int color) { p.setTextSize(size); p.setColor(color); v.drawText(s, x, base, p); }
    public void dot(float x, float y, float r, int color, float ring) { p.setColor(color); p.setStyle(ring > 0 ? Paint.Style.STROKE : Paint.Style.FILL); p.setStrokeWidth(ring); v.drawCircle(x, y, r - ring / 2, p); p.setStyle(Paint.Style.FILL); }
  }
}
