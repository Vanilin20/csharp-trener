using System.Text;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

/// Решта того, що вміє редактор Visual Studio: кольори за змістом, параметри методу, опис при наведенні, усі згадки назви, форматування.
public static partial class Engine
{
    public static string RefDir => typeof(Engine).Assembly.GetCustomAttributes(typeof(System.Reflection.AssemblyMetadataAttribute), false).Cast<System.Reflection.AssemblyMetadataAttribute>().First(a => a.Key == "RefDir").Value;

    // Код не змінився, отже й розбір той самий: наведення, параметри й згадки питають одне за одним.
    static string lastCode; static bool lastUnity; static SemanticModel lastModel;
    static SemanticModel Model(string code, bool unity)
    {
        if (lastModel != null && lastCode == code && lastUnity == unity) return lastModel;
        var tree = CSharpSyntaxTree.ParseText(code, Parse, Explain.File, Encoding.UTF8); lastCode = code; lastUnity = unity; return lastModel = Own(tree, unity, out _).GetSemanticModel(tree);
    }

    const int Word = 0, Type = 1, Interface = 2, Struct = 3, Enum = 4, Method = 5, Local = 6, Control = 7, Namespace = 8, Member = 9;
    /// Трійки: де, скільки, що це.
    static List<int> Paint(SemanticModel model)
    {
        var res = new List<int>(); var root = model.SyntaxTree.GetCompilationUnitRoot(); void Add(TextSpanLike s, int kind) { res.Add(s.Start); res.Add(s.Length); res.Add(kind); }
        foreach (var t in root.DescendantTokens())
        {
            if (t.Span.Length == 0) continue;
            if (!t.IsKind(SyntaxKind.IdentifierToken))
            {
                if (t.Kind() is SyntaxKind.IfKeyword or SyntaxKind.ElseKeyword or SyntaxKind.ForKeyword or SyntaxKind.ForEachKeyword or SyntaxKind.WhileKeyword or SyntaxKind.DoKeyword or SyntaxKind.SwitchKeyword or SyntaxKind.CaseKeyword or SyntaxKind.BreakKeyword or SyntaxKind.ContinueKeyword or SyntaxKind.ReturnKeyword or SyntaxKind.TryKeyword or SyntaxKind.CatchKeyword or SyntaxKind.FinallyKeyword or SyntaxKind.ThrowKeyword or SyntaxKind.GotoKeyword or SyntaxKind.YieldKeyword or SyntaxKind.WhenKeyword or SyntaxKind.AwaitKeyword
                    || t.IsKind(SyntaxKind.InKeyword) && t.Parent is CommonForEachStatementSyntax || t.IsKind(SyntaxKind.DefaultKeyword) && t.Parent is SwitchLabelSyntax) Add(t.Span, Control);
                else if (t.IsKeyword()) Add(t.Span, Word); continue;
            }
            if (t.Parent is IdentifierNameSyntax { IsVar: true } v && model.GetSymbolInfo(v).Symbol is not INamedTypeSymbol { Name: "var" }) { Add(t.Span, Word); continue; }
            if (Symbol(model, t) is { } s && Look(s) is >= 0 and var k) Add(t.Span, k);
        }
        return res;
    }
    readonly record struct TextSpanLike(int Start, int Length) { public static implicit operator TextSpanLike(Microsoft.CodeAnalysis.Text.TextSpan s) => new(s.Start, s.Length); }
    static int Look(ISymbol s) => s switch
    {
        ILocalSymbol or IParameterSymbol or IRangeVariableSymbol => Local, IMethodSymbol { MethodKind: MethodKind.Constructor } m => Look(m.ContainingType), IMethodSymbol => Method, INamespaceSymbol => Namespace, IFieldSymbol or IPropertySymbol or IEventSymbol => Member,
        ITypeParameterSymbol => Interface, INamedTypeSymbol t => t.TypeKind switch { TypeKind.Interface => Interface, TypeKind.Struct => Struct, TypeKind.Enum => Enum, _ => Type }, _ => -1,
    };

    /// Що означає слово: і там, де його вжили, і там, де придумали.
    static ISymbol Symbol(SemanticModel model, SyntaxToken t)
    {
        var p = t.Parent; if (p == null) return null;
        if (p is SimpleNameSyntax n)
        {
            var i = model.GetSymbolInfo(n); var s = i.Symbol ?? i.CandidateSymbols.FirstOrDefault() ?? (ISymbol)(model.GetTypeInfo(n).Type is { TypeKind: not TypeKind.Error } x ? x : null);
            if (s == null && n.Parent is ObjectCreationExpressionSyntax) s = model.GetTypeInfo(n.Parent).Type; return s is IAliasSymbol a ? a.Target : s;
        }
        if (p is IdentifierNameSyntax or AttributeSyntax) return model.GetSymbolInfo(p).Symbol;
        return p is ForEachStatementSyntax or VariableDeclaratorSyntax or ParameterSyntax or SingleVariableDesignationSyntax or CatchDeclarationSyntax or MemberDeclarationSyntax or LocalFunctionStatementSyntax or TypeParameterSyntax or FromClauseSyntax or LetClauseSyntax or JoinClauseSyntax or JoinIntoClauseSyntax or QueryContinuationSyntax or LabeledStatementSyntax ? model.GetDeclaredSymbol(p) : null;
    }
    static ISymbol Same(ISymbol s) => s switch { IMethodSymbol { MethodKind: MethodKind.Constructor or MethodKind.Destructor } c => c.ContainingType, IMethodSymbol { ReducedFrom: { } r } => r.OriginalDefinition, null => null, _ => s.OriginalDefinition };
    static SyntaxToken WordAt(SyntaxNode root, int pos)
    {
        pos = Math.Clamp(pos, 0, root.FullSpan.End); var t = root.FindToken(pos); if (t.Span.Contains(pos) && t.IsKind(SyntaxKind.IdentifierToken)) return t;
        if (pos > 0) { var b = root.FindToken(pos - 1); if (b.Span.End == pos && b.IsKind(SyntaxKind.IdentifierToken)) return b; } return t.Span.Contains(pos) ? t : default;
    }

    /// Усі згадки назви під курсором; перша пара це місце, де її придумали (-1, коли вона не з цього коду).
    public static Uses Find(Ask q)
    {
        var model = Model(q.Code, q.Unity); var root = model.SyntaxTree.GetRoot(); var res = new Uses(); var at = WordAt(root, q.Pos); if (!at.IsKind(SyntaxKind.IdentifierToken)) return res;
        var s = Same(Symbol(model, at)); if (s == null || s is INamespaceSymbol) return res; res.Name = at.ValueText;
        foreach (var t in root.DescendantTokens()) if (t.IsKind(SyntaxKind.IdentifierToken) && t.ValueText == at.ValueText && SymbolEqualityComparer.Default.Equals(Same(Symbol(model, t)), s)) { res.At.Add(t.SpanStart); res.At.Add(t.Span.Length); }
        var home = s.Locations.FirstOrDefault(l => l.SourceTree == model.SyntaxTree); res.Home = home?.SourceSpan.Start ?? -1; return res;
    }

    static readonly SymbolDisplayFormat Full = new(SymbolDisplayGlobalNamespaceStyle.Omitted, SymbolDisplayTypeQualificationStyle.NameOnly, SymbolDisplayGenericsOptions.IncludeTypeParameters,
        SymbolDisplayMemberOptions.IncludeParameters | SymbolDisplayMemberOptions.IncludeType | SymbolDisplayMemberOptions.IncludeContainingType | SymbolDisplayMemberOptions.IncludeRef, SymbolDisplayDelegateStyle.NameAndSignature, SymbolDisplayExtensionMethodStyle.InstanceMethod,
        SymbolDisplayParameterOptions.IncludeType | SymbolDisplayParameterOptions.IncludeName | SymbolDisplayParameterOptions.IncludeParamsRefOut | SymbolDisplayParameterOptions.IncludeDefaultValue, SymbolDisplayPropertyStyle.ShowReadWriteDescriptor, SymbolDisplayLocalOptions.IncludeType | SymbolDisplayLocalOptions.IncludeConstantValue, miscellaneousOptions: SymbolDisplayMiscellaneousOptions.UseSpecialTypes);

    /// Опис того, на що навели.
    public static Tip Info(Ask q)
    {
        var model = Model(q.Code, q.Unity); var root = model.SyntaxTree.GetRoot(); var at = WordAt(root, q.Pos); if (at == default || at.Span.Length == 0) return null;
        ISymbol s = at.IsKind(SyntaxKind.IdentifierToken) ? Symbol(model, at) : at.Parent is PredefinedTypeSyntax p ? model.GetTypeInfo(p).Type : null; if (s == null) return null;
        if (at.Parent is IdentifierNameSyntax { Parent: ObjectCreationExpressionSyntax c } && model.GetSymbolInfo(c).Symbol is { } made) s = made;
        string head = s switch
        {
            ILocalSymbol l => l.IsConst ? "(local constant) " : "(local variable) ", IParameterSymbol => "(parameter) ", IRangeVariableSymbol => "(range variable) ", IFieldSymbol { ContainingType.TypeKind: TypeKind.Enum } => "(enum) ", IFieldSymbol f => f.IsConst ? "(constant) " : "(field) ",
            IMethodSymbol { MethodKind: MethodKind.ReducedExtension } => "(extension) ", IMethodSymbol { MethodKind: MethodKind.LocalFunction } => "(local function) ", INamespaceSymbol => "namespace ", INamedTypeSymbol t => t.IsRecord ? "record " : t.TypeKind switch { TypeKind.Interface => "interface ", TypeKind.Struct => "struct ", TypeKind.Enum => "enum ", TypeKind.Delegate => "delegate ", _ => "class " }, _ => "",
        };
        string text = s is INamedTypeSymbol { TypeKind: not TypeKind.Delegate } or INamespaceSymbol ? s.ToDisplayString() : s.ToDisplayString(Full); int more = s is IMethodSymbol m && m.ContainingType != null ? m.ContainingType.GetMembers(m.Name).Count(x => x is IMethodSymbol { DeclaredAccessibility: Accessibility.Public }) - 1 : 0;
        if (s is IFieldSymbol { HasConstantValue: true, ConstantValue: not null } k) text += " = " + (k.ConstantValue is string v ? "\"" + v + "\"" : Convert.ToString(k.ConstantValue, System.Globalization.CultureInfo.InvariantCulture));
        return new Tip { From = at.SpanStart, To = at.Span.End, Text = head + text + (more > 0 ? $" (+ {more} overload{(more > 1 ? "s" : "")})" : ""), Doc = DocId(s) };
    }
    static string DocId(ISymbol s) => s is ILocalSymbol or IParameterSymbol or IRangeVariableSymbol or null || s.Locations.Any(l => l.IsInSource) ? null : (s is IMethodSymbol { ReducedFrom: { } r } ? r : s).OriginalDefinition.GetDocumentationCommentId();

    /// Параметри методу, у дужках якого стоїть курсор.
    public static Signs Sign(Ask q)
    {
        var model = Model(q.Code, q.Unity); var root = model.SyntaxTree.GetRoot(); int pos = Math.Clamp(q.Pos, 0, q.Code.Length); if (pos == 0) return null;
        for (var n = root.FindToken(pos - 1).Parent; n != null; n = n.Parent)
        {
            if (n is AnonymousFunctionExpressionSyntax { Body: BlockSyntax b } && b.Span.Contains(pos)) return null;
            if (n is not BaseArgumentListSyntax { Parent: { } owner } list || pos <= list.SpanStart || list.GetLastToken() is { IsMissing: false } end && end.Kind() is SyntaxKind.CloseParenToken or SyntaxKind.CloseBracketToken && pos > end.SpanStart) continue;
            var info = owner is ElementAccessExpressionSyntax ? default : model.GetSymbolInfo(owner); IEnumerable<ISymbol> all = owner switch
            {
                InvocationExpressionSyntax i => model.GetMemberGroup(i.Expression) is { Length: > 0 } g ? g : model.GetTypeInfo(i.Expression).Type is INamedTypeSymbol { DelegateInvokeMethod: { } d } ? [d] : info.CandidateSymbols,
                BaseObjectCreationExpressionSyntax c => (model.GetTypeInfo(c).Type as INamedTypeSymbol)?.InstanceConstructors ?? [], ConstructorInitializerSyntax => info.Symbol != null ? info.Symbol.ContainingType.InstanceConstructors : info.CandidateSymbols,
                ElementAccessExpressionSyntax e => model.GetTypeInfo(e.Expression).Type is { } t ? t.GetMembers().OfType<IPropertySymbol>().Where(p => p.IsIndexer) : [], _ => [],
            };
            int arg = list.Arguments.GetSeparators().Count(x => x.Span.End <= pos); var ms = all.Where(s => s.DeclaredAccessibility == Accessibility.Public || s.Locations.Any(l => l.IsInSource) || s.ContainingType?.TypeKind == TypeKind.Delegate).OrderBy(s => Params(s).Length).ToList(); if (ms.Count == 0) return null;
            var types = list.Arguments.Select(a => model.GetTypeInfo(a.Expression).Type).ToList(); var res = new Signs { At = list.SpanStart, Arg = arg };
            int best = info.Symbol == null || types.Count == 0 ? -1 : ms.FindIndex(s => SymbolEqualityComparer.Default.Equals(s.OriginalDefinition, info.Symbol.OriginalDefinition)); if (best < 0 || !Enough(ms[best])) best = ms.FindIndex(s => Enough(s) && Close(s)); if (best < 0) best = ms.FindIndex(Enough); int exact = info.Symbol != null || types.Count == 0 ? -1 : ms.FindIndex(s => Enough(s) && Params(s) is var p && types.Select((x, k) => (x, k)).All(y => y.x == null || y.k >= p.Length || y.x.TypeKind == TypeKind.Error || SymbolEqualityComparer.Default.Equals(y.x, p[y.k].Type))); if (exact >= 0) best = exact; res.Best = Math.Max(0, best);
            bool Enough(ISymbol s) { var p = Params(s); return p.Length > arg || p.Length > 0 && p[^1].IsParams || p.Length == 0 && types.Count == 0 && arg == 0; }
            bool Close(ISymbol s) { var p = Params(s); for (int k = 0; k < types.Count && k < p.Length; k++) if (types[k] is { TypeKind: not TypeKind.Error } x && model.Compilation is CSharpCompilation cc && !cc.ClassifyConversion(x, p[k].Type).IsImplicit) return false; return true; }
            foreach (var s in ms.Take(40))
            {
                var p = Params(s); string name = s is IMethodSymbol { MethodKind: MethodKind.Constructor } ? s.ContainingType.ToMinimalDisplayString(model, pos) : s is IPropertySymbol ? s.ContainingType.ToMinimalDisplayString(model, pos) : (s as IMethodSymbol)?.ReturnType.ToMinimalDisplayString(model, pos) + " " + (s is IMethodSymbol { MethodKind: MethodKind.DelegateInvoke } ? "" : s.ContainingType is { } t && !s.Locations.Any(l => l.IsInSource && s is IMethodSymbol { MethodKind: MethodKind.LocalFunction }) ? t.ToMinimalDisplayString(model, pos) + "." : "") + s.Name;
                res.List.Add(new Sign { Name = name, Args = p.Select(x => x.ToMinimalDisplayString(model, pos)).ToList(), Names = p.Select(x => x.Name).ToList(), Doc = DocId(s), Index = s is IPropertySymbol });
            }
            return res;
        }
        return null;
    }
    static System.Collections.Immutable.ImmutableArray<IParameterSymbol> Params(ISymbol s) => s is IMethodSymbol m ? m.Parameters : s is IPropertySymbol p ? p.Parameters : [];

    /// У якому просторі живе назва, якої бракує: щоб дописати using одним натиском.
    static List<string> Missing(Compilation c, string name, bool member)
    {
        if (string.IsNullOrEmpty(name)) return null; var found = new List<string>();
        void Walk(INamespaceSymbol n)
        {
            foreach (var t in n.GetTypeMembers()) if (t.DeclaredAccessibility == Accessibility.Public && (member ? t.IsStatic && t.MightContainExtensionMethods && t.GetMembers(name).Any(m => m is IMethodSymbol { IsExtensionMethod: true }) : t.Name == name && !n.IsGlobalNamespace)) { found.Add(n.ToDisplayString()); break; }
            foreach (var x in n.GetNamespaceMembers()) if (x.Name is not ("Internal" or "Support" or "CompilerServices" or "InteropServices")) Walk(x);
        }
        Walk(c.GlobalNamespace); return found.Count == 0 ? null : found.OrderBy(x => x.Length).Take(3).ToList();
    }

    /// Порядок у коді, як після Ctrl+K, Ctrl+D: відступи за дужками й пробіли між словами. Рядки лишаються там, де були.
    public static string Format(string code)
    {
        var tree = CSharpSyntaxTree.ParseText(code, Parse); var root = tree.GetCompilationUnitRoot(); if (tree.GetDiagnostics().Any(d => d.Severity == DiagnosticSeverity.Error)) return null;
        var was = root.DescendantTokens().ToList(); var tidy = root.NormalizeWhitespace("    ", "\n").DescendantTokens().ToList(); if (was.Count != tidy.Count) return null;
        var text = tree.GetText(); var sb = new StringBuilder(); string eol = "\n";
        for (int i = 0; i < was.Count; i++)
        {
            var t = was[i]; int from = i == 0 ? 0 : was[i - 1].Span.End; string gap = code[from..t.SpanStart];
            if (i > 0 && !gap.Contains('\n') && !gap.Contains('/') && gap.Trim() == "")
            {
                bool raw = !t.IsKind(SyntaxKind.InterpolatedStringStartToken) && !t.IsKind(SyntaxKind.InterpolatedVerbatimStringStartToken) && !was[i - 1].IsKind(SyntaxKind.InterpolatedStringEndToken) && (t.Parent is InterpolatedStringTextSyntax or InterpolatedStringExpressionSyntax or InterpolationSyntax or InterpolationFormatClauseSyntax || was[i - 1].Parent is InterpolatedStringTextSyntax or InterpolatedStringExpressionSyntax or InterpolationSyntax or InterpolationFormatClauseSyntax or InterpolationAlignmentClauseSyntax);
                string g = raw ? gap : tidy[i - 1].TrailingTrivia.ToFullString() + tidy[i].LeadingTrivia.ToFullString(); sb.Append(raw ? gap : g == "" ? gap != "" && (t.IsKind(SyntaxKind.CloseBraceToken) || was[i - 1].IsKind(SyntaxKind.OpenBraceToken)) ? " " : "" : " ");
            }
            else if (i > 0 && !gap.Contains('\n')) sb.Append(gap);
            else
            {
                var lines = gap.Replace("\r", "").Split('\n'); sb.Append(i == 0 && lines.Length == 1 ? "" : (i > 0 && lines[0].StartsWith('/') ? " " : "") + lines[0].TrimEnd()); int blank = 0; bool block = false;
                for (int k = i == 0 && lines.Length == 1 ? 0 : i == 0 ? 0 : 1; k < lines.Length; k++)
                {
                    bool last = k == lines.Length - 1; string l = block ? lines[k].TrimEnd() : lines[k].Trim(); if (i == 0 && k == 0 && !last) { sb.Clear(); if (l == "") continue; sb.Append(l); if (l.Contains("/*") && !l.Contains("*/")) block = true; continue; }
                    if (l == "" && !last) { if (blank++ == 0 && sb.Length > 0) sb.Append(eol); continue; }
                    blank = 0; if (sb.Length > 0) sb.Append(eol); if (l != "" && !block && !l.StartsWith('#')) sb.Append(' ', 4 * Depth(t, comment: !last || l != "")); sb.Append(l); if (l.Contains("/*") && !l.Contains("*/")) block = true; else if (l.Contains("*/")) block = false;
                    if (last) { if (l == "") sb.Append(' ', 4 * Depth(t, false)); else if (!l.StartsWith('#')) sb.Append(' '); }
                }
            }
            sb.Append(t.Text);
        }
        string done = sb.ToString().TrimEnd() + "\n"; var a = CSharpSyntaxTree.ParseText(done, Parse).GetRoot().DescendantTokens().Select(t => t.Text); return a.SequenceEqual(was.Select(t => t.Text)) ? done : null; // форматування не має права змінити сам код
    }
    static int Depth(SyntaxToken t, bool comment)
    {
        int d = 0; bool close = t.IsKind(SyntaxKind.CloseBraceToken) || t.IsKind(SyntaxKind.CloseBracketToken) || t.IsKind(SyntaxKind.OpenBraceToken); int at = t.SpanStart;
        for (var n = t.Parent; n != null; n = n.Parent)
        {
            var (open, shut) = n switch
            {
                BlockSyntax b => (b.OpenBraceToken, b.CloseBraceToken), BaseTypeDeclarationSyntax b => (b.OpenBraceToken, b.CloseBraceToken), NamespaceDeclarationSyntax b => (b.OpenBraceToken, b.CloseBraceToken), SwitchStatementSyntax b => (b.OpenBraceToken, b.CloseBraceToken), AccessorListSyntax b => (b.OpenBraceToken, b.CloseBraceToken),
                InitializerExpressionSyntax b => (b.OpenBraceToken, b.CloseBraceToken), SwitchExpressionSyntax b => (b.OpenBraceToken, b.CloseBraceToken), AnonymousObjectCreationExpressionSyntax b => (b.OpenBraceToken, b.CloseBraceToken), PropertyPatternClauseSyntax b => (b.OpenBraceToken, b.CloseBraceToken), CollectionExpressionSyntax b => (b.OpenBracketToken, b.CloseBracketToken), _ => default,
            };
            if (open != default && open.Span.Length > 0 && at >= open.Span.End && (at < shut.SpanStart || comment && at == shut.SpanStart)) d++;
            // тіло без дужок під if, for, while; перенесений хвіст команди
            if (n is StatementSyntax s && s is not BlockSyntax && s.Parent is IfStatementSyntax or ElseClauseSyntax or WhileStatementSyntax or ForStatementSyntax or CommonForEachStatementSyntax or DoStatementSyntax or UsingStatementSyntax or LockStatementSyntax && !(s is IfStatementSyntax && s.Parent is ElseClauseSyntax) && !(s is UsingStatementSyntax && s.Parent is UsingStatementSyntax) && Line(s.Parent.SpanStart) != Line(s.SpanStart)) d++;
            if (n is SwitchSectionSyntax sec && sec.Statements.Count > 0 && at >= sec.Statements[0].SpanStart && !(sec.Statements[0] is BlockSyntax && sec.Statements.Count == 1)) d++;
            if (!close && at > n.SpanStart && (n is ExpressionStatementSyntax or LocalDeclarationStatementSyntax or ReturnStatementSyntax or FieldDeclarationSyntax || n is PropertyDeclarationSyntax { ExpressionBody: not null } or MethodDeclarationSyntax { ExpressionBody: not null }) && !Within(n)) d++;
        }
        return d;
        int Line(int p) => t.SyntaxTree.GetText().Lines.GetLineFromPosition(p).LineNumber;
        bool Within(SyntaxNode top) { for (var x = t.Parent; x != null && x != top; x = x.Parent) if (x is BlockSyntax or InitializerExpressionSyntax or SwitchExpressionSyntax or AnonymousObjectCreationExpressionSyntax or CollectionExpressionSyntax) return true; return false; }
    }
}
