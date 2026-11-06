using CasaDomotica.Identity.Domain.Interfaces;
using CasaDomotica.Identity.Infrastructure.Persistence;
using CasaDomotica.Identity.Infrastructure.Services;
using Microsoft.Extensions.DependencyInjection;

namespace CasaDomotica.Identity.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddIdentityInfrastructure(this IServiceCollection services)
    {
        services.AddSingleton<IUserRepository, InMemoryUserRepository>();
        services.AddSingleton<ITokenService, StubTokenService>();
        services.AddSingleton<IDateTimeProvider, SystemDateTimeProvider>();
        return services;
    }
}
