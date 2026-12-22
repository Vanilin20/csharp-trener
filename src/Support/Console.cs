// Console у пам'яті: код учня пише й читає тут, а не в справжню консоль.
using System.Collections.Generic;
using System.IO;
using System.Text;

namespace System
{
    public enum ConsoleColor { Black, DarkBlue, DarkGreen, DarkCyan, DarkRed, DarkMagenta, DarkYellow, Gray, DarkGray, Blue, Green, Cyan, Red, Magenta, Yellow, White }
    public enum ConsoleKey { Backspace = 8, Tab = 9, Enter = 13, Escape = 27, Spacebar = 32, LeftArrow = 37, UpArrow = 38, RightArrow = 39, DownArrow = 40, D0 = 48, D1, D2, D3, D4, D5, D6, D7, D8, D9, A = 65, B, C, D, E, F, G, H, I, J, K, L, M, N, O, P, Q, R, S, T, U, V, W, X, Y, Z }
    public struct ConsoleKeyInfo
    {
        public char KeyChar { get; }
        public ConsoleKey Key { get; }
        public ConsoleKeyInfo(char c, ConsoleKey k) { KeyChar = c; Key = k; }
    }

    public static class Console
    {
        sealed class LimitedWriter : StringWriter
        {
            public LimitedWriter() : base(Globalization.CultureInfo.InvariantCulture) { NewLine = "\n"; }
            void Check() { if (GetStringBuilder().Length > 100_000) throw new Support.LimitException("забагато виводу"); }
            public override void Write(char value) { Check(); base.Write(value); Push(value.ToString()); }
            public override void Write(string value) { Check(); base.Write(value); Push(value); }
            public override void Write(char[] buffer, int index, int count) { Check(); base.Write(buffer, index, count); Push(new string(buffer, index, count)); }
        }

        // Жива консоль: вивід іде на екран одразу, а читання чекає, доки людина щось введе.
        static StringBuilder live; static Action<string> show; static Func<bool, string> ask; static long shown; static int count;
        static void Push(string s) { if (live == null) return; live.Append(s); __Flush(false); }
        public static void __Live(Action<string> write, Func<bool, string> read) { show = write; ask = read; count = 0; live = write == null ? null : new StringBuilder(); if (write != null) { i = new LiveReader(); ResetColor(); } }
        public static void __Flush(bool now)
        {
            if (live == null || live.Length == 0 || !now && ++count > 300 && Environment.TickCount64 - shown < 50) return;
            shown = Environment.TickCount64; var s = live.ToString(); live.Clear(); show(s);
        }
        static string Ask(bool key) { __Flush(true); var s = ask(key); Support.Guard.Rest(); return s; }

        sealed class LiveReader : TextReader
        {
            string line = ""; int at;
            bool Fill() { if (at < line.Length) return true; var s = Ask(false); line = s == null ? "" : s + "\n"; at = 0; return s != null; }
            public override int Peek() => at < line.Length ? line[at] : -1;
            public override int Read() => Fill() ? line[at++] : -1;
            public override string ReadLine() { if (!Fill()) return null; var s = line.Substring(at, line.Length - at - 1); at = line.Length; return s; }
        }

        static LimitedWriter buffer = new LimitedWriter();
        static TextWriter o = buffer;
        static TextReader i = new StringReader("");

        public static void __Reset(string stdin)
        {
            buffer = new LimitedWriter(); o = buffer;
            i = new StringReader((stdin ?? "").Replace("\r\n", "\n"));
        }
        public static string __Output => buffer.GetStringBuilder().ToString();

        public static TextWriter Out => o;
        public static TextWriter Error => o;
        public static TextReader In => i;
        public static void SetOut(TextWriter w) => o = w;
        public static void SetIn(TextReader r) => i = r;
        public static Encoding OutputEncoding { get; set; } = Encoding.UTF8;
        public static Encoding InputEncoding { get; set; } = Encoding.UTF8;
        static ConsoleColor fg = ConsoleColor.Gray, bg = ConsoleColor.Black;
        public static ConsoleColor ForegroundColor { get => fg; set { fg = value; live?.Append("\u001b[" + (int)fg + ";" + (int)bg + "m"); } }
        public static ConsoleColor BackgroundColor { get => bg; set { bg = value; live?.Append("\u001b[" + (int)fg + ";" + (int)bg + "m"); } }
        public static string Title { get; set; } = "";
        public static bool CursorVisible { get; set; } = true;
        public static int CursorLeft { get; set; }
        public static int CursorTop { get; set; }
        public static int WindowWidth => 80;
        public static int WindowHeight => 25;
        public static bool KeyAvailable => i.Peek() >= 0;
        public static void ResetColor() { ForegroundColor = ConsoleColor.Gray; BackgroundColor = ConsoleColor.Black; }
        public static void Clear() { if (live == null) return; buffer.GetStringBuilder().Clear(); live.Clear(); live.Append('\f'); }
        public static void Beep() { }
        public static void Beep(int f, int d) { }
        public static void SetCursorPosition(int l, int t) { }

        public static string ReadLine() => i.ReadLine();
        public static int Read() => i.Read();
        public static ConsoleKeyInfo ReadKey() => ReadKey(false);
        public static ConsoleKeyInfo ReadKey(bool intercept)
        {
            if (live != null && i is LiveReader && i.Peek() < 0)
            {
                var s = Ask(true) ?? "Enter"; bool one = s.Length == 1; if (one && !intercept) o.Write(s);
                return one ? new ConsoleKeyInfo(s[0], s[0] == ' ' ? ConsoleKey.Spacebar : (ConsoleKey)char.ToUpperInvariant(s[0]))
                    : new ConsoleKeyInfo(s == "Enter" ? '\r' : s == "Escape" ? '\u001b' : s == "Backspace" ? '\b' : s == "Tab" ? '\t' : '\0', Enum.TryParse<ConsoleKey>(s, out var k) ? k : 0);
            }
            int c = i.Read(); if (c < 0) c = '\n';
            char u = char.ToUpperInvariant((char)c);
            return new ConsoleKeyInfo((char)c, c == '\n' ? ConsoleKey.Enter : (ConsoleKey)u);
        }

        public static void WriteLine() => o.WriteLine();
        public static void WriteLine(string v) => o.WriteLine(v);
        public static void WriteLine(object v) => o.WriteLine(v);
        public static void WriteLine(int v) => o.WriteLine(v);
        public static void WriteLine(uint v) => o.WriteLine(v);
        public static void WriteLine(long v) => o.WriteLine(v);
        public static void WriteLine(ulong v) => o.WriteLine(v);
        public static void WriteLine(double v) => o.WriteLine(v);
        public static void WriteLine(float v) => o.WriteLine(v);
        public static void WriteLine(decimal v) => o.WriteLine(v);
        public static void WriteLine(bool v) => o.WriteLine(v);
        public static void WriteLine(char v) => o.WriteLine(v);
        public static void WriteLine(char[] v) => o.WriteLine(v);
        public static void WriteLine(string f, object a) => o.WriteLine(f, a);
        public static void WriteLine(string f, object a, object b) => o.WriteLine(f, a, b);
        public static void WriteLine(string f, object a, object b, object c) => o.WriteLine(f, a, b, c);
        public static void WriteLine(string f, params object[] a) => o.WriteLine(f, a);
        public static void Write(string v) => o.Write(v);
        public static void Write(object v) => o.Write(v);
        public static void Write(int v) => o.Write(v);
        public static void Write(uint v) => o.Write(v);
        public static void Write(long v) => o.Write(v);
        public static void Write(ulong v) => o.Write(v);
        public static void Write(double v) => o.Write(v);
        public static void Write(float v) => o.Write(v);
        public static void Write(decimal v) => o.Write(v);
        public static void Write(bool v) => o.Write(v);
        public static void Write(char v) => o.Write(v);
        public static void Write(char[] v) => o.Write(v);
        public static void Write(string f, object a) => o.Write(f, a);
        public static void Write(string f, object a, object b) => o.Write(f, a, b);
        public static void Write(string f, object a, object b, object c) => o.Write(f, a, b, c);
        public static void Write(string f, params object[] a) => o.Write(f, a);
    }
}

namespace Support
{
    /// Перевищено час, глибину або вивід. Не помилка апки, а помилка коду учня.
    public class LimitException : System.Exception { public LimitException(string m) : base(m) { } }

    /// Виклики цього класу компілятор-обгортка вставляє в кожен цикл і метод.
    public static class Guard
    {
        static readonly System.Diagnostics.Stopwatch watch = new System.Diagnostics.Stopwatch();
        static int n; static long limitMs = 3000;
        public static void Start(long ms) { limitMs = ms; n = 0; watch.Restart(); }
        public static void ResetConsole(string stdin) => System.Console.__Reset(stdin);
        public static string Output => System.Console.__Output;
        public static void Live(System.Action<string> write, System.Func<bool, string> read) => System.Console.__Live(write, read);
        public static void Flush() => System.Console.__Flush(true);
        /// Поки людина думає, що ввести, час програми не йде.
        public static void Rest() { n = 0; watch.Restart(); }
        public static void Tick()
        {
            if ((++n & 255) != 0) return;
            System.Console.__Flush(false);
            if (watch.ElapsedMilliseconds > limitMs) throw new LimitException("час вийшов");
        }
        public static void Enter()
        {
            Tick();
            if (!System.Runtime.CompilerServices.RuntimeHelpers.TryEnsureSufficientExecutionStack()) throw new LimitException("рекурсія");
        }
    }
}
