using CasaDomotica.Identity.Domain.Entities;
using CasaDomotica.Identity.Domain.Interfaces;
using CasaDomotica.Identity.Domain.ValueObjects;

namespace CasaDomotica.Identity.Infrastructure.Persistence;

public sealed class InMemoryUserRepository : IUserRepository
{
    private static readonly User DemoUser = new()
    {
        Id = Guid.Parse("cccccccc-cccc-cccc-cccc-cccccccccccc"),
        Email = "demo@casadomotica.local",
        Memberships =
        [
            new HouseMembership(Guid.Parse("55555555-5555-5555-5555-555555555555"), "resident")
        ]
    };

    public Task<User?> FindByEmailAsync(string email, CancellationToken cancellationToken = default)
    {
        return Task.FromResult(email.Equals(DemoUser.Email, StringComparison.OrdinalIgnoreCase) ? DemoUser : null);
    }
}
