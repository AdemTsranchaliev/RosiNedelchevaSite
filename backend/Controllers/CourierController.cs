using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RosiNedelcheva.Api.Models;
using RosiNedelcheva.Api.Services;

namespace RosiNedelcheva.Api.Controllers;

[ApiController]
[Authorize(Roles = "Admin")]
[Route("api/courier")]
public class CourierController : ControllerBase
{
    private readonly AppStore _store;
    private readonly EcontService _econt;
    private readonly BoxNowService _boxnow;
    private readonly BoxNowLabelService _boxnowLabels;

    public CourierController(AppStore store, EcontService econt, BoxNowService boxnow, BoxNowLabelService boxnowLabels)
    {
        _store = store;
        _econt = econt;
        _boxnow = boxnow;
        _boxnowLabels = boxnowLabels;
    }

    [AllowAnonymous]
    [HttpGet("boxnow/offices")]
    public async Task<ActionResult> BoxNowOffices([FromQuery] string? city, [FromQuery] string? q)
    {
        try
        {
            return Ok(await _boxnow.Search(city, q));
        }
        catch (Exception exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    [AllowAnonymous]
    [HttpGet("boxnow/locator")]
    public async Task<ActionResult> BoxNowLocator()
    {
        try
        {
            return Ok(await _boxnow.Locator());
        }
        catch (Exception exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    [AllowAnonymous]
    [HttpGet("offices")]
    public async Task<ActionResult> Offices([FromQuery] string? city, [FromQuery] string? q)
    {
        if (!string.IsNullOrWhiteSpace(q)) return Ok(await _econt.SearchOffices(_store.Courier(), q.Trim()));
        if (string.IsNullOrWhiteSpace(city)) return Ok(Array.Empty<EcontOffice>());
        return Ok(await _econt.Offices(_store.Courier(), city.Trim()));
    }

    [AllowAnonymous]
    [HttpGet("locator")]
    public async Task<ActionResult> Locator() => Ok(await _econt.Locator(_store.Courier()));

    [AllowAnonymous]
    [HttpGet("cities")]
    public async Task<ActionResult> Cities([FromQuery] string q)
    {
        if (string.IsNullOrWhiteSpace(q)) return Ok(Array.Empty<EcontCity>());
        return Ok(await _econt.SuggestCities(_store.Courier(), q.Trim()));
    }

    [AllowAnonymous]
    [HttpGet("streets")]
    public async Task<ActionResult> Streets([FromQuery] string city, [FromQuery] string q)
    {
        if (string.IsNullOrWhiteSpace(city) || string.IsNullOrWhiteSpace(q)) return Ok(Array.Empty<string>());
        return Ok(await _econt.SuggestStreets(_store.Courier(), city.Trim(), q.Trim()));
    }

    [AllowAnonymous]
    [HttpPost("quote")]
    public async Task<ActionResult<ShippingQuote>> Quote([FromBody] ShopOrder order)
    {
        if (string.IsNullOrWhiteSpace(order.City)) return BadRequest(new { message = "Изберете град." });
        try
        {
            return Ok(await _econt.QuoteShipping(_store.Courier(), order, order.Total));
        }
        catch (Exception exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    [AllowAnonymous]
    [HttpPost("compare")]
    public async Task<ActionResult<DeliveryCompare>> Compare([FromBody] ShopOrder order)
    {
        if (string.IsNullOrWhiteSpace(order.City)) return BadRequest(new { message = "Изберете град." });
        try
        {
            return Ok(await _econt.CompareDelivery(_store.Courier(), order, order.Total));
        }
        catch (Exception exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    [HttpGet("orders/{id:int}/track")]
    public async Task<ActionResult> Track(int id)
    {
        var order = _store.Orders().FirstOrDefault(item => item.Id == id);
        if (order is null || string.IsNullOrWhiteSpace(order.TrackingCode)) return NotFound();
        try
        {
            var track = await _econt.Track(_store.Courier(), order.TrackingCode);
            if (track is null) return NotFound(new { message = "Еконт не върна статус за тази товарителница." });
            _store.RememberCourierStatus(order.Id, track.Status, track.StaySince, track.Taken ? track.StayUntil ?? DateTime.UtcNow : null);
            return Ok(track);
        }
        catch (Exception exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    [HttpGet("account")]
    public async Task<ActionResult<CourierAccount>> Account()
    {
        try
        {
            return Ok(await _econt.Describe(_store.Courier()));
        }
        catch (Exception exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    [HttpGet]
    public ActionResult<CourierSettings> Settings() => Ok(Public(_store.Courier()));

    [HttpPut]
    public ActionResult<CourierSettings> Save([FromBody] CourierSettings incoming)
    {
        if (string.IsNullOrWhiteSpace(incoming.SenderName) ||
            string.IsNullOrWhiteSpace(incoming.SenderPhone) ||
            string.IsNullOrWhiteSpace(incoming.City) ||
            string.IsNullOrWhiteSpace(incoming.Street))
        {
            return BadRequest(new { message = "Попълнете подател, телефон, град и улица." });
        }

        var current = _store.Courier();
        if (string.IsNullOrWhiteSpace(incoming.Password))
        {
            incoming.Password = current.Password;
        }

        incoming.Username = string.IsNullOrWhiteSpace(incoming.Username) ? current.Username : incoming.Username.Trim();
        if (string.IsNullOrWhiteSpace(incoming.BoxNowClientSecret)) incoming.BoxNowClientSecret = current.BoxNowClientSecret;
        if (string.IsNullOrWhiteSpace(incoming.BoxNowClientId)) incoming.BoxNowClientId = current.BoxNowClientId;
        if (string.IsNullOrWhiteSpace(incoming.BoxNowApiUrl)) incoming.BoxNowApiUrl = current.BoxNowApiUrl;
        if (string.IsNullOrWhiteSpace(incoming.BoxNowPartnerId)) incoming.BoxNowPartnerId = current.BoxNowPartnerId;
        if (string.IsNullOrWhiteSpace(incoming.BoxNowWarehouseId)) incoming.BoxNowWarehouseId = current.BoxNowWarehouseId;
        if (incoming.BoxNowCompartmentSize is < 1 or > 3) incoming.BoxNowCompartmentSize = current.BoxNowCompartmentSize is >= 1 and <= 3 ? current.BoxNowCompartmentSize : 1;
        return Ok(Public(_store.UpdateCourier(incoming)));
    }

    [HttpPost("orders/{id:int}/label")]
    public async Task<ActionResult<ShopOrder>> CreateLabel(int id)
    {
        var order = _store.Orders().FirstOrDefault(item => item.Id == id);
        if (order is null)
        {
            return NotFound();
        }

        if (!string.IsNullOrWhiteSpace(order.TrackingCode))
        {
            return Ok(order);
        }

        if (string.Equals(order.PaymentMethod, "card", StringComparison.OrdinalIgnoreCase) && order.PaymentStatus == "unpaid")
        {
            return BadRequest(new { message = "Поръчката още не е платена с карта." });
        }

        var boxnowOrder = string.Equals(order.Courier, "boxnow", StringComparison.OrdinalIgnoreCase);
        try
        {
            var settings = _store.Courier();
            var waybill = boxnowOrder
                ? await _boxnowLabels.Create(settings, order, await _econt.MerchantPhone(settings))
                : await _econt.CreateLabel(settings, order);
            var updated = _store.SetWaybill(id, waybill.Number, waybill.PdfUrl, waybill.Note);
            return Ok(updated);
        }
        catch (Exception exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    [HttpDelete("orders/{id:int}/label")]
    public async Task<ActionResult<ShopOrder>> DeleteLabel(int id)
    {
        var order = _store.Orders().FirstOrDefault(item => item.Id == id);
        if (order is null)
        {
            return NotFound();
        }

        if (string.IsNullOrWhiteSpace(order.TrackingCode))
        {
            return BadRequest(new { message = "Няма товарителница за изтриване." });
        }

        if (order.Status is "shipped" or "completed" or "unclaimed" or "returned")
        {
            return BadRequest(new { message = "Пратката вече е изпратена. Товарителницата не може да се изтрие." });
        }

        try
        {
            if (string.Equals(order.Courier, "boxnow", StringComparison.OrdinalIgnoreCase))
            {
                await _boxnowLabels.Cancel(_store.Courier(), order.TrackingCode);
            }
            else
            {
                await _econt.DeleteLabel(_store.Courier(), order.TrackingCode);
            }
            var updated = _store.ClearWaybill(id);
            return updated is null ? NotFound() : Ok(updated);
        }
        catch (Exception exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    [HttpGet("orders/{id:int}/label/file")]
    public async Task<IActionResult> LabelFile(int id)
    {
        var order = _store.Orders().FirstOrDefault(item => item.Id == id);
        if (order is null || string.IsNullOrWhiteSpace(order.TrackingCode)) return NotFound();
        if (!string.Equals(order.Courier, "boxnow", StringComparison.OrdinalIgnoreCase))
        {
            if (string.IsNullOrWhiteSpace(order.LabelUrl)) return NotFound();
            return Redirect(order.LabelUrl);
        }

        try
        {
            var file = await _boxnowLabels.Download(_store.Courier(), order.LabelUrl, order.TrackingCode);
            return File(file.Bytes, file.ContentType, $"{order.TrackingCode}.pdf");
        }
        catch (Exception exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    private static CourierSettings Public(CourierSettings settings) => new()
    {
        UseDemo = settings.UseDemo,
        Username = settings.Username,
        Password = "",
        SenderName = settings.SenderName,
        SenderPhone = settings.SenderPhone,
        City = settings.City,
        PostCode = settings.PostCode,
        Street = settings.Street,
        StreetNumber = settings.StreetNumber,
        Weight = settings.Weight,
        Description = settings.Description,
        BoxNowClientId = settings.BoxNowClientId,
        BoxNowClientSecret = "",
        BoxNowApiUrl = settings.BoxNowApiUrl,
        BoxNowPartnerId = settings.BoxNowPartnerId,
        BoxNowWarehouseId = settings.BoxNowWarehouseId,
        BoxNowCompartmentSize = settings.BoxNowCompartmentSize
    };
}
