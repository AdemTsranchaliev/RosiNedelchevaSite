namespace RosiNedelcheva.Api.Models;

public class AuditSettings
{
    public const string DefaultEik = "207831234";
    public const string DefaultDomain = "rosinedelcheva.com";
    public const string DefaultShopNumber = "RF0008424";

    public string Eik { get; set; } = "";
    public string VatNumber { get; set; } = "";
    public string EShopNumber { get; set; } = "";
    public string DomainName { get; set; } = "";
    public string ProcId { get; set; } = "";
    public int? VatRate { get; set; }
}
