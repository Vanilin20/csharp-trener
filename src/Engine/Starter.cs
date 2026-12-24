using System.Text;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

/// Заготовка, як у нового проєкту у Visual Studio: class Program і static void Main.
public static class Starter
{
    /// code: команди верхнього рівня та класи. sample: що виконати в Main, коли команд немає.
    public static string Wrap(string code, string sample = null)
    {
        var root = CSharpSyntaxTree.ParseText(code ?? "").GetCompilationUnitRoot();
        if (root.DescendantNodes().OfType<MethodDeclarationSyntax>().Any(m => m.Identifier.Text == "Main")) return code;
        int cut = root.Usings.Count > 0 ? root.Usings.Last().FullSpan.End : 0, types = root.Members.FirstOrDefault(m => m is not GlobalStatementSyntax)?.FullSpan.Start ?? root.EndOfFileToken.FullSpan.End;
        var usings = root.Usings.Select(u => u.ToString()).ToList(); if (!usings.Contains("using System;")) usings.Insert(0, "using System;");
        string text = root.ToFullString(), body = text[Math.Min(cut, types)..types].Trim('\n'), rest = text[types..].Trim('\n'); if (body.Trim() == "") body = sample ?? "";
        bool wait = CSharpSyntaxTree.ParseText(body).GetRoot().DescendantTokens().Where(t => t.IsKind(SyntaxKind.AwaitKeyword)).Select(t => t.Parent).Any(a => !a.Ancestors().Any(x => x is LocalFunctionStatementSyntax or AnonymousFunctionExpressionSyntax));
        var sb = new StringBuilder(string.Join("\n", usings)).Append("\n\n"); if (rest != "") sb.Append(rest).Append("\n\n");
        sb.Append("class Program\n{\n    static ").Append(wait ? "async Task" : "void").Append(" Main(string[] args)\n    {\n");
        foreach (var l in body.Split('\n')) sb.Append(l == "" && body != "" ? "" : "        " + l).Append('\n');
        return sb.Append("    }\n}\n").ToString();
    }
}
