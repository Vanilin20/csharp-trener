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
    [JSExport]
    public static string Check(string json) => JsonSerializer.Serialize(Engine.Check(JsonSerializer.Deserialize(json, EngineJson.Default.Request)), EngineJson.Default.Response);
    [JSExport]
    public static string Complete(string json) => JsonSerializer.Serialize(Engine.Complete(JsonSerializer.Deserialize(json, EngineJson.Default.Ask)), EngineJson.Default.Hints);
}
