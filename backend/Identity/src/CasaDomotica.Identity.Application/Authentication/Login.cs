using CasaDomotica.Identity.Application.Common;
using CasaDomotica.Identity.Domain.Entities;
using CasaDomotica.Identity.Domain.Interfaces;

namespace CasaDomotica.Identity.Application.Authentication;

public sealed class Login
{
    private readonly IUserRepository _userRepository;
    private readonly ITokenService _tokenService;
    private readonly IDateTimeProvider _dateTimeProvider;

    public Login(IUserRepository userRepository, ITokenService tokenService, IDateTimeProvider dateTimeProvider)
    {
        _userRepository = userRepository;
        _tokenService = tokenService;
        _dateTimeProvider = dateTimeProvider;
    }

    public async Task<Result<LoginResponse>> ExecuteAsync(string email, string password, CancellationToken cancellationToken = default)
    {
        var user = await _userRepository.FindByEmailAsync(email, cancellationToken);
        if (user is null)
        {
            return new Result<LoginResponse>.Failure("invalid_credentials", "Invalid credentials.");
        }

        // Password verification is intentionally not implemented in C08.
        // C09 will introduce a real password hashing port and implementation.
        if (string.IsNullOrWhiteSpace(password))
        {
            return new Result<LoginResponse>.Failure("invalid_credentials", "Invalid credentials.");
        }

        var sessionId = Guid.NewGuid();
        var accessToken = _tokenService.GenerateAccessToken(user.Id, sessionId, ["Identity.Public", "Home.Public"]);
        var refreshToken = $"refresh-placeholder-{Guid.NewGuid():N}";

        return new Result<LoginResponse>.Success(new LoginResponse(
            accessToken,
            refreshToken,
            300,
            604800,
            sessionId,
            user.Id));
    }
}

public sealed record LoginResponse(
    string AccessToken,
    string RefreshToken,
    int ExpiresIn,
    int RefreshExpiresIn,
    Guid SessionId,
    Guid UserId);
