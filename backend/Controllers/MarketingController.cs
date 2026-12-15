using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using RosiNedelcheva.Api.Models;
using RosiNedelcheva.Api.Services;

namespace RosiNedelcheva.Api.Controllers;

[ApiController]
[Route("api")]
public class MarketingController : ControllerBase
{
    private readonly AppStore _store;
    private readonly ShopMail _shop;
    private readonly EmailTemplates _templates;
    private readonly UnsubscribeTokens _unsubscribe;
    private readonly IMemoryCache _cache;

    public MarketingController(AppStore store, ShopMail shop, EmailTemplates templates, UnsubscribeTokens unsubscribe, IMemoryCache cache)
    {
        _store = store;
        _shop = shop;
        _templates = templates;
        _unsubscribe = unsubscribe;
        _cache = cache;
    }

    [HttpGet("offers")]
    public ActionResult<PublicOffers> Offers()
    {
        var banner = _store.Banner();
        return Ok(new PublicOffers
        {
            Promotion = _store.ActivePromotion(),
            Banner = banner.IsActive ? banner : new SiteBanner()
        });
    }

    [HttpPost("promo/quote")]
    public ActionResult<QuoteResult> Quote([FromBody] QuoteRequest request)
    {
        if (request.Subtotal < 0)
        {
            return BadRequest(new { message = "Невалидна сума." });
        }

        return Ok(_store.Quote(request.Subtotal, request.Code, request.Items));
    }

    [HttpPost("newsletter")]
    public async Task<ActionResult> Subscribe([FromBody] SubscribeRequest request)
    {
        var email = request.Email?.Trim() ?? "";
        if (!email.Contains('@') || !email.Contains('.'))
        {
            return BadRequest(new { message = "Въведете валиден имейл." });
        }

        var subscriber = _store.AddSubscriber(email);

        // One letter per address every 10 minutes, so the form cannot flood someone's inbox.
        var throttle = $"newsletter-mail:{subscriber.Email}";
        if (_cache.TryGetValue(throttle, out _))
        {
            return Ok(new { sent = true });
        }

        _cache.Set(throttle, true, TimeSpan.FromMinutes(10));
        var sent = await _shop.Newsletter(subscriber.Email);
        if (!sent)
        {
            _cache.Remove(throttle);
        }

        return Ok(new { sent });
    }

    [HttpPost("newsletter/unsubscribe")]
    public ActionResult Unsubscribe([FromBody] UnsubscribeRequest request)
    {
        var email = _unsubscribe.Read(request.Token);
        if (email is null)
        {
            return BadRequest(new { message = "Линкът за отписване не е валиден." });
        }

        _store.RemoveSubscriber(email);
        return Ok(new { unsubscribed = true });
    }

    [Authorize(Roles = "Admin")]
    [HttpDelete("newsletter/{id:int}")]
    public ActionResult RemoveSubscriber(int id) =>
        _store.RemoveSubscriber(id) ? Ok(new { removed = true }) : NotFound();

    [Authorize(Roles = "Admin")]
    [HttpGet("promotions")]
    public ActionResult<IEnumerable<Promotion>> Promotions() => Ok(_store.Promotions());

    [Authorize(Roles = "Admin")]
    [HttpPost("promotions")]
    public ActionResult<Promotion> CreatePromotion([FromBody] Promotion item)
    {
        if (string.IsNullOrWhiteSpace(item.Name) || item.Percent is < 1 or > 90)
        {
            return BadRequest(new { message = "Име и процент между 1 и 90." });
        }

        return Ok(_store.AddPromotion(item));
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("promotions/{id:int}")]
    public ActionResult<Promotion> UpdatePromotion(int id, [FromBody] Promotion item)
    {
        var updated = _store.UpdatePromotion(id, item);
        return updated is null ? NotFound() : Ok(updated);
    }

    [Authorize(Roles = "Admin")]
    [HttpGet("promo-codes")]
    public ActionResult<IEnumerable<PromoCode>> Codes() => Ok(_store.PromoCodes());

    [Authorize(Roles = "Admin")]
    [HttpPost("promo-codes")]
    public ActionResult<PromoCode> CreateCode([FromBody] PromoCode item)
    {
        if (string.IsNullOrWhiteSpace(item.Code) || item.Percent is < 1 or > 90)
        {
            return BadRequest(new { message = "Код и процент между 1 и 90." });
        }

        return Ok(_store.AddPromoCode(item));
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("promo-codes/{id:int}")]
    public ActionResult<PromoCode> UpdateCode(int id, [FromBody] PromoCode item)
    {
        var updated = _store.UpdatePromoCode(id, item);
        return updated is null ? NotFound() : Ok(updated);
    }

    [Authorize(Roles = "Admin")]
    [HttpGet("banner")]
    public ActionResult<SiteBanner> Banner() => Ok(_store.Banner());

    [Authorize(Roles = "Admin")]
    [HttpPut("banner")]
    public ActionResult<SiteBanner> SaveBanner([FromBody] SiteBanner banner) => Ok(_store.UpdateBanner(banner));

    [Authorize(Roles = "Admin")]
    [HttpGet("newsletter")]
    public ActionResult<IEnumerable<Subscriber>> Newsletter() => Ok(_store.Subscribers());

    [Authorize(Roles = "Admin")]
    [HttpGet("campaigns")]
    public ActionResult<IEnumerable<EmailCampaign>> Campaigns() => Ok(_store.Campaigns());

    [Authorize(Roles = "Admin")]
    [HttpPost("campaigns")]
    public async Task<ActionResult<EmailCampaign>> Send([FromBody] CampaignRequest request)
    {
        var template = string.IsNullOrWhiteSpace(request.Template) ? "custom" : request.Template.Trim();
        if (template is not ("november-20" or "custom"))
        {
            return BadRequest(new { message = "Избери шаблон за писмото." });
        }

        string subject;
        string body;
        if (template == "november-20")
        {
            subject = _templates.NovemberOffer("abonat@example.com").Subject;
            body = $"{PromoCode.NovemberPercent}% до 31 декември, без код";
        }
        else
        {
            subject = request.Subject?.Trim() ?? "";
            body = request.Body?.Trim() ?? "";
            if (subject.Length == 0 || body.Length == 0)
            {
                return BadRequest(new { message = "Тема и текст са задължителни." });
            }
        }

        var subscribers = _store.Subscribers()
            .Select(item => item.Email.Trim().ToLowerInvariant())
            .Where(email => email.Contains('@'))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var campaign = new EmailCampaign
        {
            Subject = subject,
            Body = body,
            Recipients = 0,
            Status = subscribers.Count == 0 ? "empty" : "saved"
        };

        if (subscribers.Count == 0)
        {
            return Ok(_store.AddCampaign(campaign));
        }

        if (!_shop.CanSend)
        {
            return BadRequest(new { message = "Имейлът още не е свързан. Писмото не е изпратено." });
        }

        var sent = 0;
        foreach (var email in subscribers)
        {
            var rendered = template == "november-20"
                ? _templates.NovemberOffer(email)
                : _templates.CustomCampaign(email, subject, body);
            if (await _shop.Deliver(email, rendered)) sent++;
        }

        campaign.Recipients = sent;
        campaign.Status = sent == 0 ? "failed" : sent < subscribers.Count ? "partial" : "sent";
        return Ok(_store.AddCampaign(campaign));
    }
}

public class CampaignRequest
{
    public string? Template { get; set; }
    public string? Subject { get; set; }
    public string? Body { get; set; }
}

public class QuoteRequest
{
    public decimal Subtotal { get; set; }
    public string? Code { get; set; }
    public List<OrderLine>? Items { get; set; }
}

public class UnsubscribeRequest
{
    public string? Token { get; set; }
}

public class SubscribeRequest
{
    public string? Email { get; set; }
}
