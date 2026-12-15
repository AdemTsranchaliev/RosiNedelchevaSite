using Microsoft.EntityFrameworkCore;
using RosiNedelcheva.Api.Data;
using RosiNedelcheva.Api.Models;

namespace RosiNedelcheva.Api.Services;

/// <summary>
/// Посещения от браузъри със съгласие за аналитика. Пази се 90 дни (виж VisitorCleanupService).
/// Отделно от AppStore, за да не чакат поръчките заради всеки отворен адрес.
/// </summary>
public class VisitorStore
{
    public const int KeepDays = 90;
    private static readonly string[] CartStages = ["opened", "cart", "checkout", "ordered"];
    private readonly IDbContextFactory<AppDbContext> _factory;
    private readonly SemaphoreSlim _gate = new(1, 1);

    public VisitorStore(IDbContextFactory<AppDbContext> factory)
    {
        _factory = factory;
    }

    public static bool IsToken(string? value) =>
        value is { Length: >= 16 and <= 64 } && value.All(character => char.IsAsciiLetterOrDigit(character) || character is '-' or '_');

    public async Task TrackPage(VisitInput input, string userAgent, string siteHost)
    {
        if (IsBot(userAgent)) return;
        var path = Clip(input.Path, 300) ?? "/";
        await Run(async db =>
        {
            var now = DateTime.UtcNow;
            var (visitor, fresh) = await Find(db, input.Visitor!, now);
            string? source = null;
            if (fresh || visitor.Session != input.Session)
            {
                source = Source(input, siteHost);
                visitor.Visits += 1;
                visitor.Session = input.Session;
                visitor.LastSource = source;
                visitor.Device = Device(userAgent);
                if (fresh)
                {
                    visitor.FirstSource = source;
                    visitor.LandingPath = path;
                }
            }

            visitor.PageViews += 1;
            visitor.LastSeenAt = now;
            db.VisitEvents.Add(new VisitEvent
            {
                Visitor = visitor,
                Session = input.Session!,
                Kind = "page",
                Path = path,
                Detail = Clip(input.Title, 300),
                Source = source,
                At = now
            });
            await db.SaveChangesAsync();
        });
    }

    /// <summary>Действие с количката, поръчката или писмото, видимо в историята на посетителя.</summary>
    public async Task Note(string? token, string? session, string kind, string? detail, string? email = null, string? name = null, string? cartStage = null, string? orderNumber = null, bool create = true)
    {
        if (!IsToken(token)) return;
        await Run(async db =>
        {
            var now = DateTime.UtcNow;
            Visitor visitor;
            if (create)
            {
                (visitor, _) = await Find(db, token!, now);
            }
            else
            {
                var existing = await db.Visitors.FirstOrDefaultAsync(item => item.Token == token);
                if (existing is null) return;
                visitor = existing;
            }

            if (Clip(email, 320) is { } mail) visitor.Email = mail.ToLowerInvariant();
            if (Clip(name, 200) is { } person) visitor.Name = person;
            if (orderNumber is not null) visitor.OrderNumber = orderNumber;
            if (cartStage is not null && Array.IndexOf(CartStages, cartStage) > Array.IndexOf(CartStages, visitor.CartStage ?? ""))
            {
                visitor.CartStage = cartStage;
            }

            if (create) visitor.LastSeenAt = now;
            db.VisitEvents.Add(new VisitEvent
            {
                Visitor = visitor,
                Session = IsToken(session) ? session! : visitor.Session ?? "",
                Kind = kind,
                Detail = Clip(detail, 300),
                At = now
            });
            await db.SaveChangesAsync();
        });
    }

    public async Task Forget(string token)
    {
        await Run(async db =>
        {
            var visitor = await db.Visitors.FirstOrDefaultAsync(item => item.Token == token);
            if (visitor is null) return;
            await db.Carts.Where(cart => cart.VisitorToken == token).ExecuteUpdateAsync(set => set.SetProperty(cart => cart.VisitorToken, (string?)null));
            db.Visitors.Remove(visitor);
            await db.SaveChangesAsync();
        });
    }

    public async Task<int> Cleanup()
    {
        var cutoff = DateTime.UtcNow.AddDays(-KeepDays);
        await using var db = await _factory.CreateDbContextAsync();
        var removed = await db.VisitEvents.Where(item => item.At < cutoff).ExecuteDeleteAsync();
        await db.VisitEvents.Where(item => item.Visitor!.LastSeenAt < cutoff).ExecuteDeleteAsync();
        removed += await db.Visitors.Where(visitor => visitor.LastSeenAt < cutoff).ExecuteDeleteAsync();
        removed += await db.Carts.Where(cart => cart.UpdatedAt < cutoff).ExecuteDeleteAsync();
        return removed;
    }

    public async Task<VisitorStats> Stats(int days, int offsetMinutes)
    {
        await using var db = await _factory.CreateDbContextAsync();
        var offset = TimeSpan.FromMinutes(-Math.Clamp(offsetMinutes, -840, 840));
        var since = PeriodStart(days, offset);
        var pages = await db.VisitEvents
            .Where(item => item.At >= since && item.Kind == "page")
            .Select(item => new { item.VisitorId, item.Session, item.Path, item.Source, item.At })
            .ToListAsync();
        var active = pages.Select(item => item.VisitorId).Distinct().ToList();
        var fresh = Math.Min(active.Count, await db.Visitors.CountAsync(visitor => visitor.FirstSeenAt >= since && visitor.PageViews > 0));
        var sessions = pages.Select(item => (item.VisitorId, item.Session)).Distinct().Count();
        var sources = pages
            .Where(item => item.Source is not null)
            .GroupBy(item => item.Source!)
            .Select(group => new VisitorCount(group.Key, group.Count()))
            .OrderByDescending(item => item.Count)
            .ToList();
        var topPages = pages
            .GroupBy(item => item.Path ?? "/")
            .Select(group => new VisitorCount(group.Key, group.Select(item => item.VisitorId).Distinct().Count()))
            .OrderByDescending(item => item.Count)
            .Take(12)
            .ToList();
        var daily = pages
            .GroupBy(item => DateOnly.FromDateTime(item.At + offset))
            .OrderBy(group => group.Key)
            .Select(group => new VisitorDay(
                group.Key.ToString("yyyy-MM-dd"),
                group.Select(item => item.VisitorId).Distinct().Count(),
                group.Select(item => (item.VisitorId, item.Session)).Distinct().Count()))
            .ToList();
        return new VisitorStats(active.Count, fresh, active.Count - fresh, sessions, pages.Count, sources, topPages, daily);
    }

    public async Task<IReadOnlyList<Visitor>> List(int days, string filter)
    {
        await using var db = await _factory.CreateDbContextAsync();
        var since = DateTime.UtcNow.AddDays(-days);
        var query = db.Visitors.Where(visitor => visitor.LastSeenAt >= since);
        query = filter switch
        {
            "returning" => query.Where(visitor => visitor.Visits > 1),
            "known" => query.Where(visitor => visitor.Email != null),
            "cart" => query.Where(visitor => visitor.CartStage != null && visitor.CartStage != "opened"),
            _ => query
        };
        return await query.OrderByDescending(visitor => visitor.LastSeenAt).Take(2000).ToListAsync();
    }

    public async Task<VisitorDetail?> Detail(int id)
    {
        await using var db = await _factory.CreateDbContextAsync();
        var visitor = await db.Visitors.FirstOrDefaultAsync(item => item.Id == id);
        if (visitor is null) return null;
        var events = await db.VisitEvents
            .Where(item => item.VisitorId == id)
            .OrderByDescending(item => item.At)
            .Take(400)
            .ToListAsync();
        var carts = await db.Carts
            .Where(cart => cart.VisitorToken == visitor.Token)
            .OrderByDescending(cart => cart.UpdatedAt)
            .ToListAsync();
        var orders = string.IsNullOrWhiteSpace(visitor.Email)
            ? []
            : await db.Orders
                .Where(order => order.Email.ToLower() == visitor.Email)
                .OrderByDescending(order => order.CreatedAt)
                .Select(order => new VisitorOrder(order.Id, order.Number, order.Total, order.Status, order.CreatedAt))
                .ToListAsync();
        return new VisitorDetail(visitor, events, carts, orders);
    }

    private async Task<(Visitor Visitor, bool Fresh)> Find(AppDbContext db, string token, DateTime now)
    {
        var visitor = await db.Visitors.FirstOrDefaultAsync(item => item.Token == token);
        if (visitor is not null) return (visitor, false);
        visitor = new Visitor { Token = token, FirstSeenAt = now, LastSeenAt = now };
        db.Visitors.Add(visitor);
        return (visitor, true);
    }

    private async Task Run(Func<AppDbContext, Task> action)
    {
        await _gate.WaitAsync();
        try
        {
            await using var db = await _factory.CreateDbContextAsync();
            await action(db);
        }
        finally
        {
            _gate.Release();
        }
    }

    private static DateTime PeriodStart(int days, TimeSpan offset)
    {
        var localToday = (DateTime.UtcNow + offset).Date;
        return DateTime.SpecifyKind(localToday.AddDays(1 - days) - offset, DateTimeKind.Utc);
    }

    private static string Source(VisitInput input, string siteHost)
    {
        var utm = Clip(input.UtmSource, 60)?.ToLowerInvariant();
        if (utm is not null)
        {
            var named = utm switch
            {
                "ig" or "instagram" => "Instagram",
                "fb" or "facebook" => "Facebook",
                "tiktok" or "tt" => "TikTok",
                "google" => "Google",
                "email" or "newsletter" or "mail" => "Имейл",
                _ => utm
            };
            var medium = Clip(input.UtmMedium, 30)?.ToLowerInvariant();
            return medium is "cpc" or "paid" or "paid_social" or "ads" ? $"{named} · реклама" : named;
        }

        if (input.Fbclid) return "Meta · реклама";
        if (input.Gclid) return "Google · реклама";
        if (!Uri.TryCreate(input.Referrer, UriKind.Absolute, out var referrer)) return "Директно";
        var host = referrer.Host.ToLowerInvariant();
        if (host.StartsWith("www.")) host = host[4..];
        if (host == siteHost || host is "localhost" or "127.0.0.1") return "Директно";
        if (host.Contains("instagram")) return "Instagram";
        if (host.Contains("facebook") || host is "fb.com" or "fb.me" or "l.facebook.com" or "m.facebook.com") return "Facebook";
        if (host.Contains("tiktok")) return "TikTok";
        if (host.StartsWith("google.") || host.Contains(".google.")) return "Google";
        if (host.Contains("bing.")) return "Bing";
        if (host.Contains("mail.") || host.Contains("abv.bg") || host.Contains("outlook")) return "Имейл";
        return host.Length > 80 ? host[..80] : host;
    }

    private static string Device(string userAgent)
    {
        var agent = userAgent.ToLowerInvariant();
        if (agent.Contains("ipad") || agent.Contains("tablet") || (agent.Contains("android") && !agent.Contains("mobile"))) return "Таблет";
        if (agent.Contains("mobi") || agent.Contains("iphone") || agent.Contains("android")) return "Телефон";
        return "Компютър";
    }

    private static bool IsBot(string userAgent)
    {
        if (string.IsNullOrWhiteSpace(userAgent)) return true;
        var agent = userAgent.ToLowerInvariant();
        return agent.Contains("bot") || agent.Contains("crawl") || agent.Contains("spider") || agent.Contains("headless") || agent.Contains("lighthouse") || agent.Contains("preview");
    }

    private static string? Clip(string? value, int max)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed)) return null;
        return trimmed.Length > max ? trimmed[..max] : trimmed;
    }
}

public record VisitorCount(string Label, int Count);

public record VisitorDay(string Day, int Visitors, int Sessions);

public record VisitorStats(int Visitors, int NewVisitors, int Returning, int Sessions, int PageViews, List<VisitorCount> Sources, List<VisitorCount> Pages, List<VisitorDay> Days);

public record VisitorOrder(int Id, string Number, decimal Total, string Status, DateTime CreatedAt);

public record VisitorDetail(Visitor Visitor, List<VisitEvent> Events, List<CartSession> Carts, List<VisitorOrder> Orders);

public class VisitorCleanupService : BackgroundService
{
    private readonly VisitorStore _visitors;
    private readonly ILogger<VisitorCleanupService> _logger;

    public VisitorCleanupService(VisitorStore visitors, ILogger<VisitorCleanupService> logger)
    {
        _visitors = visitors;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var removed = await _visitors.Cleanup();
                if (removed > 0) _logger.LogInformation("Removed {Count} visit records older than {Days} days", removed, VisitorStore.KeepDays);
            }
            catch (Exception exception)
            {
                _logger.LogWarning(exception, "Visit cleanup failed");
            }

            try
            {
                await Task.Delay(TimeSpan.FromHours(12), stoppingToken);
            }
            catch (TaskCanceledException)
            {
                return;
            }
        }
    }
}
