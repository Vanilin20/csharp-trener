using Microsoft.CodeAnalysis;

/// Помилки так, як їх показує Visual Studio: англійською, з кодом і точним місцем.
static class Explain
{
    public static Problem From(Diagnostic d)
    {
        var s = d.Location.GetLineSpan(); bool at = d.Location != Location.None;
        return new Problem
        {
            Id = d.Id, Text = d.Id + ": " + d.GetMessage(System.Globalization.CultureInfo.InvariantCulture),
            Line = at ? s.StartLinePosition.Line + 1 : 0, Col = s.StartLinePosition.Character + 1, EndLine = at ? s.EndLinePosition.Line + 1 : 0, EndCol = s.EndLinePosition.Character + 1,
        };
    }

    public static string Runtime(Exception e)
    {
        while (e is System.Reflection.TargetInvocationException or AggregateException or TypeInitializationException && e.InnerException != null) e = e.InnerException;
        return e switch
        {
            Support.LimitException { Message: "рекурсія" } => "Stack overflow. The method keeps calling itself and never stops.",
            Support.LimitException { Message: "час вийшов" } => "Time limit exceeded. The program ran too long, most likely an infinite loop.",
            Support.LimitException => "Output limit exceeded. The program prints too much, most likely an infinite loop.",
            _ => $"Unhandled exception. {e.GetType().FullName}: {e.Message}",
        };
    }
}
