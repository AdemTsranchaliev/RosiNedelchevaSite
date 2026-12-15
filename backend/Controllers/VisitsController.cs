using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RosiNedelcheva.Api.Models;
using RosiNedelcheva.Api.Services;

namespace RosiNedelcheva.Api.Controllers;

[ApiController]
[Route("api")]
public class VisitsController : ControllerBase
{
    private readonly VisitorStore _visitors;
    private readonly IConfiguration _configuration;

    public VisitsController(VisitorStore visitors, IConfiguration configuration)
    {
        _visitors = visitors;
        _configuration = configuration;
    }

    [HttpPost("visits")]
    public async Task<ActionResult> Track([FromBody] VisitInput input)
    {
        if (!VisitorStore.IsToken(input.Visitor) || !VisitorStore.IsToken(input.Session))
        {
            return BadRequest(new { message = "Невалидно посещение." });
        }

        if (input.Path?.StartsWith("/admin", StringComparison.OrdinalIgnoreCase) == true) return NoContent();
        await _visitors.TrackPage(input, Request.Headers.UserAgent.ToString(), SiteHost());
        return NoContent();
    }

    [HttpPost("visits/forget")]
    public async Task<ActionResult> Forget([FromBody] ForgetVisitorRequest request)
    {
        if (!VisitorStore.IsToken(request.Visitor)) return NoContent();
        await _visitors.Forget(request.Visitor!);
        return NoContent();
    }

    [Authorize(Roles = "Admin")]
    [HttpGet("visitors/stats")]
    public async Task<ActionResult<VisitorStats>> Stats([FromQuery] int days = 30, [FromQuery] int offset = 0) =>
        Ok(await _visitors.Stats(Math.Clamp(days, 1, VisitorStore.KeepDays), offset));

    [Authorize(Roles = "Admin")]
    [HttpGet("visitors")]
    public async Task<ActionResult<IEnumerable<Visitor>>> List([FromQuery] int days = 30, [FromQuery] string? filter = null) =>
        Ok(await _visitors.List(Math.Clamp(days, 1, VisitorStore.KeepDays), filter ?? "all"));

    [Authorize(Roles = "Admin")]
    [HttpGet("visitors/{id:int}")]
    public async Task<ActionResult<VisitorDetail>> Detail(int id)
    {
        var detail = await _visitors.Detail(id);
        return detail is null ? NotFound() : Ok(detail);
    }

    private string SiteHost()
    {
        var site = _configuration["Mail:SiteUrl"];
        if (Uri.TryCreate(site, UriKind.Absolute, out var uri))
        {
            var host = uri.Host.ToLowerInvariant();
            return host.StartsWith("www.") ? host[4..] : host;
        }

        return Request.Host.Host.ToLowerInvariant();
    }
}
