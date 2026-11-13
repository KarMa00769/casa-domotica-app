using System.Data;
using System.Text.Json;
using CasaDomotica.Home.Application.Commands;
using CasaDomotica.Home.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;
namespace CasaDomotica.Home.Infrastructure.Runtime;
public sealed class DeviceIngestion(HomeDb db, CaptureVerifier captures)
{
    public async Task IngestAsync(string authenticatedDeviceId, JsonElement envelope, CancellationToken ct)
    {
        var message = DeviceEvents.Parse(envelope);
        if (message.Type == "CaptureUploaded") await captures.VerifyAsync(authenticatedDeviceId, message.Payload, ct);
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        var device = await db.Devices.SingleOrDefaultAsync(x => x.DeviceId == authenticatedDeviceId && x.Enabled, ct) ?? throw new HomeException("unknownDevice", "Device is not associated with a house.");
        var prior = await db.Inbox.AsNoTracking().SingleOrDefaultAsync(x => x.EventId == message.EventId, ct);
        if (prior is not null)
        {
            if (prior.DeviceId != authenticatedDeviceId) throw new HomeException("invalidEvent", "Event id belongs to another device.");
            await transaction.CommitAsync(ct); return;
        }
        var received = DateTimeOffset.UtcNow;
        db.Inbox.Add(new() { EventId = message.EventId, DeviceId = authenticatedDeviceId, ReceivedAtUtc = received });
        if (device.LastReportedAtUtc is null || message.OccurredAtUtc > device.LastReportedAtUtc) device.LastReportedAtUtc = message.OccurredAtUtc;
        string businessType;
        if (message.Type == "DeviceStateReported")
        {
            var lightId = message.Payload.GetProperty("lightId").GetString();
            var light = await db.Lights.SingleOrDefaultAsync(x => x.DeviceId == device.DeviceId && x.HouseId == device.HouseId && x.LightId == lightId, ct) ?? throw new HomeException("invalidEvent", "Light does not belong to the reporting device.");
            var snapshot = message.Payload.GetProperty("snapshot"); var revision = message.Payload.GetProperty("stateRevision").GetInt64();
            if (light.AppliedAtUtc is not null && revision == light.StateRevision && (light.LightOn != snapshot.GetProperty("lightOn").GetBoolean() || light.LightingMode != snapshot.GetProperty("lightingMode").GetString())) throw new HomeException("invalidEvent", "A state revision cannot describe different states.");
            if (light.AppliedAtUtc is null || revision > light.StateRevision)
            {
                light.StateRevision = revision; light.LightOn = snapshot.GetProperty("lightOn").GetBoolean(); light.LightingMode = snapshot.GetProperty("lightingMode").GetString(); light.AppliedAtUtc = snapshot.GetProperty("appliedAtUtc").GetDateTimeOffset();
            }
            businessType = "DeviceStateChanged";
        }
        else if (message.Type == "CommandResult")
        {
            var id = message.Payload.GetProperty("commandId").GetString();
            var command = await db.Commands.SingleOrDefaultAsync(x => x.CommandId == id && x.DeviceId == device.DeviceId && x.HouseId == device.HouseId, ct) ?? throw new HomeException("invalidEvent", "Result does not belong to a known device order.");
            if (command.Type != message.Payload.GetProperty("type").GetString()) throw new HomeException("invalidEvent", "Command type does not match.");
            var next = message.Payload.GetProperty("status").GetString()!;
            if (command.Status is "pending" or "unknown")
            {
                command.Status = next; command.Active = next == "unknown"; command.ResultJson = message.Payload.GetRawText();
                if (next == "executed")
                {
                    var snapshot = message.Payload.GetProperty("snapshot");
                    var revision = message.Payload.GetProperty("stateRevision").GetInt64();
                    var light = await db.Lights.SingleAsync(x => x.HouseId == command.HouseId && x.LightId == command.LightId, ct);
                    if (light.AppliedAtUtc is null || revision > light.StateRevision)
                    {
                        light.StateRevision = revision; light.LightOn = snapshot.GetProperty("lightOn").GetBoolean(); light.LightingMode = snapshot.GetProperty("lightingMode").GetString(); light.AppliedAtUtc = snapshot.GetProperty("appliedAtUtc").GetDateTimeOffset(); light.LastCommandId = command.CommandId;
                    }
                }
            }
            businessType = "DeviceStateChanged";
        }
        else
        {
            if (message.Type is "MotionDetected" or "AccessRequested")
            {
                var room = message.Payload.GetProperty("roomId").GetString();
                if (!await db.Lights.AnyAsync(x => x.DeviceId == device.DeviceId && x.HouseId == device.HouseId && x.LightId == room, ct)) throw new HomeException("invalidEvent", "Room does not belong to the configured device.");
            }
            db.Telemetry.Add(new() { EventId = message.EventId, HouseId = device.HouseId, SensorId = device.DeviceId, Type = message.Type, PayloadJson = message.Payload.GetRawText(), OccurredAtUtc = message.OccurredAtUtc, ReceivedAtUtc = received });
            businessType = message.Type == "CaptureUploaded" ? "CaptureAvailable" : message.Type;
        }
        var body = JsonSerializer.Serialize(new { schemaVersion = 1, type = businessType, eventId = message.EventId, correlationId = message.CorrelationId, houseId = device.HouseId, sourceDeviceId = device.DeviceId, occurredAtUtc = message.OccurredAtUtc, receivedAtUtc = received, payload = message.Payload });
        db.Outbox.Add(new() { EventId = message.EventId, Type = businessType, BodyJson = body, CreatedAtUtc = received });
        await db.SaveChangesAsync(ct); await transaction.CommitAsync(ct);
    }
}
