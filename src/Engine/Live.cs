using System.Text;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

/// Те, що працює просто під час набору: підкреслення й підказки, як у Visual Studio.
public static partial class Engine
{
    static CSharpCompilation Own(SyntaxTree user, bool unity, out SyntaxTree tree)
    {
        tree = user; bool top = user.GetCompilationUnitRoot().Members.OfType<GlobalStatementSyntax>().Any();
        var trees = new List<SyntaxTree> { user }; if (!unity) trees.Add(CSharpSyntaxTree.ParseText(Usings, Parse, "usings.cs", Encoding.UTF8));
        return CSharpCompilation.Create("L", trees, Refs(), new CSharpCompilationOptions(top ? OutputKind.ConsoleApplication : OutputKind.DynamicallyLinkedLibrary, allowUnsafe: false, concurrentBuild: false, nullableContextOptions: NullableContextOptions.Disable));
    }
    static List<Diagnostic> Own(SyntaxTree user, bool unity) =>
        Own(user, unity, out var t).GetDiagnostics().Where(d => d.Severity == DiagnosticSeverity.Error && (d.Location.SourceTree == t || d.Location == Location.None)).ToList();

    // Попередження, з яких є користь: змінна не потрібна, код недосяжний, забутий await, порівняння із собою.
    static readonly HashSet<string> Worth = ["CS0162", "CS0168", "CS0219", "CS0665", "CS1717", "CS1718", "CS4014", "CS0642", "CS0251"];

    public static Response Check(Request q)
    {
        var user = CSharpSyntaxTree.ParseText(q.Code, Parse, Explain.File, Encoding.UTF8);
        var d = user.GetDiagnostics().Where(x => x.Severity == DiagnosticSeverity.Error).ToList();
        if (d.Count == 0)
        {
            var all = Own(user, q.Unity, out var t).GetDiagnostics(); d = all.Where(x => x.Severity == DiagnosticSeverity.Error && (x.Location.SourceTree == t || x.Location == Location.None)).ToList();
            if (d.Count == 0) { var ok = Fail(new Response(), all.Where(x => x.Severity == DiagnosticSeverity.Warning && x.Location.SourceTree == t && Worth.Contains(x.Id)).ToList()); ok.Status = "ok"; return ok; }
        }
        return d.Count == 0 ? new Response { Status = "ok" } : Fail(new Response(), d);
    }

    static readonly string[] Keywords = "abstract as async await base bool break case catch char class const continue decimal default do double else enum event false finally float for foreach get if in int interface is long namespace new null object operator out override params private protected public readonly record ref return sealed set static string struct switch this throw true try using var virtual void when where while with yield".Split(' ');
    static readonly HashSet<string> Common = new("Console Math List Dictionary HashSet Queue Stack Array String Convert Random File StreamReader StreamWriter StringBuilder Task Func Action Exception Enumerable IEnumerable IComparable Program Tuple DateTime TimeSpan Debug Vector3 Vector2 Time Input KeyCode Mathf Quaternion MonoBehaviour GameObject Transform Rigidbody Collider Collision ScriptableObject WaitForSeconds Coroutine Object ForceMode".Split(' '));

    public static Hints Complete(Ask q)
    {
        int pos = Math.Clamp(q.Pos, 0, q.Code.Length), from = pos; var res = new Hints();
        while (from > 0 && (char.IsLetterOrDigit(q.Code[from - 1]) || q.Code[from - 1] == '_')) from--;
        res.From = from; string word = q.Code[from..pos];
        if (word.Length > 0 && char.IsDigit(word[0])) return res;

        var tree = CSharpSyntaxTree.ParseText(q.Code, Parse, Explain.File, Encoding.UTF8); var root = tree.GetCompilationUnitRoot();
        if (from > 0)
        {
            var at = root.FindToken(from - 1, true); // усередині тексту й коментарів підказувати нічого
            if (at.Kind() is SyntaxKind.StringLiteralToken or SyntaxKind.CharacterLiteralToken or SyntaxKind.InterpolatedStringTextToken or SyntaxKind.InterpolatedStringStartToken && from > at.SpanStart && (from < at.Span.End || at.ContainsDiagnostics)) return res;
            if (at.IsKind(SyntaxKind.InterpolatedStringStartToken)) return res;
            var tr = root.FindTrivia(from - 1); if (tr.IsKind(SyntaxKind.SingleLineCommentTrivia) || tr.IsKind(SyntaxKind.MultiLineCommentTrivia)) return res;
        }
        var model = Own(tree, q.Unity, out _).GetSemanticModel(tree); IEnumerable<ISymbol> found; bool member = false;
        int dot = from - 1; while (dot >= 0 && char.IsWhiteSpace(q.Code[dot])) dot--;
        if (dot >= 0 && q.Code[dot] == '.')
        {
            member = true; var node = root.FindToken(dot).Parent;
            ExpressionSyntax left = node switch
            {
                MemberAccessExpressionSyntax m => m.Expression,
                QualifiedNameSyntax n => n.Left,
                MemberBindingExpressionSyntax b => b.Ancestors().OfType<ConditionalAccessExpressionSyntax>().FirstOrDefault()?.Expression,
                _ => null,
            };
            if (left == null) return res;
            var sym = model.GetSymbolInfo(left).Symbol ?? model.GetSpeculativeSymbolInfo(left.SpanStart, left, SpeculativeBindingOption.BindAsExpression).Symbol;
            if (sym is INamespaceOrTypeSymbol box) found = model.LookupSymbols(from, box).Where(s => s.IsStatic || s is INamespaceOrTypeSymbol || s is IFieldSymbol { IsConst: true });
            else
            {
                var type = model.GetTypeInfo(left).Type ?? model.GetSpeculativeTypeInfo(left.SpanStart, left, SpeculativeBindingOption.BindAsExpression).Type;
                if (type == null || type.TypeKind == TypeKind.Error) return res;
                found = model.LookupSymbols(from, type, includeReducedExtensionMethods: true).Where(s => !s.IsStatic && s is not INamedTypeSymbol);
            }
        }
        else
        {
            if (word.Length == 0) return res;
            if (Naming(root.FindToken(from))) return res; // тут людина сама придумує назву
            found = model.LookupSymbols(from).Where(s => s is not (ILocalSymbol or IRangeVariableSymbol) || s.Locations[0].SourceSpan.Start < from);
        }
        bool Fits(string n) => n.StartsWith(word, StringComparison.OrdinalIgnoreCase);
        var list = found.Where(s => s.CanBeReferencedByName && !s.Name.StartsWith('_') && Fits(s.Name) && s.Name is not ("Support" or "Microsoft" or "Internal") && s is not IMethodSymbol { MethodKind: not (MethodKind.Ordinary or MethodKind.ReducedExtension or MethodKind.LocalFunction) })
            .GroupBy(s => s.Name).Select(g => (sym: g.First(), n: g.Count()))
            .Select(x => (rank: Rank(x.sym), hint: new Hint { Label = x.sym.Name, Kind = Kind(x.sym), Detail = Detail(x.sym, x.n, model, from) })).ToList();
        if (!member) list.AddRange(Keywords.Where(Fits).Select(k => (1, new Hint { Label = k, Kind = "keyword", Detail = "" })));
        const int max = 120; res.Full = list.Count <= max;
        res.List = list.OrderBy(x => x.Item1).ThenBy(x => x.Item2.Label, StringComparer.OrdinalIgnoreCase).Take(max).Select(x => x.Item2).ToList();
        return res;
    }
    static bool Naming(SyntaxToken t) => t.Parent switch
    {
        VariableDeclaratorSyntax v => v.Identifier == t, ParameterSyntax p => p.Identifier == t && p.Type != null, SingleVariableDesignationSyntax => true, ForEachStatementSyntax f => f.Identifier == t,
        BaseTypeDeclarationSyntax c => c.Identifier == t, MethodDeclarationSyntax m => m.Identifier == t, LocalFunctionStatementSyntax l => l.Identifier == t, PropertyDeclarationSyntax p => p.Identifier == t, EnumMemberDeclarationSyntax => true, _ => false,
    };
    static int Rank(ISymbol s) => s switch
    {
        ILocalSymbol or IParameterSymbol or IRangeVariableSymbol => 0,
        IMethodSymbol m when m.ContainingType?.SpecialType == SpecialType.System_Object => 4,
        INamespaceSymbol => 4, IMethodSymbol { MethodKind: MethodKind.ReducedExtension } => 3, INamedTypeSymbol t => t.Locations.Any(l => l.IsInSource) || Common.Contains(t.Name) ? 1 : 4, _ => 2,
    };
    static string Kind(ISymbol s) => s switch
    {
        ILocalSymbol or IParameterSymbol or IRangeVariableSymbol => "variable", IMethodSymbol => "method", IPropertySymbol => "property", IEventSymbol => "event",
        IFieldSymbol { ContainingType.TypeKind: TypeKind.Enum } => "enum", IFieldSymbol => "field", INamespaceSymbol => "namespace", INamedTypeSymbol { TypeKind: TypeKind.Interface } => "interface", _ => "class",
    };
    static string Detail(ISymbol s, int n, SemanticModel m, int at)
    {
        ITypeSymbol t = s switch { ILocalSymbol l => l.Type, IParameterSymbol p => p.Type, IPropertySymbol p => p.Type, IFieldSymbol { ContainingType.TypeKind: not TypeKind.Enum } f => f.Type, IMethodSymbol x => x.ReturnType, _ => null };
        if (t == null || t.TypeKind == TypeKind.Error) return "";
        return t.ToMinimalDisplayString(m, at) + (n > 1 ? $" (+{n - 1})" : "");
    }
}
