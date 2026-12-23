package io.github.vanilin20.trener;

import android.content.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.*;
import org.json.*;

/** Код синхронізації й дні з задачами. Сам код розв'язків на телефоні віджета не зберігається. */
final class Store {
  static final String SITE = "https://vanilin20.github.io", APP = SITE + "/csharp-trener/", API = "https://csharp-trener.vechirniy.workers.dev";
  final SharedPreferences p; final Context c;
  Store(Context c) { this.c = c; p = c.getSharedPreferences("trener", Context.MODE_PRIVATE); }

  String code() { return p.getString("code", ""); }
  /** Код із посилання: 20 літер і цифр або порожньо. */
  static String clean(String s) { s = s == null ? "" : s.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", ""); return s.matches("[A-HJ-NP-Z2-9]{20}") ? s.replaceAll("(.{5})(?=.)", "$1-") : ""; }
  void code(String v) { if (!v.equals(code())) p.edit().clear().putString("code", v).commit(); }

  Days days() throws IOException, JSONException {
    List<String> l = new ArrayList<>(); JSONArray a = new JSONArray(p.getString("list", "[]")); for (int i = 0; i < a.length(); i++) l.add(a.getString(i));
    if (a.length() == 0) { JSONObject o = new JSONObject(p.getString("days", "{}")); for (Iterator<String> i = o.keys(); i.hasNext();) l.add(o.getString(i.next())); } // записи першої версії віджета
    return new Days(l, LocalDateTime.now(), new String(read(c.getAssets().open("look.txt")), StandardCharsets.UTF_8));
  }

  /** Оновлення по одному на весь віджет: два одночасні могли б записати старіші дні поверх новіших. */
  private static final Object ONE = new Object();
  /** Питає в сервера лише дні, коди розв'язків сюди не приходять. Старіший сервер такого не вміє, тоді читаємо все по черзі. */
  void sync() throws IOException, JSONException { synchronized (ONE) {
    String code = code(); if (code.isEmpty()) return;
    JSONObject r = ask("/days", new JSONObject().put("code", code)); JSONArray l = r == null ? all(code) : r.getJSONArray("days");
    if (code.equals(code())) p.edit().putString("list", l.toString()).remove("days").remove("seq").commit();
  } }
  private JSONArray all(String code) throws IOException, JSONException {
    Map<String, String> days = new TreeMap<>(); long seq = 0;
    for (boolean more = true; more;) {
      JSONObject r = ask("/sync", new JSONObject().put("code", code).put("since", seq)); if (r == null) throw new IOException("сервер не впізнав запит"); JSONArray items = r.getJSONArray("items");
      for (int i = 0; i < items.length(); i++) { JSONObject x = items.getJSONObject(i), v = x.optJSONObject("v"); String k = x.getString("k"); if (!k.startsWith("sol:")) continue; if (v == null) days.remove(k); else if (v.optString("day").length() == 10) days.put(k, v.getString("day")); }
      long next = r.getLong("seq"); more = r.optBoolean("more") && next > seq; seq = next;
    }
    return new JSONArray(new TreeSet<>(days.values()));
  }
  /** null: сервер не знає такої адреси. */
  private static JSONObject ask(String path, JSONObject body) throws IOException, JSONException {
    HttpURLConnection h = (HttpURLConnection) new URL(API + path).openConnection();
    try {
      h.setConnectTimeout(15000); h.setReadTimeout(20000); h.setRequestMethod("POST"); h.setDoOutput(true); h.setRequestProperty("Content-Type", "application/json"); h.setRequestProperty("Origin", SITE);
      try (OutputStream o = h.getOutputStream()) { o.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
      int st = h.getResponseCode(); InputStream in = st == 200 ? h.getInputStream() : h.getErrorStream(); JSONObject r = new JSONObject(in == null ? "{}" : new String(read(in), StandardCharsets.UTF_8));
      if (st == 200) return r; if (r.optString("error").equals("path")) return null; throw new IOException("сервер відповів " + st);
    } finally { h.disconnect(); }
  }
  static byte[] read(InputStream in) throws IOException { try (InputStream i = in) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; for (int n; (n = i.read(b)) > 0;) o.write(b, 0, n); return o.toByteArray(); } }
}
