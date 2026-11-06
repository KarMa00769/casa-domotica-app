using CasaDomotica.Identity.Application.Authentication;
using CasaDomotica.Identity.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace CasaDomotica.Identity.Application.Tests;

public class LoginTests
{
    private readonly Login _login;

    public LoginTests()
    {
        var services = new ServiceCollection();
        services.AddIdentityInfrastructure();
        services.AddScoped<Login>();
        _login = services.BuildServiceProvider().GetRequiredService<Login>();
    }

    [Fact]
    public async Task Login_with_unknown_email_returns_failure()
    {
        var result = await _login.ExecuteAsync("unknown@local", "any");

        Assert.IsType<Common.Result<LoginResponse>.Failure>(result);
    }
}
