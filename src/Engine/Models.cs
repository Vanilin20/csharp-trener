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
}

public class Problem { public int Line { get; set; } public string Id { get; set; } public string Text { get; set; } public string Raw { get; set; } }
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
public partial class EngineJson : JsonSerializerContext { }
