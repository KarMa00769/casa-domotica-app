using CasaDomotica.Home.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddHomeInfrastructure();
builder.Services.AddHealthChecks();

var app = builder.Build();

app.MapHealthChecks("/health");

// C08 bootstrap: business endpoints return 501.
// C10 will implement authorization, command dispatch and durable CommandResult.
app.MapGet("/api/v1/houses/{houseId}/status", (string houseId) => Results.StatusCode(StatusCodes.Status501NotImplemented));
app.MapPost("/api/v1/houses/{houseId}/lights/{lightId}/commands", (string houseId, string lightId, LightCommandRequest request) => Results.StatusCode(StatusCodes.Status501NotImplemented));
app.MapGet("/api/v1/commands/{commandId}", (string commandId) => Results.StatusCode(StatusCodes.Status501NotImplemented));

app.Run();

public sealed record LightCommandRequest(string Type, object Payload, string IdempotencyKey);
