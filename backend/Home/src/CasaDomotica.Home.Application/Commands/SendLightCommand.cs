using CasaDomotica.Home.Application.Common;
using CasaDomotica.Home.Domain.Entities;
using CasaDomotica.Home.Domain.Interfaces;

namespace CasaDomotica.Home.Application.Commands;

public sealed class SendLightCommand
{
    private readonly ILightRepository _lightRepository;
    private readonly ICommandRepository _commandRepository;

    public SendLightCommand(ILightRepository lightRepository, ICommandRepository commandRepository)
    {
        _lightRepository = lightRepository;
        _commandRepository = commandRepository;
    }

    public async Task<Result<SendLightCommandResponse>> ExecuteAsync(
        string houseId,
        string lightId,
        string type,
        object payload,
        string idempotencyKey,
        CancellationToken cancellationToken = default)
    {
        var light = await _lightRepository.FindAsync(houseId, lightId, cancellationToken);
        if (light is null)
        {
            return new Result<SendLightCommandResponse>.Failure("not_found", "Light not found.");
        }

        var command = new HomeCommand
        {
            CommandId = idempotencyKey,
            HouseId = houseId,
            LightId = lightId,
            Type = type,
            RequestedAt = DateTimeOffset.UtcNow
        };

        await _commandRepository.AddAsync(command, cancellationToken);

        return new Result<SendLightCommandResponse>.Success(
            new SendLightCommandResponse(command.CommandId, command.Status));
    }
}

public sealed record SendLightCommandResponse(string CommandId, string Status);
