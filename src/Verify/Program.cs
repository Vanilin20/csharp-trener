// verify <тека задач> [-o tasks.json] [файл...]  : проганяє всі розв'язки й збирає tasks.json
// verify --self                                  : перевіряє сам рушій
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;

var say = new StreamWriter(System.Diagnostics.Process.GetCurrentProcess() is var _ ? OpenOut() : null, new UTF8Encoding(false)) { AutoFlush = true };
static Stream OpenOut() => new FileStream(new Microsoft.Win32.SafeHandles.SafeFileHandle(StdOut.Handle(), false), FileAccess.Write);

if (args.Contains("--self")) return await SelfTest.Run(say);

string dir = args[0]; string output = null; var only = new List<string>();
for (int i = 1; i < args.Length; i++) if (args[i] == "-o") output = args[++i]; else only.Add(args[i]);

int bad = 0, total = 0; var ids = new HashSet<string>(); var blocks = new List<Block>();
foreach (var file in Directory.GetFiles(dir, "*.txt").OrderBy(f => f, StringComparer.Ordinal))
{
    if (only.Count > 0 && !only.Any(o => Path.GetFileName(file).StartsWith(o))) continue;
    Block b;
    try { b = Parser.Read(file); } catch (Exception e) { say.WriteLine($"ПОГАНО {Path.GetFileName(file)}: {e.Message}"); bad++; continue; }
    blocks.Add(b);
    foreach (var t in b.Topics.SelectMany(x => x.Tasks))
    {
        total++;
        void Bad(string m) { bad++; say.WriteLine($"ПОГАНО {Path.GetFileName(file)} {t.Id}: {m}"); }
        if (!ids.Add(t.Id)) Bad("такий id уже є");
        if (string.IsNullOrWhiteSpace(t.Sol)) { Bad("немає розв'язку"); continue; }
        var r = await Engine.Run(new Request { Code = t.Sol, Unity = t.Unity, Need = t.Need, Ban = t.Ban, Tests = t.Tests.Select(x => new Test { In = x.In, Main = x.Main }).ToArray() });
        foreach (var p in r.Problems) Bad($"рядок {p.Line}: {p.Text} [{p.Id} {p.Raw}]");
        foreach (var x in r.Tests.Where(x => x.Error != null)) Bad("тест падає: " + x.Error + "\n" + (x.In ?? x.Main) + "\n" + x.Got);
        if (r.Tests.Count != t.Tests.Length || r.Problems.Count > 0 || r.Tests.Any(x => x.Error != null)) continue;
        if (Engine.Norm(r.Tests[0].Got) != Engine.Norm(t.Tests[0].Out)) { Bad($"приклад в умові не збігається з розв'язком\n-- в умові:\n{t.Tests[0].Out}\n-- насправді:\n{r.Tests[0].Got}"); continue; }
        for (int i = 0; i < t.Tests.Length; i++)
        {
            t.Tests[i].Out = Engine.Norm(r.Tests[i].Got);
            if (t.Tests[i].Out == "") Bad($"тест {i + 1} нічого не виводить");
        }
        if (t.Tests[0].Main == null && t.Tests.Any(x => x.In != "") && t.Tests.Select(x => x.Out).Distinct().Count() == 1) Bad("усі тести дають однакову відповідь");
        if (t.Start != null)
        {
            var s = await Engine.Run(new Request { Code = t.Start, Unity = t.Unity, Need = t.Need, Ban = t.Ban, Tests = t.Tests });
            if (s.Status == "ok") Bad("заготовка вже проходить усі тести");
        }
        if (t.From != null && !ids.Contains(t.From)) Bad("from вказує на задачу, якої немає вище: " + t.From);
    }
}
say.WriteLine($"Задач: {total}, блоків: {blocks.Count}, проблем: {bad}");
foreach (var b in blocks) say.WriteLine($"  {b.Id,-14} {b.Topics.Sum(t => t.Tasks.Count),3}  {b.Title}");
if (output != null && bad == 0)
    File.WriteAllText(output, JsonSerializer.Serialize(new { blocks }, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase, Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping, DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull }));
return bad == 0 ? 0 : 1;

static class StdOut
{
    [System.Runtime.InteropServices.DllImport("kernel32", EntryPoint = "GetStdHandle")] static extern IntPtr Get(int n);
    public static IntPtr Handle() => OperatingSystem.IsWindows() ? Get(-11) : (IntPtr)1;
}
class Block { public string Id { get; set; } public string Title { get; set; } public List<Topic> Topics { get; set; } = []; }
class Topic { public string Title { get; set; } public List<TaskItem> Tasks { get; set; } = []; }
class TaskItem
{
    public string Id { get; set; } public string Title { get; set; } public string Tag { get; set; } public string From { get; set; }
    public bool Unity { get; set; } public string[] Need { get; set; } = []; public string[] Ban { get; set; } = [];
    public string Text { get; set; } public string Start { get; set; } public string Sol { get; set; } public Test[] Tests { get; set; } = [];
}

static class Parser
{
    public static Block Read(string file)
    {
        var b = new Block { Id = Path.GetFileNameWithoutExtension(file) }; Topic topic = null; TaskItem t = null; string part = null;
        var parts = new Dictionary<string, StringBuilder>(); int no = 0;
        void Close()
        {
            if (t == null) return;
            string P(string k) => parts.TryGetValue(k, out var s) ? s.ToString().Trim('\n', '\r') : null;
            t.Text = P("text"); t.Start = P("start"); t.Sol = P("sol");
            bool main = parts.ContainsKey("main");
            var list = new List<Test> { main ? new Test { Main = P("main"), Out = P("out") } : new Test { In = P("in") ?? "", Out = P("out") } };
            if (P("out") == null) throw new Exception(t.Id + ": немає --- out");
            if (P("tests") is string more)
                foreach (var x in more.Split("\n===\n")) list.Add(main ? new Test { Main = x.Trim('\n') } : new Test { In = x.Trim('\n') });
            t.Tests = list.ToArray(); t = null; parts.Clear();
        }
        foreach (var raw in File.ReadAllLines(file))
        {
            no++; var line = raw.TrimEnd();
            if (line.StartsWith("### ")) { Close(); var p = line[4..].Split('|', 2); t = new TaskItem { Id = p[0].Trim(), Title = p[1].Trim() }; (topic ?? throw new Exception("задача без теми, рядок " + no)).Tasks.Add(t); part = "text"; parts["text"] = new(); continue; }
            if (line.StartsWith("== ")) { Close(); b.Topics.Add(topic = new Topic { Title = line[3..].Trim() }); continue; }
            if (line.StartsWith("# ") && t == null) { b.Title = line[2..].Trim(); continue; }
            if (t == null) { if (line != "") throw new Exception($"незрозумілий рядок {no}: {line}"); continue; }
            if (line.StartsWith("--- ")) { part = line[4..].Trim(); if (part is not ("in" or "out" or "main" or "start" or "sol" or "tests")) throw new Exception($"невідома частина {part}, рядок {no}"); parts[part] = new(); continue; }
            if (part == "text" && parts["text"].Length == 0)
            {
                string[] L(string s) => s.Split(',').Select(x => x.Trim()).Where(x => x != "").ToArray();
                if (line.StartsWith("need:")) { t.Need = L(line[5..]); continue; }
                if (line.StartsWith("ban:")) { t.Ban = L(line[4..]); continue; }
                if (line.StartsWith("tag:")) { t.Tag = line[4..].Trim(); continue; }
                if (line.StartsWith("from:")) { t.From = line[5..].Trim(); continue; }
                if (line == "unity") { t.Unity = true; continue; }
            }
            parts[part].Append(line).Append('\n');
        }
        Close(); return b;
    }
}

static class SelfTest
{
    public static async Task<int> Run(TextWriter say)
    {
        int bad = 0;
        async Task Check(string name, string code, Func<Response, bool> ok, string stdin = "", string main = null, string expect = null, string[] need = null, bool unity = false)
        {
            var r = await Engine.Run(new Request { Code = code, Unity = unity, Need = need ?? [], LimitMs = 700, Tests = [new Test { In = main == null ? stdin : null, Main = main, Out = expect }] });
            bool good = ok(r); if (!good) bad++;
            say.WriteLine((good ? "ок      " : "ПОГАНО  ") + name + (good ? "" : "\n" + JsonSerializer.Serialize(r, new JsonSerializerOptions { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping })));
        }
        bool Err(Response r, string s) => r.Tests.LastOrDefault()?.Error?.Contains(s) == true;
        await Check("нескінченний while", "while(true){}", r => Err(r, "надто довго"));
        await Check("нескінченний цикл із catch", "while(true){ try { throw new Exception(); } catch { } }", r => Err(r, "надто довго"));
        await Check("нескінченна рекурсія", "void F(){ F(); }\nF();", r => Err(r, "сам себе"));
        await Check("потік виводу", "while(true) Console.WriteLine(new string('x',1000));", r => Err(r, "забагато"));
        await Check("зайві пробіли в кінці не заважають", "Console.Write(\"1 2 \\n\\n\");", r => r.Status == "ok", expect: "1 2");
        await Check("інший вивід це помилка", "Console.Write(\"1  2\");", r => r.Status == "fail", expect: "1 2");
        await Check("ReadLine після кінця дає null", "Console.ReadLine(); Console.WriteLine(Console.ReadLine() == null);", r => r.Status == "ok", stdin: "a", expect: "True");
        await Check("класичний Main", "class Program { static void Main(string[] args) { Console.WriteLine(args.Length); } }", r => r.Status == "ok", expect: "0");
        await Check("async Main", "class P { static async Task Main() { await Task.Delay(5); Console.WriteLine(1); } }", r => r.Status == "ok", expect: "1");
        await Check("using System вручну", "using System;\nnamespace A { class P { static void Main() { Console.WriteLine(2.5); } } }", r => r.Status == "ok", expect: "2.5");
        await Check("немає потрібної конструкції", "for(;;) break; Console.WriteLine(1);", r => r.Status == "rules", expect: "1", need: ["while"]);
        await Check("клас із власним кодом і тестом", "Console.WriteLine(new A().X);\nclass A { public int X = 5; }", r => r.Status == "ok", main: "Console.WriteLine(new A().X + 1);", expect: "6");
        await Check("немає класу з умови", "class B { }", r => r.Status == "compile" && r.Problems[0].Text.Contains("«A»"), main: "new A();");
        await Check("порожній код", "", r => r.Status == "compile");
        await Check("номер рядка", "int a = 1;\n\nstring s = a;", r => r.Problems[0].Line == 3);
        await Check("виняток із async", "await Task.Delay(1); int[] a = new int[1]; int i = 5; a[i] = 1;", r => Err(r, "межі масиву"));
        await Check("Unity без using", "public class A : MonoBehaviour { }", r => r.Status == "compile", unity: true, main: "");
        await Check("Unity: корутина, клавіша, знищення", "using UnityEngine; using System.Collections;\npublic class A : MonoBehaviour { IEnumerator Start(){ yield return new WaitForSeconds(0.5f); Debug.Log(Time.time.ToString(\"F1\")); } void Update(){ if(Input.GetKeyDown(KeyCode.Space)) Destroy(gameObject); } }",
            r => r.Status == "ok", unity: true, main: "var g = Sim.Make(\"a\"); g.AddComponent<A>(); Sim.Step(8); Sim.Press(KeyCode.Space); Console.WriteLine(g == null);", expect: "0.6\nTrue");
        await Check("Unity: поворот", "using UnityEngine;\npublic class A : MonoBehaviour { void Update(){ transform.Rotate(0, 90 * Time.deltaTime, 0); } }",
            r => r.Status == "ok", unity: true, main: "var g = Sim.Make(\"a\"); g.AddComponent<A>(); Sim.Seconds(1); Console.WriteLine(g.transform.eulerAngles); Console.WriteLine(g.transform.forward);", expect: "(0.00, 90.00, 0.00)\n(1.00, 0.00, 0.00)");
        say.WriteLine(bad == 0 ? "Рушій у порядку" : "Проблем: " + bad);
        return bad == 0 ? 0 : 1;
    }
}
