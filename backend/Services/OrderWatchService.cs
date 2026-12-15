using RosiNedelcheva.Api.Models;

namespace RosiNedelcheva.Api.Services;

public class OrderWatchService : BackgroundService
{
    private static readonly TimeZoneInfo Sofia = TimeZoneInfo.FindSystemTimeZoneById("Europe/Sofia");
    private readonly AppStore _store;
    private readonly EcontService _econt;
    private readonly CustomerScreening _screening;
    private readonly OrderNotices _notices;
    private readonly ILogger<OrderWatchService> _logger;

    public OrderWatchService(AppStore store, EcontService econt, CustomerScreening screening, OrderNotices notices, ILogger<OrderWatchService> logger)
    {
        _store = store;
        _econt = econt;
        _screening = screening;
        _notices = notices;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(15), stoppingToken);
        }
        catch (OperationCanceledException)
        {
            return;
        }

        string? lastSlot = null;
        while (!stoppingToken.IsCancellationRequested)
        {
            var local = TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, Sofia);
            var slot = local.Hour is >= 10 and <= 18 ? $"{local:yyyy-MM-dd-HH}" : null;
            if (slot is not null && slot != lastSlot)
            {
                lastSlot = slot;
                try
                {
                    await Sweep(local, stoppingToken);
                }
                catch (Exception exception) when (exception is not OperationCanceledException)
                {
                    _logger.LogError(exception, "Hourly order check failed");
                }
            }

            try
            {
                await Task.Delay(Wait(local), stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }

    private async Task Sweep(DateTimeOffset local, CancellationToken stoppingToken)
    {
        foreach (var order in _store.CodOrdersAwaitingScreen())
        {
            stoppingToken.ThrowIfCancellationRequested();
            await _screening.TryCheck(order);
        }

        var settings = _store.Courier();
        foreach (var order in _store.OrdersToTrack())
        {
            stoppingToken.ThrowIfCancellationRequested();
            if (string.Equals(order.Courier, "boxnow", StringComparison.OrdinalIgnoreCase)) continue;
            var number = order.TrackingCode?.Trim();
            if (string.IsNullOrWhiteSpace(number)) continue;

            try
            {
                var track = await _econt.Track(settings, number);
                if (track is null) continue;
                _store.RememberCourierStatus(order.Id, track.Status, Arrival(order, track), track.Taken ? track.StayUntil ?? DateTime.UtcNow : null);
                if (track.Taken)
                {
                    var closed = _store.UpdateOrderStatus(order.Id, "completed", "Пратката е взета от клиента.", null, onlyIfOpen: true);
                    if (closed is null) continue;
                    await _notices.Announce(closed, "completed");
                    _logger.LogInformation("Order {Number} was closed after Econt reported it taken", closed.Number);
                    continue;
                }

                await NotifyOffice(order.Id, track.Status, local);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                _logger.LogWarning(exception, "Econt status was not read for order {OrderId}", order.Id);
            }
        }

        await RemindReviews(local, stoppingToken);
    }

    private async Task RemindReviews(DateTimeOffset local, CancellationToken stoppingToken)
    {
        foreach (var order in _store.CompletedWithoutReview())
        {
            stoppingToken.ThrowIfCancellationRequested();
            var received = ReceivedAt(order);
            if (received is null) continue;
            var days = SofiaDays(received.Value, local);
            var nudgedToday = (order.History ?? []).Any(item =>
                (item.Note ?? "").Contains("Автоматично напомняне за отзив", StringComparison.Ordinal)
                && SofiaDays(DateTime.SpecifyKind(item.At, DateTimeKind.Utc), local) == 0);
            if (nudgedToday) continue;
            var notes = Notes(order);
            if (days >= 14 && notes.Any(note => note.Contains("след 1 седмица", StringComparison.Ordinal)) && !notes.Any(note => note.Contains("след 2 седмици", StringComparison.Ordinal)))
            {
                await _notices.RemindForReview(order, 2);
            }
            else if (days >= 7 && !notes.Any(note => note.Contains("след 1 седмица", StringComparison.Ordinal)))
            {
                await _notices.RemindForReview(order, 1);
            }
        }
    }

    private async Task NotifyOffice(int orderId, string status, DateTimeOffset local)
    {
        if (!WaitingAtOffice(status)) return;
        var order = _store.FindOrder(orderId);
        if (order is null || order.IsTest || order.CourierStaySince is null) return;
        if (order.Status is "completed" or "cancelled" or "returned") return;

        var days = SofiaDays(order.CourierStaySince.Value, local);
        var notes = Notes(order);
        var sentToday = notes.Any(note => OfficeNotice(note) && SofiaDays(NoteAt(order, note), local) == 0);
        if (sentToday) return;

        try
        {
            if (!notes.Any(note => note.Contains("Изпратено известие: пратката е в офис", StringComparison.Ordinal)))
            {
                await _notices.NotifyOfficeStay(order, 0);
            }
            else if (days >= 3 && !notes.Any(note => note.Contains("от 3 дни", StringComparison.Ordinal)))
            {
                await _notices.NotifyOfficeStay(order, 3);
            }
            else if (days >= 5 && !notes.Any(note => note.Contains("от 5 дни", StringComparison.Ordinal)))
            {
                await _notices.NotifyOfficeStay(order, 5);
            }
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            _logger.LogWarning(exception, "Office notice was not sent for order {OrderId}", orderId);
        }
    }

    private static DateTime? Arrival(ShopOrder order, ShipmentTrack track)
    {
        if (track.StaySince is not null) return track.StaySince;
        if (!WaitingAtOffice(track.Status)) return order.CourierStaySince;
        return order.CourierStaySince ?? DateTime.UtcNow;
    }

    private static bool WaitingAtOffice(string? status)
    {
        if (string.IsNullOrWhiteSpace(status)) return false;
        var text = status.ToLowerInvariant();
        if (text.Contains("върн") || text.Contains("анули") || text.Contains("унищож") || text.Contains("доставен")) return false;
        if (text.Contains("куриер") || text.Contains("движен") || text.Contains("път") || text.Contains("транзит")) return false;
        if ((text.Contains("взет") || text.Contains("взета")) && !text.Contains("офис")) return false;
        return text.Contains("офис") || text.Contains("office");
    }

    private static DateTime? ReceivedAt(ShopOrder order)
    {
        var completed = (order.History ?? [])
            .Where(item => item.Status == "completed" && item.At > new DateTime(2000, 1, 1))
            .Select(item => item.At)
            .OrderBy(item => item)
            .Cast<DateTime?>()
            .FirstOrDefault();
        if (completed is not null) return DateTime.SpecifyKind(completed.Value, DateTimeKind.Utc);
        return order.CourierStayUntil is null ? null : DateTime.SpecifyKind(order.CourierStayUntil.Value, DateTimeKind.Utc);
    }

    private static int SofiaDays(DateTime utc, DateTimeOffset local)
    {
        var start = TimeZoneInfo.ConvertTime(new DateTimeOffset(DateTime.SpecifyKind(utc, DateTimeKind.Utc)), Sofia).Date;
        return Math.Max(0, (local.Date - start).Days);
    }

    private static IEnumerable<string> Notes(ShopOrder order) =>
        (order.History ?? []).Select(item => item.Note ?? "");

    private static bool OfficeNotice(string note) =>
        note.Contains("Изпратено известие: пратката е в офис", StringComparison.Ordinal)
        || note.Contains("чака в офис от ", StringComparison.Ordinal);

    private static DateTime NoteAt(ShopOrder order, string note)
    {
        var at = (order.History ?? []).LastOrDefault(item => item.Note == note)?.At ?? DateTime.UtcNow;
        return DateTime.SpecifyKind(at, DateTimeKind.Utc);
    }

    private static TimeSpan Wait(DateTimeOffset local)
    {
        var clock = local.DateTime;
        var next = new DateTime(clock.Year, clock.Month, clock.Day, clock.Hour, 0, 0).AddHours(1);
        if (next.Hour is < 10 or > 18)
        {
            next = next.Hour > 18 ? next.Date.AddDays(1).AddHours(10) : next.Date.AddHours(10);
        }

        var delta = next - clock;
        return delta < TimeSpan.FromSeconds(30) ? TimeSpan.FromMinutes(1) : delta;
    }
}
