using System.Globalization;
using System.Net.Mail;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RosiNedelcheva.Api.Models;
using RosiNedelcheva.Api.Services;

namespace RosiNedelcheva.Api.Controllers;

[ApiController]
[Authorize(Roles = "Admin")]
[Route("api/audit")]
public class AuditController : ControllerBase
{
    private const string XlsxType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    private readonly AppStore _store;
    private readonly NapAuditService _audit;
    private readonly MailService _mail;
    private readonly ILogger<AuditController> _logger;

    public AuditController(AppStore store, NapAuditService audit, MailService mail, ILogger<AuditController> logger)
    {
        _store = store;
        _audit = audit;
        _mail = mail;
        _logger = logger;
    }

    [HttpGet("settings")]
    public ActionResult Settings() => Ok(new { settings = _store.Audit(), mailConfigured = _mail.IsConfigured });

    [HttpPut("settings")]
    public ActionResult SaveSettings([FromBody] AuditSettings input)
    {
        if (input.VatRate is < 0 or > 100)
        {
            return BadRequest(new { message = "ДДС ставката трябва да е цяло число от 0 до 100." });
        }

        var settings = new AuditSettings
        {
            Eik = (input.Eik ?? "").Trim(),
            VatNumber = (input.VatNumber ?? "").Trim().ToUpperInvariant(),
            EShopNumber = (input.EShopNumber ?? "").Trim(),
            DomainName = (input.DomainName ?? "").Trim(),
            ProcId = NapAuditService.NormalizeProcId(input.ProcId),
            VatRate = input.VatRate
        };
        _store.UpdateAudit(settings);

        string? problem = null;
        try
        {
            NapAuditService.Shop(settings);
        }
        catch (AuditException exception)
        {
            problem = exception.Message;
        }

        return Ok(new { settings, problem });
    }

    [HttpGet("file")]
    public ActionResult Download([FromQuery] string? from, [FromQuery] string? to, [FromQuery] string? kind)
    {
        if (!TryPeriod(from, to, out var start, out var end, out var error))
        {
            return BadRequest(new { message = error });
        }

        AuditBundle bundle;
        try
        {
            bundle = _audit.Build(start, end);
        }
        catch (AuditException exception)
        {
            return BadRequest(new { message = exception.Message });
        }

        return (kind ?? "xml").ToLowerInvariant() switch
        {
            "xlsx" => File(bundle.Xlsx, XlsxType, bundle.XlsxName),
            "both" => File(NapAuditService.Zip(bundle), "application/zip", $"НАП-{start:yyyy-MM}.zip"),
            _ => File(bundle.Xml, "application/xml", bundle.XmlName)
        };
    }

    [HttpPost("send")]
    public async Task<ActionResult> Send([FromBody] AuditSendRequest request)
    {
        var email = request.Email?.Trim() ?? "";
        if (!IsEmail(email))
        {
            return BadRequest(new { message = "Въведете валиден имейл на счетоводителя." });
        }

        if (!TryPeriod(request.From, request.To, out var start, out var end, out var error))
        {
            return BadRequest(new { message = error });
        }

        if (!_mail.IsConfigured)
        {
            return BadRequest(new { message = "Пощата на магазина не е настроена. Свалете двата файла и ги изпратете ръчно." });
        }

        AuditBundle bundle;
        try
        {
            bundle = _audit.Build(start, end);
        }
        catch (AuditException exception)
        {
            return BadRequest(new { message = exception.Message });
        }

        try
        {
            await _mail.SendAsync(
                email,
                _audit.Subject(bundle),
                _audit.EmailHtml(bundle),
                [
                    new MailAttachment(bundle.XmlName, "application/xml", bundle.Xml),
                    new MailAttachment(bundle.XlsxName, XlsxType, bundle.Xlsx)
                ],
                inlineAssets: false);
        }
        catch (Exception exception)
        {
            _logger.LogWarning(exception, "Audit files for {Month} were not sent", start.ToString("yyyy-MM", CultureInfo.InvariantCulture));
            return BadRequest(new { message = $"Писмото не тръгна: {exception.Message}" });
        }

        return Ok(new { sent = true, to = email, bundle.Sales, bundle.Returns });
    }

    private static bool IsEmail(string value)
    {
        if (value.Length is < 6 or > 320 || value.Any(char.IsWhiteSpace)) return false;
        try
        {
            var address = new MailAddress(value);
            var at = address.Address.LastIndexOf('@');
            return address.Address == value && at > 0 && address.Address.IndexOf('.', at) > at + 1 && !value.EndsWith('.');
        }
        catch (FormatException)
        {
            return false;
        }
    }

    private static bool TryPeriod(string? from, string? to, out DateOnly start, out DateOnly end, out string error)
    {
        start = default;
        end = default;
        error = "";
        if (!DateOnly.TryParseExact(from, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out start)
            || !DateOnly.TryParseExact(to, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out end))
        {
            error = "Изберете начална и крайна дата.";
            return false;
        }

        if (start > end)
        {
            error = "Началната дата е след крайната.";
            return false;
        }

        if (start.Year != end.Year || start.Month != end.Month)
        {
            error = "Периодът трябва да е в един и същ месец и година.";
            return false;
        }

        return true;
    }
}

public class AuditSendRequest
{
    public string? Email { get; set; }
    public string? From { get; set; }
    public string? To { get; set; }
}
