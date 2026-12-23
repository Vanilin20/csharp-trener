using System.Reflection;
using System.Runtime.Loader;
using System.Text;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

public static partial class Engine
{
    static List<MetadataReference> refs;
    static readonly CSharpParseOptions Parse = new(LanguageVersion.Latest);
    const string Usings = "global using System; global using System.IO; global using System.Linq; global using System.Collections.Generic; global using System.Threading; global using System.Threading.Tasks;";

    static List<MetadataReference> Refs()
    {
        if (refs != null) return refs;
        var a = typeof(Engine).Assembly; var list = new List<MetadataReference>();
        foreach (var n in a.GetManifestResourceNames().Where(n => n.StartsWith("ref.")))
        {
            using var s = a.GetManifestResourceStream(n); using var m = new MemoryStream(); s.CopyTo(m);
            list.Add(MetadataReference.CreateFromImage(m.ToArray()));
        }
        return refs = list;
    }

    public static async Task<Response> Run(Request q)
    {
        System.Globalization.CultureInfo.CurrentCulture = System.Globalization.CultureInfo.InvariantCulture;
        var r = new Response();
        var user = CSharpSyntaxTree.ParseText(q.Code, Parse, Explain.File, Encoding.UTF8);
        var root = user.GetCompilationUnitRoot();
        var syntax = user.GetDiagnostics().Where(d => d.Severity == DiagnosticSeverity.Error).ToList();
        if (syntax.Count > 0) return Fail(r, syntax);

        bool top = root.Members.OfType<GlobalStatementSyntax>().Any();
        bool harness = q.Tests.Any(t => t.Main != null);
        bool main = top || root.DescendantNodes().OfType<MethodDeclarationSyntax>().Any(m => m.Identifier.Text == "Main" && m.Modifiers.Any(x => x.Text == "static"));

        var trees = new List<SyntaxTree> { CSharpSyntaxTree.Create((CSharpSyntaxNode)new Guards().Visit(root), Parse, Explain.File, Encoding.UTF8) };
        if (!q.Unity) trees.Add(CSharpSyntaxTree.ParseText(Usings, Parse, "usings.cs", Encoding.UTF8));
        if (harness)
        {
            var sb = new StringBuilder("using System; using System.IO; using System.Linq; using System.Collections.Generic; using System.Threading; using System.Threading.Tasks;\n");
            if (q.Unity) sb.Append("using UnityEngine; using Random = UnityEngine.Random; using Object = UnityEngine.Object;\n");
            sb.Append("#pragma warning disable\npublic static class __T {\n");
            for (int i = 0; i < q.Tests.Length; i++) if (q.Tests[i].Main != null) sb.Append($"public static async Task R{i}() {{\n{q.Tests[i].Main}\n}}\n");
            trees.Add(CSharpSyntaxTree.ParseText(sb.Append('}').ToString(), Parse, "тест.cs", Encoding.UTF8));
        }
        var comp = CSharpCompilation.Create("U" + Guid.NewGuid().ToString("N"), trees, Refs(),
            new CSharpCompilationOptions(main ? OutputKind.ConsoleApplication : OutputKind.DynamicallyLinkedLibrary, optimizationLevel: OptimizationLevel.Release, allowUnsafe: false, concurrentBuild: false, nullableContextOptions: NullableContextOptions.Disable));
        using MemoryStream pe = new(), pdb = new(); // pdb дає номери рядків, коли програма падає
        var emit = await Task.Run(() => comp.Emit(pe, pdb, options: new Microsoft.CodeAnalysis.Emit.EmitOptions(debugInformationFormat: Microsoft.CodeAnalysis.Emit.DebugInformationFormat.PortablePdb))); // саме з черги потоків: у браузері потік один, і чекати інший йому не можна
        if (!emit.Success)
        {
            var errs = emit.Diagnostics.Where(d => d.Severity == DiagnosticSeverity.Error).ToList();
            if (errs.Any(d => d.Location.SourceTree?.FilePath == Explain.File || d.Location == Location.None))
            {
                var mine = Own(user, q.Unity); // без вставок запобіжника місця помилок точні
                return Fail(r, mine.Count > 0 ? mine : errs);
            }
            // Помилка лише в тесті: клас чи метод названо не так, як просить умова.
            foreach (var p in errs.Select(d => Explain.From(d)).DistinctBy(p => p.Text).Take(4)) { p.Line = 0; p.Text = "The tests cannot use your code. " + p.Text; r.Problems.Add(p); }
            r.Status = "compile"; return r;
        }
        if (!harness && !main)
        {
            r.Status = "compile"; r.Problems.Add(new Problem { Id = "CS5001", Text = "CS5001: Program does not contain a static 'Main' method suitable for an entry point" }); return r;
        }

        var own = Rules.Own(root, harness); SemanticModel sm = null; SemanticModel Model() => sm ??= comp.ReplaceSyntaxTree(trees[0], user).GetSemanticModel(user);
        foreach (var n in q.Need) if (!Rules.Has(own, n, Model)) r.Problems.Add(new Problem { Id = "need", Text = "За умовою тут треба використати: " + n + "." });
        foreach (var n in q.Ban) if (Rules.Has(own, n, Model)) r.Problems.Add(new Problem { Id = "ban", Text = "За умовою тут не можна брати: " + n + "." });

        byte[] bytes = pe.ToArray(), marks = pdb.ToArray();
        for (int i = 0; i < q.Tests.Length; i++)
        {
            var t = q.Tests[i];
            var res = await RunOne(bytes, marks, t, i, q);
            res.In = t.In; res.Main = t.Main; res.Expected = t.Out;
            res.Ok = res.Error == null && (t.Out == null || Norm(res.Got) == Norm(t.Out));
            r.Tests.Add(res);
            if (!res.Ok) break;
        }
        r.Status = r.Tests.Any(t => !t.Ok) ? "fail" : r.Problems.Count > 0 ? "rules" : "ok";
        return r;
    }

    /// Куди живий запуск пише і звідки читає (0 рядок, 1 клавіша, 2 що вже натиснули, 3 чи екран устиг). Задає той, хто запускає.
    public static Action<string> Write; public static Func<int, string> Read;

    static async Task<TestResult> RunOne(byte[] bytes, byte[] marks, Test t, int i, Request q)
    {
        var res = new TestResult(); long ms = q.LimitMs;
        var ctx = new AssemblyLoadContext("u", false);
        try
        {
            var asm = ctx.LoadFromStream(new MemoryStream(bytes)); Explain.Marks = marks;
            UnityEngine.Sim.Reset(); Support.Guard.ResetConsole(t.In); if (q.Live) Support.Guard.Live(Write, Read); Support.Guard.Start(q.Live ? long.MaxValue : ms); // наживо зупиняє людина
            MethodInfo m = t.Main != null ? asm.GetType("__T").GetMethod("R" + i) : Entry(asm);
            var args = m.GetParameters().Length == 1 ? new object[] { Array.Empty<string>() } : null;
            var back = m.Invoke(null, args);
            if (back is Task task)
            {
                if (q.Live) while (await Task.WhenAny(task, Task.Delay(60)) != task) Support.Guard.Flush();
                else if (await Task.WhenAny(task, Task.Delay((int)ms)) != task) throw new Support.LimitException("час вийшов");
                await task; back = task is Task<int> n ? n.Result : null;
            }
            if (!q.Live && Support.Guard.Late) throw new Support.LimitException("час вийшов"); // Thread.Sleep перевірити посередині нема де
            res.Code = back is int code ? code : Environment.ExitCode;
        }
        catch (Exception e) { var x = Explain.Inner(e); if (x is Support.ExitException) res.Code = Environment.ExitCode; else { res.Error = Explain.Runtime(x); res.Code = -532462766; } }
        res.Got = Support.Guard.Output; if (q.Live) { Support.Guard.Flush(); Support.Guard.Live(null, null); }
        return res;
    }

    // Для async Main компілятор робить обгортку, що блокує потік. У браузері так не можна, тож беремо справжній метод.
    static MethodInfo Entry(Assembly asm)
    {
        var e = asm.EntryPoint;
        if (!e.Name.StartsWith("<Main>") || e.Name == "<Main>$") return e;
        const BindingFlags f = BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic;
        return e.DeclaringType.GetMethods(f).First(m => m != e && (m.Name == "Main" || m.Name == "<Main>$") && typeof(Task).IsAssignableFrom(m.ReturnType));
    }

    static Response Fail(Response r, List<Diagnostic> d)
    {
        r.Status = "compile";
        r.Problems.AddRange(d.Select(x => Explain.From(x)).DistinctBy(p => (p.Line, p.Text)).OrderBy(p => p.Line).ThenBy(p => p.Col).Take(20));
        return r;
    }

    public static string Norm(string s) => string.Join("\n", (s ?? "").Replace("\r", "").Split('\n').Select(l => l.TrimEnd())).Trim('\n');
}
