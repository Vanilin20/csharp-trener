package io.github.vanilin20.trener;
import java.awt.*; import java.awt.geom.*; import java.awt.image.BufferedImage; import java.io.File; import java.nio.file.*; import java.time.*; import java.util.*; import javax.imageio.ImageIO;
/** Перевірка віджета без телефона: правила звіряє з web/remind.js на прикладах із look.mjs check, а малюнок складає тим самим Scene. java Check look.txt приклади.txt [тека з цифрами й котами у png, куди.png] */
public class Check {
  static int bad; static void eq(Object a, Object b, String what) { if (!a.equals(b)) { bad++; System.out.println(what + ": чекали " + b + ", маємо " + a); } }
  static class Desk implements Scene.Pen {
    final Graphics2D g; final int w, h; final String dir; static final Map<String, BufferedImage> got = new HashMap<>();
    Desk(Graphics2D g, int w, int h, String dir) { this.g = g; this.w = w; this.h = h; this.dir = dir; g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON); g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC); }
    BufferedImage im(String n) { return got.computeIfAbsent(n, k -> { try { return ImageIO.read(new File(dir, k + ".png")); } catch (Exception e) { throw new RuntimeException(k, e); } }); }
    public void fill(int c) { g.setColor(new Color(c)); g.fillRect(0, 0, w, h); }
    public float ratio(String n) { return (float) im(n).getWidth() / im(n).getHeight(); }
    public void image(String n, float x, float y, float a, float b) { BufferedImage m = im(n); if (y < -1 || x < -1 || x + a > w + 1 || y + b > h + 1) { bad++; System.out.println("за краєм: " + n + " " + w + "x" + h); } g.drawImage(m, new AffineTransform(a / m.getWidth(), 0, 0, b / m.getHeight(), x, y), null); }
    Font f(float s) { return new Font("SansSerif", Font.BOLD, 1).deriveFont(s); }
    public float width(String s, float z) { return (float) f(z).getStringBounds(s, g.getFontRenderContext()).getWidth(); }
    public void text(String s, float x, float y, float z, int c) { if (x < 0 || x + width(s, z) > w + 1) { bad++; System.out.println("фраза за краєм: " + s); } g.setFont(f(z)); g.setColor(new Color(c, true)); g.drawString(s, x, y); }
    public void dot(float x, float y, float r, int c, float ring) { g.setColor(new Color(c, true)); if (ring > 0) { g.setStroke(new BasicStroke(ring)); r -= ring / 2; g.draw(new Ellipse2D.Float(x - r, y - r, 2 * r, 2 * r)); } else g.fill(new Ellipse2D.Float(x - r, y - r, 2 * r, 2 * r)); }
  }
  static BufferedImage draw(int w, int h, Days d, String dir) { BufferedImage b = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB); Graphics2D g = b.createGraphics(); Scene.draw(new Desk(g, w, h, dir), w, h, d); g.dispose(); return b; }
  static Days days(String look, int n, int back, int h) { LocalDate t = LocalDate.of(2026, 12, 23); java.util.List<String> l = new ArrayList<>(); for (int i = 0; i < n; i++) l.add(t.minusDays(back + i).toString()); return new Days(l, t.atTime(h, 0), look); }

  public static void main(String[] x) throws Exception {
    String look = Files.readString(Path.of(x[0])); int all = 0;
    for (String line : Files.readAllLines(Path.of(x[1]))) { String[] p = line.split("\t", -1); Days d = new Days(Arrays.asList(p[0].split(",")), LocalDate.of(2027, 1, 15).atTime(Integer.parseInt(p[1]), 0), look); String w = "приклад " + ++all;
      eq("" + d.n, p[2], w + " серія"); eq(String.format("#%06x", d.color & 0xffffff), p[3], w + " колір"); eq(d.pic, p[4], w + " поза"); eq("" + d.done, p[5], w + " готово"); eq("" + d.risk, p[6], w + " небезпека"); eq(d.say, p[7], w + " фраза"); }
    if (all < 300) { bad++; System.out.println("замало прикладів: " + all); }
    eq(days(look, 12, 1, 21).aloud().startsWith("12 днів поспіль. "), true, "уголос"); Days w = days(look, 2, 1, 9); eq(w.week[0] && w.week[1] && !w.week[2], true, "тиждень від понеділка"); eq(new Days(java.util.List.of("сміття", ""), LocalDate.of(2026, 12, 23).atTime(23, 0), look).n, 0, "сміття замість днів");
    eq(Days.word(21) + Days.word(2) + Days.word(11) + Days.word(112), "деньднідніврднів".replace("вр", "в"), "відмінки");
    if (x.length > 3) { // аркуш станів і розмірів; за край нічого не виходить
      int[][] st = { { 5, 1, 7 }, { 27, 1, 13 }, { 27, 1, 17 }, { 114, 1, 20 }, { 114, 1, 22 }, { 365, 1, 23 }, { 9, 1, 1 }, { 28, 0, 13 }, { 1000, 0, 13 }, { 28, 9, 13 }, { 0, 0, 13 }, { 30, 2, 13 } }, sz = { { 330, 330 }, { 330, 420 }, { 230, 230 }, { 750, 340 }, { 700, 240 }, { 1000, 420 } };
      BufferedImage s = new BufferedImage(12 * 180, 1330, BufferedImage.TYPE_INT_RGB); Graphics2D g = s.createGraphics(); g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC); int y = 5;
      for (int[] z : sz) { int cx = 5, cw = z[0] / 2; if (cw > 165) cw = z[0] / 2; int ch = z[1] / 2; for (int[] a : st) { BufferedImage b = draw(z[0], z[1], days(look, a[0], a[1], a[2]), x[2]); if (cx + cw < s.getWidth()) g.drawImage(b, cx, y, cw, ch, null); cx += cw + 8; } y += ch + 8; }
      ImageIO.write(s, "png", new File(x[3])); if (x.length > 4) ImageIO.write(draw(480, 480, days(look, 27, 1, 13), x[2]), "png", new File(x[4]));
    }
    System.out.println(bad == 0 ? "Віджет: правила й малюнок у порядку, прикладів " + all : "Помилок: " + bad); System.exit(bad == 0 ? 0 : 1);
  }
}
