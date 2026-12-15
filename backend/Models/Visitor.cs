namespace RosiNedelcheva.Api.Models;

public class Visitor
{
    public int Id { get; set; }
    public string Token { get; set; } = string.Empty;
    public string? Session { get; set; }
    public DateTime FirstSeenAt { get; set; } = DateTime.UtcNow;
    public DateTime LastSeenAt { get; set; } = DateTime.UtcNow;
    public int Visits { get; set; }
    public int PageViews { get; set; }
    public string? FirstSource { get; set; }
    public string? LastSource { get; set; }
    public string? LandingPath { get; set; }
    public string? Device { get; set; }
    public string? Email { get; set; }
    public string? Name { get; set; }
    public string? CartStage { get; set; }
    public string? OrderNumber { get; set; }
}

public class VisitEvent
{
    public long Id { get; set; }
    public int VisitorId { get; set; }

    [System.Text.Json.Serialization.JsonIgnore]
    public Visitor? Visitor { get; set; }
    public string Session { get; set; } = string.Empty;
    public string Kind { get; set; } = "page";
    public string? Path { get; set; }
    public string? Detail { get; set; }
    public string? Source { get; set; }
    public DateTime At { get; set; } = DateTime.UtcNow;
}

public class VisitInput
{
    public string? Visitor { get; set; }
    public string? Session { get; set; }
    public string? Path { get; set; }
    public string? Title { get; set; }
    public string? Referrer { get; set; }
    public string? UtmSource { get; set; }
    public string? UtmMedium { get; set; }
    public string? UtmCampaign { get; set; }
    public bool Fbclid { get; set; }
    public bool Gclid { get; set; }
}

public class ForgetVisitorRequest
{
    public string? Visitor { get; set; }
}
