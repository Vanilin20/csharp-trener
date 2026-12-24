package io.github.vanilin20.trener;

/** Малюнок віджета: поле кольору години, лапка, велике число, коротка фраза й Шарпик на пів поля. Без Android: на телефоні малює Canvas, на комп'ютері перевірка. Ті самі частки, що у .fd (web/style.css). */
final class Scene {
  interface Pen {
    void fill(int color); void image(String name, float x, float y, float w, float h); float ratio(String name);
    void text(String s, float x, float base, float size, int color); float width(String s, float size); void dot(float x, float y, float r, int color, float ring);
  }
  static final int WHITE = 0xffffffff, ORANGE = 0xffef5a0e, SIGN = 0xffffd23f, DARK = 0xff4a0b14;

  static void draw(Pen p, float w, float h, Days d) {
    boolean wide = w / h >= 1.45f; float u = wide ? h : Math.min(w, h * 1.1f), dig = u * (wide ? .285f : .226f), paw = u * (wide ? .26f : .21f), gap = u * .03f; p.fill(d.color);
    String num = String.valueOf(d.n); float nw = number(p, num, 0, 0, dig, d.done, false), all = paw + gap + nw, max = wide ? w * .5f - u * .09f : w * .92f, k = Math.min(1, max / all); dig *= k; paw *= k; gap *= k; all *= k;
    float x = wide ? u * .09f : (w - all) / 2, mid = u * (wide ? .26f : .19f), say = u * (wide ? .56f : .418f); if (!wide && h > w * 1.1f) { mid += (h - w * 1.1f) * .12f; say += (h - w * 1.1f) * .12f; }
    float grow = d.done ? paw * .125f / 2 : 0; p.image(d.done ? "paw_done" : "paw", x - grow, mid - paw / 2 - grow, paw + 2 * grow, paw + 2 * grow);
    if (d.risk) { float cx = x + paw * .79f, cy = mid + paw * .25f, r = paw * .22f; p.dot(cx, cy, r * 1.3f, d.color, 0); p.dot(cx, cy, r, SIGN, 0); float s = r * 1.65f; p.text("!", cx - p.width("!", s) / 2, cy + s * .36f, s, DARK); }
    number(p, num, x + paw + gap, mid - dig / 2, dig, d.done, true);
    if (!d.say.isEmpty()) { float s = u * (wide ? .1f : .088f), room = wide ? w * .56f - u * .1f : w * .9f; s *= Math.min(1, room / p.width(d.say, s)); p.text(d.say, wide ? u * .095f : (w - p.width(d.say, s)) / 2, say, s, WHITE); }
    float top = wide ? h * .07f : d.done ? h * .37f : say + u * .02f + (h - say) * .02f, ch = h - top, cw = ch * p.ratio("cat_" + d.pic), most = w * (wide ? .47f : .94f); if (cw > most) { ch *= most / cw; cw = most; }
    p.image("cat_" + d.pic, d.pic.equals("door") ? w - cw : wide ? w - cw - u * .03f : (w - cw) / 2, h - ch, cw, ch); // за дверима: упритул до краю
    if (wide) { float r = u * .0675f, s = u * .068f; int now = d.today.getDayOfWeek().getValue() - 1;
      for (int i = 0; i < 7; i++) { float cx = u * .09f + r + i * (2 * r + u * .022f), cy = h * .89f - r; String c = "ПВСЧПСН".substring(i, i + 1);
        p.dot(cx, cy, r, d.week[i] ? d.done ? ORANGE : WHITE : d.done ? 0x14000000 : 0x33000000, 0); if (i == now && !d.week[i]) p.dot(cx, cy, r, WHITE, u * .008f);
        p.text(c, cx - p.width(c, s) / 2, cy + s * .36f, s, d.week[i] ? d.done ? WHITE : d.color : d.done ? 0xff7a3208 : WHITE); } }
  }
  /** Число з готових цифр. Вертає ширину; з draw=false лише міряє. */
  private static float number(Pen p, String s, float x, float y, float size, boolean done, boolean draw) {
    float edge = done ? size * 17 / 163f : size * 2 / 163f, h = size + 2 * edge, start = x;
    for (int i = 0; i < s.length(); i++) { String n = (done ? "o" : "d") + s.charAt(i); float w = h * p.ratio(n); if (draw) p.image(n, x - edge, y - edge, w, h); x += w - 2 * edge + size * (done ? .1f : .035f); }
    return x - start;
  }
}
