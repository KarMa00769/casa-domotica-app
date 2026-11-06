using CasaDomotica.Home.Application.Commands;
using CasaDomotica.Home.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace CasaDomotica.Home.Application.Tests;

public class SendLightCommandTests
{
    private readonly SendLightCommand _handler;

    public SendLightCommandTests()
    {
        var services = new ServiceCollection();
        services.AddHomeInfrastructure();
        services.AddScoped<SendLightCommand>();
        _handler = services.BuildServiceProvider().GetRequiredService<SendLightCommand>();
    }

    [Fact]
    public async Task Send_command_for_unknown_light_returns_failure()
    {
        var result = await _handler.ExecuteAsync("unknown", "unknown", "SetLight", new { on = true }, "cmd-001");

        Assert.IsType<Common.Result<SendLightCommandResponse>.Failure>(result);
    }
}
