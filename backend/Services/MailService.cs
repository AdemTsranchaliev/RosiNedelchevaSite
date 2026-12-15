using System.Net;
using System.Net.Mail;
using System.Net.Mime;
using System.Text;
using Azure;
using Azure.Communication.Email;
using RosiNedelcheva.Api.Models;

namespace RosiNedelcheva.Api.Services;

public class MailService
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<MailService> _logger;

    public MailService(IConfiguration configuration, ILogger<MailService> logger)
    {
        _configuration = configuration;
        _logger = logger;
    }

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(_configuration["Mail:ConnectionString"])
        || !string.IsNullOrWhiteSpace(_configuration["Mail:Host"]);

    public Task SendAsync(string to, string subject, string html) =>
        SendAsync(to, subject, html, [], inlineAssets: true);

    public async Task SendAsync(string to, string subject, string html, IReadOnlyList<MailAttachment> attachments, bool inlineAssets)
    {
        var connection = _configuration["Mail:ConnectionString"];
        if (!string.IsNullOrWhiteSpace(connection))
        {
            await SendAzureAsync(connection, to, subject, html, attachments, inlineAssets);
            return;
        }

        await SendSmtpAsync(to, subject, html, attachments, inlineAssets);
    }

    private async Task SendAzureAsync(string connection, string to, string subject, string html, IReadOnlyList<MailAttachment> attachments, bool inlineAssets)
    {
        var from = _configuration["Mail:From"] ?? "rosi@rosinedelcheva.com";
        var fromName = _configuration["Mail:FromName"] ?? "Росица Неделчева";
        var replyTo = _configuration["Mail:ReplyTo"];
        var client = new EmailClient(connection);
        var message = new EmailMessage(from, to, new EmailContent(subject) { Html = html });
        foreach (var asset in inlineAssets ? EmailAssets.All : Array.Empty<EmailAsset>())
        {
            message.Attachments.Add(new EmailAttachment(asset.FileName, asset.ContentType, BinaryData.FromBytes(asset.Bytes))
            {
                ContentId = asset.Id
            });
        }

        foreach (var file in attachments)
        {
            message.Attachments.Add(new EmailAttachment(file.FileName, file.ContentType, BinaryData.FromBytes(file.Bytes)));
        }

        if (!string.IsNullOrWhiteSpace(replyTo))
        {
            message.ReplyTo.Add(new EmailAddress(replyTo, fromName));
        }

        try
        {
            await client.SendAsync(WaitUntil.Started, message);
        }
        catch (RequestFailedException exception)
        {
            _logger.LogError(exception, "Azure email was rejected for {To}", to);
            throw new InvalidOperationException(exception.Message, exception);
        }

        _logger.LogInformation("Mail sent to {To} with subject {Subject}", to, subject);
    }

    private async Task SendSmtpAsync(string to, string subject, string html, IReadOnlyList<MailAttachment> attachments, bool inlineAssets)
    {
        var host = _configuration["Mail:Host"];
        if (string.IsNullOrWhiteSpace(host))
        {
            throw new InvalidOperationException("Имейлът не е свързан. Добавете Mail:ConnectionString в настройките.");
        }

        var port = int.TryParse(_configuration["Mail:Port"], out var parsed) ? parsed : 587;
        var from = _configuration["Mail:From"] ?? "rosi@rosinedelcheva.com";
        var fromName = _configuration["Mail:FromName"] ?? "Росица Неделчева";
        var user = _configuration["Mail:User"];
        var password = _configuration["Mail:Password"];

        using var message = new MailMessage
        {
            From = new MailAddress(from, fromName),
            Subject = subject
        };
        message.To.Add(to);
        var view = AlternateView.CreateAlternateViewFromString(html, Encoding.UTF8, "text/html");
        foreach (var asset in inlineAssets ? EmailAssets.All : Array.Empty<EmailAsset>())
        {
            var resource = new LinkedResource(new MemoryStream(asset.Bytes), asset.ContentType)
            {
                ContentId = asset.Id,
                TransferEncoding = TransferEncoding.Base64
            };
            view.LinkedResources.Add(resource);
        }

        message.AlternateViews.Add(view);
        foreach (var file in attachments)
        {
            var attachment = new Attachment(new MemoryStream(file.Bytes), file.FileName, file.ContentType);
            attachment.NameEncoding = Encoding.UTF8;
            message.Attachments.Add(attachment);
        }

        using var client = new SmtpClient(host, port)
        {
            EnableSsl = port != 25,
            Timeout = 12000,
            DeliveryMethod = SmtpDeliveryMethod.Network
        };
        if (!string.IsNullOrWhiteSpace(user))
        {
            client.Credentials = new NetworkCredential(user, password);
        }

        await client.SendMailAsync(message);
        _logger.LogInformation("Mail sent to {To} with subject {Subject}", to, subject);
    }
}

public sealed record MailAttachment(string FileName, string ContentType, byte[] Bytes);

public class ShopMail
{
    private readonly MailService _mail;
    private readonly EmailTemplates _templates;
    private readonly IConfiguration _configuration;
    private readonly ILogger<ShopMail> _logger;

    public ShopMail(MailService mail, EmailTemplates templates, IConfiguration configuration, ILogger<ShopMail> logger)
    {
        _mail = mail;
        _templates = templates;
        _configuration = configuration;
        _logger = logger;
    }

    public Task OrderPlaced(ShopOrder order)
    {
        var admin = _templates.Order(order, "admin");
        var sends = new List<Task> { Send(order.Email, _templates.Order(order, "received")) };
        foreach (var inbox in OrderInboxes())
        {
            sends.Add(Send(inbox, admin));
        }

        return Task.WhenAll(sends);
    }

    public Task OrderStatus(ShopOrder order, string status)
    {
        if (status is not ("confirmed" or "shipped" or "completed" or "unclaimed" or "returned" or "cancelled"))
        {
            return Task.CompletedTask;
        }

        return Send(order.Email, _templates.Order(order, status));
    }

    public RenderedEmail OfficeReminder(ShopOrder order) => _templates.Order(order, "at-office");

    public Task Welcome(string name, string email)
    {
        var message = _templates.Welcome(name);
        return Send(email, message);
    }

    public Task<bool> Newsletter(string email)
    {
        var message = _templates.Newsletter(email);
        return Send(email, message);
    }

    public bool CanSend => _mail.IsConfigured;

    public Task<bool> Deliver(string email, RenderedEmail message) => Send(email, message);

    public Task Contact(ContactMessage message) => Task.WhenAll(
        Send(message.Email, _templates.ContactThanks(message.Name, message.Topic)),
        Send(Inbox(), _templates.ContactAdmin(message.Name, message.Email, "", message.Topic, message.Message)));

    private IEnumerable<string> OrderInboxes()
    {
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var list = new List<string>();
        void Add(string? raw)
        {
            if (string.IsNullOrWhiteSpace(raw)) return;
            foreach (var part in raw.Split(new[] { ',', ';' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                if (part.Contains('@') && seen.Add(part)) list.Add(part);
            }
        }

        var notify = _configuration["Mail:OrderNotify"];
        if (!string.IsNullOrWhiteSpace(notify)) Add(notify);
        else Add(Inbox());

        Add("rosiinedelcheva@gmail.com");
        return list;
    }

    private string? Inbox()
    {
        var reply = _configuration["Mail:ReplyTo"];
        if (!string.IsNullOrWhiteSpace(reply)) return reply.Trim();
        var admin = _configuration["Auth:AdminEmail"];
        return string.IsNullOrWhiteSpace(admin) ? null : admin.Trim();
    }

    private async Task<bool> Send(string? to, RenderedEmail email)
    {
        if (!_mail.IsConfigured || string.IsNullOrWhiteSpace(to) || !to.Contains('@')) return false;
        try
        {
            await _mail.SendAsync(to.Trim(), email.Subject, email.Html);
            return true;
        }
        catch (Exception exception)
        {
            _logger.LogWarning(exception, "Mail {Template} was not sent to {To}", email.Id, to);
            return false;
        }
    }
}
