using CasaDomotica.Home.Domain.Entities;
using CasaDomotica.Home.Domain.Interfaces;

namespace CasaDomotica.Home.Infrastructure.Persistence;

public sealed class InMemoryLightRepository : ILightRepository
{
    private static readonly Light DemoLight = new()
    {
        Id = "sala",
        HouseId = "55555555-5555-5555-5555-555555555555"
    };

    public Task<Light?> FindAsync(string houseId, string lightId, CancellationToken cancellationToken = default)
    {
        return Task.FromResult(
            houseId == DemoLight.HouseId && lightId == DemoLight.Id ? DemoLight : null);
    }
}
