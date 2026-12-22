using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

/// Вставляє перевірку часу в кожен цикл і метод, не зсуваючи рядки.
class Guards : CSharpSyntaxRewriter
{
    static StatementSyntax Call(string m) => SyntaxFactory.ParseStatement("global::Support.Guard." + m + "();");
    static readonly StatementSyntax Tick = Call("Tick"), Enter = Call("Enter");

    static StatementSyntax Wrap(StatementSyntax body) => body is BlockSyntax b
        ? b.WithStatements(b.Statements.Insert(0, Tick))
        : SyntaxFactory.Block(Tick, body);
    static BlockSyntax Head(BlockSyntax b) => b?.WithStatements(b.Statements.Insert(0, Enter));

    // Environment.Exit закрив би саму апку, тому програма виходить через Guard.
    public override SyntaxNode VisitInvocationExpression(InvocationExpressionSyntax n)
    {
        n = (InvocationExpressionSyntax)base.VisitInvocationExpression(n);
        return n.Expression.ToString() is "Environment.Exit" or "System.Environment.Exit" ? n.WithExpression(SyntaxFactory.ParseExpression("global::Support.Guard.Exit").WithTriviaFrom(n.Expression)) : n;
    }

    public override SyntaxNode VisitWhileStatement(WhileStatementSyntax n) { n = (WhileStatementSyntax)base.VisitWhileStatement(n); return n.WithStatement(Wrap(n.Statement)); }
    public override SyntaxNode VisitDoStatement(DoStatementSyntax n) { n = (DoStatementSyntax)base.VisitDoStatement(n); return n.WithStatement(Wrap(n.Statement)); }
    public override SyntaxNode VisitForStatement(ForStatementSyntax n) { n = (ForStatementSyntax)base.VisitForStatement(n); return n.WithStatement(Wrap(n.Statement)); }
    public override SyntaxNode VisitForEachStatement(ForEachStatementSyntax n) { n = (ForEachStatementSyntax)base.VisitForEachStatement(n); return n.WithStatement(Wrap(n.Statement)); }
    public override SyntaxNode VisitForEachVariableStatement(ForEachVariableStatementSyntax n) { n = (ForEachVariableStatementSyntax)base.VisitForEachVariableStatement(n); return n.WithStatement(Wrap(n.Statement)); }
    public override SyntaxNode VisitLabeledStatement(LabeledStatementSyntax n) { n = (LabeledStatementSyntax)base.VisitLabeledStatement(n); return n.WithStatement(Wrap(n.Statement)); }
    public override SyntaxNode VisitMethodDeclaration(MethodDeclarationSyntax n) { n = (MethodDeclarationSyntax)base.VisitMethodDeclaration(n); return n.Body == null ? n : n.WithBody(Head(n.Body)); }
    public override SyntaxNode VisitLocalFunctionStatement(LocalFunctionStatementSyntax n) { n = (LocalFunctionStatementSyntax)base.VisitLocalFunctionStatement(n); return n.Body == null ? n : n.WithBody(Head(n.Body)); }
    public override SyntaxNode VisitAccessorDeclaration(AccessorDeclarationSyntax n) { n = (AccessorDeclarationSyntax)base.VisitAccessorDeclaration(n); return n.Body == null ? n : n.WithBody(Head(n.Body)); }
}
