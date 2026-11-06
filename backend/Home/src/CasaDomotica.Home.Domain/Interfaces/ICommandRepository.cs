using CasaDomotica.Home.Domain.Entities;

namespace CasaDomotica.Home.Domain.Interfaces;

public interface ICommandRepository
{
    Task AddAsync(HomeCommand command, CancellationToken cancellationToken = default);
    Task<HomeCommand?> FindAsync(string commandId, CancellationToken cancellationToken = default);
}
