using RosiNedelcheva.Api.Models;

namespace RosiNedelcheva.Api.Services;

public class OrderNotices
{
    private readonly AppStore _store;
    private readonly MailService _mail;
    private readonly ShopMail _shop;
    private readonly EmailTemplates _templates;
    private readonly ILogger<OrderNotices> _logger;

    public OrderNotices(AppStore store, MailService mail, ShopMail shop, EmailTemplates templates, ILogger<OrderNotices> logger)
    {
        _store = store;
        _mail = mail;
        _shop = shop;
        _templates = templates;
        _logger = logger;
    }

    public async Task Announce(ShopOrder order, string status)
    {
        await _shop.OrderStatus(order, status);
        if (status != "completed" || !_mail.IsConfigured) return;

        foreach (var invite in _store.UnsentReviewInvites(order.Id))
        {
            try
            {
                var email = _templates.ReviewInvite(order, invite.ProductName, invite.Token);
                await _mail.SendAsync(invite.Email, email.Subject, email.Html);
                _store.MarkReviewInviteSent(invite.Id);
            }
            catch (Exception exception)
            {
                _logger.LogWarning(exception, "Review invite was not sent for order {OrderId}", order.Id);
            }
        }
    }

    public async Task RemindForReview(ShopOrder order, int step)
    {
        if (!_mail.IsConfigured || order.IsTest) return;
        var invites = _store.PendingReviewInvites(order.Id);
        if (invites.Count == 0) return;

        var sent = 0;
        foreach (var invite in invites)
        {
            try
            {
                var email = _templates.ReviewInvite(order, invite.ProductName, invite.Token, reminder: true, step: step);
                await _mail.SendAsync(invite.Email, email.Subject, email.Html);
                _store.MarkReviewInviteSent(invite.Id);
                sent++;
            }
            catch (Exception exception)
            {
                _logger.LogWarning(exception, "Automatic review reminder {Step} was not sent for order {OrderId}", step, order.Id);
            }
        }

        if (sent == 0) return;
        var note = step >= 2
            ? "Автоматично напомняне за отзив след 2 седмици."
            : "Автоматично напомняне за отзив след 1 седмица.";
        _store.AddOrderNote(order.Id, note);
        _logger.LogInformation("Review reminder {Step} sent for order {Number}", step, order.Number);
    }

    public async Task NotifyOfficeStay(ShopOrder order, int day)
    {
        if (!_mail.IsConfigured || order.IsTest) return;
        if (string.IsNullOrWhiteSpace(order.Email) || !order.Email.Contains('@')) return;

        var email = _templates.OfficeStay(order, day);
        await _mail.SendAsync(order.Email, email.Subject, email.Html);
        var note = day switch
        {
            >= 5 => "Изпратено напомняне: пратката чака в офис от 5 дни.",
            >= 3 => "Изпратено напомняне: пратката чака в офис от 3 дни.",
            _ => "Изпратено известие: пратката е в офис."
        };
        _store.AddOrderNote(order.Id, note);
        _logger.LogInformation("Office notice for day {Day} sent for order {Number}", day, order.Number);
    }
}
