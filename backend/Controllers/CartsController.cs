using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RosiNedelcheva.Api.Models;
using RosiNedelcheva.Api.Services;

namespace RosiNedelcheva.Api.Controllers;

[ApiController]
[Route("api/carts")]
public partial class CartsController : ControllerBase
{
    private static readonly HashSet<string> Events = ["open", "add", "update", "checkout", "contact"];
    private readonly AppStore _store;
    private readonly MailService _mail;
    private readonly EmailTemplates _templates;
    private readonly VisitorStore _visitors;
    private readonly ILogger<CartsController> _logger;

    public CartsController(AppStore store, MailService mail, EmailTemplates templates, VisitorStore visitors, ILogger<CartsController> logger)
    {
        _store = store;
        _visitors = visitors;
        _mail = mail;
        _templates = templates;
        _logger = logger;
    }

    [HttpPost("track")]
    public async Task<ActionResult> Track([FromBody] CartEvent input)
    {
        if (!IsToken(input.Token) || input.Event is null || !Events.Contains(input.Event))
        {
            return BadRequest(new { message = "Невалидно събитие." });
        }

        var cart = _store.TrackCart(input);
        if (cart is not null && VisitorStore.IsToken(input.Visitor))
        {
            await _visitors.Note(input.Visitor, input.Session, VisitKind(input.Event), Summary(cart), cart.Email, cart.Name, cart.Stage);
        }

        return NoContent();
    }

    [HttpGet("restore/{token}")]
    public ActionResult Restore(string token)
    {
        if (!IsToken(token)) return NotFound();
        var test = token.StartsWith(AppStore.TestTokenPrefix, StringComparison.Ordinal);
        var cart = _store.CartByToken(test ? token[AppStore.TestTokenPrefix.Length..] : token);
        if (cart is null) return NotFound();
        if (test || cart.EmailedAt is not null) _store.NoteCartEmailEvent(token, click: true);
        if (!test && (cart.Stage == "ordered" || cart.Items.Count == 0)) return NotFound();
        return Ok(new
        {
            items = cart.Items.Select(item => new { item.ProductId, item.Title, item.Quantity })
        });
    }

    private static readonly byte[] Pixel = Convert.FromBase64String("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7");

    [HttpGet("o/{token}.gif")]
    public async Task<ActionResult> Opened(string token)
    {
        Response.Headers.CacheControl = "no-store, no-cache, must-revalidate, max-age=0";
        Response.Headers.Pragma = "no-cache";
        if (IsToken(token))
        {
            var cart = _store.NoteCartEmailEvent(token, click: false);
            if (cart is not null && !token.StartsWith(AppStore.TestTokenPrefix, StringComparison.Ordinal))
            {
                await _visitors.Note(cart.VisitorToken, null, "email-open", "Отвори писмото за количката", create: false);
            }
        }

        return File(Pixel, "image/gif");
    }

    [Authorize(Roles = "Admin")]
    [HttpGet]
    public ActionResult<IEnumerable<CartSession>> List([FromQuery] int days = 90) =>
        Ok(_store.Carts(Math.Clamp(days, 1, 365)));

    [Authorize(Roles = "Admin")]
    [HttpGet("{id:int}")]
    public ActionResult<CartSession> One(int id) => _store.Cart(id) is { } cart ? Ok(cart) : NotFound();

    [Authorize(Roles = "Admin")]
    [HttpGet("{id:int}/email")]
    public ActionResult Preview(int id, [FromQuery] string? subject, [FromQuery] string? message, [FromQuery] string? promoCode, [FromQuery] string? template)
    {
        var cart = _store.Cart(id);
        if (cart is null) return NotFound();
        if (!KnownTemplate(template, out var kind))
        {
            return BadRequest(new { message = "Избери шаблон за писмото." });
        }

        var email = RenderCartEmail(cart, subject, message, promoCode, kind, track: null);
        return Ok(new { email.Subject, Html = EmailAssets.ForBrowser(email.Html) });
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("{id:int}/email")]
    public async Task<ActionResult<CartSession>> Email(int id, [FromBody] CartEmailRequest request)
    {
        var cart = _store.Cart(id);
        if (cart is null) return NotFound();
        if (string.IsNullOrWhiteSpace(cart.Email))
        {
            return BadRequest(new { message = "Тази количка няма имейл." });
        }

        if (cart.Stage == "ordered")
        {
            return BadRequest(new { message = "Тази количка вече е поръчана." });
        }

        if (!_mail.IsConfigured)
        {
            return BadRequest(new { message = "Имейлът не е свързан. Добавете Mail:ConnectionString в настройките." });
        }

        if (!KnownTemplate(request.Template, out var kind))
        {
            return BadRequest(new { message = "Избери шаблон за писмото." });
        }

        var email = RenderCartEmail(cart, request.Subject, request.Message, request.PromoCode, kind, "live");
        try
        {
            await _mail.SendAsync(cart.Email, email.Subject, email.Html);
        }
        catch (Exception exception)
        {
            _logger.LogError(exception, "Cart recovery email failed for cart {Id}", id);
            return BadRequest(new { message = "Писмото не излезе: " + exception.Message });
        }

        var updated = _store.MarkCartEmailed(id);
        await _visitors.Note(cart.VisitorToken, null, "email", email.Subject, create: false);
        return Ok(updated);
    }

    private static string VisitKind(string kind) => kind switch
    {
        "open" => "cart-open",
        "add" => "cart-add",
        "update" => "cart-update",
        _ => kind
    };

    [Authorize(Roles = "Admin")]
    [HttpPost("{id:int}/test-email")]
    public async Task<ActionResult<CartSession>> TestEmail(int id, [FromBody] CartEmailRequest request)
    {
        var cart = _store.Cart(id);
        if (cart is null) return NotFound();
        var to = request.To?.Trim() ?? "";
        if (!to.Contains('@') || !to.Contains('.'))
        {
            return BadRequest(new { message = "Въведи имейл за теста." });
        }

        if (!_mail.IsConfigured)
        {
            return BadRequest(new { message = "Имейлът не е свързан. Добавете Mail:ConnectionString в настройките." });
        }

        if (!KnownTemplate(request.Template, out var kind))
        {
            return BadRequest(new { message = "Избери шаблон за писмото." });
        }

        var email = RenderCartEmail(cart, request.Subject, request.Message, request.PromoCode, kind, "test");
        try
        {
            await _mail.SendAsync(to, email.Subject, email.Html);
        }
        catch (Exception exception)
        {
            _logger.LogError(exception, "Cart recovery test email failed for cart {Id}", id);
            return BadRequest(new { message = "Тестовото писмо не излезе: " + exception.Message });
        }

        return Ok(_store.MarkCartTested(id));
    }

    private RenderedEmail RenderCartEmail(CartSession cart, string? subject, string? message, string? promoCode, string template, string? track)
    {
        if (template == "sale-20")
        {
            return _templates.CartRecovery(cart, null, null, null, null, track, "sale-20");
        }

        return _templates.CartRecovery(cart, subject, message, promoCode, CodePercent(promoCode), track, template);
    }

    private static bool KnownTemplate(string? template, out string kind)
    {
        kind = string.IsNullOrWhiteSpace(template) ? "saved" : template.Trim();
        return kind is "saved" or "custom" or "sale-20";
    }

    private int? CodePercent(string? code)
    {
        if (string.IsNullOrWhiteSpace(code)) return null;
        var key = code.Trim().ToUpperInvariant();
        return _store.PromoCodes().FirstOrDefault(item => item.Code.ToUpperInvariant() == key)?.Percent
            ?? (key == PromoCode.NewsletterCode ? PromoCode.NewsletterPercent : null);
    }

    private static string Summary(CartSession cart)
    {
        if (cart.Items.Count == 0) return "Празна количка";
        var goods = string.Join(", ", cart.Items.Select(item => $"{item.Title} × {item.Quantity}"));
        return $"{goods} · {cart.Total.ToString("0.00", System.Globalization.CultureInfo.InvariantCulture).Replace('.', ',')} €";
    }

    private static bool IsToken(string? value) => value is not null && TokenPattern().IsMatch(value);

    [GeneratedRegex("^[A-Za-z0-9_-]{16,64}$")]
    private static partial Regex TokenPattern();
}
