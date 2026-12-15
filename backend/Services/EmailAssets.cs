using System.Reflection;

namespace RosiNedelcheva.Api.Services;

public sealed record EmailAsset(string Id, string FileName, string ContentType, byte[] Bytes);

public static class EmailAssets
{
    public static IReadOnlyList<EmailAsset> All { get; } =
    [
        Load("logo-rn", "logo-rn.png"),
        Load("instagram", "instagram.png"),
        Load("facebook", "facebook.png"),
        Load("tiktok", "tiktok.png")
    ];

    public static string ForBrowser(string html)
    {
        foreach (var asset in All)
        {
            var data = Convert.ToBase64String(asset.Bytes);
            html = html.Replace($"cid:{asset.Id}", $"data:{asset.ContentType};base64,{data}", StringComparison.Ordinal);
        }

        return html;
    }

    private static EmailAsset Load(string id, string file)
    {
        var name = $"email.{file}";
        using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(name)
            ?? throw new InvalidOperationException($"Липсва вградената картинка {file}.");
        using var buffer = new MemoryStream();
        stream.CopyTo(buffer);
        return new EmailAsset(id, file, "image/png", buffer.ToArray());
    }
}
