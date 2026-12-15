using System.Globalization;
using System.IO.Compression;
using System.Net;
using System.Text;
using System.Xml;
using System.Xml.Schema;
using RosiNedelcheva.Api.Models;

namespace RosiNedelcheva.Api.Services;

// Monthly audit file for NRA (Appendix 38 to Ordinance N-18) plus a workbook for the accountant.
public class NapAuditService
{
    public const string StripeProcId = "IE3206488LH";
    public const string NoDeliveries = "Няма доставена поръчка за този месец. Файлът на НАП иска поне една доставка.";

    private const string Delivered = "completed";
    private const string Returned = "returned";
    private const string Cancelled = "cancelled";

    private static readonly TimeZoneInfo Sofia = TimeZoneInfo.FindSystemTimeZoneById("Europe/Sofia");
    private static readonly Lazy<XmlSchemaSet> Schema = new(LoadSchema);

    private static readonly Dictionary<string, string> StatusNames = new(StringComparer.OrdinalIgnoreCase)
    {
        ["new"] = "Нова",
        ["confirmed"] = "Потвърдена",
        ["shipped"] = "Изпратена",
        ["completed"] = "Завършена",
        ["cancelled"] = "Отказана",
        ["unclaimed"] = "Непотърсена",
        ["returned"] = "Върната",
    };

    private readonly AppStore _store;
    private readonly IConfiguration _configuration;

    public NapAuditService(AppStore store, IConfiguration configuration)
    {
        _store = store;
        _configuration = configuration;
    }

    public string ShopName => _configuration["Mail:FromName"] is { Length: > 0 } name ? name.Trim() : "Росица Неделчева";

    public AuditBundle Build(DateOnly from, DateOnly to) => Compose(_store.Audit(), _store.Orders(), from, to);

    public static AuditBundle Compose(AuditSettings settings, IReadOnlyList<ShopOrder> orders, DateOnly from, DateOnly to)
    {
        if (from > to)
        {
            throw new AuditException("Началната дата е след крайната.");
        }

        if (from.Year != to.Year || from.Month != to.Month)
        {
            throw new AuditException("Периодът трябва да е в един и същ месец и година.");
        }

        if (from.Year < 2020)
        {
            throw new AuditException("Файлът на НАП приема години от 2020 нататък.");
        }

        var shop = Shop(settings);
        var sales = new List<AuditOrder>();
        var returns = new List<AuditReturn>();
        foreach (var order in orders)
        {
            if (order.IsTest) continue;
            var delivered = FirstEvent(order, Delivered);
            if (order.Status != Cancelled && delivered is not null && InRange(LocalDate(delivered.At), from, to))
            {
                sales.Add(Calculate(order, shop));
            }

            var returned = FirstEvent(order, Returned);
            if (delivered is not null && returned is not null && returned.At >= delivered.At)
            {
                var date = LocalDate(returned.At);
                if (InRange(date, from, to))
                {
                    returns.Add(new AuditReturn(order, Round(order.Total), date, RefundCode(order.PaymentMethod)));
                }
            }
        }

        if (sales.Count == 0)
        {
            throw new AuditException(NoDeliveries);
        }

        sales = sales
            .OrderBy(item => item.Order.CreatedAt)
            .ThenBy(item => item.Order.Number, StringComparer.Ordinal)
            .ToList();
        returns = returns
            .OrderBy(item => item.Date)
            .ThenBy(item => item.Order.Number, StringComparer.Ordinal)
            .ToList();

        var stamp = $"{from.Year:0000}-{from.Month:00}";
        var xml = Xml(shop, from, sales, returns);
        Validate(xml);
        return new AuditBundle(
            from,
            to,
            $"одиторски-{stamp}.xml",
            xml,
            $"за-счетоводството-{stamp}.xlsx",
            Workbook(sales, returns),
            sales.Count,
            returns.Count);
    }

    public static byte[] Zip(AuditBundle bundle)
    {
        using var buffer = new MemoryStream();
        using (var zip = new ZipArchive(buffer, ZipArchiveMode.Create, leaveOpen: true))
        {
            foreach (var (name, bytes) in new[] { (bundle.XmlName, bundle.Xml), (bundle.XlsxName, bundle.Xlsx) })
            {
                var entry = zip.CreateEntry(name, CompressionLevel.Optimal);
                using var stream = entry.Open();
                stream.Write(bytes);
            }
        }

        return buffer.ToArray();
    }

    public string Subject(AuditBundle bundle) => $"{ShopName} — {bundle.From.Month:00}.{bundle.From.Year:0000}";

    public string EmailHtml(AuditBundle bundle)
    {
        string Day(DateOnly date) => date.ToString("dd.MM.yyyy", CultureInfo.InvariantCulture);
        var xml = WebUtility.HtmlEncode(bundle.XmlName);
        var xlsx = WebUtility.HtmlEncode(bundle.XlsxName);
        return $"""
            <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1e293b">
              <p>Здравейте,</p>
              <p>Изпращам файловете за периода {Day(bundle.From)} – {Day(bundle.To)}.</p>
              <ul>
                <li><strong>{xml}</strong> е одиторският файл за НАП по Приложение № 38 към Наредба Н-18. Подава се в портала на НАП от 1-во до 15-о число на следващия месец.</li>
                <li><strong>{xlsx}</strong> показва какво е продадено и как е платено.</li>
              </ul>
              <p>Двата файла са прикачени към писмото.</p>
              <p>Поздрави,<br>{WebUtility.HtmlEncode(ShopName)}</p>
            </div>
            """;
    }

    public static ShopIdentity Shop(AuditSettings settings)
    {
        var eik = Digits(settings.Eik);
        var vat = (settings.VatNumber ?? "").Trim().Replace(" ", "");
        if (eik.Length == 0 && vat.StartsWith("BG", StringComparison.OrdinalIgnoreCase))
        {
            eik = Digits(vat[2..]);
        }

        var problems = new List<string>();
        if (eik.Length is < 9 or > 13)
        {
            problems.Add(eik.Length == 0 ? "Липсва ЕИК." : "ЕИК трябва да е от 9 до 13 цифри.");
        }

        var shopNumber = (settings.EShopNumber ?? "").Trim();
        if (shopNumber.Length is < 1 or > 10)
        {
            problems.Add(shopNumber.Length == 0
                ? "Липсва номерът на електронния магазин от регистрацията по Приложение № 33."
                : "Номерът на електронния магазин трябва да е до 10 знака.");
        }

        var domain = (settings.DomainName ?? "").Trim();
        if (domain.Length is < 1 or > 200)
        {
            problems.Add(domain.Length == 0 ? "Липсва домейнът на магазина." : "Домейнът трябва да е до 200 знака.");
        }

        if (problems.Count > 0)
        {
            throw new AuditException("Настройките за НАП не са попълнени. " + string.Join(" ", problems));
        }

        var rate = settings.VatRate is >= 0 and <= 100
            ? settings.VatRate.Value
            : vat.StartsWith("BG", StringComparison.OrdinalIgnoreCase) ? 20 : 0;
        return new ShopIdentity(eik, shopNumber, domain, NormalizeProcId(settings.ProcId), rate);
    }

    public static string NormalizeProcId(string? value)
    {
        var text = (value ?? "").Trim();
        if (text.Length == 0
            || text.Contains("Stripe", StringComparison.OrdinalIgnoreCase)
            || text.StartsWith("513174", StringComparison.Ordinal))
        {
            return StripeProcId;
        }

        return text;
    }

    public static int PaymentCode(string? method) => (method ?? "").Trim().ToLowerInvariant() switch
    {
        "card" or "stripe" or "paypal" => 4,
        "cod" => 3,
        "pos" => 2,
        _ => 5
    };

    public static int RefundCode(string? method) => (method ?? "").Trim().ToLowerInvariant() switch
    {
        "cod" or "bank" => 1,
        "card" or "stripe" or "paypal" => 2,
        "cash" => 3,
        _ => 4
    };

    public static string PaymentName(string? method) => (method ?? "").Trim().ToLowerInvariant() switch
    {
        "card" or "stripe" => "Карта (Stripe)",
        "cod" => "Наложен платеж (Еконт)",
        "paypal" => "PayPal",
        var other when other.Length > 0 => other,
        _ => "-"
    };

    public static AuditOrder Calculate(ShopOrder order, ShopIdentity shop)
    {
        var rate = Math.Clamp(shop.VatRate, 0, 100);
        var lines = new List<AuditLineInput>();
        foreach (var item in order.Items ?? [])
        {
            if (item.Quantity <= 0) continue;
            lines.Add(new AuditLineInput(item.Title, item.Quantity, item.Price, rate, Discountable: true));
        }

        var codFee = Math.Max(0, order.CodFee);
        var delivery = order.Shipping - codFee;
        if (delivery > 0)
        {
            lines.Add(new AuditLineInput("Доставка", 1, delivery, rate, Discountable: false));
        }

        if (codFee > 0)
        {
            lines.Add(new AuditLineInput("Такса наложен платеж", 1, codFee, 0, Discountable: false));
        }

        if (lines.Count == 0)
        {
            lines.Add(new AuditLineInput("Поръчка", 1, 0, 0, Discountable: false));
        }

        var subtotal = (order.Items ?? []).Where(item => item.Quantity > 0).Sum(item => item.Price * item.Quantity);
        var discount = Math.Clamp(subtotal + order.Shipping - order.Total, 0, subtotal);
        var paid = order.Total - codFee;
        var gross = subtotal - discount + Math.Max(0, delivery);
        var vatIncluded = true;
        if (Math.Abs(paid - gross) > 0.05m && rate > 0 && Math.Abs(paid - (gross + gross * rate / 100m)) <= 0.05m)
        {
            vatIncluded = false;
        }

        var computed = lines.Select(line => Line(line, vatIncluded)).ToList();
        var total1 = computed.Sum(line => line.Base);
        var linesVat = computed.Sum(line => line.Vat);
        var discountableBase = computed.Where(line => line.Input.Discountable).Sum(line => line.Base);
        var discountNet = Round(discount);
        if (vatIncluded && rate > 0)
        {
            discountNet = Round(discountNet * 100m / (100m + rate));
        }

        discountNet = Math.Clamp(discountNet, 0, discountableBase);
        var discountVat = rate == 0 ? 0 : Math.Clamp(Round(discountNet * rate / 100m), 0, linesVat);
        var vat = linesVat - discountVat;
        return new AuditOrder(
            order,
            computed,
            rate,
            Round(subtotal - discount),
            total1,
            discountNet,
            vat,
            total1 - discountNet + vat,
            PaymentCode(order.PaymentMethod),
            LocalDate(order.CreatedAt));
    }

    private static AuditLine Line(AuditLineInput input, bool vatIncluded)
    {
        var quantity = Round(input.Quantity);
        if (quantity <= 0) quantity = 1;
        var unit = Round(input.UnitPrice);
        var price = input.VatRate == 0 || !vatIncluded ? unit : Round(unit * 100m / (100m + input.VatRate));
        var taxBase = Round(price * quantity);
        var vat = input.VatRate == 0 ? 0 : Round(taxBase * input.VatRate / 100m);
        return new AuditLine(input, quantity, unit, price, taxBase, vat, taxBase + vat);
    }

    private static byte[] Xml(ShopIdentity shop, DateOnly month, IReadOnlyList<AuditOrder> sales, IReadOnlyList<AuditReturn> returns)
    {
        using var buffer = new MemoryStream();
        var settings = new XmlWriterSettings { Encoding = new UTF8Encoding(false), Indent = true };
        using (var xml = XmlWriter.Create(buffer, settings))
        {
            xml.WriteStartDocument();
            xml.WriteStartElement("audit");
            xml.WriteElementString("eik", shop.Eik);
            xml.WriteElementString("e_shop_n", Text(shop.ShopNumber, 10));
            xml.WriteElementString("domain_name", Text(shop.Domain, 200));
            xml.WriteElementString("creation_date", Date(LocalDate(DateTime.UtcNow)));
            xml.WriteElementString("mon", month.Month.ToString("00", CultureInfo.InvariantCulture));
            xml.WriteElementString("god", month.Year.ToString("0000", CultureInfo.InvariantCulture));
            xml.WriteElementString("e_shop_type", "1");

            xml.WriteStartElement("order");
            foreach (var sale in sales)
            {
                xml.WriteStartElement("orderenum");
                xml.WriteElementString("ord_n", Text(sale.Order.Number, 300));
                xml.WriteElementString("ord_d", Date(sale.OrderDate));
                xml.WriteElementString("doc_date", Date(sale.OrderDate));
                xml.WriteStartElement("art");
                foreach (var line in sale.Lines)
                {
                    xml.WriteStartElement("artenum");
                    xml.WriteElementString("art_name", Text(line.Input.Name, 200));
                    xml.WriteElementString("art_quant", Money(line.Quantity));
                    xml.WriteElementString("art_price", Money(line.Price));
                    xml.WriteElementString("art_vat_rate", line.Input.VatRate.ToString(CultureInfo.InvariantCulture));
                    xml.WriteElementString("art_vat", Money(line.Vat));
                    xml.WriteElementString("art_sum", Money(line.Sum));
                    xml.WriteEndElement();
                }

                xml.WriteEndElement();
                xml.WriteElementString("ord_total1", Money(sale.Total1));
                xml.WriteElementString("ord_disc", Money(sale.Discount));
                xml.WriteElementString("ord_vat", Money(sale.Vat));
                xml.WriteElementString("ord_total2", Money(sale.Total2));
                xml.WriteElementString("paym", sale.PaymentCode.ToString(CultureInfo.InvariantCulture));
                if (sale.PaymentCode == 4)
                {
                    var transaction = Clean(sale.Order.StripePaymentId);
                    if (transaction.Length > 0)
                    {
                        xml.WriteElementString("trans_n", Text(transaction, 200));
                    }

                    xml.WriteElementString("proc_id", Text(shop.ProcId, 200));
                }

                xml.WriteEndElement();
            }

            xml.WriteEndElement();
            xml.WriteElementString("r_ord", returns.Count.ToString(CultureInfo.InvariantCulture));
            if (returns.Count > 0)
            {
                xml.WriteStartElement("rorder");
                foreach (var item in returns)
                {
                    xml.WriteStartElement("rorderenum");
                    xml.WriteElementString("r_ord_n", Text(item.Order.Number, 300));
                    xml.WriteElementString("r_amount", Money(item.Amount));
                    xml.WriteElementString("r_date", Date(item.Date));
                    xml.WriteElementString("r_paym", item.RefundCode.ToString(CultureInfo.InvariantCulture));
                    xml.WriteEndElement();
                }

                xml.WriteEndElement();
            }

            xml.WriteElementString("r_total", Money(returns.Sum(item => item.Amount)));
            xml.WriteEndElement();
            xml.WriteEndDocument();
        }

        return buffer.ToArray();
    }

    public static void Validate(byte[] xml)
    {
        var errors = new List<string>();
        var settings = new XmlReaderSettings { ValidationType = ValidationType.Schema, Schemas = Schema.Value };
        settings.ValidationEventHandler += (_, args) =>
        {
            if (args.Severity != XmlSeverityType.Error || errors.Count >= 3) return;
            var line = args.Exception?.LineNumber ?? 0;
            errors.Add(line > 0 ? $"Ред {line}: {args.Message}" : args.Message);
        };

        using (var reader = XmlReader.Create(new MemoryStream(xml), settings))
        {
            try
            {
                while (reader.Read())
                {
                }
            }
            catch (XmlException exception)
            {
                if (errors.Count < 3) errors.Add(exception.Message);
            }
        }

        if (errors.Count > 0)
        {
            throw new AuditException("Файлът не минава схемата на НАП: " + string.Join(" · ", errors));
        }
    }

    private static XmlSchemaSet LoadSchema()
    {
        using var stream = typeof(NapAuditService).Assembly.GetManifestResourceStream("nap-audit-appendix-38.xsd")
            ?? throw new InvalidOperationException("Схемата nap-audit-appendix-38.xsd липсва.");
        var set = new XmlSchemaSet();
        using var reader = XmlReader.Create(stream);
        set.Add(null, reader);
        set.Compile();
        return set;
    }

    private static byte[] Workbook(IReadOnlyList<AuditOrder> sales, IReadOnlyList<AuditReturn> returns)
    {
        var orders = new XlsxSheet(
            "Поръчки",
            ["Дата", "Номер", "Статус", "Клиент", "Имейл", "Плащане", "Продадени продукти", "Количество", "Сума на продуктите", "Доставка", "Данъчна основа", "ДДС %", "ДДС", "Общо"],
            [12, 20, 13, 24, 28, 22, 40, 11, 17, 11, 15, 8, 11, 12]);
        var articles = new XlsxSheet(
            "Артикули",
            ["Дата", "Номер", "Плащане", "Продукт", "Количество", "Единична цена", "Сума"],
            [12, 20, 22, 40, 11, 15, 12]);

        foreach (var sale in sales)
        {
            var order = sale.Order;
            var products = (order.Items ?? []).Where(item => item.Quantity > 0).ToList();
            orders.Rows.Add([
                Day(sale.OrderDate),
                order.Number,
                StatusNames.GetValueOrDefault(order.Status, order.Status),
                order.CustomerName,
                order.Email,
                PaymentName(order.PaymentMethod),
                string.Join(", ", products.Select(item => $"{item.Title} × {item.Quantity}")),
                products.Sum(item => item.Quantity),
                sale.Goods,
                Round(order.Shipping),
                sale.Total1 - sale.Discount,
                sale.VatRate,
                sale.Vat,
                sale.Total2
            ]);

            foreach (var line in sale.Lines)
            {
                articles.Rows.Add([
                    Day(sale.OrderDate),
                    order.Number,
                    PaymentName(order.PaymentMethod),
                    line.Input.Name,
                    line.Quantity,
                    line.Unit,
                    Round(line.Unit * line.Quantity)
                ]);
            }
        }

        foreach (var item in returns)
        {
            orders.Rows.Add([
                Day(item.Date),
                item.Order.Number,
                "Връщане",
                item.Order.CustomerName,
                item.Order.Email,
                PaymentName(item.Order.PaymentMethod),
                string.Join(", ", (item.Order.Items ?? []).Where(line => line.Quantity > 0).Select(line => $"{line.Title} × {line.Quantity}")),
                null,
                null,
                null,
                null,
                null,
                null,
                -item.Amount
            ]);
        }

        var returned = returns.Sum(item => item.Amount);
        orders.Footer = [
            "Общо",
            $"{sales.Count} продажби" + (returns.Count > 0 ? $", {returns.Count} връщания" : ""),
            null,
            null,
            null,
            null,
            null,
            sales.Sum(sale => (sale.Order.Items ?? []).Where(item => item.Quantity > 0).Sum(item => item.Quantity)),
            sales.Sum(sale => sale.Goods),
            sales.Sum(sale => Round(sale.Order.Shipping)),
            sales.Sum(sale => sale.Total1 - sale.Discount),
            null,
            sales.Sum(sale => sale.Vat),
            sales.Sum(sale => sale.Total2) - returned
        ];

        return XlsxWriter.Build([orders, articles]);
    }

    private static OrderEvent? FirstEvent(ShopOrder order, string status) =>
        (order.History ?? [])
            .Where(item => string.Equals(item.Status, status, StringComparison.OrdinalIgnoreCase))
            .OrderBy(item => item.At)
            .FirstOrDefault();

    private static bool InRange(DateOnly date, DateOnly from, DateOnly to) => date >= from && date <= to;

    public static DateOnly LocalDate(DateTime value)
    {
        var utc = value.Kind == DateTimeKind.Local ? value.ToUniversalTime() : DateTime.SpecifyKind(value, DateTimeKind.Utc);
        return DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(utc, Sofia));
    }

    public static decimal Round(decimal value) => Math.Round(value, 2, MidpointRounding.AwayFromZero);

    private static string Money(decimal value) => Round(value).ToString("0.00", CultureInfo.InvariantCulture);

    private static string Date(DateOnly value) => value.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static string Day(DateOnly value) => value.ToString("dd.MM.yyyy", CultureInfo.InvariantCulture);

    private static string Digits(string? value) => new((value ?? "").Where(char.IsAsciiDigit).ToArray());

    private static string Clean(string? value)
    {
        var source = value ?? "";
        var text = new StringBuilder(source.Length);
        for (var index = 0; index < source.Length; index++)
        {
            var ch = source[index];
            if (char.IsHighSurrogate(ch) && index + 1 < source.Length && char.IsLowSurrogate(source[index + 1]))
            {
                text.Append(ch).Append(source[++index]);
                continue;
            }

            if (char.IsSurrogate(ch) || char.IsControl(ch) || !XmlConvert.IsXmlChar(ch)) continue;
            text.Append(ch);
        }

        return text.ToString().Trim();
    }

    public static string Text(string? value, int max)
    {
        var text = Clean(value);
        if (text.Length == 0) return "-";
        if (text.Length <= max) return text;
        var cut = char.IsHighSurrogate(text[max - 1]) ? max - 1 : max;
        return text[..cut].TrimEnd() is { Length: > 0 } trimmed ? trimmed : "-";
    }
}

public class AuditException : InvalidOperationException
{
    public AuditException(string message) : base(message)
    {
    }
}

public sealed record ShopIdentity(string Eik, string ShopNumber, string Domain, string ProcId, int VatRate);

public sealed record AuditLineInput(string Name, decimal Quantity, decimal UnitPrice, int VatRate, bool Discountable);

public sealed record AuditLine(AuditLineInput Input, decimal Quantity, decimal Unit, decimal Price, decimal Base, decimal Vat, decimal Sum);

public sealed record AuditOrder(
    ShopOrder Order,
    IReadOnlyList<AuditLine> Lines,
    int VatRate,
    decimal Goods,
    decimal Total1,
    decimal Discount,
    decimal Vat,
    decimal Total2,
    int PaymentCode,
    DateOnly OrderDate);

public sealed record AuditReturn(ShopOrder Order, decimal Amount, DateOnly Date, int RefundCode);

public sealed record AuditBundle(
    DateOnly From,
    DateOnly To,
    string XmlName,
    byte[] Xml,
    string XlsxName,
    byte[] Xlsx,
    int Sales,
    int Returns);
