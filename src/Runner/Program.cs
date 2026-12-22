using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;
using System.Text.Json;

[SupportedOSPlatform("browser")]
public partial class Program
{
    public static void Main() { }

    [JSExport]
    public static async Task<string> Run(string json)
    {
        var q = JsonSerializer.Deserialize(json, EngineJson.Default.Request);
        return JsonSerializer.Serialize(await Engine.Run(q), EngineJson.Default.Response);
    }
    /// Живий запуск: вивід летить на екран одразу, ReadLine зупиняє програму, доки не введуть рядок.
    [JSExport]
    public static async Task<string> Live(string json)
    {
        var q = JsonSerializer.Deserialize(json, EngineJson.Default.Request); q.Live = true;
        Engine.Write = Show; Engine.Read = Ask;
        return JsonSerializer.Serialize(await Engine.Run(q), EngineJson.Default.Response);
    }
    [JSImport("write", "trener")] private static partial void Show(string text);
    [JSImport("read", "trener")] private static partial string Ask(int what);
    [JSExport]
    public static string Check(string json) => JsonSerializer.Serialize(Engine.Check(JsonSerializer.Deserialize(json, EngineJson.Default.Request)), EngineJson.Default.Response);
    [JSExport]
    public static string Info(string json) => JsonSerializer.Serialize(Engine.Info(Read(json)), EngineJson.Default.Tip);
    [JSExport]
    public static string Sign(string json) => JsonSerializer.Serialize(Engine.Sign(Read(json)), EngineJson.Default.Signs);
    [JSExport]
    public static string Find(string json) => JsonSerializer.Serialize(Engine.Find(Read(json)), EngineJson.Default.Uses);
    [JSExport]
    public static string Format(string json) => JsonSerializer.Serialize(new Tip { Text = Engine.Format(Read(json).Code) }, EngineJson.Default.Tip);
    static Ask Read(string json) => JsonSerializer.Deserialize(json, EngineJson.Default.Ask);
    [JSExport]
    public static string Complete(string json) => JsonSerializer.Serialize(Engine.Complete(JsonSerializer.Deserialize(json, EngineJson.Default.Ask)), EngineJson.Default.Hints);
}
