// Потоки. У браузері потік один, тому Start виконує роботу одразу й до кінця, а Join уже нема чого чекати.
using System.Globalization;

namespace System.Threading
{
    public delegate void ThreadStart();
    public delegate void ParameterizedThreadStart(object obj);
    public enum ThreadPriority { Lowest, BelowNormal, Normal, AboveNormal, Highest }
    [Flags] public enum ThreadState { Running = 0, StopRequested = 1, SuspendRequested = 2, Background = 4, Unstarted = 8, Stopped = 16, WaitSleepJoin = 32, Suspended = 64, AbortRequested = 128, Aborted = 256 }
    public class ThreadStateException : SystemException { public ThreadStateException(string message) : base(message) { } }

    public sealed class Thread
    {
        static int last = 1; static readonly Thread main = new Thread() { state = ThreadState.Running }; static Thread now = main;
        readonly Action<object> work; ThreadState state = ThreadState.Unstarted;
        Thread() { ManagedThreadId = 1; }
        public Thread(ThreadStart start) { if (start == null) throw new ArgumentNullException(nameof(start)); work = _ => start(); ManagedThreadId = ++last; }
        public Thread(ParameterizedThreadStart start) { if (start == null) throw new ArgumentNullException(nameof(start)); work = x => start(x); ManagedThreadId = ++last; }
        public Thread(ThreadStart start, int maxStackSize) : this(start) { }
        public Thread(ParameterizedThreadStart start, int maxStackSize) : this(start) { }
        public static Thread CurrentThread => now;
        public string Name { get; set; }
        public bool IsBackground { get; set; }
        public bool IsAlive => state is ThreadState.Running;
        public bool IsThreadPoolThread => false;
        public int ManagedThreadId { get; }
        public ThreadPriority Priority { get; set; } = ThreadPriority.Normal;
        public ThreadState ThreadState => state;
        public CultureInfo CurrentCulture { get => CultureInfo.CurrentCulture; set => CultureInfo.CurrentCulture = value; }
        public CultureInfo CurrentUICulture { get => CultureInfo.CurrentUICulture; set => CultureInfo.CurrentUICulture = value; }
        public void Start() => Start(null);
        public void Start(object parameter)
        {
            if (state != ThreadState.Unstarted) throw new ThreadStateException("Thread is running or terminated; it cannot restart.");
            var before = now; now = this; state = ThreadState.Running;
            try { work(parameter); } finally { state = ThreadState.Stopped; now = before; }
        }
        public void Join() { }
        public bool Join(int millisecondsTimeout) => true;
        public bool Join(TimeSpan timeout) => true;
        public void Interrupt() { }
        public static void Sleep(int millisecondsTimeout)
        {
            if (millisecondsTimeout < -1) throw new ArgumentOutOfRangeException(nameof(millisecondsTimeout), millisecondsTimeout, "Number must be either non-negative and less than or equal to Int32.MaxValue or -1.");
            Console.__Flush(true); __Rest(millisecondsTimeout);
        }
        public static void Sleep(TimeSpan timeout) => Sleep((int)timeout.TotalMilliseconds);
        public static void SpinWait(int iterations) { }
        public static bool Yield() => false;
        public static void MemoryBarrier() => Interlocked.MemoryBarrier();
        public static void __Rest(int ms) => rest(ms);
        // Справжній Thread.Sleep: тут його назву займає цей клас.
        static readonly Action<int> rest = typeof(object).Assembly.GetType("System.Threading.Thread").GetMethod("Sleep", new[] { typeof(int) }).CreateDelegate<Action<int>>();
    }
}
