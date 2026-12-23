package io.github.vanilin20.trener;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;

/** Серія, котячі життя й вигляд поля. Без Android, щоб перевіряти на комп'ютері. Правила ті самі, що в web/store.js (serie) і web/remind.js (field); кольори, пози й фрази приходять звідти у look.txt. */
final class Days {
  final LocalDate today; final boolean done, risk; final int n, color; final String pic, say; final boolean[] week = new boolean[7];

  Days(Collection<String> days, LocalDateTime now, String look) {
    Map<String, String[]> pics = new HashMap<>(), words = new HashMap<>(); String[] hour = null, pale = {}; String grey = ""; int h = now.getHour();
    for (String line : look.split("\n")) { String[] p = line.split("\t"), rest = Arrays.copyOfRange(p, 2, p.length);
      switch (p[0]) { case "hour": if (Integer.parseInt(p[1]) <= h) hour = p; break; case "pics": pics.put(p[1], rest); break; case "short": words.put(p[1], rest); break; case "done": pale = rest; break; case "away": grey = rest[0]; break; default: } }
    TreeSet<LocalDate> set = new TreeSet<>(); today = now.toLocalDate(); for (String d : days) try { LocalDate x = LocalDate.parse(d); if (!x.isAfter(today)) set.add(x); } catch (DateTimeException e) { }
    int row = 0, lives = 0; LocalDate last = set.isEmpty() ? null : set.last(); // серія й життя на день останньої задачі
    if (last != null) for (LocalDate d = set.first(); !d.isAfter(last); d = d.plusDays(1)) if (set.contains(d)) { if (++row % 7 == 0 && lives < 2) lives++; } else if (row > 0 && lives > 0) lives--; else row = lives = 0;
    int gap = last == null ? 0 : (int) ChronoUnit.DAYS.between(last, today), missed = Math.max(0, gap - 1); done = last != null && gap == 0;
    boolean alive = last != null && missed <= lives, saved = alive && missed > 0, away = !done && gap > 1 && !alive; n = alive ? row : 0; risk = alive && !done && h >= 20;
    String mood = done ? "done" : away ? "away" : hour[2], list = away ? "away" : risk && lives > missed ? "spare" : saved && !risk ? "saved" : n == 0 && h >= 5 ? "zero" : hour[4];
    long t = today.toEpochDay(); color = (int) Long.parseLong("ff" + (done ? pick(pale, t) : away ? grey : hour[3]).substring(1), 16); pic = pick(pics.get(mood), t); say = done ? "" : pick(words.get(list), t + Integer.parseInt(hour[1]));
    LocalDate monday = today.minusDays(today.getDayOfWeek().getValue() - 1); for (int i = 0; i < 7; i++) week[i] = set.contains(monday.plusDays(i));
  }
  private static String pick(String[] l, long i) { return l[(int) Math.floorMod(i, (long) l.length)]; }

  /** Те саме словами, для читача з екрана. */
  String aloud() { return n + " " + word(n) + " поспіль. " + (done ? "Сьогодні готово." : say); }
  static String word(int n) { int a = n % 10, b = n % 100; return a == 1 && b != 11 ? "день" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "дні" : "днів"; }
}
