using System.Globalization;
using System.Text.Json;

namespace RosiNedelcheva.Api.Services;

public class BoxNowService
{
    private const string LocationsUrl = "https://locationapi-production.boxnow.bg/v1/apms_bg-BG.json";
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(30) };
    private static readonly TimeSpan CacheFor = TimeSpan.FromHours(12);
    private readonly SemaphoreSlim _load = new(1, 1);
    private List<EcontOffice>? _lockers;
    private DateTime _cachedAt;

    public async Task<IReadOnlyList<EcontOffice>> Locator() => await Lockers();

    public async Task<IReadOnlyList<EcontOffice>> Search(string? city, string? query)
    {
        var all = await Lockers();
        if (!string.IsNullOrWhiteSpace(query))
        {
            var needle = query.Trim();
            return all
                .Select(office => (office, rank: MatchRank(office, needle)))
                .Where(item => item.rank < 4)
                .OrderBy(item => item.rank)
                .ThenBy(item => item.office.City, StringComparer.CurrentCultureIgnoreCase)
                .ThenBy(item => item.office.Name, StringComparer.CurrentCultureIgnoreCase)
                .Take(40)
                .Select(item => item.office)
                .ToList();
        }

        if (string.IsNullOrWhiteSpace(city)) return [];
        var place = city.Trim();
        return all.Where(office => CityMatches(office, place)).ToList();
    }

    private async Task<IReadOnlyList<EcontOffice>> Lockers()
    {
        if (_lockers is not null && DateTime.UtcNow - _cachedAt < CacheFor) return _lockers;
        await _load.WaitAsync();
        try
        {
            if (_lockers is not null && DateTime.UtcNow - _cachedAt < CacheFor) return _lockers;
            using var response = await Http.GetAsync(LocationsUrl);
            var text = await response.Content.ReadAsStringAsync();
            if (!response.IsSuccessStatusCode)
            {
                throw new InvalidOperationException("BOX NOW не върна списъка с автомати.");
            }

            using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(text) ? "{}" : text);
            var items = new List<EcontOffice>();
            if (doc.RootElement.TryGetProperty("data", out var data) && data.ValueKind == JsonValueKind.Array)
            {
                foreach (var locker in data.EnumerateArray())
                {
                    var id = Text(locker, "id");
                    if (string.IsNullOrWhiteSpace(id)) continue;
                    var state = Text(locker, "state");
                    if (state.Length > 0 && !state.Equals("boxnow-ready", StringComparison.OrdinalIgnoreCase)) continue;
                    var city = Text(locker, "addressLine2");
                    var street = Text(locker, "addressLine1");
                    var postal = Text(locker, "postalCode");
                    var address = string.Join(", ", new[] { street, postal }.Where(part => part.Length > 0));
                    var note = Text(locker, "note");
                    items.Add(new EcontOffice(
                        id,
                        First(Text(locker, "name"), Text(locker, "title"), id),
                        "locker",
                        address,
                        city,
                        note.Length > 0 ? note : "24/7",
                        Coord(locker, "lat"),
                        Coord(locker, "lng")));
                }
            }

            _lockers = items
                .OrderBy(office => office.City, StringComparer.CurrentCultureIgnoreCase)
                .ThenBy(office => office.Name, StringComparer.CurrentCultureIgnoreCase)
                .ToList();
            _cachedAt = DateTime.UtcNow;
            return _lockers;
        }
        finally
        {
            _load.Release();
        }
    }

    private static int MatchRank(EcontOffice office, string needle)
    {
        if (office.City.Equals(needle, StringComparison.OrdinalIgnoreCase)) return 0;
        if (office.City.StartsWith(needle, StringComparison.OrdinalIgnoreCase)) return 1;
        if (Contains(office.City, needle)) return 2;
        if (Contains(office.Name, needle) || Contains(office.Address, needle)) return 3;
        return 4;
    }

    private static bool CityMatches(EcontOffice office, string city) =>
        Names(office.City, city) || Names(office.Address, city) || Names(office.Name, city);

    private static bool Names(string? value, string needle)
    {
        if (string.IsNullOrWhiteSpace(value) || needle.Length == 0) return false;
        return value.Contains(needle, StringComparison.OrdinalIgnoreCase)
            || needle.Contains(value.Trim(), StringComparison.OrdinalIgnoreCase);
    }

    private static bool Contains(string? value, string needle) =>
        !string.IsNullOrWhiteSpace(value) && value.Contains(needle, StringComparison.OrdinalIgnoreCase);

    private static string Text(JsonElement element, string name)
    {
        if (!element.TryGetProperty(name, out var value)) return "";
        return value.ValueKind == JsonValueKind.String ? value.GetString()?.Trim() ?? "" : value.ToString().Trim();
    }

    private static string First(params string[] values) =>
        values.FirstOrDefault(value => !string.IsNullOrWhiteSpace(value)) ?? "";

    private static double? Coord(JsonElement element, string name)
    {
        if (!element.TryGetProperty(name, out var value)) return null;
        if (value.ValueKind == JsonValueKind.Number && value.TryGetDouble(out var number)) return number;
        if (value.ValueKind == JsonValueKind.String
            && double.TryParse(value.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var parsed))
        {
            return parsed;
        }

        return null;
    }
}
