using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.WebUtilities;

namespace RosiNedelcheva.Api.Services;

public class UnsubscribeTokens
{
    private readonly byte[] _key;

    public UnsubscribeTokens(IConfiguration configuration)
    {
        var secret = configuration["Auth:JwtKey"] ?? "dev-only-key-change-in-production-32b";
        _key = Encoding.UTF8.GetBytes("newsletter-unsubscribe:" + secret);
    }

    public string Create(string email)
    {
        var normalized = Encoding.UTF8.GetBytes(email.Trim().ToLowerInvariant());
        return $"{WebEncoders.Base64UrlEncode(normalized)}.{WebEncoders.Base64UrlEncode(HMACSHA256.HashData(_key, normalized))}";
    }

    public string? Read(string? token)
    {
        var parts = token?.Split('.') ?? [];
        if (parts.Length != 2) return null;
        try
        {
            var email = WebEncoders.Base64UrlDecode(parts[0]);
            var signature = WebEncoders.Base64UrlDecode(parts[1]);
            return CryptographicOperations.FixedTimeEquals(signature, HMACSHA256.HashData(_key, email))
                ? Encoding.UTF8.GetString(email)
                : null;
        }
        catch (FormatException)
        {
            return null;
        }
    }
}
