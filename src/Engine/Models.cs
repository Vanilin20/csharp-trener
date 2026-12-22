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
public class Problem { public int Line { get; set; } public int Col { get; set; } public int EndLine { get; set; } public int EndCol { get; set; } public string Id { get; set; } public bool Warn { get; set; } public string Text { get; set; } }

/// Запит підказки під час набору й один її рядок.
public class Ask { public string Code { get; set; } = ""; public int Pos { get; set; } public bool Unity { get; set; } }
public class Hint { public string Label { get; set; } public string Kind { get; set; } public string Detail { get; set; } }
public class Hints { public int From { get; set; } public bool Full { get; set; } public List<Hint> List { get; set; } = []; }
public class TestResult { public string In { get; set; } public string Main { get; set; } public string Expected { get; set; } public string Got { get; set; } public string Error { get; set; } public bool Ok { get; set; } }
public class Response
{
    /// "ok" | "compile" | "rules" | "fail"
    public string Status { get; set; }
    public List<Problem> Problems { get; set; } = [];
    public List<TestResult> Tests { get; set; } = [];
}

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase, PropertyNameCaseInsensitive = true, DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull)]
[JsonSerializable(typeof(Request))]
[JsonSerializable(typeof(Response))]
[JsonSerializable(typeof(Ask))]
[JsonSerializable(typeof(Hints))]
public partial class EngineJson : JsonSerializerContext { }
