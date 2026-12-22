using System.Text.Json.Serialization;

/// Один тест: або ввід з клавіатури, або шматок коду Main, що користується класами учня.
public class Test { public string In { get; set; } public string Main { get; set; } public string Out { get; set; } }

public class Request
{
    public string Code { get; set; } = "";
    public bool Unity { get; set; }
    public string[] Need { get; set; } = [];
    public string[] Ban { get; set; } = [];
    public Test[] Tests { get; set; } = [];
    public long LimitMs { get; set; } = 4000;
    /// Запуск із живою консоллю: ReadLine чекає на людину.
    public bool Live { get; set; }
}

/// Рядки й стовпчики рахуються з 1. Line = 0: помилка не прив'язана до місця в коді учня.
public class Problem { public int Line { get; set; } public int Col { get; set; } public int EndLine { get; set; } public int EndCol { get; set; } public string Id { get; set; } public bool Warn { get; set; } public string Text { get; set; } public List<string> Using { get; set; } }

/// Запит підказки під час набору й один її рядок.
public class Ask { public string Code { get; set; } = ""; public int Pos { get; set; } public bool Unity { get; set; } }
public class Hint { public string Label { get; set; } public string Kind { get; set; } public string Detail { get; set; } public string Doc { get; set; } public string Using { get; set; } }
public class Hints { public int From { get; set; } public bool Full { get; set; } /* тут можна починати команду чи назву: доречні й заготовки на зразок cw */ public bool Open { get; set; } public List<Hint> List { get; set; } = []; }
/// Опис під курсором; усі згадки назви; параметри методу. Doc: ключ опису в docs.json.
public class Tip { public int From { get; set; } public int To { get; set; } public string Text { get; set; } public string Doc { get; set; } }
public class Uses { public string Name { get; set; } public int Home { get; set; } = -1; public List<int> At { get; set; } = []; }
public class Signs { public int At { get; set; } public int Arg { get; set; } public int Best { get; set; } public List<Sign> List { get; set; } = []; }
public class Sign { public string Name { get; set; } public List<string> Args { get; set; } = []; public List<string> Names { get; set; } = []; public string Doc { get; set; } public bool Index { get; set; } }
public class TestResult { public string In { get; set; } public string Main { get; set; } public string Expected { get; set; } public string Got { get; set; } public string Error { get; set; } public int Code { get; set; } public bool Ok { get; set; } }
public class Response
{
    /// "ok" | "compile" | "rules" | "fail"
    public string Status { get; set; }
    public List<Problem> Problems { get; set; } = [];
    public List<TestResult> Tests { get; set; } = [];
    /// Кольори за змістом: де, скільки символів, що це.
    public List<int> Paint { get; set; }
}

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase, PropertyNameCaseInsensitive = true, DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull)]
[JsonSerializable(typeof(Request))]
[JsonSerializable(typeof(Response))]
[JsonSerializable(typeof(Ask))]
[JsonSerializable(typeof(Hints))]
[JsonSerializable(typeof(Tip))]
[JsonSerializable(typeof(Uses))]
[JsonSerializable(typeof(Signs))]
public partial class EngineJson : JsonSerializerContext { }
