using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using RosiNedelcheva.Api.Models;

namespace RosiNedelcheva.Api.Services;

public class EcontService
{
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(30) };
    private static readonly TimeSpan CacheFor = TimeSpan.FromHours(12);
    private static readonly TimeZoneInfo Sofia = TimeZoneInfo.FindSystemTimeZoneById("Europe/Sofia");
    private readonly SemaphoreSlim _load = new(1, 1);
    private List<CityMatch>? _cities;
    private List<OfficePoint>? _offices;
    private readonly Dictionary<int, List<string>> _streets = [];
    private readonly SemaphoreSlim _accountLoad = new(1, 1);
    private EcontAccount? _account;
    private OfficeDrop? _senderOffice;
    private string _senderOfficeKey = "";
    private DateTime _senderOfficeAt;
    private string _accountKey = "";
    private DateTime _accountAt;
    private string _cacheKey = "";
    private DateTime _cachedAt;

    public async Task<Waybill> CreateLabel(CourierSettings settings, ShopOrder order)
    {
        var (street, number) = SplitAddress(order.Address);
        var city = await FindCity(settings, order.City);
        var matchedStreet = city is null ? null : await MatchStreet(settings, city.Id, street);
        string? note = null;
        string? officeCode = null;
        if (string.Equals(order.DeliveryType, "office", StringComparison.OrdinalIgnoreCase) && !string.IsNullOrWhiteSpace(order.OfficeCode))
        {
            officeCode = order.OfficeCode.Trim();
            note = string.IsNullOrWhiteSpace(order.OfficeName) ? $"До офис {officeCode}" : $"До офис {order.OfficeName}";
        }
        else if (matchedStreet is null && settings.UseDemo && city is not null)
        {
            officeCode = await FirstOffice(settings, city.Id);
            if (officeCode is null)
            {
                throw new InvalidOperationException($"Еконт не открива „{street}“ в {order.City}.");
            }

            note = $"Улицата не се разпознава, затова пратката е до офис {officeCode}. Адрес от поръчката: {order.Address}";
        }
        else if (matchedStreet is null)
        {
            throw new InvalidOperationException($"Еконт не открива „{street}“ в {order.City}. Поправи адреса и опитай отново.");
        }

        var labelBody = new Dictionary<string, object?>
        {
            ["senderClient"] = new { name = settings.SenderName, phones = new[] { settings.SenderPhone } },
            ["senderAddress"] = Address(settings.City, settings.PostCode, settings.Street, settings.StreetNumber),
            ["receiverClient"] = new { name = order.CustomerName, phones = new[] { order.Phone }, email = order.Email },
            ["packCount"] = 1,
            ["shipmentType"] = "pack",
            ["weight"] = settings.Weight <= 0 ? 1 : settings.Weight,
            ["shipmentDescription"] = string.IsNullOrWhiteSpace(note) ? settings.Description : $"{settings.Description}. {note}",
            ["orderNumber"] = order.Number
        };
        if (string.Equals(order.PaymentMethod, "cod", StringComparison.OrdinalIgnoreCase))
        {
            labelBody["services"] = new Dictionary<string, object?>
            {
                ["cdAmount"] = order.Total,
                ["cdType"] = "get",
                ["cdCurrency"] = "EUR"
            };
        }

        await ApplyAccount(settings, labelBody, order, string.Equals(order.PaymentMethod, "cod", StringComparison.OrdinalIgnoreCase), order.Total, true);
        await ApplySenderOffice(settings, labelBody);
        if (matchedStreet is not null && city is not null)
        {
            labelBody["receiverAddress"] = Address(city.Name, city.PostCode, matchedStreet, number);
        }
        else if (officeCode is not null)
        {
            labelBody["receiverOfficeCode"] = officeCode;
        }

        ApplyReceiverRules(labelBody);

        var payload = new { mode = "create", label = labelBody };

        var root = await Post(settings, "Shipments/LabelService.createLabel.json", payload);
        if (!root.TryGetProperty("label", out var label))
        {
            throw new InvalidOperationException(DeepMessage(root) ?? "Еконт не прие товарителницата.");
        }

        var shipmentNumber = label.TryGetProperty("shipmentNumber", out var numberValue) ? numberValue.ToString().Trim('"') : "";
        var pdf = label.TryGetProperty("pdfURL", out var pdfValue) ? pdfValue.GetString() ?? "" : "";
        if (string.IsNullOrWhiteSpace(shipmentNumber))
        {
            throw new InvalidOperationException(DeepMessage(root) ?? "Еконт не върна номер на товарителница.");
        }

        return new Waybill(shipmentNumber, pdf, note);
    }

    public async Task DeleteLabel(CourierSettings settings, string shipmentNumber)
    {
        var root = await Post(settings, "Shipments/LabelService.deleteLabels.json", new
        {
            shipmentNumbers = new[] { shipmentNumber.Trim() }
        });

        if (root.TryGetProperty("results", out var results) && results.ValueKind == JsonValueKind.Array && results.GetArrayLength() > 0)
        {
            var result = results[0];
            if (result.TryGetProperty("error", out var error) && error.ValueKind is JsonValueKind.Object or JsonValueKind.String)
            {
                var text = error.ValueKind == JsonValueKind.String ? error.GetString() : DeepMessage(error);
                throw new InvalidOperationException(string.IsNullOrWhiteSpace(text) ? "Еконт не изтри товарителницата." : text);
            }

            return;
        }

        throw new InvalidOperationException(DeepMessage(root) ?? "Еконт не изтри товарителницата.");
    }

    public async Task<ShipmentTrack?> Track(CourierSettings settings, string shipmentNumber)
    {
        var root = await Post(settings, "Shipments/ShipmentService.getShipmentStatuses.json", new { shipmentNumbers = new[] { shipmentNumber } });
        if (!root.TryGetProperty("shipmentStatuses", out var list) || list.ValueKind != JsonValueKind.Array || list.GetArrayLength() == 0)
        {
            throw new InvalidOperationException(DeepMessage(root) ?? "Еконт не върна статус за тази товарителница.");
        }
        var status = list[0].GetProperty("status");
        var office = status.TryGetProperty("receiverOfficeCode", out var code) ? code.ToString().Trim('"') : "";
        var delivery = Text(status, "receiverDeliveryType");
        var shortStatus = Text(status, "shortDeliveryStatus");
        var statusEn = Text(status, "shortDeliveryStatusEn");
        var collectedAmount = Amount(status, "cdCollectedAmount");
        var paidAmount = Amount(status, "cdPaidAmount");
        var officeName = await OfficeName(settings, office);
        var label = string.IsNullOrWhiteSpace(shortStatus) ? "Няма статус" : shortStatus;
        var deliveryTime = Unix(status, "deliveryTime");
        var taken = IsTaken(label, statusEn, deliveryTime);
        var (staySince, stayUntil) = Stay(status, taken);
        return new ShipmentTrack(
            label,
            delivery == "office" ? "До офис" : "До адрес",
            office,
            officeName,
            collectedAmount > 0 || paidAmount > 0,
            collectedAmount,
            Epoch(status, "cdCollectedTime"),
            paidAmount,
            Epoch(status, "cdPaidTime"),
            taken,
            staySince,
            stayUntil);
    }

    private static (DateTime? Since, DateTime? Until) Stay(JsonElement status, bool taken)
    {
        DateTime? first = null;
        DateTime? office = null;
        if (status.TryGetProperty("trackingEvents", out var events) && events.ValueKind == JsonValueKind.Array)
        {
            foreach (var entry in events.EnumerateArray())
            {
                var at = Instant(entry, "time");
                if (at is null) continue;
                if (first is null || at < first) first = at;
                var type = Text(entry, "destinationType");
                if (type.Contains("delivery_office", StringComparison.OrdinalIgnoreCase) && (office is null || at < office))
                {
                    office = at;
                }
            }
        }

        var since = office;
        if (!taken) return (since, null);
        return (since ?? first, Instant(status, "deliveryTime") ?? DateTime.UtcNow);
    }

    private static bool IsTaken(string status, string statusEn, long deliveryTime)
    {
        var bg = status.Trim().ToLowerInvariant();
        var en = statusEn.Trim().ToLowerInvariant();
        if (bg.Contains("върн") || bg.Contains("анули") || bg.Contains("унищож")
            || en.Contains("return") || en.Contains("cancel") || en.Contains("destroy"))
        {
            return false;
        }

        if (en == "delivered" || bg.Contains("доставен")) return true;
        var takenByReceiver = (bg.Contains("взет") || bg.Contains("взета"))
            && (bg.Contains("получател") || bg.Contains("клиент"))
            && !bg.Contains("куриер");
        if (takenByReceiver) return true;
        if (deliveryTime <= 0) return false;
        if (bg.Contains("офис") || bg.Contains("куриер") || bg.Contains("движен")
            || en.Contains("office") || en.Contains("courier") || en.Contains("transit"))
        {
            return false;
        }

        return true;
    }

    private static long Unix(JsonElement status, string name)
    {
        if (!status.TryGetProperty(name, out var value) || value.ValueKind != JsonValueKind.Number) return 0;
        return value.TryGetInt64(out var raw) && raw > 0 ? raw : 0;
    }

    private static DateTime? Instant(JsonElement node, string name)
    {
        var raw = Unix(node, name);
        if (raw <= 0) return null;
        var ms = raw < 10_000_000_000 ? raw * 1000 : raw;
        return DateTime.SpecifyKind(DateTimeOffset.FromUnixTimeMilliseconds(ms).UtcDateTime, DateTimeKind.Utc);
    }

    public async Task<IReadOnlyList<EcontOffice>> Offices(CourierSettings settings, string cityName)
    {
        var city = await FindCity(settings, cityName);
        if (city is null) return [];
        var offices = await AllOffices(settings);
        return offices
            .Where(office => office.CityId == city.Id)
            .Select(office => office.Public)
            .ToList();
    }

    public async Task<IReadOnlyList<EcontOffice>> SearchOffices(CourierSettings settings, string query)
    {
        var wanted = Normalize(query);
        if (wanted.Length < 2) return [];
        var offices = await AllOffices(settings);
        return offices
            .Select(office => (office, rank: MatchRank(office, wanted, query)))
            .Where(item => item.rank < 4)
            .OrderBy(item => item.rank)
            .ThenBy(item => item.office.City, StringComparer.CurrentCulture)
            .ThenBy(item => item.office.Name, StringComparer.CurrentCulture)
            .Take(80)
            .Select(item => item.office.Public)
            .ToList();
    }

    public async Task<IReadOnlyList<EcontOffice>> Locator(CourierSettings settings)
    {
        var offices = await AllOffices(settings);
        return offices.Select(office => office.Public).ToList();
    }

    private static int MatchRank(OfficePoint office, string wanted, string raw)
    {
        var city = Normalize(office.City);
        var name = Normalize(office.Name);
        var address = Normalize(office.Address);
        if (city == wanted) return 0;
        if (city.StartsWith(wanted, StringComparison.Ordinal)) return 1;
        if (name.Contains(wanted, StringComparison.Ordinal) || address.Contains(wanted, StringComparison.Ordinal) || city.Contains(wanted, StringComparison.Ordinal) || office.Code.Contains(raw.Trim(), StringComparison.OrdinalIgnoreCase))
            return 2;
        return 4;
    }

    public async Task<IReadOnlyList<EcontCity>> SuggestCities(CourierSettings settings, string query)
    {
        var wanted = Normalize(query);
        if (wanted.Length < 2) return [];
        var cities = await Cities(settings);
        return cities
            .Where(city => Normalize(city.Name).Contains(wanted) || city.PostCode.StartsWith(query.Trim(), StringComparison.Ordinal))
            .OrderBy(city => Normalize(city.Name) == wanted ? 0 : Normalize(city.Name).StartsWith(wanted) ? 1 : 2)
            .ThenBy(city => city.Name.Length)
            .ThenBy(city => city.Name, StringComparer.CurrentCulture)
            .Take(8)
            .Select(city => new EcontCity(city.Name, city.PostCode, city.Region))
            .ToList();
    }

    public async Task<IReadOnlyList<string>> SuggestStreets(CourierSettings settings, string cityName, string query)
    {
        var wanted = Normalize(query);
        if (wanted.Length < 2) return [];
        var city = await FindCity(settings, cityName);
        if (city is null) return [];
        var streets = await Streets(settings, city.Id);
        return streets
            .Where(street => Normalize(street).Contains(wanted))
            .Take(8)
            .ToList();
    }

    private async Task<string> OfficeName(CourierSettings settings, string code)
    {
        if (string.IsNullOrWhiteSpace(code)) return "";
        var offices = await AllOffices(settings);
        return offices.FirstOrDefault(office => office.Code == code)?.Name ?? "";
    }

    private async Task<CityMatch?> FindCity(CourierSettings settings, string name)
    {
        var cities = await Cities(settings);
        var wanted = Normalize(name);
        return cities.FirstOrDefault(city => Normalize(city.Name) == wanted);
    }

    private async Task<string?> MatchStreet(CourierSettings settings, int cityId, string street)
    {
        var root = await Post(settings, "Nomenclatures/NomenclaturesService.getStreets.json", new { cityID = cityId });
        if (!root.TryGetProperty("streets", out var streets)) return null;
        var wanted = Normalize(street);
        foreach (var item in streets.EnumerateArray())
        {
            var official = item.GetProperty("name").GetString() ?? "";
            if (Normalize(official) == wanted) return official;
        }

        return null;
    }

    private async Task<string?> FirstOffice(CourierSettings settings, int cityId)
    {
        var offices = await AllOffices(settings);
        return offices.FirstOrDefault(office => office.CityId == cityId && office.Kind == "office")?.Code
            ?? offices.FirstOrDefault(office => office.CityId == cityId)?.Code;
    }

    private async Task<List<CityMatch>> Cities(CourierSettings settings)
    {
        await Fresh(settings);
        if (_cities is not null) return _cities;
        await _load.WaitAsync();
        try
        {
            await Fresh(settings);
            if (_cities is not null) return _cities;
            _cities = await LoadCities(settings);
            Remember(settings);
            return _cities;
        }
        finally
        {
            _load.Release();
        }
    }

    private async Task<List<OfficePoint>> AllOffices(CourierSettings settings)
    {
        await Fresh(settings);
        if (_offices is not null) return _offices;
        await _load.WaitAsync();
        try
        {
            await Fresh(settings);
            if (_offices is not null) return _offices;
            _offices = await LoadOffices(settings);
            Remember(settings);
            return _offices;
        }
        finally
        {
            _load.Release();
        }
    }

    private async Task<List<string>> Streets(CourierSettings settings, int cityId)
    {
        await Fresh(settings);
        if (_streets.TryGetValue(cityId, out var cached)) return cached;
        await _load.WaitAsync();
        try
        {
            await Fresh(settings);
            if (_streets.TryGetValue(cityId, out cached)) return cached;
            var root = await Post(settings, "Nomenclatures/NomenclaturesService.getStreets.json", new { cityID = cityId });
            var list = new List<string>();
            if (root.TryGetProperty("streets", out var streets))
            {
                foreach (var street in streets.EnumerateArray())
                {
                    var name = street.TryGetProperty("name", out var value) ? value.GetString() ?? "" : "";
                    if (!string.IsNullOrWhiteSpace(name)) list.Add(name);
                }
            }

            _streets[cityId] = list;
            Remember(settings);
            return list;
        }
        finally
        {
            _load.Release();
        }
    }

    private Task Fresh(CourierSettings settings)
    {
        var key = $"{settings.UseDemo}:{settings.Username}";
        if (_cacheKey == key && DateTime.UtcNow - _cachedAt < CacheFor) return Task.CompletedTask;
        _cities = null;
        _offices = null;
        _streets.Clear();
        _cacheKey = key;
        _cachedAt = DateTime.MinValue;
        return Task.CompletedTask;
    }

    private void Remember(CourierSettings settings)
    {
        _cacheKey = $"{settings.UseDemo}:{settings.Username}";
        _cachedAt = DateTime.UtcNow;
    }

    private async Task<List<CityMatch>> LoadCities(CourierSettings settings)
    {
        var root = await Post(settings, "Nomenclatures/NomenclaturesService.getCities.json", new { countryCode = "BGR" });
        var list = new List<CityMatch>();
        if (!root.TryGetProperty("cities", out var cities)) return list;
        foreach (var city in cities.EnumerateArray())
        {
            if (!city.TryGetProperty("id", out var idNode) || !Number(idNode, out int id)) continue;
            var name = Text(city, "name");
            if (string.IsNullOrWhiteSpace(name)) continue;
            list.Add(new CityMatch(
                id,
                name,
                city.TryGetProperty("postCode", out var post) ? post.ToString().Trim('"') : "",
                Text(city, "regionName")));
        }

        return list;
    }

    private async Task<List<OfficePoint>> LoadOffices(CourierSettings settings)
    {
        var root = await Post(settings, "Nomenclatures/NomenclaturesService.getOffices.json", new { countryCode = "BGR" });
        var list = new List<OfficePoint>();
        if (!root.TryGetProperty("offices", out var offices)) return list;
        foreach (var office in offices.EnumerateArray())
        {
            var code = office.TryGetProperty("code", out var value) ? value.ToString().Trim('"') : "";
            if (string.IsNullOrWhiteSpace(code)) continue;
            var name = Text(office, "name");
            if (string.IsNullOrWhiteSpace(name)) name = code;
            var kind = Flag(office, "isAPS") ? "aps"
                : Flag(office, "isDrive") ? "drive"
                : Flag(office, "isMPS") ? "mps"
                : "office";
            var (cityId, city, address, latitude, longitude) = Place(office);
            list.Add(new OfficePoint(code, name, kind, address, city, Hours(office), cityId, latitude, longitude));
        }

        return list;
    }

    private static (int CityId, string City, string Address, double? Latitude, double? Longitude) Place(JsonElement office)
    {
        if (!office.TryGetProperty("address", out var address)) return (0, "", "", null, null);
        var cityId = 0;
        var city = "";
        if (address.TryGetProperty("city", out var cityNode) && cityNode.ValueKind == JsonValueKind.Object)
        {
            if (cityNode.TryGetProperty("id", out var id) && Number(id, out int parsed)) cityId = parsed;
            city = Text(cityNode, "name");
        }

        var full = Text(address, "fullAddress").Trim();
        if (!string.IsNullOrWhiteSpace(city) && full.StartsWith(city, StringComparison.OrdinalIgnoreCase))
        {
            full = full[city.Length..].Trim().TrimStart(',', '—', '-').Trim();
        }

        double? latitude = null;
        double? longitude = null;
        if (address.TryGetProperty("location", out var location) && location.ValueKind == JsonValueKind.Object)
        {
            if (location.TryGetProperty("latitude", out var latNode) && Number(latNode, out double lat)) latitude = lat;
            if (location.TryGetProperty("longitude", out var lngNode) && Number(lngNode, out double lng)) longitude = lng;
            if (latitude is 0 && longitude is 0)
            {
                latitude = null;
                longitude = null;
            }
        }

        return (cityId, city, full, latitude, longitude);
    }

    private static string Hours(JsonElement office)
    {
        var from = Clock(office, "normalBusinessHoursFrom");
        var to = Clock(office, "normalBusinessHoursTo");
        if (from is null || to is null || from == to) return "";
        return $"{from}–{to}";
    }

    private static string? Clock(JsonElement office, string name)
    {
        if (!office.TryGetProperty(name, out var value) || value.ValueKind != JsonValueKind.Number) return null;
        if (!value.TryGetInt64(out var raw) || raw <= 0) return null;
        var clock = raw < 172_800_000
            ? TimeSpan.FromMilliseconds(raw)
            : TimeZoneInfo.ConvertTime(DateTimeOffset.FromUnixTimeMilliseconds(raw), Sofia).TimeOfDay;
        return $"{clock.Hours:00}:{clock.Minutes:00}";
    }

    public async Task<ShippingQuote> QuoteShipping(CourierSettings settings, ShopOrder order, decimal codBase)
    {
        var city = await FindCity(settings, order.City);
        if (city is null)
        {
            throw new InvalidOperationException($"Еконт не открива град „{order.City}“.");
        }

        if (string.Equals(order.DeliveryType, "office", StringComparison.OrdinalIgnoreCase))
        {
            if (string.IsNullOrWhiteSpace(order.OfficeCode))
            {
                throw new InvalidOperationException("Изберете офис или еконтомат.");
            }

            return await Calculate(settings, order, codBase, "office", order.OfficeCode, null, null, null, null);
        }

        var (street, number) = SplitAddress(order.Address);
        var matchedStreet = await MatchStreet(settings, city.Id, street);
        if (matchedStreet is null)
        {
            throw new InvalidOperationException($"Еконт не открива „{street}“ в {city.Name}.");
        }

        return await Calculate(settings, order, codBase, "address", null, city.Name, city.PostCode, matchedStreet, number);
    }

    public async Task<DeliveryCompare> CompareDelivery(CourierSettings settings, ShopOrder order, decimal codBase)
    {
        var city = await FindCity(settings, order.City);
        if (city is null)
        {
            throw new InvalidOperationException($"Еконт не открива град „{order.City}“.");
        }

        var officeTask = QuoteOfficeSide(settings, order, city, codBase);
        var addressTask = QuoteAddressSide(settings, order, city, codBase);
        await Task.WhenAll(officeTask, addressTask);
        var office = await officeTask;
        var address = await addressTask;
        if (office.Quote is null && address.Quote is null)
        {
            throw new InvalidOperationException(office.Message ?? address.Message ?? "Еконт не върна цена за доставка.");
        }

        return new DeliveryCompare(office.Quote, address.Quote, office.Message, address.Message);
    }

    private async Task<(ShippingQuote? Quote, string? Message)> QuoteOfficeSide(CourierSettings settings, ShopOrder order, CityMatch city, decimal codBase)
    {
        var exact = !string.IsNullOrWhiteSpace(order.OfficeCode);
        var code = exact ? order.OfficeCode!.Trim() : await FirstOffice(settings, city.Id);
        if (string.IsNullOrWhiteSpace(code)) return (null, exact ? "Изберете офис или еконтомат." : null);
        try
        {
            return (await Calculate(settings, order, codBase, "office", code, null, null, null, null), null);
        }
        catch (Exception exception)
        {
            return (null, exact ? exception.Message : null);
        }
    }

    private async Task<(ShippingQuote? Quote, string? Message)> QuoteAddressSide(CourierSettings settings, ShopOrder order, CityMatch city, decimal codBase)
    {
        var raw = order.Address?.Trim() ?? "";
        var exact = raw.Any(char.IsDigit);
        if (exact)
        {
            var (street, number) = SplitAddress(raw);
            var matched = await MatchStreet(settings, city.Id, street);
            if (matched is null)
            {
                return (null, $"Еконт не открива „{street}“ в {city.Name}.");
            }

            try
            {
                return (await Calculate(settings, order, codBase, "address", null, city.Name, city.PostCode, matched, number), null);
            }
            catch (Exception exception)
            {
                return (null, exception.Message);
            }
        }

        foreach (var street in (await Streets(settings, city.Id)).Take(3))
        {
            try
            {
                return (await Calculate(settings, order, codBase, "address", null, city.Name, city.PostCode, street, "1"), null);
            }
            catch (InvalidOperationException)
            {
                continue;
            }
        }

        return (null, null);
    }

    private async Task<ShippingQuote> Calculate(
        CourierSettings settings,
        ShopOrder order,
        decimal codBase,
        string? deliveryType,
        string? officeCode,
        string? cityName,
        string? postCode,
        string? street,
        string? number)
    {
        var labelBody = new Dictionary<string, object?>
        {
            ["senderClient"] = new { name = settings.SenderName, phones = new[] { settings.SenderPhone } },
            ["senderAddress"] = Address(settings.City, settings.PostCode, settings.Street, settings.StreetNumber),
            ["receiverClient"] = new
            {
                name = string.IsNullOrWhiteSpace(order.CustomerName) ? "Получател" : order.CustomerName,
                phones = new[] { string.IsNullOrWhiteSpace(order.Phone) ? settings.SenderPhone : order.Phone }
            },
            ["packCount"] = 1,
            ["shipmentType"] = "pack",
            ["weight"] = settings.Weight <= 0 ? 1 : settings.Weight,
            ["shipmentDescription"] = settings.Description
        };

        if (string.Equals(deliveryType, "office", StringComparison.OrdinalIgnoreCase))
        {
            if (string.IsNullOrWhiteSpace(officeCode))
            {
                throw new InvalidOperationException("Изберете офис или еконтомат.");
            }

            labelBody["receiverOfficeCode"] = officeCode.Trim();
        }
        else
        {
            if (string.IsNullOrWhiteSpace(cityName) || string.IsNullOrWhiteSpace(street))
            {
                throw new InvalidOperationException("Еконт не открива адреса.");
            }

            labelBody["receiverAddress"] = Address(cityName, postCode ?? "", street, string.IsNullOrWhiteSpace(number) ? "1" : number);
        }

        var cod = string.Equals(order.PaymentMethod, "cod", StringComparison.OrdinalIgnoreCase) && codBase > 0;
        if (!cod)
        {
            await ApplyAccount(settings, labelBody, order, false, 0, false);
            await ApplySenderOffice(settings, labelBody);
            return await RequestQuote(settings, labelBody);
        }

        var collect = RoundMoney(codBase);
        ShippingQuote quote = null!;
        for (var attempt = 0; attempt < 4; attempt++)
        {
            var body = new Dictionary<string, object?>(labelBody)
            {
                ["services"] = new { cdAmount = collect, cdType = "get", cdCurrency = "EUR" }
            };
            await ApplyAccount(settings, body, order, true, collect, false);
            await ApplySenderOffice(settings, body);
            quote = await RequestQuote(settings, body);
            var next = RoundMoney(codBase + quote.Amount);
            if (next == collect) return quote;
            collect = next;
        }

        return quote;
    }

    private async Task<ShippingQuote> RequestQuote(CourierSettings settings, Dictionary<string, object?> labelBody)
    {
        var root = await Post(settings, "Shipments/LabelService.createLabel.json", new { mode = "calculate", label = labelBody });
        if (!root.TryGetProperty("label", out var label))
        {
            throw new InvalidOperationException(DeepMessage(root) ?? "Еконт не върна цена за доставка.");
        }

        return ReadQuote(label);
    }

    private static ShippingQuote ReadQuote(JsonElement label)
    {
        decimal courier = 0;
        decimal codFee = 0;
        var notes = new List<string>();
        if (label.TryGetProperty("services", out var services) && services.ValueKind == JsonValueKind.Array)
        {
            foreach (var service in services.EnumerateArray())
            {
                var type = service.TryGetProperty("type", out var kind) ? kind.GetString() ?? "" : "";
                var price = ReadAmount(service, "price");
                if (type.Equals("CD", StringComparison.OrdinalIgnoreCase))
                {
                    codFee += price;
                    continue;
                }

                courier += price;
                var text = service.TryGetProperty("description", out var description) ? description.GetString() ?? "" : "";
                if (!string.IsNullOrWhiteSpace(text)) notes.Add(text);
            }
        }

        var total = ReadAmount(label, "totalPrice");
        if (total <= 0) total = courier + codFee;
        total = RoundMoney(total);
        codFee = RoundMoney(codFee);
        if (codFee > total) codFee = total;
        courier = RoundMoney(total - codFee);
        var currency = label.TryGetProperty("currency", out var money) ? money.GetString() ?? "EUR" : "EUR";
        return new ShippingQuote(total, currency, string.Join(" · ", notes), courier, codFee);
    }

    private static decimal RoundMoney(decimal amount) => Math.Round(amount, 2, MidpointRounding.AwayFromZero);

    private static decimal ReadAmount(JsonElement node, string name)
    {
        if (!node.TryGetProperty(name, out var value)) return 0;
        if (value.ValueKind == JsonValueKind.Number && value.TryGetDecimal(out var amount)) return amount;
        if (value.ValueKind == JsonValueKind.String && decimal.TryParse(value.GetString(), System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var parsed))
        {
            return parsed;
        }

        return 0;
    }

    public async Task<CourierAccount> Describe(CourierSettings settings)
    {
        if (settings.UseDemo)
        {
            return new CourierAccount(true, "", "", "", "", "");
        }

        var account = await Account(settings);
        var office = await NearestOffice(settings);
        return new CourierAccount(false, account?.Name ?? "", account?.CdTemplate ?? "", office.Code, office.Name, office.Address);
    }

    private async Task ApplySenderOffice(CourierSettings settings, Dictionary<string, object?> labelBody)
    {
        if (settings.UseDemo) return;
        var office = await NearestOffice(settings);
        labelBody.Remove("senderAddress");
        labelBody["senderOfficeCode"] = office.Code;
    }

    private async Task<OfficeDrop> NearestOffice(CourierSettings settings)
    {
        var key = $"{settings.City}|{settings.PostCode}|{settings.Street}|{settings.StreetNumber}";
        if (_senderOffice is not null && _senderOfficeKey == key && DateTime.UtcNow - _senderOfficeAt < CacheFor)
        {
            return _senderOffice;
        }

        await _accountLoad.WaitAsync();
        try
        {
            if (_senderOffice is not null && _senderOfficeKey == key && DateTime.UtcNow - _senderOfficeAt < CacheFor)
            {
                return _senderOffice;
            }

            var root = await Post(settings, "Nomenclatures/AddressService.getNearestOffices.json", new
            {
                address = Address(settings.City, settings.PostCode, settings.Street, settings.StreetNumber),
                count = 8
            });
            if (!root.TryGetProperty("offices", out var offices) || offices.ValueKind != JsonValueKind.Array || offices.GetArrayLength() == 0)
            {
                throw new InvalidOperationException(DeepMessage(root) ?? "Еконт не намира офис до подателя.");
            }

            JsonElement? chosen = null;
            foreach (var office in offices.EnumerateArray())
            {
                if (Flag(office, "isAPS")) continue;
                chosen = office;
                break;
            }

            chosen ??= offices[0];
            var code = chosen.Value.TryGetProperty("code", out var codeValue) ? codeValue.ToString().Trim('"') : "";
            var name = chosen.Value.TryGetProperty("name", out var nameValue) ? nameValue.GetString() ?? "" : "";
            var address = "";
            if (chosen.Value.TryGetProperty("address", out var addressNode))
            {
                address = addressNode.TryGetProperty("fullAddress", out var line) ? line.GetString()?.Trim() ?? "" : "";
            }

            if (string.IsNullOrWhiteSpace(code))
            {
                throw new InvalidOperationException("Еконт не намира офис до подателя.");
            }

            _senderOffice = new OfficeDrop(code, name.Trim(), address);
            _senderOfficeKey = key;
            _senderOfficeAt = DateTime.UtcNow;
            return _senderOffice;
        }
        finally
        {
            _accountLoad.Release();
        }
    }

    private async Task ApplyAccount(CourierSettings settings, Dictionary<string, object?> labelBody, ShopOrder order, bool cod, decimal codAmount, bool shippingInCod)
    {
        var account = await Account(settings);
        if (account is null) return;

        var phone = string.IsNullOrWhiteSpace(settings.SenderPhone) ? account.Phone : settings.SenderPhone;
        if (account.ClientId > 0)
        {
            labelBody["senderClient"] = new Dictionary<string, object?>
            {
                ["id"] = account.ClientId,
                ["name"] = string.IsNullOrWhiteSpace(account.Name) ? settings.SenderName : account.Name,
                ["phones"] = new[] { phone }
            };
        }

        if (!string.IsNullOrWhiteSpace(account.AgentName))
        {
            labelBody["senderAgent"] = new Dictionary<string, object?>
            {
                ["name"] = account.AgentName,
                ["phones"] = new[] { phone }
            };
        }

        if (!cod || codAmount <= 0) return;

        // Споразумението „онлайн продажби без касов апарат“ е по департамент и Еконт
        // приема товарителницата само с фактура или с електронен опис на артикулите.
        var shipping = shippingInCod ? order.Shipping : 0;
        labelBody["packingListType"] = "digital";
        labelBody["packingList"] = PackingList(order, codAmount, shipping);

        if (string.IsNullOrWhiteSpace(account.CdTemplate)) return;

        labelBody["services"] = new Dictionary<string, object?>
        {
            ["cdAmount"] = codAmount,
            ["cdType"] = "get",
            ["cdCurrency"] = "EUR",
            ["cdPayOptionsTemplate"] = account.CdTemplate
        };
    }

    private static void ApplyReceiverRules(Dictionary<string, object?> labelBody)
    {
        if (labelBody.TryGetValue("services", out var existing) && existing is Dictionary<string, object?> services)
        {
            services["smsNotification"] = true;
        }
        else
        {
            labelBody["services"] = new Dictionary<string, object?>
            {
                ["smsNotification"] = true
            };
        }

        // Непотърсена след 7 дни: връща се при подателя и той плаща и двете доставки.
        labelBody["instructions"] = new object[]
        {
            new Dictionary<string, object?>
            {
                ["type"] = "return",
                ["returnInstructionParams"] = new Dictionary<string, object?>
                {
                    ["executeIfNotTaken"] = 7,
                    ["rejectAction"] = "return_to_sender",
                    ["rejectOriginalParcelPaySide"] = "sender",
                    ["rejectReturnParcelPaySide"] = "sender",
                    ["returnParcelPaymentSide"] = "sender"
                }
            }
        };
    }

    private static List<Dictionary<string, object?>> PackingList(ShopOrder order, decimal codAmount, decimal shipping)
    {
        var due = RoundMoney(codAmount);
        var delivery = RoundMoney(Math.Clamp(shipping, 0, due));
        var goodsTarget = RoundMoney(due - delivery);
        var rows = new List<Dictionary<string, object?>>();
        var items = (order.Items ?? [])
            .Where(item => item.Quantity > 0 && item.Price > 0 && !string.IsNullOrWhiteSpace(item.Title))
            .ToList();
        var merchandise = items.Sum(item => item.Price * item.Quantity);

        if (goodsTarget > 0)
        {
            if (items.Count == 0 || merchandise <= 0)
            {
                rows.Add(PackRow("1", string.IsNullOrWhiteSpace(order.Number) ? "Поръчка" : $"Поръчка {order.Number.Trim()}", 1, goodsTarget));
            }
            else
            {
                decimal assigned = 0;
                for (var i = 0; i < items.Count; i++)
                {
                    var item = items[i];
                    var last = i == items.Count - 1;
                    var share = last
                        ? RoundMoney(goodsTarget - assigned)
                        : RoundMoney(goodsTarget * item.Price * item.Quantity / merchandise);
                    if (!last) assigned = RoundMoney(assigned + share);
                    if (share <= 0) continue;
                    rows.Add(PackItem(item, i, share));
                }
            }
        }

        var listed = RoundMoney(rows.Sum(row => (decimal)row["price"]! * (int)row["count"]!));
        var remainder = RoundMoney(due - listed);
        if (remainder > 0)
        {
            rows.Add(PackRow("delivery", "Доставка", 1, remainder));
        }

        if (rows.Count == 0)
        {
            rows.Add(PackRow("1", "Поръчка", 1, due));
        }

        return rows;
    }

    private static Dictionary<string, object?> PackItem(OrderLine item, int index, decimal share)
    {
        var title = item.Title.Trim();
        var quantity = item.Quantity;
        var unit = quantity <= 1 ? share : RoundMoney(share / quantity);
        if (quantity > 1 && unit > 0 && RoundMoney(unit * quantity) == share)
        {
            return PackRow(Inventory(item, index), Clip(title), quantity, unit);
        }

        if (quantity > 1) title = $"{title} × {quantity}";
        return PackRow(Inventory(item, index), Clip(title), 1, share);
    }

    private static string Inventory(OrderLine item, int index) =>
        item.ProductId > 0 ? item.ProductId.ToString() : (index + 1).ToString();

    private static string Clip(string value) => value.Length <= 120 ? value : value[..120];

    private static Dictionary<string, object?> PackRow(string inventory, string description, int count, decimal price) => new()
    {
        ["inventoryNum"] = inventory,
        ["description"] = string.IsNullOrWhiteSpace(description) ? "Артикул" : description,
        ["count"] = count,
        ["price"] = price
    };

    public async Task<string?> MerchantPhone(CourierSettings settings)
    {
        var account = await Account(settings);
        return string.IsNullOrWhiteSpace(account?.Phone) ? null : account.Phone;
    }

    private async Task<EcontAccount?> Account(CourierSettings settings)
    {
        if (settings.UseDemo || string.IsNullOrWhiteSpace(settings.Username) || string.IsNullOrWhiteSpace(settings.Password))
        {
            return null;
        }

        var key = $"{settings.Username}";
        if (_account is not null && _accountKey == key && DateTime.UtcNow - _accountAt < CacheFor)
        {
            return _account;
        }

        await _accountLoad.WaitAsync();
        try
        {
            if (_account is not null && _accountKey == key && DateTime.UtcNow - _accountAt < CacheFor)
            {
                return _account;
            }

            var root = await Post(settings, "Profile/ProfileService.getClientProfiles.json", new { });
            if (!root.TryGetProperty("profiles", out var profiles) || profiles.ValueKind != JsonValueKind.Array || profiles.GetArrayLength() == 0)
            {
                throw new InvalidOperationException(DeepMessage(root) ?? "Еконт не върна клиентския профил.");
            }

            var profile = profiles[0];
            var client = profile.GetProperty("client");
            var id = client.TryGetProperty("id", out var idValue) && Number(idValue, out long parsed) ? parsed : 0;
            var name = client.TryGetProperty("name", out var nameValue) ? nameValue.GetString() ?? "" : "";
            var phone = "";
            if (client.TryGetProperty("phones", out var phones) && phones.ValueKind == JsonValueKind.Array)
            {
                phone = phones.EnumerateArray().Select(PhoneText).FirstOrDefault(item => item.Length > 0) ?? "";
            }

            string? template = null;
            if (profile.TryGetProperty("cdPayOptions", out var options) && options.ValueKind == JsonValueKind.Array)
            {
                foreach (var option in options.EnumerateArray())
                {
                    var num = option.TryGetProperty("num", out var numValue) ? numValue.GetString() : null;
                    if (string.IsNullOrWhiteSpace(num)) continue;
                    template = num.Trim();
                    break;
                }
            }

            var agent = client.TryGetProperty("molName", out var agentValue) ? agentValue.GetString() ?? "" : "";
            _account = new EcontAccount(id, name.Trim(), phone.Trim(), template, agent.Trim());
            _accountKey = key;
            _accountAt = DateTime.UtcNow;
            return _account;
        }
        finally
        {
            _accountLoad.Release();
        }
    }

    private async Task<JsonElement> Post(CourierSettings settings, string path, object payload)
    {
        var host = settings.UseDemo ? "http://demo.econt.com/ee/services" : "http://ee.econt.com/services";
        using var request = new HttpRequestMessage(HttpMethod.Post, $"{host}/{path}");
        var token = Convert.ToBase64String(Encoding.UTF8.GetBytes($"{settings.Username}:{settings.Password}"));
        request.Headers.Authorization = new AuthenticationHeaderValue("Basic", token);
        request.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
        using var response = await Http.SendAsync(request);
        var body = await response.Content.ReadAsStringAsync();
        using var document = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
        return document.RootElement.Clone();
    }

    private static string? DeepMessage(JsonElement node)
    {
        string? found = null;
        Walk(node);
        return found;

        void Walk(JsonElement current)
        {
            if (current.TryGetProperty("message", out var message) && message.ValueKind == JsonValueKind.String)
            {
                var text = message.GetString()?.Trim();
                if (!string.IsNullOrWhiteSpace(text)) found = text;
            }

            if (current.TryGetProperty("innerErrors", out var inner) && inner.ValueKind == JsonValueKind.Array)
            {
                foreach (var child in inner.EnumerateArray()) Walk(child);
            }
        }
    }

    private static string PhoneText(JsonElement node)
    {
        if (node.ValueKind == JsonValueKind.String) return node.GetString()?.Trim() ?? "";
        if (node.ValueKind == JsonValueKind.Number) return node.ToString().Trim();
        if (node.ValueKind != JsonValueKind.Object) return "";
        foreach (var name in new[] { "number", "phone", "value" })
        {
            if (node.TryGetProperty(name, out var value) && value.ValueKind is JsonValueKind.String or JsonValueKind.Number)
            {
                var text = value.ValueKind == JsonValueKind.String ? value.GetString() : value.ToString();
                if (!string.IsNullOrWhiteSpace(text)) return text.Trim();
            }
        }

        return "";
    }

    private static bool Flag(JsonElement office, string name)
    {
        return office.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.True;
    }

    private static string Text(JsonElement node, string name)
    {
        return node.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString() ?? ""
            : "";
    }

    private static bool Number(JsonElement value, out int number)
    {
        number = 0;
        return value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out number);
    }

    private static bool Number(JsonElement value, out long number)
    {
        number = 0;
        return value.ValueKind == JsonValueKind.Number && value.TryGetInt64(out number);
    }

    private static bool Number(JsonElement value, out double number)
    {
        number = 0;
        return value.ValueKind == JsonValueKind.Number && value.TryGetDouble(out number);
    }

    private static string Normalize(string value)
    {
        var text = value.Trim().ToLowerInvariant();
        foreach (var prefix in new[] { "ул.", "бул.", "улица", "булевард", "гр.", "град", "с.", "село" })
        {
            if (!text.StartsWith(prefix)) continue;
            if (!prefix.EndsWith('.') && text.Length > prefix.Length && text[prefix.Length] != ' ') continue;
            text = text[prefix.Length..].Trim();
        }

        return text;
    }

    private static object Address(string city, string postCode, string street, string number) => new
    {
        city = new
        {
            country = new { code2 = "BGR" },
            name = city,
            postCode
        },
        street,
        num = number
    };

    private static decimal Amount(JsonElement status, string name)
    {
        if (!status.TryGetProperty(name, out var value) || value.ValueKind != JsonValueKind.Number) return 0;
        return value.GetDecimal();
    }

    private static string? Epoch(JsonElement status, string name)
    {
        if (!status.TryGetProperty(name, out var value) || value.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined) return null;
        if (value.ValueKind == JsonValueKind.Number && value.TryGetInt64(out var raw) && raw > 0)
        {
            var ms = raw < 10_000_000_000 ? raw * 1000 : raw;
            return DateTimeOffset.FromUnixTimeMilliseconds(ms).ToString("o");
        }

        if (value.ValueKind == JsonValueKind.String)
        {
            var text = value.GetString();
            return string.IsNullOrWhiteSpace(text) ? null : text;
        }

        return null;
    }

    private static (string Street, string Number) SplitAddress(string address)
    {
        var parts = address.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length >= 2 && parts[^1].Any(char.IsDigit))
        {
            return (string.Join(' ', parts[..^1]), parts[^1]);
        }

        return (string.IsNullOrWhiteSpace(address) ? "адрес" : address.Trim(), "1");
    }
}

public record CourierAccount(bool Demo, string Name, string Template, string OfficeCode, string OfficeName, string OfficeAddress);

public record ShippingQuote(decimal Amount, string Currency, string Description, decimal Courier, decimal CodFee);

public record DeliveryCompare(ShippingQuote? Office, ShippingQuote? Address, string? OfficeMessage, string? AddressMessage);

public record Waybill(string Number, string PdfUrl, string? Note = null);

public record EcontOffice(string Code, string Name, string Kind, string Address, string City, string Hours, double? Latitude, double? Longitude);

public record EcontCity(string Name, string PostCode, string Region);

record EcontAccount(long ClientId, string Name, string Phone, string? CdTemplate, string AgentName);

record OfficeDrop(string Code, string Name, string Address);

record CityMatch(int Id, string Name, string PostCode, string Region);

record OfficePoint(string Code, string Name, string Kind, string Address, string City, string Hours, int CityId, double? Latitude, double? Longitude)
{
    public EcontOffice Public => new(Code, Name, Kind, Address, City, Hours, Latitude, Longitude);
}

public record ShipmentTrack(
    string Status,
    string Delivery,
    string OfficeCode,
    string OfficeName,
    bool CashOnDelivery,
    decimal CollectedAmount,
    string? CollectedAt,
    decimal PaidAmount,
    string? PaidAt,
    bool Taken,
    DateTime? StaySince,
    DateTime? StayUntil);
