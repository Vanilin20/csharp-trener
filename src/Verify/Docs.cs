using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Xml.Linq;

/// Короткі описи типів і методів для підказок редактора: беруться з файлів .NET, які лежать поруч із компілятором.
static class Docs
{
    const string Types = @"System\.(Console|ConsoleColor|ConsoleKey|ConsoleKeyInfo|Math|MathF|String|Char|Int32|Int64|Double|Decimal|Boolean|Single|Byte|Array|Object|Random|Convert|DateTime|DateOnly|TimeOnly|TimeSpan|DayOfWeek|Guid|Environment|Exception|ArgumentException|ArgumentNullException|ArgumentOutOfRangeException|InvalidOperationException|FormatException|OverflowException|DivideByZeroException|IndexOutOfRangeException|NullReferenceException|NotImplementedException|Enum|Nullable`1|Tuple|Lazy`1|IDisposable|IComparable|IComparable`1|IEquatable`1|Func`\d|Action|Action`\d|Predicate`1|EventHandler|EventArgs|StringComparison|StringSplitOptions|BitConverter|Type|GC)"
        + @"|System\.Text\.(Encoding|StringBuilder|CodePagesEncodingProvider)|System\.Collections\.Generic\.(List`1|Dictionary`2|HashSet`1|SortedSet`1|Queue`1|Stack`1|LinkedList`1|LinkedListNode`1|SortedDictionary`2|SortedList`2|PriorityQueue`2|KeyValuePair`2|IEnumerable`1|IEnumerator`1|IList`1|ICollection`1|IDictionary`2|IComparer`1|KeyNotFoundException)"
        + @"|System\.Collections\.(IEnumerable|IEnumerator|ArrayList|Hashtable)|System\.Linq\.(Enumerable|IGrouping`2|ILookup`2|IOrderedEnumerable`1)|System\.IO\.(File|Directory|Path|FileInfo|StreamReader|StreamWriter|StringReader|StringWriter|TextReader|TextWriter|FileStream|FileMode|IOException|FileNotFoundException)"
        + @"|System\.Threading\.(Thread|CancellationToken|CancellationTokenSource|Interlocked|SemaphoreSlim|Monitor)|System\.Threading\.Tasks\.(Task|Task`1|Parallel)|System\.Diagnostics\.(Stopwatch|Debug)|System\.Globalization\.(CultureInfo|NumberStyles)|System\.Text\.RegularExpressions\.(Regex|Match)|System\.Text\.Json\.JsonSerializer|System\.Numerics\.BigInteger";

    public static void Write(string file)
    {
        var res = new SortedDictionary<string, string>(StringComparer.Ordinal); var mine = new Regex($@"^(T:({Types})|[MPFE]:({Types})\.[^.(]+(\(.*)?)$");
        foreach (var x in new[] { "System.Runtime", "System.Console", "System.Collections", "System.Collections.NonGeneric", "System.Linq", "System.Threading", "System.Threading.Thread", "System.Threading.Tasks.Parallel", "System.Text.Encoding.Extensions", "System.Text.Encoding.CodePages", "System.Text.RegularExpressions", "System.Text.Json", "System.Runtime.Numerics", "System.Runtime.InteropServices", "System.Diagnostics.TraceSource" })
        {
            var path = Path.Combine(Engine.RefDir, x + ".xml"); if (!File.Exists(path)) continue;
            foreach (var m in XDocument.Load(path).Descendants("member"))
            {
                var id = (string)m.Attribute("name"); if (id == null || res.ContainsKey(id) || !mine.IsMatch(id) || m.Element("summary") is not { } s) continue;
                var text = Regex.Replace(string.Concat(s.Nodes().Select(Plain)), @"\s+", " ").Trim(); if (text == "") continue;
                int end = text.Length > 150 ? text.IndexOf(". ", StringComparison.Ordinal) : -1; res[id] = end > 0 ? text[..(end + 1)] : text;
            }
        }
        File.WriteAllText(file, JsonSerializer.Serialize(res, new JsonSerializerOptions { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping }));
    }
    static string Plain(XNode n) => n switch
    {
        XText t => t.Value, XElement { Name.LocalName: "paramref" or "typeparamref" } p => (string)p.Attribute("name"), XElement { HasElements: false } e when e.Value == "" => Last((string)e.Attribute("cref") ?? (string)e.Attribute("langword") ?? ""), XElement e => string.Concat(e.Nodes().Select(Plain)), _ => "",
    };
    static string Last(string s) { s = s.Split('(')[0]; return Regex.Replace(s[(s.LastIndexOf(s.StartsWith("T:") || !s.Contains(':') ? '.' : ':') + 1)..], @"^System\.|`+\d+", ""); }
}
