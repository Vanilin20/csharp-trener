using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

/// Чи є в коді конструкція, яку просить умова. Невідома назва = просто слово в коді (List, Where, switch...).
static class Rules
{
    public static bool Has(SyntaxNode root, string what)
    {
        var all = root.DescendantNodes();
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
        return root.DescendantTokens().Any(t => t.Text == what);
    }
    static bool Calls(SyntaxNode m, string name) => m.DescendantNodes().OfType<InvocationExpressionSyntax>()
        .Any(i => i.Expression is IdentifierNameSyntax id && id.Identifier.Text == name || i.Expression is MemberAccessExpressionSyntax a && a.Name.Identifier.Text == name);
}
