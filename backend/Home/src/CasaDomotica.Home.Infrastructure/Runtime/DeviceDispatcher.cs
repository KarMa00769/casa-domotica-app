using System.Text.Json;
using Azure.Identity;
using CasaDomotica.Home.Domain.Interfaces;
using Microsoft.Azure.Devices;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
namespace CasaDomotica.Home.Infrastructure.Runtime;
public sealed class IoTConnection : IDisposable
{
    public ServiceClient Client { get; }
    public IoTConnection(IConfiguration configuration)
    {
        var host = configuration["IoT:HostName"] ?? throw new InvalidOperationException("Configure the trusted IoT Hub hostname.");
        Client = ServiceClient.Create(host, new DefaultAzureCredential(), TransportType.Amqp_WebSocket_Only);
    }
    public void Dispose() => Client.Dispose();
}
public sealed class DeviceDispatcher(HomeDb db, IoTConnection connection, IUserAuthorizer authorizer) : IDeviceDispatcher
{
    public async Task<bool> DispatchNextAsync(CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var timedOut = await db.Commands.AsNoTracking().Where(x => x.Status == "pending" && x.ExpiresAtUtc < now).Take(20).ToListAsync(ct);
        foreach (var row in timedOut)
        {
            var status = row.DispatchedAtUtc is null ? "expired" : "unknown";
            var result = Outcome(row, status, status == "expired" ? "expired" : "unknown", "The order expired without a confirmed result.");
            await db.Commands.Where(x => x.CommandId == row.CommandId && x.Status == "pending").ExecuteUpdateAsync(update => update.SetProperty(x => x.Status, status).SetProperty(x => x.Active, status == "unknown").SetProperty(x => x.ResultJson, result), ct);
        }
        var command = await db.Commands.AsNoTracking().Where(x => x.Status == "pending" && x.DispatchedAtUtc == null && x.ExpiresAtUtc > now).OrderBy(x => x.RequestedAtUtc).FirstOrDefaultAsync(ct);
        if (command is null) return await db.Commands.AnyAsync(x => x.Status == "pending", ct);
        if (!await authorizer.CheckAsync(new(command.UserId, command.SessionId), command.HouseId, "home:control:lights", command.CorrelationId, ct))
        {
            await Complete(command.CommandId, "rejected", "forbidden", "Permission was revoked before dispatch.", ct); return true;
        }
        // Claim durably before the network operation. Never dispatch a claimed row again after a crash.
        var claimed = await db.Commands.Where(x => x.CommandId == command.CommandId && x.Status == "pending" && x.DispatchedAtUtc == null && x.ExpiresAtUtc > DateTimeOffset.UtcNow).ExecuteUpdateAsync(update => update.SetProperty(x => x.DispatchedAtUtc, DateTimeOffset.UtcNow), ct);
        if (claimed == 0) return true;
        using var payload = JsonDocument.Parse(command.PayloadJson);
        var method = new CloudToDeviceMethod(command.Type, TimeSpan.FromSeconds(15), TimeSpan.FromSeconds(5));
        method.SetPayloadJson(JsonSerializer.Serialize(new { commandId = command.CommandId, deviceId = command.DeviceId, type = command.Type, commandSequence = command.Sequence, issuedAtUtc = command.RequestedAtUtc, expiresAtUtc = command.ExpiresAtUtc, payload = payload.RootElement }));
        try
        {
            var result = await connection.Client.InvokeDeviceMethodAsync(command.DeviceId, method, ct);
            // The current agent responds 202 when enqueuing; execution is reconciled only from D2C CommandResult.
            if (result.Status is 400 or 429) await Complete(command.CommandId, "rejected", "deviceRejected", "The device did not accept the request.", ct);
            else if (result.Status != 202) await Complete(command.CommandId, "unknown", "unknown", "The device returned an unconfirmed response.", ct);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested) { throw; }
        catch (Exception) { await Complete(command.CommandId, "unknown", "unknown", "The IoT call ended without a confirmed outcome.", ct); }
        return true;
    }
    private async Task Complete(string id, string status, string code, string reason, CancellationToken ct)
    {
        var command = await db.Commands.AsNoTracking().SingleAsync(x => x.CommandId == id, ct);
        if (command.Status != "pending") return;
        var result = Outcome(command, status, code, reason);
        await db.Commands.Where(x => x.CommandId == id && x.Status == "pending").ExecuteUpdateAsync(update => update.SetProperty(x => x.Status, status).SetProperty(x => x.Active, status == "unknown").SetProperty(x => x.ResultJson, result), ct);
    }
    private static string Outcome(CommandRow command, string status, string code, string reason) => JsonSerializer.Serialize(new { commandId = command.CommandId, type = command.Type, status, reasonCode = code, reason, snapshot = (object?)null, stateRevision = (long?)null, correlationId = command.CorrelationId });
}
