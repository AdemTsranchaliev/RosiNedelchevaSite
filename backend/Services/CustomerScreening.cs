using RosiNedelcheva.Api.Models;

namespace RosiNedelcheva.Api.Services;

public class CustomerScreening
{
    private readonly AppStore _store;
    private readonly NekorektenService _nekorekten;
    private readonly ILogger<CustomerScreening> _logger;

    public CustomerScreening(AppStore store, NekorektenService nekorekten, ILogger<CustomerScreening> logger)
    {
        _store = store;
        _nekorekten = nekorekten;
        _logger = logger;
    }

    public async Task TryCheck(ShopOrder order)
    {
        try
        {
            if (!string.Equals(order.PaymentMethod, "cod", StringComparison.OrdinalIgnoreCase)) return;
            if (_store.HasReputation(order.Id)) return;

            var key = _store.NekorektenKey();
            if (string.IsNullOrWhiteSpace(key) || string.IsNullOrWhiteSpace(order.Phone)) return;

            var lookup = await _nekorekten.SearchPhone(key, order.Phone);
            _store.SaveReputation(new ReputationCheck
            {
                OrderId = order.Id,
                Name = order.CustomerName,
                Email = order.Email,
                Phone = lookup.Phone,
                Count = lookup.Count,
                Reports = lookup.Reports
            });
            var note = lookup.Count switch
            {
                0 => "Некоректен: няма сигнали.",
                1 => "Некоректен: 1 сигнал.",
                _ => $"Некоректен: {lookup.Count} сигнала."
            };
            _store.AddOrderNote(order.Id, note);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            _logger.LogWarning(exception, "Nekorekten check failed for order {OrderId}", order.Id);
        }
    }
}
