using System.Data;
using CasaDomotica.Home.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;
namespace CasaDomotica.Home.Infrastructure.Runtime;
public sealed class SqlHomeRuntime(HomeDb db) : IHomeRuntime
{
    public static StoredCommand Map(CommandRow row) => new(row.CommandId, row.HouseId, row.LightId, row.DeviceId, row.Type, row.PayloadJson, row.RequestHash, row.IdempotencyKey, row.Sequence, row.RequestedAtUtc, row.ExpiresAtUtc, row.CorrelationId, row.Status, row.ResultJson);
    public async Task<StoredCommand?> FindAsync(string commandId, CancellationToken ct) { var row = await db.Commands.AsNoTracking().SingleOrDefaultAsync(x => x.CommandId == commandId, ct); return row is null ? null : Map(row); }
    public async Task<StoredCommand?> FindByKeyAsync(Guid houseId, string key, CancellationToken ct) { var row = await db.Commands.AsNoTracking().SingleOrDefaultAsync(x => x.HouseId == houseId && x.IdempotencyKey == key, ct); return row is null ? null : Map(row); }
    public async Task<StoredStatus?> StatusAsync(Guid houseId, CancellationToken ct)
    {
        var reported = await db.Devices.AsNoTracking().Where(x => x.HouseId == houseId && x.Enabled && x.LastReportedAtUtc != null).MaxAsync(x => x.LastReportedAtUtc, ct);
        if (reported is null) return null;
        var lights = await db.Lights.AsNoTracking().Where(x => x.HouseId == houseId && x.AppliedAtUtc != null && x.LightOn != null && x.LightingMode != null).ToListAsync(ct);
        var commandIds = lights.Select(x => x.LastCommandId).Where(x => x != null).ToList();
        var commands = await db.Commands.AsNoTracking().Where(x => x.HouseId == houseId && (x.Active || commandIds.Contains(x.CommandId))).ToListAsync(ct);
        return new(houseId, reported.Value, lights.Select(light => new StoredLight(light.LightId, light.LightOn!.Value, light.LightingMode!, light.StateRevision, light.AppliedAtUtc!.Value, commands.Where(x => x.CommandId == light.LastCommandId).Select(Map).FirstOrDefault(), commands.Where(x => x.LightId == light.LightId && x.Active).Select(Map).FirstOrDefault())).ToList());
    }
    public async Task<StoredCommand> AdmitAsync(UserContext user, Guid houseId, string lightId, string type, string payloadJson, string requestHash, string key, Guid correlationId, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        var prior = await db.Commands.SingleOrDefaultAsync(x => x.HouseId == houseId && x.IdempotencyKey == key, ct);
        if (prior is not null)
        {
            if (prior.RequestHash != requestHash) throw new HomeException("duplicateChanged", "The idempotency key was already used with another request.");
            await transaction.CommitAsync(ct); return Map(prior);
        }
        var light = await db.Lights.SingleOrDefaultAsync(x => x.HouseId == houseId && x.LightId == lightId, ct) ?? throw new HomeException("notFound", "Light is not configured.");
        var device = await db.Devices.SingleAsync(x => x.DeviceId == light.DeviceId, ct);
        if (!device.Enabled || device.HouseId != houseId) throw new HomeException("notFound", "Device is not available for this house.");
        if (await db.Commands.AnyAsync(x => x.HouseId == houseId && x.LightId == lightId && x.Active, ct)) throw new HomeException("pendingCommand", "Reconcile the outstanding order before submitting another.");
        if (device.LastReportedAtUtc is null || device.LastReportedAtUtc < DateTimeOffset.UtcNow.AddMinutes(-1)) throw new HomeException("deviceOffline", "No recent device report is available.");
        if (type == "SetLight" && light.LightingMode != "manual") throw new HomeException("manualModeRequired", "Confirm manual mode before controlling the light.");
        var now = DateTimeOffset.UtcNow;
        device.LastSequence++;
        var row = new CommandRow { CommandId = Guid.NewGuid().ToString(), HouseId = houseId, LightId = lightId, DeviceId = device.DeviceId, Type = type, PayloadJson = payloadJson, RequestHash = requestHash, IdempotencyKey = key, Sequence = device.LastSequence, UserId = user.UserId, SessionId = user.SessionId, CorrelationId = correlationId, RequestedAtUtc = now, ExpiresAtUtc = now.AddSeconds(30) };
        db.Commands.Add(row); await db.SaveChangesAsync(ct); await transaction.CommitAsync(ct); return Map(row);
    }
}
