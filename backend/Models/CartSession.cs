namespace RosiNedelcheva.Api.Models;

public class CartSession
{
    public int Id { get; set; }
    public string Token { get; set; } = string.Empty;
    public string? VisitorToken { get; set; }
    public string Stage { get; set; } = "opened";
    public List<OrderLine> Items { get; set; } = [];
    public decimal Total { get; set; }
    public string? Email { get; set; }
    public string? Name { get; set; }
    public string? Phone { get; set; }
    public string? City { get; set; }
    public string? OrderNumber { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? OpenedAt { get; set; }
    public DateTime? AddedAt { get; set; }
    public DateTime? CheckoutAt { get; set; }
    public DateTime? ContactAt { get; set; }
    public DateTime? OrderedAt { get; set; }
    public int EmailsSent { get; set; }
    public DateTime? EmailedAt { get; set; }
    public int EmailOpens { get; set; }
    public DateTime? EmailOpenedAt { get; set; }
    public DateTime? EmailClickedAt { get; set; }
    public DateTime? TestSentAt { get; set; }
    public DateTime? TestOpenedAt { get; set; }
    public DateTime? TestClickedAt { get; set; }
}

public class CartEvent
{
    public string? Token { get; set; }
    public string? Visitor { get; set; }
    public string? Session { get; set; }
    public string? Event { get; set; }
    public List<OrderLine>? Items { get; set; }
    public string? Email { get; set; }
    public string? Name { get; set; }
    public string? Phone { get; set; }
    public string? City { get; set; }
}

public class CartEmailRequest
{
    public string? Template { get; set; }
    public string? Subject { get; set; }
    public string? Message { get; set; }
    public string? PromoCode { get; set; }
    public string? To { get; set; }
}
