package io.github.vanilin20.trener;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;

/** Серія, настрій і слова віджета. Без Android, щоб перевіряти на комп'ютері. Правила ті самі, що в web/remind.js. */
final class Days {
  final LocalDate today; final boolean done; final int streak, gap; final String mood, say; final boolean[] week = new boolean[7];

  Days(Collection<String> days, LocalDateTime now, Map<String, String[]> words) {
    Set<LocalDate> set = new TreeSet<>(); for (String d : days) try { set.add(LocalDate.parse(d)); } catch (DateTimeException e) { }
    today = now.toLocalDate(); done = set.contains(today);
    int n = 0; for (LocalDate d = done ? today : today.minusDays(1); set.contains(d); d = d.minusDays(1)) n++; streak = n;
    LocalDate last = null, monday = today.minusDays(today.getDayOfWeek().getValue() - 1); for (LocalDate d : set) if (!d.isAfter(today)) last = d;
    gap = last == null ? 0 : (int) ChronoUnit.DAYS.between(last, today);
    for (int i = 0; i < 7; i++) week[i] = set.contains(monday.plusDays(i));
    int h = now.getHour(), part = h < 5 || h >= 20 ? 2 : h < 15 ? 0 : 1;
    mood = done ? "proud" : gap >= 7 ? "floor" : gap >= 2 && part > 0 ? "door" : part == 2 ? "night" : part == 1 ? "desk" : "day";
    String[] l = words.get(mood.equals("night") && streak < 2 ? "fresh" : mood); say = l[(int) Math.floorMod(today.toEpochDay(), (long) l.length)];
  }

  String count() { return streak == 0 ? "Почни серію" : streak + " " + word(streak) + " поспіль"; }
  static String word(int n) { int a = n % 10, b = n % 100; return a == 1 && b != 11 ? "день" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "дні" : "днів"; }
}
