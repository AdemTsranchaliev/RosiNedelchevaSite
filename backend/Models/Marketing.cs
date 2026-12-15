namespace RosiNedelcheva.Api.Models;

public class Promotion
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int Percent { get; set; }
    public DateTime StartsAt { get; set; }
    public DateTime EndsAt { get; set; }
    public bool IsActive { get; set; } = true;
    public List<int> ProductIds { get; set; } = [];
}

public class PromoCode
{
    public const string NewsletterCode = "GRIZHA15";
    public const int NewsletterPercent = 15;
    public const string NovemberCode = "NOEMVRI20";
    public const int NovemberPercent = 20;
    public const string NovemberName = "Ноември";
    // 23:59 на 31 декември в България (EET, UTC+2).
    public static readonly DateTime NovemberEndsAt = new(2026, 12, 31, 21, 59, 59, DateTimeKind.Utc);

    public int Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public int Percent { get; set; }
    public int Used { get; set; }
    public int MaxUses { get; set; } = 100;
    public DateTime? ExpiresAt { get; set; }
    public bool IsActive { get; set; } = true;
}

public class SiteBanner
{
    public string Text { get; set; } = string.Empty;
    public string Href { get; set; } = "/karti";
    public bool IsActive { get; set; }
}

public class Subscriber
{
    public int Id { get; set; }
    public string Email { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class EmailCampaign
{
    public int Id { get; set; }
    public string Subject { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public int Recipients { get; set; }
    public string Status { get; set; } = "saved";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class CourierSettings
{
    public bool UseDemo { get; set; } = true;
    public string Username { get; set; } = "iasp-dev";
    public string Password { get; set; } = "1Asp-dev";
    public string SenderName { get; set; } = "ЕР Терапи ЕООД";
    public string SenderPhone { get; set; } = "";
    public string City { get; set; } = "Пазарджик";
    public string PostCode { get; set; } = "4400";
    public string Street { get; set; } = "ул. Хаджи Поптилев";
    public string StreetNumber { get; set; } = "1";
    public double Weight { get; set; } = 1;
    public string Description { get; set; } = "Терапевтични карти";
    public string BoxNowClientId { get; set; } = "";
    public string BoxNowClientSecret { get; set; } = "";
    public string BoxNowApiUrl { get; set; } = "https://api-production.boxnow.bg";
    public string BoxNowPartnerId { get; set; } = "";
    public string BoxNowWarehouseId { get; set; } = "";
    public int BoxNowCompartmentSize { get; set; } = 1;
}

public class PublicOffers
{
    public Promotion? Promotion { get; set; }
    public SiteBanner Banner { get; set; } = new();
    public QuoteResult? Quote { get; set; }
}

public class QuoteResult
{
    public bool Ok { get; set; }
    public string Message { get; set; } = string.Empty;
    public int Percent { get; set; }
    public string? Code { get; set; }
    public decimal Subtotal { get; set; }
    public decimal Total { get; set; }
}
