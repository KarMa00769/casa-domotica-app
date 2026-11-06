using System.Collections.Concurrent;
using CasaDomotica.Home.Domain.Entities;
using CasaDomotica.Home.Domain.Interfaces;

namespace CasaDomotica.Home.Infrastructure.Persistence;

public sealed class InMemoryCommandRepository : ICommandRepository
{
    private readonly ConcurrentDictionary<string, HomeCommand> _commands = new();

    public Task AddAsync(HomeCommand command, CancellationToken cancellationToken = default)
    {
        _commands[command.CommandId] = command;
        return Task.CompletedTask;
    }

    public Task<HomeCommand?> FindAsync(string commandId, CancellationToken cancellationToken = default)
    {
        _commands.TryGetValue(commandId, out var command);
        return Task.FromResult(command);
    }
}
