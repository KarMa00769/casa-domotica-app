using CasaDomotica.Identity.Domain.Entities;

namespace CasaDomotica.Identity.Domain.Interfaces;

public interface IUserRepository
{
    Task<User?> FindByEmailAsync(string email, CancellationToken cancellationToken = default);
}
