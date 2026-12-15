using System.Globalization;
using System.Net;
using System.Text;
using RosiNedelcheva.Api.Models;

namespace RosiNedelcheva.Api.Services;

public record EmailTemplateInfo(string Id, string Group, string Name, string Description);

public record RenderedEmail(string Id, string Subject, string Html);

public class EmailTemplates
{
    private const string Sans = "'Segoe UI',Helvetica,Arial,sans-serif";
    private const string Serif = "Georgia,'Times New Roman',serif";
    private const string InstagramUrl = "https://www.instagram.com/ertherapybg";
    private const string FacebookUrl = "https://www.facebook.com/ertherapybg";
    private const string TikTokUrl = "https://www.tiktok.com/@rositsa.nedelcheva";

    private readonly string _site;
    private readonly string _api;
    private readonly UnsubscribeTokens _unsubscribe;

    public EmailTemplates(IConfiguration configuration, UnsubscribeTokens unsubscribe)
    {
        _unsubscribe = unsubscribe;
        _site = (configuration["Mail:SiteUrl"] ?? "http://localhost:3000").TrimEnd('/');
        // In production the API shares the site's domain; locally it runs on its own port.
        _api = (configuration["Mail:ApiUrl"] is { Length: > 0 } api ? api : _site).TrimEnd('/');
    }

    public IReadOnlyList<EmailTemplateInfo> Catalog() =>
    [
        new("order-received", "Поръчки", "Нова поръчка", "Потвърждение към клиента веднага след поръчка."),
        new("order-admin", "Поръчки", "Нова поръчка към теб", "Известие с данните за доставка."),
        new("order-confirmed", "Поръчки", "Потвърдена", "Поръчката се подготвя."),
        new("order-shipped", "Поръчки", "Изпратена", "Товарителница и очакване на пратката."),
        new("order-at-office", "Поръчки", "В офис на куриер", "Напомняне, че пратката чака в офис на Еконт."),
        new("order-completed", "Поръчки", "Завършена", "След като пратката е взета."),
        new("order-unclaimed", "Поръчки", "Непотърсена", "Пратката още не е взета."),
        new("order-returned", "Поръчки", "Върната", "С причината за връщането."),
        new("order-cancelled", "Поръчки", "Отказана", "Когато поръчката не се изпълнява."),
        new("welcome", "Хора", "Добре дошъл", "Писмо след регистрация."),
        new("newsletter", "Хора", "Бюлетин", "Потвърждение за абонамент с код за 15% отстъпка."),
        new("contact-thanks", "Хора", "Получено съобщение", "Отговор, че писмото е при нас."),
        new("contact-admin", "Хора", "Съобщение към теб", "Ново писмо от формата за контакт."),
        new("promotion", "Магазин", "Промоция", "Кратко писмо за отстъпка и код."),
        new("november-20", "Кампании", "20% до края на декември", "Отстъпката важи сама за цялата сума до 31 декември. Няма код."),
        new("custom", "Кампании", "Свой текст", "Тема и текст, които напишеш, в стила на сайта."),
        new("review-invite", "Магазин", "Покана за отзив", "След завършена поръчка, с линк за оценка и снимка."),
        new("review-reminder", "Магазин", "Напомняне за отзив", "Ръчно писмо от завършена поръчка, с молба за отзив."),
        new("cart-recovery", "Магазин", "Изоставена количка", "Ръчно писмо към човек, който е въвел имейл в поръчката, но не е завършил."),
        new("cart-sale-20", "Магазин", "Изоставена количка · −20%", "Количката е запазена и в момента има 20% намаление. Отстъпката се прилага сама, без код.")
    ];

    public RenderedEmail? Sample(string id)
    {
        var order = SampleOrder();
        var tracked = SampleOrder();
        tracked.TrackingCode = "EC123456789BG";
        return id switch
        {
            "order-received" => Order(order, "received"),
            "order-admin" => Order(order, "admin"),
            "order-confirmed" => Order(order, "confirmed"),
            "order-shipped" => Order(tracked, "shipped"),
            "order-at-office" => Order(SampleOfficeOrder(), "at-office"),
            "order-completed" => Order(order, "completed"),
            "order-unclaimed" => Order(tracked, "unclaimed"),
            "order-returned" => Order(order, "returned"),
            "order-cancelled" => Order(order, "cancelled"),
            "welcome" => Welcome("Мария"),
            "newsletter" => Newsletter("maria@example.com"),
            "contact-thanks" => ContactThanks("Мария", "Въпрос за картите"),
            "contact-admin" => ContactAdmin("Мария Иванова", "maria@example.com", "089 111 2233", "Въпрос за картите", "Здравейте, интересува ме дали картите са подходящи и за работа в група."),
            "promotion" => Promotion(),
            "november-20" => NovemberOffer("maria@example.com"),
            "custom" => CustomCampaign("maria@example.com", "Писмо от Росица", "Тук стои текстът, който напишеш в бюлетина."),
            "review-invite" => ReviewInvite(SampleOrder(), "Справяне с тревожността", "sample"),
            "review-reminder" => ReviewInvite(SampleOrder(), "Справяне с тревожността", "sample", reminder: true),
            "cart-recovery" => CartRecovery(SampleCart(), null, null, PromoCode.NewsletterCode, PromoCode.NewsletterPercent),
            "cart-sale-20" => CartRecovery(SampleCart(), null, null, null, null, template: "sale-20"),
            _ => null
        };
    }

    public RenderedEmail Order(ShopOrder order, string kind)
    {
        var name = FirstName(order.CustomerName);
        var (eyebrow, title, intro, subject) = kind switch
        {
            "admin" => ("Нова поръчка", order.Number, $"{E(order.CustomerName)} поръча от сайта.", $"Нова поръчка {order.Number}"),
            "confirmed" => ("Потвърдена", "Подготвяме я", $"Здравей, {E(name)}. Поръчка {E(order.Number)} е потвърдена и се подготвя за изпращане.", $"Поръчка {order.Number} е потвърдена"),
            "shipped" => ("На път", "Поръчката тръгна", $"Здравей, {E(name)}. Комплектът е предаден на куриера.", $"Поръчка {order.Number} е изпратена"),
            "at-office" => ("В офис", "Пратката те чака", $"Здравей, {E(name)}. Поръчка {E(order.Number)} е в офис на Еконт и чака да я вземеш. Вземи я до 7-ия ден от пристигането ѝ в офиса.", $"Поръчка {order.Number} е в офис на Еконт"),
            "completed" => ("Взета", "Поръчката е взета", $"Здравей, {E(name)}. Поръчка {E(order.Number)} е взета. Надяваме се комплектът да ти бъде тих спътник.", $"Поръчка {order.Number} е взета"),
            "unclaimed" => ("Непотърсена", "Пратката те чака", $"Здравей, {E(name)}. Пратката по поръчка {E(order.Number)} още не е потърсена. Ако адресът или телефонът трябва да се поправят, пиши ни.", $"Пратка {order.Number} не е потърсена"),
            "returned" => ("Върната", "Поръчката се върна", $"Здравей, {E(name)}. Поръчка {E(order.Number)} е отбелязана като върната.", $"Поръчка {order.Number} е върната"),
            "cancelled" => ("Отказана", "Поръчката е спряна", $"Здравей, {E(name)}. Поръчка {E(order.Number)} няма да бъде изпълнена. Ако все пак искаш картите, магазинът е отворен.", $"Поръчка {order.Number} е отказана"),
            _ => ("Поръчка", "Благодарим ти", $"Здравей, {E(name)}. Получихме поръчка {E(order.Number)}. Ще я подготвим и ще ти пишем, когато тръгне.", $"Поръчка {order.Number} е приета")
        };

        var body = new StringBuilder();
        body.Append(Paragraph(intro));
        if (kind == "at-office")
        {
            body.Append(Paragraph(
                "Ако не я искаш, не я вземай от офиса. След 7-ия ден Еконт я връща. " +
                "Ако я вземеш и после искаш да я върнеш, имаш 14 дни от получаването. Кутията трябва да е със запазен фабричен целофан, а транспортът за връщането е за твоя сметка. " +
                $"Как се заявява отказът е на <a href=\"{_site}/dostavka/#otkaz\" style=\"color:#6d6258;text-decoration:underline;\">страницата за доставка и връщане</a>."));
        }

        if (kind is "shipped" or "unclaimed" or "at-office" or "completed" && !string.IsNullOrWhiteSpace(order.TrackingCode))
        {
            body.Append(Callout("Товарителница", E(order.TrackingCode)));
        }

        if (kind == "at-office")
        {
            string officeHtml;
            if (string.IsNullOrWhiteSpace(order.OfficeName))
            {
                officeHtml = "Пратката чака в офис на Еконт. Товарителницата показва точното място.";
            }
            else
            {
                var lines = new List<string> { E(order.OfficeName) };
                if (!string.IsNullOrWhiteSpace(order.City)) lines.Add(E(order.City));
                officeHtml = string.Join("<br>", lines);
            }

            body.Append(Callout("Офис на Еконт", officeHtml));
        }

        if (kind == "returned")
        {
            var reason = order.History.LastOrDefault(item => item.Status == "returned")?.Note;
            if (string.IsNullOrWhiteSpace(reason)) reason = "Клиентът не е намерил пратката на адреса.";
            body.Append(Callout("Причина", E(reason)));
        }

        body.Append(Items(order));
        body.Append(Address(order));
        var track = string.IsNullOrWhiteSpace(order.TrackingCode) ? null : TrackUrl(order);
        string cta;
        string href;
        string? extraLabel = null;
        string? extraHref = null;
        if (kind == "admin")
        {
            cta = "Отвори админа";
            href = $"{_site}/admin/";
            if (track is not null)
            {
                extraLabel = "Проследи пратка";
                extraHref = track;
            }
        }
        else if (track is not null)
        {
            cta = "Проследи пратка";
            href = track;
        }
        else
        {
            cta = "Към картите";
            href = $"{_site}/karti/";
        }

        return new RenderedEmail(kind == "admin" ? "order-admin" : $"order-{kind}", subject, Layout(eyebrow, title, body.ToString(), cta, href, subject, extraLabel, extraHref));
    }

    public RenderedEmail Welcome(string name) =>
        new("welcome", "Добре дошъл", Layout(
            "Добре дошъл",
            $"Здравей, {E(FirstName(name))}",
            Paragraph("Радваме се, че си тук. Картите „Справяне с тревожността“ са инструмент за самопомощ, самоосъзнаване и вътрешна устойчивост."),
            "Към картите",
            $"{_site}/karti/",
            "Добре дошъл"));

    public RenderedEmail Newsletter(string email) =>
        new("newsletter", $"Твоят код за {PromoCode.NewsletterPercent}% отстъпка: {PromoCode.NewsletterCode}", Layout(
            "Бюлетин",
            "Ето твоя код",
            Paragraph($"Здравей. Благодарим, че се записа за бюлетина. С този код получаваш {PromoCode.NewsletterPercent}% отстъпка за терапевтичните карти:") +
            CodeBox(PromoCode.NewsletterCode, $"{PromoCode.NewsletterPercent}% отстъпка") +
            Paragraph($"При поръчка въведи <strong style=\"color:#4e453e;\">{PromoCode.NewsletterCode}</strong> в полето „Промокод“ и натисни „Приложи“. Отстъпката се вижда веднага в сумата."),
            "Към картите",
            $"{_site}/karti/",
            $"{PromoCode.NewsletterCode} — твоят код за {PromoCode.NewsletterPercent}% отстъпка",
            footnote: UnsubscribeNote(email)));

    public RenderedEmail ContactThanks(string name, string topic) =>
        new("contact-thanks", "Получихме съобщението ти", Layout(
            "Контакт",
            "Писмото е при нас",
            Paragraph($"Здравей, {E(FirstName(name))}. Получихме съобщението ти{(string.IsNullOrWhiteSpace(topic) ? "" : $" за „{E(topic)}“")}. Ще отговорим лично."),
            "Към контактите",
            $"{_site}/kontakti/",
            "Получихме съобщението ти"));

    public RenderedEmail ContactAdmin(string name, string email, string phone, string topic, string message) =>
        new("contact-admin", $"Съобщение от {name}", Layout(
            "Контакт",
            string.IsNullOrWhiteSpace(topic) ? "Ново съобщение" : topic,
            Paragraph($"{E(name)}<br>{E(email)}{(string.IsNullOrWhiteSpace(phone) ? "" : $"<br>{E(phone)}")}") +
            Paragraph(E(message).Replace("\n", "<br>")),
            "Отвори админа",
            $"{_site}/admin/",
            $"Съобщение от {name}"));

    public RenderedEmail ReviewInvite(ShopOrder order, string productName, string token, bool reminder = false, int step = 1)
    {
        var name = FirstName(order.CustomerName);
        var product = E(productName);
        var hello = string.IsNullOrWhiteSpace(name) ? "Здравей." : $"Здравей, {E(name)}.";
        var href = $"{_site}/revyu/{token}/";
        string subject, preheader, eyebrow, title, cta, body;
        if (reminder && step >= 2)
        {
            subject = "Ако ти остане още една минутка";
            preheader = "Линкът за отзив още е отворен.";
            eyebrow = "Напомняне";
            title = "Картите още са при теб";
            cta = "Напиши отзив";
            body = Paragraph($"{hello} Мина още една седмица, откакто „{product}“ е при теб. Ако вече си поработила с картите и още не си писала, ще се радвам на няколко думи.")
                + Paragraph("Дори едно изречение е достатъчно. Ако още не ти е дошло времето, няма нужда да бързаш. Линкът остава активен.");
        }
        else if (reminder)
        {
            subject = "Остана ли ти минутка за картите?";
            preheader = "Дори едно изречение е достатъчно.";
            eyebrow = "Напомняне";
            title = "Само една минутка";
            cta = "Напиши отзив";
            body = Paragraph($"{hello} Преди няколко дни ти писах за „{product}“. Ако вече си поработила с картите, ще се радвам да споделиш как ти се струват.")
                + Paragraph("Дори едно изречение е достатъчно. Помага ми да правя картите по-добри и помага на други хора да решат дали са за тях.")
                + Paragraph("Ако още не си стигнала до тях, няма нищо. Линкът остава активен и можеш да се върнеш, когато ти е удобно.");
        }
        else
        {
            subject = string.IsNullOrWhiteSpace(name) ? "Как ти се струват картите?" : $"Как ти се струват картите, {name}?";
            preheader = "Две минути и няколко думи могат да помогнат на някой, който още се колебае.";
            eyebrow = "Твоето мнение";
            title = "Как ти се струват картите?";
            cta = "Сподели мнение";
            body = Paragraph($"{hello} Радвам се, че „{product}“ вече е при теб.")
                + Paragraph("Когато поработиш малко с картите, ще ми е ценно да чуя как ти се струват. Какво ти помогна, какво те изненада, какво би искала да е различно. Всяко честно мнение има значение, и доброто, и критичното.")
                + Paragraph("Твоят отзив помага и на хората, които се колебаят дали картите са за тях. Понякога точно чуждите думи ни дават смелост за първата крачка.");
        }

        body += BigButton(cta, href);
        body += $"""<p style="margin:-6px 0 22px;text-align:center;font-family:{Sans};font-size:13px;line-height:1.5;color:#8d8176;">{(reminder ? "Отнема по-малко от минута." : "Отнема около две минути. Ако искаш, добави и снимка.")}</p>""";
        body += $"""<p style="margin:0;font-family:{Serif};font-size:17px;font-style:italic;line-height:1.6;color:#5e5148;">{(reminder ? "" : "С благодарност,<br>")}Росица</p>""";

        return new RenderedEmail(
            reminder ? "review-reminder" : "review-invite",
            subject,
            Layout(eyebrow, title, body, "", href, preheader));
    }

    public RenderedEmail OfficeStay(ShopOrder order, int day)
    {
        if (day < 3) return Order(order, "at-office");

        var name = FirstName(order.CustomerName);
        var hello = string.IsNullOrWhiteSpace(name) ? "Здравей." : $"Здравей, {E(name)}.";
        var late = day >= 5;
        var subject = late ? $"Поръчка {order.Number} е в офиса от 5 дни" : $"Поръчка {order.Number} още чака в офиса";
        var title = late ? "Петият ден в офиса" : "Третият ден в офиса";
        var intro = late
            ? $"{hello} Поръчка {E(order.Number)} е в офис на Еконт от 5 дни и още не е взета. Ако не я вземеш до 7-ия ден от пристигането, Еконт я връща."
            : $"{hello} Поръчка {E(order.Number)} е в офис на Еконт от 3 дни и още те чака. Вземи я до 7-ия ден от пристигането, иначе Еконт я връща.";
        var body = new StringBuilder();
        body.Append(Paragraph(intro));
        body.Append(Paragraph(
            "Ако не я искаш, не я вземай от офиса. " +
            "Ако я вземеш и после искаш да я върнеш, имаш 14 дни от получаването. Кутията трябва да е със запазен фабричен целофан, а транспортът за връщането е за твоя сметка. " +
            $"Как се заявява отказът е на <a href=\"{_site}/dostavka/#otkaz\" style=\"color:#6d6258;text-decoration:underline;\">страницата за доставка и връщане</a>."));
        if (!string.IsNullOrWhiteSpace(order.TrackingCode))
        {
            body.Append(Callout("Товарителница", E(order.TrackingCode)));
        }

        string officeHtml;
        if (string.IsNullOrWhiteSpace(order.OfficeName))
        {
            officeHtml = "Пратката чака в офис на Еконт. Товарителницата показва точното място.";
        }
        else
        {
            var lines = new List<string> { E(order.OfficeName) };
            if (!string.IsNullOrWhiteSpace(order.City)) lines.Add(E(order.City));
            officeHtml = string.Join("<br>", lines);
        }

        body.Append(Callout("Офис на Еконт", officeHtml));
        return new RenderedEmail(
            "order-at-office",
            subject,
            Layout("В офис", title, body.ToString(), "", $"{_site}/dostavka/", subject));
    }

    public RenderedEmail NovemberOffer(string email)
    {
        var percent = PromoCode.NovemberPercent;
        return new RenderedEmail("november-20", $"{percent}% отстъпка до края на декември", Layout(
            "Декември",
            $"{percent}% до края на месеца",
            Paragraph($"Здравей. До 31 декември комплектът „Справяне с тревожността“ е с <strong style=\"color:#4e453e;\">{percent}% отстъпка</strong> върху цялата сума.") +
            Paragraph("Отстъпката се прилага сама. Не ти трябва промокод."),
            $"Вземи картите с −{percent}%",
            $"{_site}/karti/",
            $"{percent}% отстъпка до 31 декември, без код",
            footnote: UnsubscribeNote(email)));
    }

    public RenderedEmail CustomCampaign(string email, string subject, string message)
    {
        var title = subject.Trim();
        var paragraphs = message.Replace("\r\n", "\n").Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        var inner = string.Concat(paragraphs.Select(line => Paragraph(E(line))));
        if (inner.Length == 0) inner = Paragraph("Здравей.");
        return new RenderedEmail("custom", title, Layout(
            "Бюлетин",
            title,
            inner,
            "Към картите",
            $"{_site}/karti/",
            title,
            footnote: UnsubscribeNote(email)));
    }

    public RenderedEmail Promotion() =>
        new("promotion", "Есенна грижа — 10% от комплекта", Layout(
            "Промоция",
            "Есенна грижа",
            Paragraph("До края на седмицата комплектът „Справяне с тревожността“ е с 10% отстъпка. Кодът се въвежда при поръчка.") +
            Callout("Код", "GRIZHA10"),
            "Към картите",
            $"{_site}/karti/",
            "Есенна грижа — 10% от комплекта"));

    /// <param name="track">null for the admin preview (no pixel, plain link); "live" or "test" for a real send.</param>
    /// <param name="template">saved, custom, or sale-20.</param>
    public RenderedEmail CartRecovery(CartSession cart, string? subject, string? message, string? promoCode, int? percent = null, string? track = null, string? template = null)
    {
        if (string.Equals(template?.Trim(), "sale-20", StringComparison.Ordinal))
        {
            return CartSale(cart, track);
        }

        var linkToken = track == "test" ? AppStore.TestTokenPrefix + cart.Token : cart.Token;
        var code = string.IsNullOrWhiteSpace(promoCode) ? null : promoCode.Trim().ToUpperInvariant();
        var off = percent is > 0 ? percent.Value : 0;
        var gift = code is not null;
        var title = !string.IsNullOrWhiteSpace(subject)
            ? subject.Trim()
            : off > 0
                ? $"Картите още те чакат и вече са с {off}% по-евтини"
                : gift ? "Картите още те чакат, с подарък от нас" : "Картите те чакат в количката";
        var preheader = gift
            ? $"Запазихме количката ти и ти оставихме код {code}{(off > 0 ? $" за {off}% отстъпка" : "")}."
            : title;
        var hello = string.IsNullOrWhiteSpace(cart.Name) ? "Здравей." : $"Здравей, {E(FirstName(cart.Name))}.";
        string text;
        if (!string.IsNullOrWhiteSpace(message))
        {
            text = Paragraph(hello) + Paragraph(E(message.Trim()).Replace("\n", "<br>"));
        }
        else if (gift)
        {
            text = Paragraph($"{hello} Картите останаха в количката ти. Понякога спираме точно преди да направим нещо хубаво за себе си, и това е напълно наред.")
                + Paragraph(off > 0
                    ? $"Затова ти подаваме ръка: с кода по-долу получаваш <strong style=\"color:#4e453e;\">{off}% отстъпка</strong>. Количката е запазена точно такава, каквато я остави, просто се върни и довърши поръчката."
                    : "Затова ти подаваме ръка с код за отстъпка. Количката е запазена точно такава, каквато я остави.");
        }
        else
        {
            text = Paragraph($"{hello} Видяхме, че започна поръчка, но не я завърши. Запазихме количката ти — можеш да продължиш оттам, където спря.");
        }

        var body = text;
        if (gift)
        {
            body += CodeBox(E(code!), off > 0 ? $"{off}% отстъпка за теб" : "Код за отстъпка");
            body += $"""<p style="margin:-8px 0 16px;text-align:center;font-family:{Sans};font-size:13px;line-height:1.5;color:#8d8176;">Бутонът долу го прилага сам.</p>""";
        }

        if (gift && string.IsNullOrWhiteSpace(message))
        {
            body += $"""<p style="margin:22px 0 4px;text-align:center;font-family:{Serif};font-size:18px;font-style:italic;line-height:1.5;color:#5e5148;">Грижата за себе си не трябва да чака.</p>""";
        }

        if (track is not null)
        {
            body += $"""<img src="{_api}/api/carts/o/{Uri.EscapeDataString(linkToken)}.gif" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0;opacity:0;">""";
        }

        var href = $"{_site}/porachka/?cart={Uri.EscapeDataString(linkToken)}";
        if (gift) href += $"&code={Uri.EscapeDataString(code!)}";
        var cta = off > 0 ? $"Вземи картите с −{off}%" : "Продължи поръчката";

        if (track == "test") title = "[Тест] " + title;
        return new RenderedEmail(
            "cart-recovery",
            title,
            Layout(gift ? "Подарък за теб" : "Количка", gift ? "Една малка грижа те чака" : "Количката е запазена", body + BigButton(cta, href), "", href, preheader));
    }

    private RenderedEmail CartSale(CartSession cart, string? track)
    {
        const int percent = PromoCode.NovemberPercent;
        var linkToken = track == "test" ? AppStore.TestTokenPrefix + cart.Token : cart.Token;
        var hello = string.IsNullOrWhiteSpace(cart.Name) ? "Здравей." : $"Здравей, {E(FirstName(cart.Name))}.";
        var subject = $"Количката ти остана. В момента има −{percent}%";
        var body = Paragraph($"{hello} Започна поръчка, но не я завърши. Запазихме количката ти точно такава, каквато я остави.")
            + Paragraph($"В момента имаме <strong style=\"color:#4e453e;\">{percent}% намаление</strong> върху цялата сума. Отстъпката се прилага сама при поръчка — не ти трябва промокод.")
            + CartOffer(cart, percent)
            + $"""<p style="margin:22px 0 4px;text-align:center;font-family:{Serif};font-size:18px;font-style:italic;line-height:1.5;color:#5e5148;">Грижата за себе си не трябва да чака.</p>""";

        if (track is not null)
        {
            body += $"""<img src="{_api}/api/carts/o/{Uri.EscapeDataString(linkToken)}.gif" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0;opacity:0;">""";
        }

        var href = $"{_site}/porachka/?cart={Uri.EscapeDataString(linkToken)}";
        if (track == "test") subject = "[Тест] " + subject;
        var note = $"""<p style="margin:0 0 8px;text-align:center;font-family:{Sans};font-size:13px;line-height:1.5;color:#8d8176;">Доставката се смята, когато довършиш поръчката.</p>""";
        return new RenderedEmail(
            "cart-sale-20",
            subject,
            Layout("Изоставена количка", $"Чака те, с {percent}% намаление", body + BigButton($"Продължи поръчката с −{percent}%", href) + note, "", href, "Запазихме я. Отстъпката се прилага сама, без код."));
    }

    private static string CartOffer(CartSession cart, int percent)
    {
        var rows = new StringBuilder();
        foreach (var item in cart.Items)
        {
            rows.Append($"""
                <tr>
                  <td style="padding:12px 0;border-bottom:1px solid #efe6d8;font-family:{Sans};font-size:15px;line-height:1.45;color:#4e453e;">{E(item.Title)}<span style="color:#8d8176;"> × {item.Quantity}</span></td>
                  <td align="right" valign="top" style="padding:12px 0 12px 16px;border-bottom:1px solid #efe6d8;font-family:{Sans};font-size:15px;color:#4e453e;white-space:nowrap;">{Money(item.Price * item.Quantity)}</td>
                </tr>
                """);
        }

        var subtotal = cart.Items.Sum(line => line.Price * line.Quantity);
        if (subtotal <= 0) subtotal = cart.Total;
        if (subtotal <= 0 && rows.Length == 0) return "";

        var discount = decimal.Round(subtotal * percent / 100m, 2);
        var now = subtotal - discount;
        var summary = new StringBuilder();
        if (rows.Length > 0) summary.Append(MoneyLine("Междинна сума", Money(subtotal), false));
        summary.Append(MoneyLine($"Намаление −{percent}%", "−" + Money(discount), false));
        summary.Append(MoneyLine("Сега", Money(now), true));
        return $"""
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 6px;">{rows}{summary}</table>
            """;
    }

    private static CartSession SampleCart() => new()
    {
        Token = "sample",
        Name = "Мария Иванова",
        Email = "maria@example.com",
        Total = 39.99m,
        Items = [new OrderLine { Title = "Справяне с тревожността", Price = 39.99m, Quantity = 1 }]
    };

    private static ShopOrder SampleOrder() => new()
    {
        Number = "RN-20260924-1042",
        CustomerName = "Мария Иванова",
        Phone = "089 111 2233",
        Email = "maria@example.com",
        City = "София",
        Address = "ул. Оборище 12",
        Note = "Моля, обадете се преди доставка.",
        PaymentMethod = "cod",
        Total = 42.22m,
        Shipping = 6.23m,
        CodFee = 0.61m,
        PromoCode = "GRIZHA10",
        DiscountPercent = 10,
        Items = [new OrderLine { Title = "Справяне с тревожността", Price = 39.99m, Quantity = 1 }],
        History = [new OrderEvent { Status = "returned", Note = "Клиентът не е намерил пратката на адреса." }]
    };

    private static ShopOrder SampleOfficeOrder()
    {
        var order = SampleOrder();
        order.DeliveryType = "office";
        order.OfficeCode = "1001";
        order.OfficeName = "София Център";
        order.Address = "ул. Примерна 1";
        order.TrackingCode = "EC123456789BG";
        return order;
    }

    private static string Items(ShopOrder order)
    {
        var rows = new StringBuilder();
        foreach (var item in order.Items)
        {
            rows.Append($"""
                <tr>
                  <td style="padding:12px 0;border-bottom:1px solid #efe6d8;font-family:{Sans};font-size:15px;line-height:1.45;color:#4e453e;">{E(item.Title)}<span style="color:#8d8176;"> × {item.Quantity}</span></td>
                  <td align="right" valign="top" style="padding:12px 0 12px 16px;border-bottom:1px solid #efe6d8;font-family:{Sans};font-size:15px;color:#4e453e;white-space:nowrap;">{Money(item.Price * item.Quantity)}</td>
                </tr>
                """);
        }

        var merchandise = order.Items.Sum(item => item.Price * item.Quantity);
        var cod = order.CodFee < 0 ? 0 : order.CodFee;
        var shipping = order.Shipping < 0 ? 0 : order.Shipping;
        if (cod > shipping)
        {
            cod = shipping;
        }

        var courier = shipping - cod;
        var goods = order.Total - shipping;
        var discountAmount = merchandise - goods;
        var summary = new StringBuilder();
        summary.Append(MoneyLine("Междинна сума", Money(merchandise), false));
        if (order.DiscountPercent > 0 && discountAmount > 0)
        {
            var code = string.IsNullOrWhiteSpace(order.PromoCode) ? "" : $" · {E(order.PromoCode)}";
            summary.Append(MoneyLine($"Отстъпка −{order.DiscountPercent}%{code}", "−" + Money(discountAmount), false));
        }

        summary.Append(MoneyLine("Доставка", Money(courier), false));
        if (cod > 0)
        {
            summary.Append(MoneyLine("Такса наложен платеж", Money(cod), false));
        }

        summary.Append(MoneyLine("Общо", Money(order.Total), true));
        summary.Append($"""
            <tr>
              <td colspan="2" style="padding:4px 0 0;font-family:{Sans};font-size:12px;line-height:1.4;color:#8d8176;">Без ДДС</td>
            </tr>
            """);
        summary.Append(MoneyLine("Плащане", E(PaymentLabel(order.PaymentMethod)), false));
        return $"""
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 6px;">{rows}{summary}</table>
            """;
    }

    private static string MoneyLine(string label, string value, bool emphasis)
    {
        var font = emphasis ? Serif : Sans;
        var size = emphasis ? "20px" : "14px";
        var color = emphasis ? "#4e453e" : "#6d6258";
        var pad = emphasis ? "14px 0 0" : "8px 0 0";
        var border = emphasis ? "border-top:1px solid #efe6d8;" : "";
        return $"""
            <tr>
              <td style="padding:{pad};{border}font-family:{font};font-size:{size};line-height:1.45;color:{color};">{label}</td>
              <td align="right" valign="bottom" style="padding:{pad};padding-left:16px;{border}font-family:{font};font-size:{size};line-height:1.45;color:{color};white-space:nowrap;">{value}</td>
            </tr>
            """;
    }

    private static string PaymentLabel(string? method) =>
        string.Equals(method, "cod", StringComparison.OrdinalIgnoreCase) ? "Наложен платеж" : "С карта";

    private static string TrackUrl(ShopOrder order)
    {
        var code = Uri.EscapeDataString(order.TrackingCode?.Trim() ?? "");
        return string.Equals(order.Courier, "boxnow", StringComparison.OrdinalIgnoreCase)
            ? "https://boxnow.bg/en/track?id=" + code
            : "https://www.econt.com/services/track-shipment/" + code;
    }

    private static string Address(ShopOrder order)
    {
        var place = string.Equals(order.Courier, "boxnow", StringComparison.OrdinalIgnoreCase)
            ? $"BOX NOW · {E(order.City)}, {E(order.Address)}"
            : $"{E(order.City)}, {E(order.Address)}";
        return Callout("Доставка", $"{E(order.CustomerName)}<br>{E(order.Phone)} · {E(order.Email)}<br>{place}{(string.IsNullOrWhiteSpace(order.Note) ? "" : $"<br>{E(order.Note)}")}");
    }

    private static string SocialLink(string id, string label, string href) =>
        $"""
        <td style="padding:0 6px;">
          <a href="{href}" style="text-decoration:none;">
            <table role="presentation" cellpadding="0" cellspacing="0">
              <tr>
                <td valign="middle" style="padding-right:8px;"><img src="cid:{id}" width="20" height="20" alt="" style="display:block;border:0;outline:none;width:20px;height:20px;"></td>
                <td valign="middle" style="font-family:{Sans};font-size:13px;line-height:20px;color:#6d6258;">{label}</td>
              </tr>
            </table>
          </a>
        </td>
        """;

    private string Layout(string eyebrow, string title, string inner, string cta, string href, string? preheader = null, string? extraLabel = null, string? extraHref = null, string? footnote = null)
    {
        var preview = string.IsNullOrWhiteSpace(preheader) ? title : preheader;
        return $$"""
        <!DOCTYPE html>
        <html lang="bg">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width,initial-scale=1">
          <meta name="color-scheme" content="light">
          <meta name="supported-color-schemes" content="light">
          <title>{{E(title)}}</title>
          <style>
            @media only screen and (max-width: 620px) {
              .email-card { padding: 28px 22px !important; }
              .email-title { font-size: 30px !important; }
            }
          </style>
        </head>
        <body style="margin:0;padding:0;background:#f6f1e8;" bgcolor="#f6f1e8">
          <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#f6f1e8;">{{E(preview)}}</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f6f1e8" style="background:#f6f1e8;">
            <tr><td align="center" style="padding:32px 16px 40px;">
              <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;">
                <tr><td align="center" style="padding:0 12px 22px;">
                  <a href="{{_site}}/" style="text-decoration:none;">
                    <img src="cid:logo-rn" width="96" height="88" alt="Росица Неделчева" style="display:block;margin:0 auto;border:0;outline:none;width:96px;height:auto;">
                  </a>
                  <p style="margin:14px 0 0;font-family:{{Serif}};font-size:22px;line-height:1.2;letter-spacing:0.01em;color:#4e453e;">Росица Неделчева</p>
                  <p style="margin:6px 0 0;font-family:{{Sans}};font-size:11px;line-height:1.4;letter-spacing:0.18em;text-transform:uppercase;color:#8f7350;">Психолог и психотерапевт</p>
                </td></tr>
                <tr><td class="email-card" bgcolor="#fffdf8" style="background:#fffdf8;border:1px solid #e6dfd4;border-top:3px solid #c4a574;border-radius:18px;padding:34px 36px 32px;">
                  <p style="margin:0 0 10px;font-family:{{Sans}};font-size:11px;line-height:1.4;letter-spacing:0.18em;text-transform:uppercase;color:#8f7350;">{{E(eyebrow)}}</p>
                  <h1 class="email-title" style="margin:0 0 16px;font-family:{{Serif}};font-weight:500;font-size:34px;line-height:1.15;color:#4e453e;">{{E(title)}}</h1>
                  {{inner}}
                  {{Actions(cta, href, extraLabel, extraHref)}}
                  {{(footnote is null ? "" : $"<p style=\"margin:26px 0 0;padding-top:16px;border-top:1px solid #efe6d8;font-family:{Sans};font-size:12px;line-height:1.6;color:#8d8176;\">{footnote}</p>")}}
                </td></tr>
                <tr><td align="center" style="padding:26px 12px 0;">
                  <table role="presentation" cellpadding="0" cellspacing="0" align="center">
                    <tr>
                      {{SocialLink("instagram", "Instagram", InstagramUrl)}}
                      <td width="14"></td>
                      {{SocialLink("facebook", "Facebook", FacebookUrl)}}
                      <td width="14"></td>
                      {{SocialLink("tiktok", "TikTok", TikTokUrl)}}
                    </tr>
                  </table>
                  <p style="margin:18px 0 0;font-family:{{Sans}};font-size:13px;line-height:1.7;color:#8d8176;">
                    <a href="mailto:rosiinedelcheva@gmail.com" style="color:#6d6258;text-decoration:none;">rosiinedelcheva@gmail.com</a>
                  </p>
                  <p style="margin:8px 0 0;font-family:{{Sans}};font-size:12px;line-height:1.7;color:#a3988e;">
                    <a href="{{_site}}/karti/" style="color:#a3988e;text-decoration:none;">Карти</a>
                    &nbsp;·&nbsp;
                    <a href="{{_site}}/za-men/" style="color:#a3988e;text-decoration:none;">За мен</a>
                    &nbsp;·&nbsp;
                    <a href="{{_site}}/kontakti/" style="color:#a3988e;text-decoration:none;">Контакти</a>
                  </p>
                </td></tr>
              </table>
            </td></tr>
          </table>
        </body></html>
        """;
    }

    private static string Actions(string cta, string href, string? extraLabel, string? extraHref)
    {
        if (string.IsNullOrWhiteSpace(cta)) return "";
        var extra = string.IsNullOrWhiteSpace(extraLabel) || string.IsNullOrWhiteSpace(extraHref)
            ? ""
            : $"""<tr><td style="padding:10px 0 0;">{Pill(extraLabel, extraHref, false)}</td></tr>""";
        return $"""
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0;">
              <tr><td style="padding:26px 0 0;">{Pill(cta, href, true)}</td></tr>
              {extra}
            </table>
            """;
    }

    private static string Pill(string label, string href, bool filled)
    {
        var background = filled ? "#5e5148" : "#fffdf8";
        var color = filled ? "#f6f1e8" : "#5e5148";
        var border = filled ? "border:0;" : "border:1px solid #5e5148;";
        return $"""
            <table role="presentation" cellpadding="0" cellspacing="0">
              <tr>
                <td align="center" bgcolor="{background}" style="border-radius:999px;background:{background};{border}">
                  <a href="{href}" style="display:inline-block;padding:13px 26px;font-family:{Sans};font-size:14px;line-height:1.2;color:{color};text-decoration:none;border-radius:999px;">{E(label)}</a>
                </td>
              </tr>
            </table>
            """;
    }

    private static string BigButton(string label, string href) =>
        $"""
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 18px;">
          <tr><td align="center" bgcolor="#5e5148" style="background:#5e5148;border-radius:14px;">
            <a href="{href}" style="display:block;padding:20px 24px;font-family:{Sans};font-size:18px;font-weight:600;line-height:1.2;letter-spacing:0.02em;color:#fffdf8;text-decoration:none;border-radius:14px;">{E(label)}&nbsp;&nbsp;→</a>
          </td></tr>
        </table>
        """;

    private static string Paragraph(string html) =>
        $"""<p style="margin:0 0 14px;font-family:{Sans};font-size:15px;line-height:1.7;color:#6d6258;">{html}</p>""";

    private static string Callout(string label, string html) =>
        $"""
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 16px;">
          <tr><td bgcolor="#f4efe6" style="background:#f4efe6;border-left:3px solid #c4a574;border-radius:12px;padding:14px 16px;">
            <div style="font-family:{Sans};font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#8f7350;">{label}</div>
            <div style="margin-top:6px;font-family:{Serif};font-size:17px;line-height:1.5;color:#4e453e;">{html}</div>
          </td></tr>
        </table>
        """;

    private static string CodeBox(string code, string caption) =>
        $"""
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:10px 0 18px;">
          <tr><td align="center" bgcolor="#5e5148" style="background:#5e5148;border-radius:14px;padding:22px 16px;">
            <div style="font-family:{Sans};font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#dfd5b1;">{caption}</div>
            <div style="margin-top:8px;font-family:'Courier New',Courier,monospace;font-size:32px;line-height:1.2;font-weight:700;letter-spacing:0.08em;color:#fffdf8;">{code}</div>
          </td></tr>
        </table>
        """;

    private static string Money(decimal value) =>
        value.ToString("0.00", CultureInfo.InvariantCulture).Replace(".", ",") + " €";

    private static string FirstName(string name)
    {
        var part = name.Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault();
        return string.IsNullOrWhiteSpace(part) ? name : part;
    }

    private string UnsubscribeNote(string email) =>
        $"Получаваш това писмо, защото {E(email)} е записан за бюлетина. Не искаш повече такива писма? <a href=\"{_site}/otpisvane/?t={_unsubscribe.Create(email)}\" style=\"color:#6d6258;text-decoration:underline;\">Отпиши се</a>";

    private static string E(string? value) => WebUtility.HtmlEncode(value ?? "");
}
