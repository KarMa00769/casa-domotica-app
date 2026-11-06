using CasaDomotica.Identity.Application.Authentication;
using CasaDomotica.Identity.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddIdentityInfrastructure();
builder.Services.AddScoped<Login>();
builder.Services.AddHealthChecks();

var app = builder.Build();

app.MapHealthChecks("/health");

// C08 bootstrap: authentication endpoints are defined but return 501.
// C09 will implement real password verification, JWT signing and token rotation.
app.MapPost("/api/v1/identity/auth/login", (LoginRequest request, Login login, CancellationToken ct) =>
{
    // Do not expose whether the email exists.
    return Results.StatusCode(StatusCodes.Status501NotImplemented);
});

app.MapPost("/api/v1/identity/auth/refresh", () => Results.StatusCode(StatusCodes.Status501NotImplemented));
app.MapPost("/api/v1/identity/auth/logout", () => Results.StatusCode(StatusCodes.Status501NotImplemented));
app.MapGet("/api/v1/identity/me", () => Results.StatusCode(StatusCodes.Status501NotImplemented));
app.MapGet("/api/v1/identity/.well-known/jwks.json", () => Results.StatusCode(StatusCodes.Status501NotImplemented));
app.MapPost("/api/v1/identity/internal/token", () => Results.StatusCode(StatusCodes.Status501NotImplemented));
app.MapPost("/api/v1/identity/internal/authz/check", () => Results.StatusCode(StatusCodes.Status501NotImplemented));

app.Run();

public sealed record LoginRequest(string Email, string Password);
