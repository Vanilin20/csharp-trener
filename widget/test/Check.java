package io.github.vanilin20.trener;
import java.time.*; import java.util.*;
/** Перевірка правил віджета: java, без телефона. */
public class Check {
  static int bad; static void eq(Object a, Object b, String what) { if (!a.equals(b)) { bad++; System.out.println(what + ": чекали " + b + ", маємо " + a); } }
  public static void main(String[] x) {
    Map<String, String[]> w = new HashMap<>(); for (String k : "day desk night fresh door floor proud".split(" ")) w.put(k, new String[] { k });
    LocalDate t = LocalDate.of(2026, 12, 23); List<String> l = new ArrayList<>(); for (int i = 1; i <= 12; i++) l.add(t.minusDays(i).toString());
    Days d = new Days(l, t.atTime(21, 0), w); eq(d.streak, 12, "жива серія"); eq(d.mood, "night", "вечір"); eq(d.count(), "12 днів поспіль", "слова"); eq(d.done, false, "ще ні"); eq(d.week[0] && d.week[1] && !d.week[2], true, "тиждень від понеділка");
    l.add(t.toString()); d = new Days(l, t.atTime(9, 0), w); eq(d.streak, 13, "разом із сьогодні"); eq(d.mood, "proud", "готово");
    d = new Days(l, t.plusDays(3).atTime(17, 0), w); eq(d.streak, 0, "перервана"); eq(d.mood, "door", "зазирає"); eq(new Days(l, t.plusDays(9).atTime(12, 0), w).mood, "floor", "лежить");
    d = new Days(List.of("сміття", ""), t.atTime(23, 0), w); eq(d.count(), "Почни серію", "порожньо"); eq(d.say, "fresh", "без серії"); eq(Days.word(21) + Days.word(2) + Days.word(11) + Days.word(112), "деньднідніврднів".replace("вр", "в"), "відмінки");
    System.out.println(bad == 0 ? "Віджет: правила в порядку" : "Помилок: " + bad); System.exit(bad);
  }
}
