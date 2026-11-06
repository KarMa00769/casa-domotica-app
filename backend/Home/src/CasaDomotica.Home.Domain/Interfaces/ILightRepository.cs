using CasaDomotica.Home.Domain.Entities;

namespace CasaDomotica.Home.Domain.Interfaces;

public interface ILightRepository
{
    Task<Light?> FindAsync(string houseId, string lightId, CancellationToken cancellationToken = default);
}
