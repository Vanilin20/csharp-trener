using System.Reflection.Metadata;
using System.Reflection.Metadata.Ecma335;
using Microsoft.CodeAnalysis;

/// Помилки так, як їх показує Visual Studio: англійською, з кодом і точним місцем.
static class Explain
{
    public static Problem From(Diagnostic d)
    {
        var s = d.Location.GetLineSpan(); bool at = d.Location != Location.None;
        return new Problem
        {
            Id = d.Id, Warn = d.Severity == DiagnosticSeverity.Warning, Text = d.Id + ": " + d.GetMessage(System.Globalization.CultureInfo.InvariantCulture),
            Line = at ? s.StartLinePosition.Line + 1 : 0, Col = s.StartLinePosition.Character + 1, EndLine = at ? s.EndLinePosition.Line + 1 : 0, EndCol = s.EndLinePosition.Character + 1,
        };
    }

    public const string File = "Program.cs";

    /// Дані про рядки останньої збірки. У браузері .NET сам їх не читає, тож шукаємо рядок за місцем у коді методу.
    public static byte[] Marks;

    /// Рядки коду учня, через які йшов виняток, як у справжній консолі.
    static string Trace(Exception e)
    {
        if (Marks == null) return "";
        var sb = new System.Text.StringBuilder(); int n = 0;
        try
        {
            using var box = MetadataReaderProvider.FromPortablePdbStream(new MemoryStream(Marks)); var pdb = box.GetMetadataReader();
            foreach (var f in new System.Diagnostics.StackTrace(e, false).GetFrames())
            {
                var m = f.GetMethod(); if (m?.DeclaringType == null || m.Module.Assembly.GetName().Name is not { Length: 33 } || n >= 8) continue;
                int at = f.GetILOffset(), line = 0;
                foreach (var p in pdb.GetMethodDebugInformation(MetadataTokens.MethodDefinitionHandle(m.MetadataToken & 0xFFFFFF)).GetSequencePoints())
                    if (!p.IsHidden && (p.Offset <= at || line == 0) && pdb.GetString(pdb.GetDocument(p.Document).Name) == File) line = p.StartLine;
                if (line == 0) continue;
                string Clean(string s) => System.Text.RegularExpressions.Regex.Match(s ?? "", @"^<(\w+)>\$?(?:g__(\w+))?") is { Success: true } x ? x.Groups[x.Groups[2].Success ? 2 : 1].Value : s;
                bool move = m.Name == "MoveNext"; string name = Clean(move ? m.DeclaringType.Name : m.Name), type = Clean((move ? m.DeclaringType.DeclaringType : m.DeclaringType)?.Name);
                sb.Append("\n   at ").Append(type == null || type.Contains('<') ? "" : type + ".").Append(name).Append('(').Append(move ? "" : string.Join(", ", m.GetParameters().Select(p => p.ParameterType.Name + " " + p.Name))).Append(") in ").Append(File).Append(":line ").Append(line); n++;
            }
        }
        catch { }
        return sb.ToString();
    }

    public static Exception Inner(Exception e)
    {
        while (e is System.Reflection.TargetInvocationException or AggregateException or TypeInitializationException && e.InnerException != null) e = e.InnerException; return e;
    }

    public static string Runtime(Exception e)
    {
        return e switch
        {
            Support.LimitException { Message: "рекурсія" } => "Stack overflow. The method keeps calling itself and never stops.",
            Support.LimitException { Message: "час вийшов" } => "Time limit exceeded. The program ran too long, most likely an infinite loop.",
            Support.LimitException => "Output limit exceeded. The program prints too much, most likely an infinite loop.",
            _ => $"Unhandled exception. {e.GetType().FullName}: {e.Message}{Trace(e)}",
        };
    }
}
