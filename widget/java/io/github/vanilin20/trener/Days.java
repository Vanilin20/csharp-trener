package io.github.vanilin20.trener;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;

/** Серія, котячі життя й вигляд поля. Без Android, щоб перевіряти на комп'ютері. Правила ті самі, що в web/store.js (serie) і web/remind.js (field); кольори, картинки, фрази й свята приходять звідти у look.txt. */
final class Days {
  final LocalDate today; final boolean done, risk; final int n, color; final String pic, say; final boolean[] week = new boolean[7];

  Days(Collection<String> days, LocalDateTime now, String look) {
    Map<String, List<String[]>> looks = new HashMap<>(); Map<String, String[]> feasts = new HashMap<>(); List<String> round = new ArrayList<>(); String[] hour = null, pale = {}; String grey = ""; int h = now.getHour();
    for (String line : look.split("\n")) { String[] p = line.split("\t"), rest = p.length > 2 ? Arrays.copyOfRange(p, 2, p.length) : new String[0];
      switch (p[0]) { case "hour": if (Integer.parseInt(p[1]) <= h) hour = p; break; case "look": looks.computeIfAbsent(p[1], k -> new ArrayList<>()).add(rest); break; case "fest": feasts.put(p[1], rest); break; case "round": round = Arrays.asList(rest); break; case "done": pale = rest; break; case "away": grey = rest[0]; break; default: } }
    TreeSet<LocalDate> set = new TreeSet<>(); today = now.toLocalDate(); for (String d : days) try { LocalDate x = LocalDate.parse(d); if (!x.isAfter(today)) set.add(x); } catch (DateTimeException e) { }
    int row = 0, lives = 0; LocalDate last = set.isEmpty() ? null : set.last(); // серія й життя на день останньої задачі
    if (last != null) for (LocalDate d = set.first(); !d.isAfter(last); d = d.plusDays(1)) if (set.contains(d)) { if (++row % 7 == 0 && lives < 2) lives++; } else if (row > 0 && lives > 0) lives--; else row = lives = 0;
    int gap = last == null ? 0 : (int) ChronoUnit.DAYS.between(last, today), missed = Math.max(0, gap - 1); done = last != null && gap == 0;
    boolean alive = last != null && missed <= lives, saved = alive && missed > 0, away = !done && gap > 1 && !alive; n = alive ? row : 0; risk = alive && !done && h >= 20;
    String mood = done ? "done" : away ? "away" : risk && lives > missed && looks.containsKey(hour[2] + "+") ? hour[2] + "+" : saved && !risk ? "saved" : n == 0 && h >= 21 ? "zero" : hour[2]; boolean big = done && round.contains("" + n);
    String[] feast = done && !big || mood.equals(hour[2]) && !risk && h >= 5 ? feasts.get(today.toString().substring(5)) : null; long t = today.toEpochDay(); List<String[]> all = looks.get(mood); String[] p = all.get((int) (t % all.size()));
    pic = feast != null ? feast[0] : big ? "proud" : p[0]; say = done ? "" : feast != null ? feast[1] : p[1 + (int) (t / all.size() % (p.length - 1))]; color = (int) Long.parseLong("ff" + (done ? pale[(int) (t % pale.length)] : away ? grey : hour[3]).substring(1), 16);
    LocalDate monday = today.minusDays(today.getDayOfWeek().getValue() - 1); for (int i = 0; i < 7; i++) week[i] = set.contains(monday.plusDays(i));
  }

  /** Те саме словами, для читача з екрана. */
  String aloud() { return n + " " + word(n) + " поспіль. " + (done ? "Сьогодні готово." : say); }
  static String word(int n) { int a = n % 10, b = n % 100; return a == 1 && b != 11 ? "день" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "дні" : "днів"; }
}
