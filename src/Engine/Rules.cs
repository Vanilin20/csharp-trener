using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

/// Чи є в коді конструкція, яку просить умова. Невідома назва = просто слово в коді (List, Where, switch...).
static class Rules
{
    /// Що саме написав учень: обгортка «class Program» і «static void Main» умову не виконує й не порушує.
    /// Коли клас перевіряють тестами, Main у ньому лише для проби, тож не рахується зовсім.
    public static SyntaxNode[] Own(CompilationUnitSyntax root, bool harness)
    {
        var main = root.DescendantNodes().OfType<MethodDeclarationSyntax>().FirstOrDefault(m => m.Identifier.Text == "Main" && m.Modifiers.Any(x => x.Text == "static"));
        if (main?.Parent is not TypeDeclarationSyntax box) return [root];
        var list = new List<SyntaxNode>();
        void Go(SyntaxNode n) { foreach (var c in n.ChildNodes()) if (c == box) list.AddRange(box.Members.Where(m => m != main)); else if (c.Contains(box)) Go(c); else list.Add(c); }
        Go(root); if (!harness) list.Add((SyntaxNode)main.Body ?? main.ExpressionBody); return list.ToArray();
    }
    /// model потрібна там, де запису замало: var a = s.Split(' ') це теж масив.
    public static bool Has(SyntaxNode[] own, string what, Func<SemanticModel> model)
    {
        var all = own.SelectMany(n => n.DescendantNodesAndSelf());
        if (what.StartsWith('.')) return all.OfType<InvocationExpressionSyntax>().Any(i => (i.Expression switch { MemberAccessExpressionSyntax a => a.Name, MemberBindingExpressionSyntax b => b.Name, _ => null })?.Identifier.Text == what[1..]);
        switch (what)
        {
            case "while": return all.OfType<WhileStatementSyntax>().Any();
            case "do": return all.OfType<DoStatementSyntax>().Any();
            case "for": return all.OfType<ForStatementSyntax>().Any();
            case "foreach": return all.OfType<CommonForEachStatementSyntax>().Any();
            case "цикл": return all.Any(n => n is WhileStatementSyntax or DoStatementSyntax or ForStatementSyntax or CommonForEachStatementSyntax);
            case "?:": return all.OfType<ConditionalExpressionSyntax>().Any();
            case "switch": return all.Any(n => n is SwitchStatementSyntax or SwitchExpressionSyntax);
            case "switch =>": return all.OfType<SwitchExpressionSyntax>().Any();
            case "?.": return all.OfType<ConditionalAccessExpressionSyntax>().Any();
            case "$": return all.OfType<InterpolatedStringExpressionSyntax>().Any();
            case "лямбда": return all.OfType<LambdaExpressionSyntax>().Any();
            case "масив": return all.Any(n => n is ArrayTypeSyntax or ArrayCreationExpressionSyntax or ImplicitArrayCreationExpressionSyntax) || all.OfType<VariableDeclaratorSyntax>().Any(v => (model().GetDeclaredSymbol(v) switch { ILocalSymbol l => l.Type, IFieldSymbol f => f.Type, _ => null }) is IArrayTypeSymbol);
            case "using": return all.OfType<UsingStatementSyntax>().Any() || all.OfType<LocalDeclarationStatementSyntax>().Any(d => d.UsingKeyword.Text == "using");
            case "return": return all.Any(n => n is ReturnStatementSyntax or ArrowExpressionClauseSyntax);
            case "private": return own.SelectMany(n => n.DescendantTokens()).Any(t => t.Text == "private") || all.OfType<MemberDeclarationSyntax>().Any(m => m is FieldDeclarationSyntax or ConstructorDeclarationSyntax && !m.Modifiers.Any(x => x.Text is "public" or "protected" or "internal"));
            case "is": return own.SelectMany(n => n.DescendantTokens()).Any(t => t.Text is "is" or "as") || all.Any(n => n is DeclarationPatternSyntax or TypePatternSyntax or RecursivePatternSyntax);
            case "обмін змінних": return all.OfType<AssignmentExpressionSyntax>().Any(a => a.Right is IdentifierNameSyntax or TupleExpressionSyntax);
            case "усі свої змінні": return all.OfType<VariableDeclaratorSyntax>().All(v => all.OfType<IdentifierNameSyntax>().Any(i => i.Identifier.Text == v.Identifier.Text));
            case "три команди виводу": return all.OfType<InvocationExpressionSyntax>().Count(i => i.Expression is MemberAccessExpressionSyntax { Name.Identifier.Text: "Write" or "WriteLine" }) >= 3;
            case "двовимірний масив": return all.OfType<ArrayRankSpecifierSyntax>().Any(r => r.Rank == 2);
            case "метод": return all.Any(n => n is LocalFunctionStatementSyntax || n is MethodDeclarationSyntax m && m.Identifier.Text != "Main");
            case "метод у методі": return all.OfType<LocalFunctionStatementSyntax>().Any(f => f.Ancestors().Any(x => x is LocalFunctionStatementSyntax or ConstructorDeclarationSyntax || x is MethodDeclarationSyntax m && m.Identifier.Text != "Main"));
            case "await foreach": return all.OfType<CommonForEachStatementSyntax>().Any(f => f.AwaitKeyword.Text == "await");
            case "\"\"\"": return own.SelectMany(n => n.DescendantTokens()).Any(t => t.Kind() is SyntaxKind.SingleLineRawStringLiteralToken or SyntaxKind.MultiLineRawStringLiteralToken or SyntaxKind.InterpolatedSingleLineRawStringStartToken or SyntaxKind.InterpolatedMultiLineRawStringStartToken);
            case "конструктор": return all.Any(n => n is ConstructorDeclarationSyntax || n is TypeDeclarationSyntax { ParameterList: not null });
            case "властивість": return all.OfType<PropertyDeclarationSyntax>().Any();
            case "індексатор": return all.OfType<IndexerDeclarationSyntax>().Any();
            case "generic": return all.OfType<TypeParameterListSyntax>().Any();
            case "event": return all.Any(n => n is EventFieldDeclarationSyntax or EventDeclarationSyntax);
            case "try": return all.OfType<TryStatementSyntax>().Any();
            case "рекурсія":
                return Loops(all.Where(n => n is MethodDeclarationSyntax or LocalFunctionStatementSyntax).ToArray(), model());
        }
        return own.SelectMany(n => n.DescendantTokens()).Any(t => t.Text == what);
    }
    /// Чи може метод через виклики повернутися сам до себе. Чужий метод із таким самим ім'ям не рахується.
    static bool Loops(SyntaxNode[] methods, SemanticModel m)
    {
        var eq = SymbolEqualityComparer.Default; var all = methods.Select(n => (Node: n, Me: (IMethodSymbol)m.GetDeclaredSymbol(n))).Where(x => x.Me != null).ToList();
        // Виклик через батьківський клас чи інтерфейс може потрапити в будь-який метод, що його замінює.
        bool Takes(IMethodSymbol me, ISymbol s) { if (eq.Equals(me, s)) return true; for (var o = me.OverriddenMethod; o != null; o = o.OverriddenMethod) if (eq.Equals(o.OriginalDefinition, s)) return true; return s.ContainingType?.TypeKind == TypeKind.Interface && me.ContainingType?.AllInterfaces.Any(i => eq.Equals(i.OriginalDefinition, s.ContainingType)) == true && me.Name == s.Name; }
        var calls = all.ToDictionary(x => (ISymbol)x.Me, x => x.Node.DescendantNodes().OfType<InvocationExpressionSyntax>().Select(i => m.GetSymbolInfo(i).Symbol?.OriginalDefinition).Where(s => s != null).SelectMany(s => all.Where(y => Takes(y.Me, s)).Select(y => (ISymbol)y.Me)).ToArray(), eq);
        bool Back(ISymbol home)
        {
            var seen = new HashSet<ISymbol>(SymbolEqualityComparer.Default); var go = new Stack<ISymbol>(calls[home]);
            while (go.TryPop(out var s)) { if (SymbolEqualityComparer.Default.Equals(s, home)) return true; if (seen.Add(s) && calls.TryGetValue(s, out var next)) foreach (var x in next) go.Push(x); }
            return false;
        }
        return calls.Keys.Any(Back);
    }
}
