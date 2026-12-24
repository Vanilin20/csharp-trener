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
        foreach (var p in r.Problems) Bad($"рядок {p.Line}: {p.Text} [{p.Id}]");
        foreach (var x in r.Tests.Where(x => x.Error != null)) Bad("тест падає: " + x.Error + "\n" + (x.In ?? x.Main) + "\n" + x.Got);
        if (r.Tests.Count != t.Tests.Length || r.Problems.Count > 0 || r.Tests.Any(x => x.Error != null)) continue;
        if (Engine.Norm(r.Tests[0].Got) != Engine.Norm(t.Tests[0].Out)) { Bad($"приклад в умові не збігається з розв'язком\n-- в умові:\n{t.Tests[0].Out}\n-- насправді:\n{r.Tests[0].Got}"); continue; }
        for (int i = 0; i < t.Tests.Length; i++)
        {
            t.Tests[i].Out = Engine.Norm(r.Tests[i].Got);
            if (t.Tests[i].Out == "") Bad($"тест {i + 1} нічого не виводить");
        }
        if (t.Tests[0].Main == null && t.Tests.Any(x => x.In != "") && t.Tests.Select(x => x.Out).Distinct().Count() == 1) Bad("усі тести дають однакову відповідь");
        if (!t.Unity)
        {
            // Заготовка з Main: у ній та сама задача має розв'язуватися, а сама вона умови не виконує.
            bool cls = t.Tests[0].Main != null; string sample = cls ? t.Tests[0].Main : null; t.Start = Starter.Wrap(t.Start, sample);
            if (Starter.Wrap(t.Sol, sample).Contains("async Task Main(")) t.Start = t.Start.Replace("static void Main(", "static async Task Main("); // без цього await у Main не спрацює
            var w = await Engine.Run(new Request { Code = Starter.Wrap(t.Sol, sample), Need = t.Need, Ban = t.Ban, Tests = [t.Tests[0], t.Tests[^1]] });
            if (w.Status != "ok") Bad("розв'язок у Main не проходить: " + w.Status + " " + string.Join("; ", w.Problems.Select(p => p.Line + " " + p.Text)) + w.Tests.LastOrDefault()?.Error + "\n" + Starter.Wrap(t.Sol, sample));
        }
        if (t.Start != null)
        {
            var s = await Engine.Run(new Request { Code = t.Start, Unity = t.Unity, Need = t.Need, Ban = t.Ban, Tests = t.Tests });
            if (s.Status == "ok") Bad("заготовка вже проходить усі тести");
        }
        // Відомі хибні розв'язки мають падати, а інші правильні проходити.
        foreach (var x in t.Wrong) if ((await Engine.Run(new Request { Code = x, Unity = t.Unity, Need = t.Need, Ban = t.Ban, Tests = t.Tests })) is { Status: "ok" or "compile" } w) Bad((w.Status == "ok" ? "зараховано хибний розв'язок:\n" : "хибний розв'язок не компілюється, тож нічого не доводить: " + w.Problems[0].Line + " " + w.Problems[0].Text + "\n") + x);
        foreach (var x in t.Right) if ((await Engine.Run(new Request { Code = x, Unity = t.Unity, Need = t.Need, Ban = t.Ban, Tests = t.Tests })) is { Status: not "ok" } w) Bad($"відхилено правильний розв'язок ({w.Status}): " + w.Problems.FirstOrDefault()?.Text + w.Tests.LastOrDefault()?.Error + "\nвийшло:\n" + w.Tests.LastOrDefault()?.Got + "\nкод:\n" + x);
        if (string.IsNullOrWhiteSpace(t.Hint)) Bad("немає підказки --- hint");
        else if ((await Engine.Run(new Request { Code = t.Hint, Unity = t.Unity, Tests = t.Tests })).Status is "ok" or "rules") Bad("підказка сама є розв'язком: лиши тільки структуру");
        if (t.From != null && !ids.Contains(t.From)) Bad("from вказує на задачу, якої немає вище: " + t.From);
    }
    // Синтаксис блоку: кожен приклад має компілюватися й працювати, вивід береться зі справжнього запуску.
    var page = Path.Combine(dir, "..", "syntax", Path.GetFileName(file));
    if (!File.Exists(page)) { bad++; say.WriteLine($"ПОГАНО немає сторінки syntax/{Path.GetFileName(file)}"); continue; }
    try { b.Syntax = Parser.Syntax(page); } catch (Exception e) { bad++; say.WriteLine($"ПОГАНО syntax/{Path.GetFileName(file)}: {e.Message}"); continue; }
    foreach (var x in b.Topics.Where(x => x.Title is not ("Подумати" or "Згадати старе") && b.Syntax.All(p => p.Title != x.Title))) { bad++; say.WriteLine($"ПОГАНО syntax/{Path.GetFileName(file)}: немає теми «{x.Title}»"); }
    foreach (var p in b.Syntax)
        foreach (var c in p.Parts.Where(c => c.Code != null))
        {
            bool unity = c.Code.Contains("using UnityEngine");
            var r = await Engine.Run(new Request { Code = c.Code, Unity = unity, Tests = [unity ? new Test { Main = "" } : new Test { In = c.In ?? "" }] });
            foreach (var q in r.Problems) { bad++; say.WriteLine($"ПОГАНО syntax/{b.Id} «{p.Title}», рядок {q.Line}: {q.Text}"); }
            if (r.Tests.FirstOrDefault()?.Error is string err) { bad++; say.WriteLine($"ПОГАНО syntax/{b.Id} «{p.Title}»: {err}"); }
            if (!unity) c.Out = Engine.Norm(r.Tests.FirstOrDefault()?.Got);
        }
}
say.WriteLine($"Задач: {total}, блоків: {blocks.Count}, проблем: {bad}");
foreach (var b in blocks) say.WriteLine($"  {b.Id,-14} {b.Topics.Sum(t => t.Tasks.Count),3}  {b.Title}");
if (output != null && bad == 0) Docs.Write(Path.Combine(Path.GetDirectoryName(Path.GetFullPath(output)), "docs.json"));
if (output != null && bad == 0)
    File.WriteAllText(output, JsonSerializer.Serialize(new { blocks }, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase, Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping, DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull }));
return bad == 0 ? 0 : 1;

static class StdOut
{
    [System.Runtime.InteropServices.DllImport("kernel32", EntryPoint = "GetStdHandle")] static extern IntPtr Get(int n);
    public static IntPtr Handle() => OperatingSystem.IsWindows() ? Get(-11) : (IntPtr)1;
}
class Block { public string Id { get; set; } public string Title { get; set; } public List<Topic> Topics { get; set; } = []; public List<Page> Syntax { get; set; } = []; }
class Page { public string Title { get; set; } public List<Part> Parts { get; set; } = []; }
class Part { public string Text { get; set; } public string Code { get; set; } public string In { get; set; } public string Out { get; set; } }
class Topic { public string Title { get; set; } public List<TaskItem> Tasks { get; set; } = []; }
class TaskItem
{
    public string Id { get; set; } public string Title { get; set; } public string Tag { get; set; } public string From { get; set; }
    public bool Unity { get; set; } public string[] Need { get; set; } = []; public string[] Ban { get; set; } = [];
    public string Text { get; set; } public string Start { get; set; } public string Hint { get; set; } [System.Text.Json.Serialization.JsonIgnore] public string Sol { get; set; } [System.Text.Json.Serialization.JsonIgnore] public string[] Wrong { get; set; } = []; [System.Text.Json.Serialization.JsonIgnore] public string[] Right { get; set; } = []; public Test[] Tests { get; set; } = [];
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
            t.Text = P("text"); t.Start = P("start"); t.Hint = P("hint"); t.Sol = P("sol");
            bool main = parts.ContainsKey("main");
            var list = new List<Test> { main ? new Test { Main = P("main"), Out = P("out") } : new Test { In = P("in") ?? "", Out = P("out") } };
            if (P("out") == null) throw new Exception(t.Id + ": немає --- out");
            if (P("tests") is string more)
                foreach (var x in more.Split("\n===\n")) list.Add(main ? new Test { Main = x.Trim('\n') } : new Test { In = x.Trim('\n') });
            t.Tests = list.ToArray(); t.Wrong = Codes("wrong"); t.Right = Codes("right"); t = null; parts.Clear();
            // Цілий код або правки до розв'язку: рядок «- було», під ним «+ стало» (без нього рядок зникає).
            string[] Codes(string k) => P(k)?.Split("\n===\n").Select(x =>
            {
                var l = x.Trim('\n').Split('\n'); if (!l.All(y => y.StartsWith("- ") || y.StartsWith("+ "))) return x.Trim('\n');
                var s = t.Sol; for (int i = 0; i < l.Length; i++) { if (l[i][0] != '-' || !s.Contains(l[i][2..])) throw new Exception($"{t.Id}: у розв'язку немає «{l[i][2..]}»"); s = s.Replace(l[i][2..], i + 1 < l.Length && l[i + 1][0] == '+' ? l[++i][2..] : ""); }
                return s;
            }).ToArray() ?? [];
        }
        foreach (var raw in File.ReadAllLines(file))
        {
            no++; var line = raw.TrimEnd();
            if (line.StartsWith("### ")) { Close(); var p = line[4..].Split('|', 2); t = new TaskItem { Id = p[0].Trim(), Title = p[1].Trim() }; (topic ?? throw new Exception("задача без теми, рядок " + no)).Tasks.Add(t); part = "text"; parts["text"] = new(); continue; }
            if (line.StartsWith("== ")) { Close(); b.Topics.Add(topic = new Topic { Title = line[3..].Trim() }); continue; }
            if (line.StartsWith("# ") && t == null) { b.Title = line[2..].Trim(); continue; }
            if (t == null) { if (line != "") throw new Exception($"незрозумілий рядок {no}: {line}"); continue; }
            if (line.StartsWith("--- ")) { part = line[4..].Trim(); if (part is not ("in" or "out" or "main" or "start" or "hint" or "sol" or "tests" or "wrong" or "right")) throw new Exception($"невідома частина {part}, рядок {no}"); parts[part] = new(); continue; }
            if (part == "text" && parts["text"].Length == 0)
            {
                string[] L(string s) => s.Split(',').Select(x => x.Trim()).Where(x => x != "").ToArray();
                if (line.StartsWith("need:")) { t.Need = L(line[5..]); continue; }
                if (line.StartsWith("ban:")) { t.Ban = L(line[4..]); continue; }
                if (line.StartsWith("tag:")) { t.Tag = line[4..].Trim(); continue; }
                if (line.StartsWith("from:")) { t.From = line[5..].Trim(); continue; }
                if (line == "unity") { t.Unity = true; continue; }
            }
            else if (part == "text" && (line == "unity" || System.Text.RegularExpressions.Regex.IsMatch(line, "^(need|ban|tag|from):"))) throw new Exception($"{t.Id}: «{line}» має стояти перед умовою, рядок {no}");
            parts[part].Append(line).Append('\n');
        }
        Close(); return b;
    }

    /// Сторінка синтаксису: «== тема», текст, «--- in» (не обов'язково), «--- code», а «---» повертає до тексту.
    public static List<Page> Syntax(string file)
    {
        var pages = new List<Page>(); Page page = null; string kind = "text", stdin = null; var sb = new StringBuilder(); int no = 0;
        void Close()
        {
            var s = sb.ToString().Trim('\n'); sb.Clear(); if (s == "" || page == null) return;
            if (kind == "in") stdin = s; else if (kind == "code") { page.Parts.Add(new Part { Code = s, In = stdin }); stdin = null; } else page.Parts.Add(new Part { Text = s });
        }
        foreach (var raw in File.ReadAllLines(file))
        {
            no++; var line = raw.TrimEnd();
            if (line.StartsWith("== ")) { Close(); kind = "text"; pages.Add(page = new Page { Title = line[3..].Trim() }); }
            else if (line == "---") { Close(); kind = "text"; }
            else if (line.StartsWith("--- ")) { Close(); kind = line[4..].Trim(); if (kind is not ("in" or "code")) throw new Exception($"невідома частина {kind}, рядок {no}"); }
            else if (page == null && line != "") throw new Exception("текст без теми, рядок " + no);
            else sb.Append(line).Append('\n');
        }
        Close(); return pages;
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
        await Check("нескінченний while", "while(true){}", r => Err(r, "Time limit"));
        await Check("нескінченний цикл із catch", "while(true){ try { throw new Exception(); } catch { } }", r => Err(r, "Time limit"));
        await Check("нескінченна рекурсія", "void F(){ F(); }\nF();", r => Err(r, "Stack overflow"));
        await Check("потік виводу", "while(true) Console.WriteLine(new string('x',1000));", r => Err(r, "Output limit"));
        await Check("зайві пробіли в кінці не заважають", "Console.Write(\"1 2 \\n\\n\");", r => r.Status == "ok", expect: "1 2");
        await Check("інший вивід це помилка", "Console.Write(\"1  2\");", r => r.Status == "fail", expect: "1 2");
        await Check("ReadLine після кінця дає null", "Console.ReadLine(); Console.WriteLine(Console.ReadLine() == null);", r => r.Status == "ok", stdin: "a", expect: "True");
        await Check("класичний Main", "class Program { static void Main(string[] args) { Console.WriteLine(args.Length); } }", r => r.Status == "ok", expect: "0");
        await Check("async Main", "class P { static async Task Main() { await Task.Delay(5); Console.WriteLine(1); } }", r => r.Status == "ok", expect: "1");
        await Check("using System вручну", "using System;\nnamespace A { class P { static void Main() { Console.WriteLine(2.5); } } }", r => r.Status == "ok", expect: "2.5");
        await Check("немає потрібної конструкції", "for(;;) break; Console.WriteLine(1);", r => r.Status == "rules", expect: "1", need: ["while"]);
        await Check("клас із власним кодом і тестом", "Console.WriteLine(new A().X);\nclass A { public int X = 5; }", r => r.Status == "ok", main: "Console.WriteLine(new A().X + 1);", expect: "6");
        await Check("немає класу з умови", "class B { }", r => r.Status == "compile" && r.Problems[0].Text.Contains("'A'"), main: "new A();");
        await Check("порожній код", "", r => r.Status == "compile");
        await Check("номер рядка", "int a = 1;\n\nstring s = a;", r => r.Problems[0].Line == 3);
        await Check("виняток із async", "await Task.Delay(1); int[] a = new int[1]; int i = 5; a[i] = 1;", r => Err(r, "IndexOutOfRangeException"));
        await Check("Unity без using", "public class A : MonoBehaviour { }", r => r.Status == "compile", unity: true, main: "");
        await Check("Unity: корутина, клавіша, знищення", "using UnityEngine; using System.Collections;\npublic class A : MonoBehaviour { IEnumerator Start(){ yield return new WaitForSeconds(0.5f); Debug.Log(Time.time.ToString(\"F1\")); } void Update(){ if(Input.GetKeyDown(KeyCode.Space)) Destroy(gameObject); } }",
            r => r.Status == "ok", unity: true, main: "var g = Sim.Make(\"a\"); g.AddComponent<A>(); Sim.Step(8); Sim.Press(KeyCode.Space); Console.WriteLine(g == null);", expect: "0.6\nTrue");
        await Check("Unity: поворот", "using UnityEngine;\npublic class A : MonoBehaviour { void Update(){ transform.Rotate(0, 90 * Time.deltaTime, 0); } }",
            r => r.Status == "ok", unity: true, main: "var g = Sim.Make(\"a\"); g.AddComponent<A>(); Sim.Seconds(1); Console.WriteLine(g.transform.eulerAngles); Console.WriteLine(g.transform.forward);", expect: "(0.00, 90.00, 0.00)\n(1.00, 0.00, 0.00)");
        void Is(string name, bool good, object got) { if (!good) bad++; say.WriteLine((good ? "ок      " : "ПОГАНО  ") + name + (good ? "" : "\n" + JsonSerializer.Serialize(got, new JsonSerializerOptions { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping }))); }
        // Unity поводиться як справжня: тут звіряємо з документацією порядку подій, SetActive, Instantiate й корутин.
        async Task Uni(string name, string code, string main, string expect) => await Check("Unity: " + name, "using UnityEngine; using System.Collections; using System.Collections.Generic;\n" + code, r => r.Status == "ok", unity: true, main: main, expect: expect);
        const string Say = "public class A : MonoBehaviour { void Awake(){ print(\"Awake\"); } void OnEnable(){ print(\"OnEnable\"); } void OnDisable(){ print(\"OnDisable\"); } void Start(){ print(\"Start\"); } void OnDestroy(){ print(\"OnDestroy\"); } }";
        await Uni("вимкнений об'єкт мовчить до ввімкнення", Say, "var g = Sim.Make(\"a\"); g.SetActive(false); g.AddComponent<A>(); Sim.Step(); Console.WriteLine(\"-\"); g.SetActive(true); Sim.Step(); g.SetActive(false); g.SetActive(true); Sim.Step();", "-\nAwake\nOnEnable\nStart\nOnDisable\nOnEnable");
        await Uni("дитина вимкненого об'єкта теж мовчить", Say, "var p = Sim.Make(\"p\"); var g = Sim.Make(\"a\"); g.transform.SetParent(p.transform); p.SetActive(false); g.AddComponent<A>(); Console.WriteLine(g.activeSelf + \" \" + g.activeInHierarchy); p.SetActive(true); p.SetActive(false);", "True False\nAwake\nOnEnable\nOnDisable");
        await Uni("enabled вмикає й вимикає скрипт", Say, "var a = Sim.Make(\"a\").AddComponent<A>(); a.enabled = false; Sim.Step(); a.enabled = true; Sim.Step(); Object.Destroy(a.gameObject); Sim.Step();", "Awake\nOnEnable\nOnDisable\nOnEnable\nStart\nOnDisable\nOnDestroy");
        await Uni("yield return null чекає наступного кадру", "public class A : MonoBehaviour { IEnumerator Start(){ for (int i = 0; i < 3; i++) { print(Time.frameCount); yield return null; } } }", "Sim.Make(\"a\").AddComponent<A>(); Sim.Step(4);", "1\n2\n3");
        await Uni("дві корутини йдуть по черзі", "public class A : MonoBehaviour { void Start(){ StartCoroutine(Go(\"а\")); StartCoroutine(Go(\"б\")); } IEnumerator Go(string s){ print(s + 1); yield return null; print(s + 2); yield return null; print(s + 3); } }", "Sim.Make(\"a\").AddComponent<A>(); for (int i = 0; i < 3; i++) { Sim.Step(); Console.WriteLine(\"-\"); }", "а1\nб1\n-\nа2\nб2\n-\nа3\nб3\n-");
        await Uni("корутина в корутині: далі одразу, щойно та скінчилась", "public class A : MonoBehaviour { IEnumerator Start(){ yield return StartCoroutine(In()); print(\"далі \" + Time.frameCount); } IEnumerator In(){ yield return null; print(\"кінець \" + Time.frameCount); } }", "Sim.Make(\"a\").AddComponent<A>(); Sim.Step(4);", "кінець 2\nдалі 2");
        await Uni("кінець кадру ще в тому ж кадрі", "public class A : MonoBehaviour { IEnumerator Start(){ yield return new WaitForEndOfFrame(); print(\"кінець \" + Time.frameCount); } void LateUpdate(){ if (Time.frameCount == 1) print(\"LateUpdate\"); } }", "Sim.Make(\"a\").AddComponent<A>(); Sim.Step(2);", "LateUpdate\nкінець 1");
        await Uni("вимкнений об'єкт зупиняє свої корутини назавжди", "public class A : MonoBehaviour { public IEnumerator Go(){ while (true) { print(Time.frameCount); yield return null; } } }", "var a = Sim.Make(\"a\").AddComponent<A>(); Sim.Step(); a.StartCoroutine(a.Go()); Sim.Step(); a.gameObject.SetActive(false); a.gameObject.SetActive(true); Sim.Step(3); Console.WriteLine(\"тихо\");", "1\n2\nтихо");
        await Uni("копія вимкненого префаба вимкнена", Say, "var g = Sim.Make(\"a\"); g.SetActive(false); g.AddComponent<A>(); var k = Object.Instantiate(g); Console.WriteLine(k.activeSelf); k.SetActive(true);", "False\nAwake\nOnEnable");
        await Uni("копія одразу дитиною", "", "var home = Sim.Make(\"дім\", 10); var g = Sim.Make(\"a\", 1, 2, 3); var k = Object.Instantiate(g, home.transform); Console.WriteLine(k.transform.parent.name + \" \" + k.transform.position); var m = Object.Instantiate(g, new Vector3(5, 0, 0), Quaternion.identity, home.transform); Console.WriteLine(m.transform.position + \" \" + home.transform.childCount);", "дім (11.00, 2.00, 3.00)\n(5.00, 0.00, 0.00) 2");
        await Check("Unity: сцени, рахунок на екрані й збереження", "using UnityEngine; using UnityEngine.SceneManagement; using TMPro;\npublic class A : MonoBehaviour { public TMP_Text label; void Start(){ PlayerPrefs.SetInt(\"best\", PlayerPrefs.GetInt(\"best\", 3) + 1); label.text = SceneManager.GetActiveScene().name + PlayerPrefs.GetInt(\"best\"); SceneManager.LoadScene(\"Гра\"); } }",
            r => r.Status == "ok", unity: true, main: "var g = Sim.Make(\"a\"); var t = Sim.Make(\"t\").AddComponent<TMPro.TextMeshProUGUI>(); g.AddComponent<A>().label = t; Sim.Step(); Console.WriteLine(t.text); Console.WriteLine(UnityEngine.SceneManagement.SceneManager.GetActiveScene().name + \" \" + UnityEngine.PlayerPrefs.HasKey(\"best\"));", expect: "SampleScene4\nГра True");

        // Правила дивляться на зміст коду, а не на слово.
        async Task Rule(string name, string what, string code, bool has) => await Check($"правило «{what}»: {name}", code, r => (r.Status != "rules") == has && r.Status is "ok" or "rules", expect: null, need: [what]);
        await Rule("var зі Split це масив", "масив", "var a = \"1 2\".Split(' '); Console.WriteLine(a[0]);", true);
        await Rule("var із ToArray це масив", "масив", "var a = new List<int> { 1 }.ToArray(); Console.WriteLine(a[0]);", true);
        await Rule("список не масив", "масив", "var a = new List<int> { 1 }; Console.WriteLine(a[0]);", false);
        await Rule("using System угорі не рахується", "using", "using System;\nConsole.WriteLine(1);", false);
        await Rule("using var", "using", "using var s = new StringWriter(); s.Write(1); Console.WriteLine(s);", true);
        await Rule("using ( )", "using", "using (var s = new StringWriter()) { s.Write(1); Console.WriteLine(s); }", true);
        await Rule("сам себе", "рекурсія", "int F(int n) => n < 2 ? 1 : n * F(n - 1);\nConsole.WriteLine(F(4));", true);
        await Rule("двоє кличуть одне одного", "рекурсія", "bool Even(int n) => n == 0 || Odd(n - 1);\nbool Odd(int n) => n != 0 && Even(n - 1);\nConsole.WriteLine(Even(4));", true);
        await Rule("чужий метод із тим самим ім'ям", "рекурсія", "int Max(int a, int b) => Math.Max(a, b);\nConsole.WriteLine(Max(1, 2));", false);
        await Rule("=> теж повертає", "return", "int F(int n) => n * 2;\nConsole.WriteLine(F(4));", true);
        await Rule("поле без слова теж приватне", "private", "Console.WriteLine(new A().Get());\nclass A { int x = 1; public int Get() => x; }", true);
        await Rule("метод без слова ще не привід", "private", "Console.WriteLine(new A().x);\nclass A { public int x = 1; void F() { } }", false);
        await Rule("switch за типом те саме, що is", "is", "object o = 1; Console.WriteLine(o switch { int n => n, _ => 0 });", true);
        await Rule("лише інший порядок виводу", "обмін змінних", "string a = \"а\", b = \"б\"; Console.WriteLine(b + a);", false);
        await Rule("обмін кортежем", "обмін змінних", "string a = \"а\", b = \"б\"; (a, b) = (b, a); Console.WriteLine(a + b);", true);
        await Rule("звичайний метод програми", "метод у методі", "A(); void A() { Console.WriteLine(1); }", false);
        await Rule("метод стоїть усередині іншого", "метод у методі", "A(); void A() { B(); void B() { Console.WriteLine(1); } }", true);
        await Rule("метод усередині методу класу", "метод у методі", "K.A(); static class K { public static void A() { B(); void B() => Console.WriteLine(1); } }", true);
        await Rule("звичайні лапки", "\"\"\"", "Console.WriteLine(\"a\" + \"\");", false);
        await Rule("сирий рядок", "\"\"\"", "Console.WriteLine(\"\"\"\n    a \"b\"\n    \"\"\");", true);
        await Rule("сирий рядок зі вставками", "\"\"\"", "int x = 1; Console.WriteLine($\"\"\"\n    a {x}\n    \"\"\");", true);
        await Check("Main стає async і заради самого await foreach", Starter.Wrap("await foreach (int x in A()) Console.WriteLine(x); async IAsyncEnumerable<int> A() { await Task.Yield(); yield return 1; }"), r => r.Status == "ok", expect: "1");
        await Check("Main стає async і заради await using", Starter.Wrap("await using var w = new StringWriter(); w.Write(1); Console.WriteLine(w);"), r => r.Status == "ok", expect: "1");
        await Rule("звичайний foreach", "await foreach", "foreach (int x in new[] { 1 }) Console.WriteLine(x);", false);
        await Rule("await foreach", "await foreach", "await foreach (int x in A()) Console.WriteLine(x); async IAsyncEnumerable<int> A() { await Task.Yield(); yield return 1; }", true);
        await Rule("змінна лежить без діла", "усі свої змінні", "string a = \"а\"; Console.WriteLine(\"а\");", false);
        await Rule("усе public", "private", "Console.WriteLine(new A().x);\nclass A { public int x = 1; }", false);
        await Rule("виклик .Min(", ".Min", "Console.WriteLine(new[] { 1, 2 }.Min());", true);
        await Rule("саме лише слово Min", ".Min", "(int Min, int Max) r = (1, 2); Console.WriteLine(r.Min);", false);
        await Check("сон довший за ліміт", "Thread.Sleep(900); Console.WriteLine(1);", r => Err(r, "Time limit"), expect: "1");
        Is("службове слово не лишається в умові", Throws("# Б\n== т\n### a | A\nТекст умови.\nban: switch\n--- in\n--- out\n1\n--- hint\n-\n--- sol\n1") && !Throws("# Б\n== т\n### a | A\nban: switch\nТекст умови.\n--- in\n--- out\n1\n--- hint\n-\n--- sol\n1"), null);
        bool Throws(string text) { var f = Path.GetTempFileName(); File.WriteAllText(f, text); try { Parser.Read(f); return false; } catch { return true; } finally { File.Delete(f); } }
        Response C(string code, bool unity = false) => Engine.Check(new Request { Code = code, Unity = unity });
        Hints H(string code, bool unity = false) => Engine.Complete(new Ask { Code = code.Replace("|", ""), Pos = code.IndexOf('|'), Unity = unity });
        bool Has(Hints h, params string[] n) => n.All(x => h.List.Any(y => y.Label == x));
        var e = C("Console.WriteLine(5)\nint x = 5;"); Is("підкреслення: бракує крапки з комою", e.Problems.Count == 1 && e.Problems[0] is { Text: "CS1002: ; expected", Line: 1, Col: 21 }, e);
        e = C("while (true)\n{\n    int a = 1; string s = a;\n}"); Is("підкреслення: точне місце всередині циклу", e.Problems.Count == 1 && e.Problems[0] is { Id: "CS0029", Line: 3, Col: 27, EndCol: 28 }, e);
        e = await Engine.Run(new Request { Code = "while (true)\n{\n    int a = 1; string s = a;\n}", Tests = [new Test { In = "" }] }); Is("запуск показує те саме місце", e.Problems.Count == 1 && e.Problems[0] is { Line: 3, Col: 27 }, e);
        Is("правильний код без підкреслень", C("Console.WriteLine(1);").Status == "ok" && C("class A { }").Status == "ok" && C("").Status == "ok" && C("using UnityEngine;\npublic class A : MonoBehaviour { }", true).Status == "ok", null);
        var h = H("Console.Wr|"); Is("підказка після крапки", h.From == 8 && Has(h, "Write", "WriteLine") && h.List.Count == 2, h);
        h = H("Console.|"); Is("підказка одразу після крапки", Has(h, "ReadLine") && h.List.All(x => !x.Label.StartsWith('_')), h);
        h = H("Console.|\nint a = 1;"); Is("підказка, коли далі ще є код", Has(h, "ReadLine"), h);
        h = H("string s = \"\"; s.|"); Is("підказка для змінної", Has(h, "Length", "Split", "Trim", "Where") && !Has(h, "IsNullOrEmpty"), h);
        h = H("string s = \"\"; s?.Le|"); Is("підказка після ?.", Has(h, "Length"), h);
        h = H("int health = 1; if (hea|"); Is("підказка своєї змінної", h.List[0] is { Label: "health", Kind: "variable", Detail: "int" }, h);
        h = H("whi|"); Is("підказка слова мови", h.List[0].Label == "while", h);
        h = H("var a = new List<int>(); a.OrderBy(x => x.|)"); Is("підказка в лямбді", Has(h, "CompareTo"), h);
        Is("у тексті, коментарі й новій назві підказок немає", H("Console.WriteLine(\"wh|\");").List.Count == 0 && H("// wh|").List.Count == 0 && H("int whi| = 1;").List.Count == 0 && H("Console.WriteLine(\"wh|").List.Count == 0 && H("var s = $\"wh|\";").List.Count == 0, H("int whi| = 1;"));
        h = H("int hp = 1; var s = $\"{h|}\";"); Is("підказка в дужках рядка", Has(h, "hp"), h);
        h = H("using UnityEngine;\npublic class A : MonoBehaviour { void Update() { transform.po| } }", true); Is("підказка для Unity", Has(h, "position"), h);

        // Консоль
        async Task Out(string name, string code, string expect, string stdin = "") => await Check(name, "using System.Text; using System.Globalization;\n" + code, r => r.Status == "ok", stdin, expect: expect);
        await Out("UTF-8 і Unicode", "Console.OutputEncoding = Encoding.UTF8; Console.InputEncoding = Encoding.Unicode; Console.WriteLine(\"Їжак ґ €\");", "Їжак ґ €");
        await Out("кодування без української дає знаки питання", "Console.OutputEncoding = Encoding.ASCII; Console.WriteLine(\"Їжак!\");", "????!");
        await Out("Windows-1251", "Encoding.RegisterProvider(CodePagesEncodingProvider.Instance); Console.WriteLine(string.Join(' ', Encoding.GetEncoding(1251).GetBytes(\"Її\")));", "175 191");
        await Out("українська абетка", "var a = new[] { \"яблуко\", \"Єнот\", \"ґава\", \"абрикос\", \"Їжак\" }; Array.Sort(a); Console.WriteLine(string.Join(' ', a));", "абрикос ґава Єнот Їжак яблуко");
        await Out("українська культура", "CultureInfo.CurrentCulture = new CultureInfo(\"uk-UA\"); Console.WriteLine(3.5); Console.WriteLine($\"{new DateTime(2026, 12, 22):MMMM}\");", "3,5\nгрудень");
        await Out("культура не лишається на наступний запуск", "Console.WriteLine(3.5);", "3.5");
        await Out("курсор", "Console.Write(\"abc\"); int x = Console.CursorLeft; Console.WriteLine(); Console.WriteLine(x + \" \" + Console.CursorTop); Console.SetCursorPosition(5, 3); Console.WriteLine(Console.GetCursorPosition());", "abc\n3 1\n(5, 3)");
        await Check("курсор за межами вікна", "Console.SetCursorPosition(-1, 0);", r => Err(r, "ArgumentOutOfRangeException"));
        await Check("Environment.Exit", "Console.WriteLine(1); try { Environment.Exit(3); } catch (Exception) { } while (true) { }", r => r.Status == "ok" && r.Tests[0].Code == 3, expect: "1");
        await Check("код виходу з Main", "class P { static int Main() { Console.WriteLine(1); return 7; } }", r => r.Tests[0] is { Ok: true, Code: 7 }, expect: "1");
        await Out("потік", "var t = new Thread(() => Console.WriteLine(\"in\")); t.Start(); t.Join(); Console.WriteLine(t.IsAlive);", "in\nFalse");
        await Out("dynamic, Parallel, XML", "dynamic d = 5; Console.WriteLine(d + 1); int n = 0; Parallel.For(0, 4, i => Interlocked.Add(ref n, i)); Console.WriteLine(n); Console.WriteLine(System.Xml.Linq.XElement.Parse(\"<a>1</a>\").Value);", "6\n6\n1");
        await Out("читання через потоки", "using var i = new StreamReader(Console.OpenStandardInput()); using var o = new StreamWriter(Console.OpenStandardOutput()); o.WriteLine(i.ReadLine() + i.ReadLine());", "Їжак7", "Їжак\n7");

        // Розумний редактор
        Ask At(string code, bool unity = false) => new() { Code = code.Replace("|", ""), Pos = code.IndexOf('|'), Unity = unity };
        e = C("class A { static void Main() { Console.OutputEncoding = Encoding.UTF8; } }"); Is("пропонує using System.Text", e.Problems[0].Using?.Contains("System.Text") == true, e);
        e = C("class A { static void Main() { var s = new StringBuilder(); Regex.IsMatch(\"\", \"\"); } }"); Is("пропонує using для кожного типу", e.Problems.Count == 2 && e.Problems.All(p => p.Using?.Count > 0), e);
        h = H("StringB|"); Is("підказує тип без using", h.List.Any(x => x is { Label: "StringBuilder", Using: "System.Text" }), h);
        e = C("using System;\nint hp = 5;\nif (hp > 1) Console.WriteLine(hp);\nenum E { A }"); string code0 = "using System;\nint hp = 5;\nif (hp > 1) Console.WriteLine(hp);\nenum E { A }"; string Kinds(Response r, string src) => string.Join(" ", r.Paint.Chunk(3).Select(x => src.Substring(x[0], x[1]) + ":" + x[2]));
        Is("кольори за змістом", Kinds(e, code0) == "using:0 System:8 int:0 hp:6 if:7 hp:6 Console:1 WriteLine:5 hp:6 enum:0 E:4 A:9", Kinds(e, code0));
        var tip = Engine.Info(At("string s = \"\"; Console.Write|Line(s);")); Is("опис методу", tip?.Text.StartsWith("void Console.WriteLine(string value) (+ 1") == true && tip is { Doc: "M:System.Console.WriteLine(System.String)" }, tip);
        tip = Engine.Info(At("int hea|lth = 5;")); Is("опис змінної", tip?.Text == "(local variable) int health", tip);
        var sig = Engine.Sign(At("Math.Max(5, |)")); Is("параметри методу", sig is { Arg: 1 } && sig.List[sig.Best] is { Name: "int Math.Max" } b0 && b0.Args[1] == "int val2", sig);
        sig = Engine.Sign(At("int Sum(int a, int b) => a + b;\nSum(|")); Is("параметри свого методу", sig is { Arg: 0 } && sig.List[0] is { Name: "int Sum" } b1 && b1.Args.Count == 2, sig);
        sig = Engine.Sign(At("var l = new List<int>(|);")); Is("параметри конструктора", sig?.List.Count == 3, sig);
        Is("поза дужками параметрів немає", Engine.Sign(At("Math.Max(5, 6)|;")) == null && Engine.Sign(At("int a = 1;|")) == null, null);
        var all = Engine.Find(At("int hp = 1; h|p++; Console.WriteLine($\"{hp}\"); class A { int hp; }")); Is("усі згадки змінної", all.At.Count == 6 && all.Home == 4, all);
        all = Engine.Find(At("class Do|g { public Dog() { } }\nclass P { static void Main() { Dog d = new Dog(); } }")); Is("усі згадки класу разом із конструктором", all.At.Count == 8, all);
        void F(string name, string from, string to) { var got = Engine.Format(from); Is("форматування: " + name, got == to && Engine.Format(to) == to, got); }
        F("дужки й пробіли", "using System;\n\n\n\nclass P{\nstatic void Main( ){\nint a=1;// раз\n  for(int i=0;i<3;i++){\nif(a>0)\nConsole.WriteLine( a );\nelse{ a--; }\n}\n}\n}", "using System;\n\nclass P {\n    static void Main() {\n        int a = 1; // раз\n        for (int i = 0; i < 3; i++) {\n            if (a > 0)\n                Console.WriteLine(a);\n            else { a--; }\n        }\n    }\n}\n");
        F("switch, ініціалізатор, коментарі", "class P\n{\nint[] a={1,2};\n// поле\npublic int X{get;set;}=5;\nvoid M(int k)\n{\nswitch(k)\n{\ncase 1:\nbreak;\ndefault:\nreturn;\n}\nvar l=new List<int>\n{\n1,\n2\n};\nvar q=l.Where(x=>x>1)\n.Select(x=>x*2);\n/* а\n   б */\n}\n}", "class P\n{\n    int[] a = { 1, 2 };\n    // поле\n    public int X { get; set; } = 5;\n    void M(int k)\n    {\n        switch (k)\n        {\n            case 1:\n                break;\n            default:\n                return;\n        }\n        var l = new List<int>\n        {\n            1,\n            2\n        };\n        var q = l.Where(x => x > 1)\n            .Select(x => x * 2);\n        /* а\n   б */\n    }\n}\n");
        F("рядки не чіпає", "var s=$\"{1+2,5:F1} a  b\"; var t=@\"x\n  y\";\n", "var s = $\"{1 + 2,5:F1} a  b\"; var t = @\"x\n  y\";\n");
        Is("форматування: зламаний код лишається як є", Engine.Format("class A {") == null, null);
        int broken = 0; foreach (var f in Directory.Exists("tasks") ? Directory.GetFiles("tasks", "*.txt") : []) foreach (var t in Parser.Read(f).Topics.SelectMany(x => x.Tasks)) { var one = Engine.Format(t.Sol); if (one == null || Engine.Format(one) != one) { broken++; if (broken < 6) say.WriteLine(t.Id + "\n" + one + "\n---\n" + (one == null ? t.Sol : Engine.Format(one))); } }
        Is("форматування всіх розв'язків стале", broken == 0, broken);
        say.WriteLine(bad == 0 ? "Рушій у порядку" : "Проблем: " + bad);
        return bad == 0 ? 0 : 1;
    }
}
