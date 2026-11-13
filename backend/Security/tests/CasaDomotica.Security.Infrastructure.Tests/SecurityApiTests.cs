using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using CasaDomotica.Security.Infrastructure;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Microsoft.IdentityModel.Tokens;
using Xunit;

public sealed class SecurityApiTests
{
    private sealed class Authorizer(Guid allowedHouse, Guid allowedUser) : ISecurityAuthorizer
    {
        public Task<bool> CheckAsync(Guid user, Guid session, Guid house, string action, Guid correlation, CancellationToken ct) => Task.FromResult(user == allowedUser && house == allowedHouse && action == "security:read");
    }
    [Fact]
    public async Task ActivityDetailRequiresValidTokenAndCurrentHouseAccess()
    {
        var house = Guid.NewGuid(); var user = Guid.NewGuid(); var eventId = Guid.NewGuid();
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        await using var connection = new SqliteConnection("Data Source=:memory:"); await connection.OpenAsync();
        var options = new DbContextOptionsBuilder<SecurityDb>().UseSqlite(connection).Options;
        await using (var db = new SecurityDb(options))
        {
            await db.Database.EnsureCreatedAsync();
            db.Activity.Add(new ActivityRow { EventId = eventId, HouseId = house, Type = "motion", Result = "armed", RoomId = "sala", OccurredAtUtc = DateTimeOffset.UtcNow, ReceivedAtUtc = DateTimeOffset.UtcNow });
            await db.SaveChangesAsync();
        }
        var config = new Dictionary<string, string?> { ["ConnectionStrings:SecurityDb"] = "Server=unused;Database=unused;", ["Jwt:PublicKeyPem"] = key.ExportSubjectPublicKeyInfoPem(), ["Jwt:KeyId"] = "test-key" };
        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development"); builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(config));
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<SecurityDb>>(); services.RemoveAll<IDbContextOptionsConfiguration<SecurityDb>>(); services.RemoveAll<SecurityDb>();
                services.AddDbContext<SecurityDb>(o => o.UseSqlite(connection));
                services.RemoveAll<ISecurityAuthorizer>(); services.AddScoped<ISecurityAuthorizer>(_ => new Authorizer(house, user));
                foreach (var descriptor in services.Where(x => x.ServiceType == typeof(IHostedService) && x.ImplementationType == typeof(SecurityBusWorker)).ToArray()) services.Remove(descriptor);
            });
        });
        using var client = factory.CreateClient(); var path = $"/api/v1/security/houses/{house}/activity/{eventId}";
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(path)).StatusCode);
        string Token(ECDsa signingKey, string audience = "Security.Public")
        {
            var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            var payload = new JwtPayload { ["iss"] = "Identity", ["aud"] = audience, ["sub"] = user.ToString(), ["sid"] = Guid.NewGuid().ToString(), ["iat"] = now, ["exp"] = now + 300 };
            return new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(new JwtHeader(new SigningCredentials(new ECDsaSecurityKey(signingKey) { KeyId = "test-key" }, SecurityAlgorithms.EcdsaSha256)), payload));
        }
        using var wrong = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token(wrong));
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(path)).StatusCode);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token(key, "Home.Public"));
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(path)).StatusCode);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token(key));
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/api/v1/security/houses/{Guid.NewGuid()}/activity/{eventId}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/api/v1/security/houses/{Guid.NewGuid()}/diagnostics/bus")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/v1/security/houses/{house}/activity/{Guid.NewGuid()}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync(path)).StatusCode);
    }
}
