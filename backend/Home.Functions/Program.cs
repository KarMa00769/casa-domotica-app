using CasaDomotica.Home.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

var host = new HostBuilder()
    .ConfigureFunctionsWorkerDefaults()
    .ConfigureServices(services =>
    {
        services.AddHomeInfrastructure();
    })
    .Build();

await host.RunAsync();

// NOTE: C08 does not register any Function triggers.
// C12 will add the telemetry ingestion trigger when consumer group and Event Hubs access are authorized.
