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
    List<String> l = new ArrayList<>(); JSONObject o = new JSONObject(p.getString("days", "{}")); for (Iterator<String> i = o.keys(); i.hasNext();) l.add(o.getString(i.next()));
    Map<String, String[]> words = new HashMap<>(); JSONObject w = new JSONObject(new String(read(c.getAssets().open("words.json")), StandardCharsets.UTF_8));
    for (Iterator<String> i = w.keys(); i.hasNext();) { String k = i.next(); JSONArray a = w.getJSONArray(k); String[] s = new String[a.length()]; for (int j = 0; j < s.length; j++) s[j] = a.getString(j); words.put(k, s); }
    return new Days(l, LocalDateTime.now(), words);
  }

  /** Забирає з сервера лише те, що змінилося від минулого разу. */
  synchronized void sync() throws IOException, JSONException {
    String code = code(); if (code.isEmpty()) return;
    long seq = p.getLong("seq", 0); JSONObject days = new JSONObject(p.getString("days", "{}"));
    for (boolean more = true; more;) {
      HttpURLConnection h = (HttpURLConnection) new URL(API + "/sync").openConnection();
      try {
        h.setConnectTimeout(15000); h.setReadTimeout(20000); h.setRequestMethod("POST"); h.setDoOutput(true); h.setRequestProperty("Content-Type", "application/json"); h.setRequestProperty("Origin", SITE);
        try (OutputStream o = h.getOutputStream()) { o.write(new JSONObject().put("code", code).put("since", seq).toString().getBytes(StandardCharsets.UTF_8)); }
        if (h.getResponseCode() != 200) throw new IOException("сервер відповів " + h.getResponseCode());
        JSONObject r = new JSONObject(new String(read(h.getInputStream()), StandardCharsets.UTF_8)); JSONArray items = r.getJSONArray("items");
        for (int i = 0; i < items.length(); i++) {
          JSONObject x = items.getJSONObject(i), v = x.optJSONObject("v"); String k = x.getString("k"); if (!k.startsWith("sol:")) continue;
          if (v == null) days.remove(k); else if (v.optString("day").length() == 10) days.put(k, v.getString("day"));
        }
        long next = r.getLong("seq"); more = r.optBoolean("more") && next > seq; seq = next;
      } finally { h.disconnect(); }
    }
    if (code.equals(code())) p.edit().putLong("seq", seq).putString("days", days.toString()).commit();
  }
  static byte[] read(InputStream in) throws IOException { try (InputStream i = in) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; for (int n; (n = i.read(b)) > 0;) o.write(b, 0, n); return o.toByteArray(); } }
}
