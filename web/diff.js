// Порівнює вивід по рядках, як звичайне порівняння текстів: пропущений рядок не псує решту.
const MAX = 4e6;
/** need, got: рядки. Повертає номери тих, що не мають пари: { need: чого бракує, got: що зайве }. */
export function unlike(need, got) {
  const a = need.map(s => s.trimEnd()), b = got.map(s => s.trimEnd()); let n = a.length, m = b.length, from = 0;
  while (from < n && from < m && a[from] === b[from]) from++; while (n > from && m > from && a[n - 1] === b[m - 1]) { n--; m--; } // однакові краї
  const w = m - from + 1, h = n - from + 1, out = { need: [], got: [] };
  if (w * h > MAX) { for (let i = from; i < n; i++) if (a[i] !== b[i]) out.need.push(i); for (let i = from; i < m; i++) if (a[i] !== b[i]) out.got.push(i); return out; }
  const t = new Uint32Array(w * h); for (let i = h - 2; i >= 0; i--) for (let j = w - 2; j >= 0; j--) t[i * w + j] = a[from + i] === b[from + j] ? t[(i + 1) * w + j + 1] + 1 : Math.max(t[(i + 1) * w + j], t[i * w + j + 1]);
  let i = 0, j = 0; while (i < h - 1 || j < w - 1) {
    if (i < h - 1 && j < w - 1 && a[from + i] === b[from + j]) { i++; j++; } else if (j === w - 1 || i < h - 1 && t[(i + 1) * w + j] >= t[i * w + j + 1]) out.need.push(from + i++); else out.got.push(from + j++);
  }
  return out;
}
