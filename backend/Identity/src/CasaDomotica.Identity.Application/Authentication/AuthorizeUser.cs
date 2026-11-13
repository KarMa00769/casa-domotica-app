using CasaDomotica.Identity.Domain.Interfaces;
namespace CasaDomotica.Identity.Application.Authentication;
public enum AuthorizationOutcome { Allowed, Denied, SessionRevoked }
public sealed class AuthorizeUser(IUserRepository users, ISessionRepository sessions, IDateTimeProvider clock)
{
    public async Task<AuthorizationOutcome> EvaluateAsync(Guid userId, Guid sessionId, Guid houseId, string action, CancellationToken ct)
    {
        if (action is not ("home:read" or "home:control:lights")) return AuthorizationOutcome.Denied;
        if (!await sessions.IsActiveAsync(sessionId, userId, clock.UtcNow, ct)) return AuthorizationOutcome.SessionRevoked;
        var user = await users.FindByIdAsync(userId, ct);
        return user is { Enabled: true } && user.Memberships.Any(x => x.HouseId == houseId && x.Role is "admin" or "resident") ? AuthorizationOutcome.Allowed : AuthorizationOutcome.Denied;
    }
    public async Task<bool> ExecuteAsync(Guid userId, Guid sessionId, Guid houseId, string action, CancellationToken ct) => await EvaluateAsync(userId, sessionId, houseId, action, ct) == AuthorizationOutcome.Allowed;
}
