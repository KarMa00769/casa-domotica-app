using CasaDomotica.Home.Domain.Interfaces;
using CasaDomotica.Home.Infrastructure.Persistence;
using Microsoft.Extensions.DependencyInjection;

namespace CasaDomotica.Home.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddHomeInfrastructure(this IServiceCollection services)
    {
        services.AddSingleton<ILightRepository, InMemoryLightRepository>();
        services.AddSingleton<ICommandRepository, InMemoryCommandRepository>();
        return services;
    }
}
