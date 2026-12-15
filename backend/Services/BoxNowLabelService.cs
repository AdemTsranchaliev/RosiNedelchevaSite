using System.Globalization;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using RosiNedelcheva.Api.Models;

namespace RosiNedelcheva.Api.Services;

public class BoxNowLabelService(IConfiguration configuration, ILogger<BoxNowLabelService> logger)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(30) };
    private static readonly SemaphoreSlim TokenGate = new(1, 1);
    private static string? CachedToken;
    private static string? CachedKey;
    private static DateTimeOffset CachedUntil;

    public async Task<Waybill> Create(CourierSettings settings, ShopOrder order, string? senderPhoneFallback = null)
    {
        if (!string.Equals(order.PaymentMethod, "card", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("BOX NOW се плаща само с карта.");
        }

        var account = Account(settings);
        if (!account.Ready)
        {
            throw new InvalidOperationException("Няма връзка с BOX NOW. Попълнете client id и secret в Куриери.");
        }

        if (string.IsNullOrWhiteSpace(account.WarehouseId))
        {
            throw new InvalidOperationException("Липсва номер на склада на BOX NOW.");
        }

        var lockerId = order.OfficeCode?.Trim() ?? "";
        if (lockerId.Length == 0 || !lockerId.All(char.IsDigit))
        {
            throw new InvalidOperationException("Поръчката няма избран автомат на BOX NOW.");
        }

        var senderPhone = InternationalPhone(settings.SenderPhone) ?? InternationalPhone(senderPhoneFallback);
        var senderEmail = First(configuration["Mail:ReplyTo"], configuration["Mail:From"]);
        if (senderPhone is null)
        {
            throw new InvalidOperationException("Телефонът на подателя трябва да е във формат +359. Попълнете го в Куриери.");
        }

        if (senderEmail.Length == 0 || !senderEmail.Contains('@'))
        {
            throw new InvalidOperationException("Липсва имейл на подателя за BOX NOW.");
        }

        var recipientPhone = InternationalPhone(order.Phone);
        if (order.CustomerName.Trim().Length == 0 || !order.Email.Contains('@') || recipientPhone is null)
        {
            throw new InvalidOperationException("Получателят трябва да има име, имейл и телефон във формат +359.");
        }

        var goods = Math.Max(0m, order.Total - order.Shipping);
        var weight = settings.Weight > 0 ? settings.Weight : 1;
        var size = account.CompartmentSize;
        var orderNumber = $"{order.Number}-{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}";
        if (orderNumber.Length > 80) orderNumber = orderNumber[^80..];
        var itemName = string.IsNullOrWhiteSpace(settings.Description) ? "Терапевтични карти" : settings.Description.Trim();
        if (itemName.Length > 1000) itemName = itemName[..1000];

        var payload = new
        {
            orderNumber,
            invoiceValue = "0.00",
            paymentMode = "prepaid",
            amountToBeCollected = "0.00",
            allowReturn = false,
            origin = new
            {
                contactNumber = senderPhone,
                contactEmail = senderEmail,
                contactName = settings.SenderName.Trim(),
                locationId = account.WarehouseId,
            },
            destination = new
            {
                contactNumber = recipientPhone,
                contactEmail = order.Email.Trim(),
                contactName = order.CustomerName.Trim(),
                locationId = lockerId,
            },
            items = new[]
            {
                new
                {
                    id = order.Number.Length <= 100 ? order.Number : order.Number[..100],
                    name = itemName,
                    value = goods.ToString("0.00", CultureInfo.InvariantCulture),
                    weight,
                    compartmentSize = size,
                },
            },
        };

        var json = await SendAsync(account, HttpMethod.Post, "/api/v1/delivery-requests", payload);
        var parcelId = json.RootElement.TryGetProperty("parcels", out var parcels)
            && parcels.ValueKind == JsonValueKind.Array
            && parcels.GetArrayLength() > 0
            && parcels[0].TryGetProperty("id", out var idNode)
            ? idNode.GetString()
            : null;
        if (string.IsNullOrWhiteSpace(parcelId))
        {
            throw new InvalidOperationException("BOX NOW не върна номер на пратка.");
        }

        var root = account.ApiUrl.TrimEnd('/');
        return new Waybill(
            parcelId,
            $"{root}/api/v1/parcels/{Uri.EscapeDataString(parcelId)}/label.pdf",
            "BOX NOW");
    }

    public async Task Cancel(CourierSettings settings, string parcelId)
    {
        var account = Account(settings);
        if (!account.Ready || string.IsNullOrWhiteSpace(parcelId)) return;
        try
        {
            await SendAsync(account, HttpMethod.Post, $"/api/v1/parcels/{Uri.EscapeDataString(parcelId.Trim())}:cancel", new { });
        }
        catch (InvalidOperationException exception) when (exception.Message.Contains("P420", StringComparison.Ordinal))
        {
            throw new InvalidOperationException("Пратката в BOX NOW вече не е нова и не може да се откаже.");
        }
    }

    public async Task<(byte[] Bytes, string ContentType)> Download(CourierSettings settings, string? labelUrl, string? parcelId)
    {
        var account = Account(settings);
        if (!account.Ready)
        {
            throw new InvalidOperationException("Няма връзка с BOX NOW.");
        }

        var url = labelUrl?.Trim() ?? "";
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) || !uri.Host.Contains("boxnow", StringComparison.OrdinalIgnoreCase))
        {
            if (string.IsNullOrWhiteSpace(parcelId))
            {
                throw new InvalidOperationException("Няма стикер от BOX NOW за тази товарителница.");
            }

            url = $"{account.ApiUrl.TrimEnd('/')}/api/v1/parcels/{Uri.EscapeDataString(parcelId.Trim())}/label.pdf";
        }

        var token = await TokenAsync(account);
        using var message = new HttpRequestMessage(HttpMethod.Get, url);
        message.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        message.Headers.TryAddWithoutValidation("X-PartnerID", account.PartnerId);
        using var response = await Http.SendAsync(message);
        if (!response.IsSuccessStatusCode)
        {
            throw new InvalidOperationException("Стикерът от BOX NOW не можа да се изтегли.");
        }

        return (await response.Content.ReadAsByteArrayAsync(), "application/pdf");
    }

    public static BoxNowAccount Account(CourierSettings settings)
    {
        var size = settings.BoxNowCompartmentSize is >= 1 and <= 3 ? settings.BoxNowCompartmentSize : 1;
        var api = string.IsNullOrWhiteSpace(settings.BoxNowApiUrl)
            ? "https://api-production.boxnow.bg"
            : settings.BoxNowApiUrl.Trim().TrimEnd('/');
        var clientId = settings.BoxNowClientId?.Trim() ?? "";
        var secret = settings.BoxNowClientSecret ?? "";
        return new BoxNowAccount(
            clientId.Length > 0 && !string.IsNullOrWhiteSpace(secret),
            api,
            clientId,
            secret,
            settings.BoxNowPartnerId?.Trim() ?? "",
            settings.BoxNowWarehouseId?.Trim() ?? "",
            size);
    }

    private async Task<JsonDocument> SendAsync(BoxNowAccount account, HttpMethod method, string path, object? body)
    {
        var token = await TokenAsync(account);
        using var message = new HttpRequestMessage(method, account.ApiUrl.TrimEnd('/') + path);
        message.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (!string.IsNullOrWhiteSpace(account.PartnerId))
        {
            message.Headers.TryAddWithoutValidation("X-PartnerID", account.PartnerId);
        }

        if (body is not null)
        {
            message.Content = JsonContent.Create(body, options: JsonOptions);
        }

        using var response = await Http.SendAsync(message);
        var text = await response.Content.ReadAsStringAsync();
        if (!response.IsSuccessStatusCode)
        {
            logger.LogWarning("BOX NOW {Path} failed with {Status}", path, (int)response.StatusCode);
            throw new InvalidOperationException(ErrorText(text));
        }

        return string.IsNullOrWhiteSpace(text) ? JsonDocument.Parse("{}") : JsonDocument.Parse(text);
    }

    private static async Task<string> TokenAsync(BoxNowAccount account)
    {
        var key = $"{account.ApiUrl}|{account.ClientId}";
        if (CachedToken is not null && CachedKey == key && DateTimeOffset.UtcNow < CachedUntil)
        {
            return CachedToken;
        }

        await TokenGate.WaitAsync();
        try
        {
            if (CachedToken is not null && CachedKey == key && DateTimeOffset.UtcNow < CachedUntil)
            {
                return CachedToken;
            }

            using var response = await Http.PostAsJsonAsync(
                account.ApiUrl.TrimEnd('/') + "/api/v1/auth-sessions",
                new { grant_type = "client_credentials", client_id = account.ClientId, client_secret = account.ClientSecret },
                JsonOptions);
            var text = await response.Content.ReadAsStringAsync();
            if (!response.IsSuccessStatusCode)
            {
                throw new InvalidOperationException(ErrorText(text, "BOX NOW не прие client id и secret."));
            }

            using var json = JsonDocument.Parse(text);
            var token = json.RootElement.TryGetProperty("access_token", out var node) ? node.GetString() : null;
            if (string.IsNullOrWhiteSpace(token))
            {
                throw new InvalidOperationException("BOX NOW не върна access token.");
            }

            var seconds = json.RootElement.TryGetProperty("expires_in", out var exp) && exp.TryGetDouble(out var value) ? value : 3600;
            CachedToken = token;
            CachedKey = key;
            CachedUntil = DateTimeOffset.UtcNow.AddSeconds(Math.Max(60, seconds - 90));
            return token;
        }
        finally
        {
            TokenGate.Release();
        }
    }

    private static string ErrorText(string body, string fallback = "BOX NOW върна грешка.")
    {
        try
        {
            using var json = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
            var code = json.RootElement.TryGetProperty("code", out var codeNode) ? codeNode.GetString() : null;
            var message = json.RootElement.TryGetProperty("message", out var messageNode) ? messageNode.GetString() : null;
            if (!string.IsNullOrWhiteSpace(code) && !string.IsNullOrWhiteSpace(message))
            {
                return $"BOX NOW {code}: {message}";
            }

            if (!string.IsNullOrWhiteSpace(code)) return $"BOX NOW {code}";
        }
        catch (JsonException)
        {
            /* The body is not JSON. */
        }

        var text = body.Trim();
        return text.Length == 0 ? fallback : text.Length > 240 ? text[..240] : text;
    }

    private static string? InternationalPhone(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var digits = new string(raw.Where(char.IsDigit).ToArray());
        if (digits.StartsWith("00", StringComparison.Ordinal)) digits = digits[2..];
        if (digits.StartsWith('0')) digits = digits[1..];
        if (digits.Length == 9) digits = "359" + digits;
        if (digits.Length < 11 || !digits.StartsWith("359", StringComparison.Ordinal)) return null;
        return "+" + digits;
    }

    private static string First(params string?[] values)
    {
        foreach (var value in values)
        {
            var text = value?.Trim();
            if (!string.IsNullOrWhiteSpace(text)) return text;
        }

        return "";
    }
}

public record BoxNowAccount(
    bool Ready,
    string ApiUrl,
    string ClientId,
    string ClientSecret,
    string PartnerId,
    string WarehouseId,
    int CompartmentSize);
