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
    public static bool Has(SyntaxNode[] own, string what)
    {
        var all = own.SelectMany(n => n.DescendantNodesAndSelf());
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
            case "масив": return all.Any(n => n is ArrayTypeSyntax or ArrayCreationExpressionSyntax or ImplicitArrayCreationExpressionSyntax);
            case "двовимірний масив": return all.OfType<ArrayRankSpecifierSyntax>().Any(r => r.Rank == 2);
            case "метод": return all.Any(n => n is LocalFunctionStatementSyntax || n is MethodDeclarationSyntax m && m.Identifier.Text != "Main");
            case "конструктор": return all.Any(n => n is ConstructorDeclarationSyntax || n is TypeDeclarationSyntax { ParameterList: not null });
            case "властивість": return all.OfType<PropertyDeclarationSyntax>().Any();
            case "індексатор": return all.OfType<IndexerDeclarationSyntax>().Any();
            case "generic": return all.OfType<TypeParameterListSyntax>().Any();
            case "event": return all.Any(n => n is EventFieldDeclarationSyntax or EventDeclarationSyntax);
            case "try": return all.OfType<TryStatementSyntax>().Any();
            case "рекурсія":
                return all.OfType<MethodDeclarationSyntax>().Any(m => Calls(m, m.Identifier.Text))
                    || all.OfType<LocalFunctionStatementSyntax>().Any(m => Calls(m, m.Identifier.Text));
        }
        return own.SelectMany(n => n.DescendantTokens()).Any(t => t.Text == what);
    }
    static bool Calls(SyntaxNode m, string name) => m.DescendantNodes().OfType<InvocationExpressionSyntax>()
        .Any(i => i.Expression is IdentifierNameSyntax id && id.Identifier.Text == name || i.Expression is MemberAccessExpressionSyntax a && a.Name.Identifier.Text == name);
}
