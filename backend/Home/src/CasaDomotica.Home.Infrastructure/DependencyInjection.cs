using CasaDomotica.Home.Domain.Interfaces;
using CasaDomotica.Home.Infrastructure.Runtime;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
namespace CasaDomotica.Home.Infrastructure;
public static class DependencyInjection
{
    public static IServiceCollection AddHomeInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddDbContext<HomeDb>(options => options.AddInterceptors(new SqlWarmupInterceptor()).UseSqlServer(configuration.GetConnectionString("HomeDb") ?? throw new InvalidOperationException("Configure ConnectionStrings:HomeDb through protected configuration.")));
        services.AddScoped<IHomeRuntime, SqlHomeRuntime>();
        services.AddSingleton<HomeServiceTokenCache>();
        services.AddHttpClient<IdentityAuthorizer>(client => client.Timeout = TimeSpan.FromSeconds(15));
        services.AddScoped<IUserAuthorizer>(provider => provider.GetRequiredService<IdentityAuthorizer>());
        services.AddSingleton<IoTConnection>();
        services.AddSingleton<RuntimeWakeups>(); services.AddSingleton<BusConnection>(); services.AddScoped<OutboxPublisher>();
        services.AddScoped<IDeviceDispatcher, DeviceDispatcher>();
        services.AddScoped<CaptureVerifier>(); services.AddScoped<DeviceIngestion>(); services.AddScoped<HomeAdministration>();
        return services;
    }
}
