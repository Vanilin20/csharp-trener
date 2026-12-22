/** Старий код без Main загортає в class Program і Main. Повертає як є, коли там уже є Main або власні типи, чи загортати ризиковано. */
export function wrap(code) {
  if (!code.trim() || /\bMain\s*\(|^\s*(?:(?:public|internal|static|abstract|sealed|partial|readonly|ref)\s+)*(?:class|struct|enum|interface|record|namespace|delegate)\b/m.test(code) || /@\$?"|\$@"|"""|^\s*#/m.test(code)) return code;
  const using = [], body = []; for (const l of code.replace(/\r/g, '').trimEnd().split('\n')) (/^\s*using\s+(?:static\s+)?[\w.]+\s*;\s*$/.test(l) && !body.some(x => x.trim()) ? using : body).push(l);
  while (body.length && !body[0].trim()) body.shift(); if (!using.some(l => /\bSystem\s*;/.test(l))) using.unshift('using System;');
  return `${using.map(l => l.trim()).join('\n')}\n\nclass Program\n{\n    static void Main(string[] args)\n    {\n${body.map(l => l.trim() ? '        ' + l : '').join('\n')}\n    }\n}\n`.replace('static void Main', /\bawait\b/.test(body.join('\n')) ? 'static async Task Main' : 'static void Main');
}
