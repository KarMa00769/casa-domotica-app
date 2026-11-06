namespace CasaDomotica.Home.Domain.Entities;

public sealed class HomeCommand
{
    public string CommandId { get; init; } = string.Empty;
    public string HouseId { get; init; } = string.Empty;
    public string LightId { get; init; } = string.Empty;
    public string Type { get; init; } = string.Empty;
    public string Status { get; private set; } = "pending";
    public DateTimeOffset RequestedAt { get; init; }

    public void MarkTerminal(string status)
    {
        Status = status;
    }
}
