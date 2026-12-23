// Console у пам'яті: код учня пише й читає тут, а не в справжню консоль.
using System.Collections.Generic;
using System.IO;
using System.Text;

namespace System
{
    public enum ConsoleColor { Black, DarkBlue, DarkGreen, DarkCyan, DarkRed, DarkMagenta, DarkYellow, Gray, DarkGray, Blue, Green, Cyan, Red, Magenta, Yellow, White }
    public enum ConsoleKey
    {
        None = 0, Backspace = 8, Tab = 9, Clear = 12, Enter = 13, Pause = 19, Escape = 27, Spacebar = 32, PageUp, PageDown, End, Home, LeftArrow = 37, UpArrow, RightArrow, DownArrow, Select, Print, Execute, PrintScreen, Insert, Delete, Help,
        D0 = 48, D1, D2, D3, D4, D5, D6, D7, D8, D9, A = 65, B, C, D, E, F, G, H, I, J, K, L, M, N, O, P, Q, R, S, T, U, V, W, X, Y, Z,
        NumPad0 = 96, NumPad1, NumPad2, NumPad3, NumPad4, NumPad5, NumPad6, NumPad7, NumPad8, NumPad9, Multiply, Add, Separator, Subtract, Decimal, Divide,
        F1 = 112, F2, F3, F4, F5, F6, F7, F8, F9, F10, F11, F12, Oem1 = 186, OemPlus, OemComma, OemMinus, OemPeriod, Oem2, Oem3, Oem4 = 219, Oem5, Oem6, Oem7
    }
    [Flags] public enum ConsoleModifiers { None = 0, Alt = 1, Shift = 2, Control = 4 }
    public enum ConsoleSpecialKey { ControlC, ControlBreak }
    public sealed class ConsoleCancelEventArgs : EventArgs { public bool Cancel { get; set; } public ConsoleSpecialKey SpecialKey { get; } }
    public delegate void ConsoleCancelEventHandler(object sender, ConsoleCancelEventArgs e);
    public readonly struct ConsoleKeyInfo : IEquatable<ConsoleKeyInfo>
    {
        public char KeyChar { get; }
        public ConsoleKey Key { get; }
        public ConsoleModifiers Modifiers { get; }
        public ConsoleKeyInfo(char keyChar, ConsoleKey key, bool shift, bool alt, bool control) { KeyChar = keyChar; Key = key; Modifiers = (shift ? ConsoleModifiers.Shift : 0) | (alt ? ConsoleModifiers.Alt : 0) | (control ? ConsoleModifiers.Control : 0); }
        public bool Equals(ConsoleKeyInfo o) => KeyChar == o.KeyChar && Key == o.Key && Modifiers == o.Modifiers;
        public override bool Equals(object o) => o is ConsoleKeyInfo k && Equals(k);
        public override int GetHashCode() => KeyChar | (int)Modifiers << 16;
        public static bool operator ==(ConsoleKeyInfo a, ConsoleKeyInfo b) => a.Equals(b);
        public static bool operator !=(ConsoleKeyInfo a, ConsoleKeyInfo b) => !a.Equals(b);
    }

    public static class Console
    {
        sealed class Screen : StringWriter
        {
            public Screen() : base(Globalization.CultureInfo.InvariantCulture) { NewLine = "\n"; }
            public override Encoding Encoding => OutputEncoding;
            public override IFormatProvider FormatProvider => Globalization.CultureInfo.CurrentCulture;
            void Put(string s)
            {
                if (string.IsNullOrEmpty(s)) return; if (narrow != null) s = narrow.GetString(narrow.GetBytes(s)); // чого немає в кодуванні, те стає знаком питання
                Track(s); if (live != null) { live.Append(s); __Flush(false); return; }
                if (GetStringBuilder().Length > 100_000) throw new Support.LimitException("забагато виводу"); base.Write(s);
            }
            public override void Write(char value) => Put(value.ToString());
            public override void Write(string value) => Put(value);
            public override void Write(char[] buffer, int index, int count) => Put(new string(buffer, index, count));
            public override void Write(ReadOnlySpan<char> buffer) => Put(buffer.ToString());
            public override void WriteLine(string value) => Put(value + NewLine);
            public override void WriteLine() => Put(NewLine);
        }

        // Жива консоль: вивід іде на екран одразу, а читання чекає, доки людина щось введе.
        static StringBuilder live; static Action<string> show; static Func<int, string> ask; static long shown; static int count;
        public static void __Live(Action<string> write, Func<int, string> read) { show = write; ask = read; count = 0; keys.Clear(); polled = 0; live = write == null ? null : new StringBuilder(); if (write != null) i = new LiveReader(); }
        public static void __Flush(bool now)
        {
            if (live == null || live.Length == 0 || !now && ++count > 300 && live.Length < 4000 && Environment.TickCount64 - shown < 50) return;
            var s = live.ToString(); live.Clear(); show(s); if (!now && s.Length >= 4000) ask(3); shown = Environment.TickCount64; // багато виводу: чекаємо, доки екран його покаже
        }
        static string Ask(int what) { __Flush(true); return ask(what); }
        static void Raw(string s) { live?.Append(s); }

        // Де курсор. Екран рахує так само: web/screen.js.
        static int left, top, width = 120, height = 30, buffer = 9001; static bool esc;
        static void Track(string s)
        {
            foreach (char c in s)
            {
                if (esc) { if (char.IsAsciiLetter(c)) esc = false; continue; }
                if (c == '\u001b') esc = true; else if (c == '\n') { top++; left = 0; } else if (c == '\r') left = 0; else if (c == '\b') { if (left > 0) left--; } else if (c == '\t') left = Math.Min(width - 1, (left / 8 + 1) * 8);
                else if (c >= ' ') { if (left >= width) { left = 0; top++; } left++; }
            }
        }
        static int Scrolled => Math.Max(0, top - buffer + 1);

        sealed class LiveReader : TextReader
        {
            string line = ""; int at;
            bool Fill() { if (at < line.Length) return true; var s = Ask(0); line = s == null ? "" : Known(s) + "\n"; at = 0; Track(line); return s != null; }
            static string Known(string s) => InputEncoding is var e && Whole(e) ? s : e.GetString(e.GetBytes(s));
            public override int Peek() => at < line.Length ? line[at] : -1;
            public override int Read() => Fill() ? line[at++] : -1;
            public override string ReadLine() { if (!Fill()) return null; var s = line.Substring(at, line.Length - at - 1); at = line.Length; return s; }
        }
        sealed class OutStream : Stream
        {
            readonly Decoder d = OutputEncoding.GetDecoder();
            public override void Write(byte[] b, int at, int n) { var c = new char[OutputEncoding.GetMaxCharCount(n)]; int k = d.GetChars(b, at, n, c, 0); int skip = k > 0 && c[0] == '\ufeff' ? 1 : 0; screen.Write(c, skip, k - skip); }
            public override void Flush() { }
            public override bool CanRead => false; public override bool CanSeek => false; public override bool CanWrite => true; public override long Length => throw new NotSupportedException(); public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
            public override int Read(byte[] b, int at, int n) => throw new NotSupportedException(); public override long Seek(long o, SeekOrigin w) => throw new NotSupportedException(); public override void SetLength(long v) => throw new NotSupportedException();
        }
        sealed class InStream : Stream
        {
            byte[] have = Array.Empty<byte>(); int from;
            public override int Read(byte[] b, int at, int n)
            {
                if (from == have.Length) { var s = i.ReadLine(); if (s == null) return 0; have = InputEncoding.GetBytes(s + "\n"); from = 0; }
                int k = Math.Min(n, have.Length - from); Array.Copy(have, from, b, at, k); from += k; return k;
            }
            public override void Flush() { }
            public override bool CanRead => true; public override bool CanSeek => false; public override bool CanWrite => false; public override long Length => throw new NotSupportedException(); public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
            public override void Write(byte[] b, int at, int n) => throw new NotSupportedException(); public override long Seek(long o, SeekOrigin w) => throw new NotSupportedException(); public override void SetLength(long v) => throw new NotSupportedException();
        }

        static Screen screen = new Screen();
        static TextWriter o = screen, e = screen;
        static TextReader i = new StringReader("");

        public static void __Reset(string stdin)
        {
            o = e = screen = new Screen(); i = new StringReader((stdin ?? "").Replace("\r\n", "\n"));
            left = top = 0; width = 120; height = 30; esc = false; fg = ConsoleColor.Gray; bg = ConsoleColor.Black; output = input = Encoding.UTF8; narrow = null; title = "Program.exe"; CursorVisible = true;
        }
        public static string __Output => screen.GetStringBuilder().ToString();

        public static TextWriter Out => o;
        public static TextWriter Error => e;
        public static TextReader In => i;
        public static void SetOut(TextWriter newOut) => o = newOut ?? throw new ArgumentNullException(nameof(newOut));
        public static void SetError(TextWriter newError) => e = newError ?? throw new ArgumentNullException(nameof(newError));
        public static void SetIn(TextReader newIn) => i = newIn ?? throw new ArgumentNullException(nameof(newIn));
        public static Stream OpenStandardOutput() => new OutStream();
        public static Stream OpenStandardOutput(int bufferSize) => new OutStream();
        public static Stream OpenStandardError() => new OutStream();
        public static Stream OpenStandardInput() => new InStream();
        public static Stream OpenStandardInput(int bufferSize) => new InStream();
        public static bool IsOutputRedirected => false;
        public static bool IsInputRedirected => false;
        public static bool IsErrorRedirected => false;

        static Encoding output = Encoding.UTF8, input = Encoding.UTF8, narrow;
        static bool Whole(Encoding e) => e.CodePage is 65001 or 1200 or 1201 or 12000 or 12001;
        public static Encoding OutputEncoding { get => output; set { output = value ?? throw new ArgumentNullException(nameof(value)); narrow = Whole(value) ? null : value; } }
        public static Encoding InputEncoding { get => input; set => input = value ?? throw new ArgumentNullException(nameof(value)); }

        static ConsoleColor fg = ConsoleColor.Gray, bg = ConsoleColor.Black; const string Ansi = "04261537";
        static void Paint() { int f = (int)fg, b = (int)bg; Raw("\u001b[" + (f == 7 ? "39" : (f > 7 ? "9" : "3") + Ansi[f & 7]) + ";" + (b == 0 ? "49" : (b > 7 ? "10" : "4") + Ansi[b & 7]) + "m"); }
        public static ConsoleColor ForegroundColor { get => fg; set { if ((uint)value > 15) throw new ArgumentException("The ConsoleColor enum value was not defined on that enum. Please use a defined color from the enum.", nameof(value)); fg = value; Paint(); } }
        public static ConsoleColor BackgroundColor { get => bg; set { if ((uint)value > 15) throw new ArgumentException("The ConsoleColor enum value was not defined on that enum. Please use a defined color from the enum.", nameof(value)); bg = value; Paint(); } }
        public static void ResetColor() { fg = ConsoleColor.Gray; bg = ConsoleColor.Black; Paint(); }

        static string title = "Program.exe";
        public static string Title { get => title; set { title = value ?? throw new ArgumentNullException(nameof(value)); Raw("\u001b]0;" + title.Replace("\a", "") + "\a"); } }
        static bool visible = true;
        public static bool CursorVisible { get => visible; set { visible = value; Raw(value ? "\u001b[?25h" : "\u001b[?25l"); } }
        public static int CursorSize { get; set; } = 25;
        public static int CursorLeft { get => Math.Min(left, width - 1); set => SetCursorPosition(value, CursorTop); }
        public static int CursorTop { get => top - Scrolled; set => SetCursorPosition(CursorLeft, value); }
        public static (int Left, int Top) GetCursorPosition() => (CursorLeft, CursorTop);
        public static void SetCursorPosition(int left, int top)
        {
            if (left < 0 || left >= width) throw new ArgumentOutOfRangeException(nameof(left), left, "The value must be greater than or equal to zero and less than the console's buffer size in that dimension.");
            if (top < 0 || top >= buffer) throw new ArgumentOutOfRangeException(nameof(top), top, "The value must be greater than or equal to zero and less than the console's buffer size in that dimension.");
            top += Scrolled; Console.left = left; Console.top = top; Raw("\u001b[" + (top + 1) + ";" + (left + 1) + "H"); __Flush(false);
        }
        static void Resize(int w, int h)
        {
            if (w < 1 || w > 240) throw new ArgumentOutOfRangeException(nameof(w), w, "The value must be less than the console's current maximum window size of 240 in that dimension.");
            if (h < 1 || h > 84) throw new ArgumentOutOfRangeException(nameof(h), h, "The value must be less than the console's current maximum window size of 84 in that dimension.");
            width = w; height = h; Raw("\u001b[8;" + h + ";" + w + "t");
        }
        public static int WindowWidth { get => width; set => Resize(value, height); }
        public static int WindowHeight { get => height; set => Resize(width, value); }
        public static int BufferWidth { get => width; set => Resize(value, height); }
        public static int BufferHeight { get => buffer; set => SetBufferSize(width, value); }
        public static int WindowLeft { get; set; }
        public static int WindowTop { get; set; }
        public static int LargestWindowWidth => 240;
        public static int LargestWindowHeight => 84;
        public static void SetWindowSize(int width, int height) => Resize(width, height);
        public static void SetBufferSize(int width, int height) { if (height < 1 || height >= short.MaxValue) throw new ArgumentOutOfRangeException(nameof(height), height, "The console buffer size must not be less than the current size and position of the console window, nor greater than or equal to short.MaxValue."); Resize(width, Console.height); buffer = height; }
        public static void SetWindowPosition(int left, int top) { }
        public static bool CapsLock => false;
        public static bool NumberLock => true;
        public static bool TreatControlCAsInput { get; set; }
        public static event ConsoleCancelEventHandler CancelKeyPress { add { } remove { } }
        public static void Clear() { left = top = 0; screen.GetStringBuilder().Clear(); if (live == null) return; live.Clear(); Paint(); Raw("\u001b[2J\u001b[H"); __Flush(false); }
        public static void Beep() => Raw("\a");
        public static void Beep(int frequency, int duration) { if (frequency < 37 || frequency > 32767) throw new ArgumentOutOfRangeException(nameof(frequency), frequency, "Console.Beep's frequency must be between 37 and 32767."); Raw("\a"); if (live != null) Threading.Thread.Sleep(duration); }

        public static string ReadLine() => i.ReadLine();
        public static int Read() => i.Read();

        // Клавіші, які натиснули, поки програма працювала. Рядок: символ, назва клавіші, S/A/C.
        static readonly Queue<string> keys = new Queue<string>(); static long polled;
        static void Poll()
        {
            if (Environment.TickCount64 - polled < 15) return; var s = Ask(2); polled = Environment.TickCount64;
            if (!string.IsNullOrEmpty(s)) foreach (var k in s.Split('\n')) keys.Enqueue(k);
        }
        public static bool KeyAvailable { get { if (live == null || i is not LiveReader) return i.Peek() >= 0; if (keys.Count == 0) Poll(); return keys.Count > 0; } }
        public static ConsoleKeyInfo ReadKey() => ReadKey(false);
        public static ConsoleKeyInfo ReadKey(bool intercept)
        {
            if (live != null && i is LiveReader && i.Peek() < 0)
            {
                var p = (keys.Count > 0 ? keys.Dequeue() : Ask(1) ?? "\tEnter\t").Split('\t'); if (p.Length < 3) p = new[] { p[0], "", "" };
                Enum.TryParse<ConsoleKey>(p[1], out var k);
                char ch = p[0].Length > 0 ? p[0][0] : k switch { ConsoleKey.Enter => '\r', ConsoleKey.Escape => '\u001b', ConsoleKey.Backspace => '\b', ConsoleKey.Tab => '\t', _ => '\0' };
                if (!intercept && ch != '\0' && ch != '\u001b') screen.Write(ch);
                return new ConsoleKeyInfo(ch, k, p[2].Contains('S'), p[2].Contains('A'), p[2].Contains('C'));
            }
            int c = i.Read(); if (c < 0) c = '\n'; char u = char.ToUpperInvariant((char)c);
            return new ConsoleKeyInfo(c == '\n' ? '\r' : (char)c, c == '\n' ? ConsoleKey.Enter : u is >= 'A' and <= 'Z' or >= '0' and <= '9' or ' ' ? (ConsoleKey)u : 0, char.IsUpper((char)c), false, false);
        }

        public static void WriteLine() => o.WriteLine();
        public static void WriteLine(string value) => o.WriteLine(value);
        public static void WriteLine(object value) => o.WriteLine(value);
        public static void WriteLine(int value) => o.WriteLine(value);
        public static void WriteLine(uint value) => o.WriteLine(value);
        public static void WriteLine(long value) => o.WriteLine(value);
        public static void WriteLine(ulong value) => o.WriteLine(value);
        public static void WriteLine(double value) => o.WriteLine(value);
        public static void WriteLine(float value) => o.WriteLine(value);
        public static void WriteLine(decimal value) => o.WriteLine(value);
        public static void WriteLine(bool value) => o.WriteLine(value);
        public static void WriteLine(char value) => o.WriteLine(value);
        public static void WriteLine(char[] buffer) => o.WriteLine(buffer);
        public static void WriteLine(char[] buffer, int index, int count) => o.WriteLine(buffer, index, count);
        public static void WriteLine(string format, object arg0) => o.WriteLine(format, arg0);
        public static void WriteLine(string format, object arg0, object arg1) => o.WriteLine(format, arg0, arg1);
        public static void WriteLine(string format, object arg0, object arg1, object arg2) => o.WriteLine(format, arg0, arg1, arg2);
        public static void WriteLine(string format, params object[] arg) => o.WriteLine(format, arg);
        public static void Write(string value) => o.Write(value);
        public static void Write(object value) => o.Write(value);
        public static void Write(int value) => o.Write(value);
        public static void Write(uint value) => o.Write(value);
        public static void Write(long value) => o.Write(value);
        public static void Write(ulong value) => o.Write(value);
        public static void Write(double value) => o.Write(value);
        public static void Write(float value) => o.Write(value);
        public static void Write(decimal value) => o.Write(value);
        public static void Write(bool value) => o.Write(value);
        public static void Write(char value) => o.Write(value);
        public static void Write(char[] buffer) => o.Write(buffer);
        public static void Write(char[] buffer, int index, int count) => o.Write(buffer, index, count);
        public static void Write(string format, object arg0) => o.Write(format, arg0);
        public static void Write(string format, object arg0, object arg1) => o.Write(format, arg0, arg1);
        public static void Write(string format, object arg0, object arg1, object arg2) => o.Write(format, arg0, arg1, arg2);
        public static void Write(string format, params object[] arg) => o.Write(format, arg);
    }
}

namespace Support
{
    /// Перевищено час, глибину або вивід. Не помилка апки, а помилка коду учня.
    public class LimitException : System.Exception { public LimitException(string m) : base(m) { } }
    /// Environment.Exit: далі програма не йде.
    public class ExitException : System.Exception { }

    /// Виклики цього класу компілятор-обгортка вставляє в кожен цикл і метод.
    public static class Guard
    {
        static readonly System.Diagnostics.Stopwatch watch = new System.Diagnostics.Stopwatch();
        static int n; static long limitMs = 3000; static bool over;
        public static void Start(long ms) { limitMs = ms; n = 0; over = false; System.Environment.ExitCode = 0; watch.Restart(); }
        public static void ResetConsole(string stdin) => System.Console.__Reset(stdin);
        public static string Output => System.Console.__Output;
        public static void Live(System.Action<string> write, System.Func<int, string> read) => System.Console.__Live(write, read);
        public static void Flush() => System.Console.__Flush(true);
        public static bool Late => watch.ElapsedMilliseconds > limitMs;
        public static void Exit(int code) { System.Environment.ExitCode = code; over = true; throw new ExitException(); }
        public static void Tick()
        {
            if (over) throw new ExitException(); if ((++n & 255) != 0) return;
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
