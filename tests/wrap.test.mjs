import test from 'node:test'; import assert from 'node:assert/strict'; import { wrap } from '../web/wrap.js';
test('код без Main опиняється всередині Main', () => assert.equal(wrap('using System.Linq;\n\nint a = 1;\nif (a > 0)\n    Console.WriteLine(a);\n'), 'using System;\nusing System.Linq;\n\nclass Program\n{\n    static void Main(string[] args)\n    {\n        int a = 1;\n        if (a > 0)\n            Console.WriteLine(a);\n    }\n}\n'));
test('готове й ризиковане не чіпає', () => { for (const c of ['', 'class A { }', 'public static class B { }', 'int a = 1;\nrecord P(int X);', 'class Program { static void Main() { } }', 'var s = @"a\nb";']) assert.equal(wrap(c), c); });
test('уже загорнуте лишається тим самим', () => { const x = wrap('int a = 1;'); assert.equal(wrap(x), x); });
test('await отримує async Main', () => assert.match(wrap('await Task.Delay(1);'), /static async Task Main/));
