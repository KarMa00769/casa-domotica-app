using CasaDomotica.Identity.Domain.Interfaces;

namespace CasaDomotica.Identity.Infrastructure.Services;

/// <summary>
/// Stub token service for C08 bootstrap only. Does not perform real cryptography.
/// C09 will replace this with a real JWT signing implementation backed by JWKS.
/// </summary>
public sealed class StubTokenService : ITokenService
{
    public string GenerateAccessToken(Guid userId, Guid sessionId, IEnumerable<string> audiences)
    {
        var aud = string.Join(",", audiences);
        return $"stub-access-token|u={userId}|s={sessionId}|aud={aud}|iat={DateTimeOffset.UtcNow.ToUnixTimeSeconds()}";
    }

    public string GenerateServiceToken(string clientId, string scope)
    {
        return $"stub-service-token|client={clientId}|scope={scope}|iat={DateTimeOffset.UtcNow.ToUnixTimeSeconds()}";
    }
}
