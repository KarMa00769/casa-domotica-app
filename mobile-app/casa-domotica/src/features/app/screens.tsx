import { CameraPlayer } from './CameraPlayer';
import { randomUUID } from 'expo-crypto';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Alert, Image, Linking, Switch, View, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { beginCommand, getTracked, isUnresolved, subscribeCommands, updateTracked } from '../../core/commands';
import { isLightFresh, isResourceFresh, uniqueResource } from '../../core/homeState';
import { api, services, missingService, ServiceError } from '../../core/api';
import { useApp } from '../../core/state';
import type { Command, Entry, Filters, Page, Preferences } from '../../core/models';
import { Button, Card, Copy, date, Empty, Field, Note, styles } from './ui';
import { useOperation, useResource } from './useResource';

export const commandText: Record<Command['status'], string> = { pending: 'Esperando confirmación de la casa', executed: 'Ejecución confirmada', rejected: 'Orden rechazada', expired: 'Orden vencida', failed: 'La orden falló', unknown: 'Resultado desconocido. Consulta el estado antes de continuar.' };
// Uniqueness identifier only; never used as a credential or an authorization token.
export const operationKey = () => randomUUID();
function confirm(title: string, action: () => void) { Alert.alert(title, 'La acción se solicitará al servicio y necesitará confirmación.', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Confirmar', onPress: action }]); }
function useHouse() { const app = useApp(); return { ...app, id: app.house?.houseId ?? '', admin: app.house?.role === 'admin' }; }
function requireHouse(id: string) { if (!id) throw new Error('Inicia sesión y selecciona una casa para consultar este servicio.'); return id; }
function ResourceState({ loading, error }: { loading: boolean; error: string }) { return <>{loading && <Copy muted>Cargando…</Copy>}{!!error && <Note error>{error}</Note>}</>; }
function Item({ entry, onPress }: { entry: Entry; onPress?: () => void }) { return <Card title={entry.title}><Copy muted>{entry.description ?? entry.status ?? 'Sin detalle adicional'}</Copy>{!!entry.occurredAtUtc && <Copy muted>Ocurrió: {date(entry.occurredAtUtc)}</Copy>}{!!entry.receivedAtUtc && <Copy muted>Recibido: {date(entry.receivedAtUtc)}</Copy>}{onPress && <Button secondary label="Ver detalle" onPress={onPress} />}</Card>; }
function useCommandTracking(scope: string, fetchCommand: (id: string) => Promise<Command>, reconcile: () => Promise<void>, findByKey?: (key: string) => Promise<Command>) {
  const tracked = useSyncExternalStore(subscribeCommands, () => getTracked(scope), () => getTracked(scope));
  const { command, unresolved } = tracked;
  const [checking, setChecking] = useState(false);
  const operation = useOperation();
  const fetchRef = useRef(fetchCommand); fetchRef.current = fetchCommand;
  const keyRef = useRef(findByKey); keyRef.current = findByKey;
  const checkingRef = useRef(false);
  const reconcileRef = useRef(reconcile); reconcileRef.current = reconcile;
  const commandRef = useRef(command); commandRef.current = command;
  async function check() {
    if (checkingRef.current) return;
    const current = commandRef.current;
    const key = getTracked(scope).key;
    if (!current && (!key || !keyRef.current)) { await reconcileRef.current(); return; }
    checkingRef.current = true;
    setChecking(true);
    try {
      const next = current ? await fetchRef.current(current.commandId) : await keyRef.current!(key);
      if (!next.commandId || !(next.status in commandText)) throw new Error('Resultado de orden incompatible.');
      updateTracked(scope, { command: next });
      if (next.status !== 'pending' && next.status !== 'unknown') { await reconcileRef.current(); updateTracked(scope, { unresolved: false }); }
    } catch (e) { operation.setMessage((e as Error).message); }
    finally { checkingRef.current = false; setChecking(false); }
  }
  useEffect(() => {
    if (command?.status !== 'pending') return;
    const timer = setInterval(() => void check(), 3000);
    return () => clearInterval(timer);
  }, [command?.commandId, command?.status]);
  function submit(work: (key: string) => Promise<Command>) {
    let key: string;
    try { key = operationKey(); } catch { operation.setMessage('No se pudo generar un identificador seguro para la operación.'); return; }
    if (!beginCommand(scope, key)) return;
    void operation.run(async () => { try { return await work(key); } catch (error) { if (error instanceof ServiceError && error.definitelyNotApplied) updateTracked(scope, { unresolved: false }); throw error; } finally { updateTracked(scope, { sending: false }); } }, value => {
      if (!value.commandId || !(value.status in commandText)) { operation.setMessage('Respuesta incompatible. Es necesario reconciliar el estado.'); return; }
      updateTracked(scope, { command: value });
      if (!isUnresolved(value)) void reconcileRef.current().then(() => updateTracked(scope, { unresolved: false }));
    });
  }
  return { ...operation, busy: operation.busy || tracked.sending, command, unresolved, checking, submit, check };
}
function CommandNotice({ tracker }: { tracker: ReturnType<typeof useCommandTracking> }) { return <>{tracker.command && <Note>{commandText[tracker.command.status]}{tracker.command.reason ? ` · ${tracker.command.reason}` : ''}</Note>}{tracker.unresolved && !tracker.command && <Note>No se ha confirmado el resultado. Actualiza antes de continuar.</Note>}{!!tracker.message && <Note error>{tracker.message}</Note>}{tracker.unresolved && <Button secondary disabled={tracker.checking} label="Consultar resultado" onPress={() => void tracker.check()} />}</>; }

export function LoginScreen() {
  const app = useApp(); const op = useOperation(); const router = useRouter();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  return <><Copy muted>CASA DOMÓTICA</Copy><Card title="Bienvenido a tu hogar"><Copy muted>Consulta y controla tu casa desde un solo lugar.</Copy><Field label="Correo electrónico" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" /><Field label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" /><Button disabled={app.restoring || op.busy || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !password} label={op.busy ? 'Iniciando sesión…' : 'Iniciar sesión'} onPress={() => void op.run(() => app.login(email.trim(), password), () => { setPassword(''); router.replace('/'); })} />{!!op.message && <Note error>{op.message}</Note>}</Card><Note>Usa una cuenta habilitada por el administrador y su contraseña de Casa Domótica.</Note><Button secondary label="Ver interfaz sin conexión" onPress={() => router.replace('/')} /></>;
}
export function HomeScreen() {
  const app = useHouse(); const router = useRouter();
  return <><Copy muted>TU HOGAR, A LA MANO</Copy><Copy>{app.house?.name ?? 'Tu casa'}</Copy><Note>{app.connected ? 'Servicio disponible' : 'Esperando conexión con tu casa'}</Note><Copy muted>Último reporte · {date(app.home?.updatedAtUtc)}</Copy><View style={{ backgroundColor: '#142E40', borderRadius: 22, padding: 24, gap: 16 }}><Text style={{ color: '#8DD4C1', fontSize: 24 }}>◇</Text><Text style={{ color: '#FFFDF8', fontSize: 23, fontWeight: '600' }}>La seguridad de tu hogar</Text><Text style={{ color: '#D5E1E3', fontSize: 15 }}>Consulta el modo efectivo y los incidentes reportados por tu casa.</Text><Button secondary label="Ver seguridad →" onPress={() => router.push('/security' as never)} /></View><Copy>Tu casa</Copy><View style={{ flexDirection: 'row', gap: 12 }}>{[['lights', 'Luces', '☼'], ['camera', 'Cámara', '▣']].map(([route, title, icon]) => <Pressable key={route} accessibilityRole="button" accessibilityLabel={title} onPress={() => router.push(`/${route}` as never)} style={[styles.card, { flex: 1, minHeight: 140 }]}><Text style={{ color: '#087F78', fontSize: 25 }}>{icon}</Text><Copy>{title}</Copy><Copy muted>{route === 'lights' ? app.home ? `${app.home.lights.length} luces reportadas` : 'Sin estado recibido' : 'Consultar cámara'}</Copy></Pressable>)}</View><View style={[styles.row, { justifyContent: 'space-between' }]}><Copy>Actividad reciente</Copy><Button secondary label="Ver todo" onPress={() => router.push('/activity' as never)} /></View><Empty text="Los eventos aparecerán cuando recibamos información de tu casa." /><TelemetryScreen /></>;
}
export function TelemetryScreen() {
  const app = useHouse(); const resource = useResource(() => api.telemetry(requireHouse(app.id)), [app.id]);
  return <Card title="Sensores"><ResourceState {...resource} />{resource.data?.map(reading => <View key={reading.sensorId} style={{ gap: 5 }}><Copy>{reading.name}: {String(reading.value)} {reading.unit ?? ''}</Copy><Copy muted>Medido: {date(reading.occurredAtUtc)}</Copy><Copy muted>Recibido: {date(reading.receivedAtUtc)}</Copy></View>)}{!resource.data?.length && <Copy muted>Sin lecturas disponibles. Los sensores enviarán sus reportes a través de Raspberry, IoT Hub y el backend.</Copy>}<Button secondary label="Consultar sensores" onPress={() => void resource.reload()} /></Card>;
}
export function LightsScreen() {
  const app = useHouse();
  return <><Copy muted>Controla el estado aplicado de cada luz y su modo de funcionamiento.</Copy>{!app.home?.lights.length && <Empty text="Aún no se han recibido luces de esta casa." />}{app.home?.lights.map(light => <LightCard key={light.lightId} light={light} />)}</>;
}
function LightCard({ light }: { light: NonNullable<ReturnType<typeof useHouse>['home']>['lights'][number] }) {
  const app = useHouse(); const track = useCommandTracking(`${app.sessionKey}:${app.id}:light:${light.lightId}`, api.command, app.reload, key => api.commandByKey(app.id, key));
  const blocked = !app.connected || !app.stateAvailable || app.loading || app.stale || !isLightFresh(light) || !app.id || track.busy || track.unresolved || !!light.pendingCommand && ['pending', 'unknown'].includes(light.pendingCommand.status);
  return <Card title={light.lightId}><Copy>{light.lightOn ? 'Encendida' : 'Apagada'}</Copy><Copy muted>Modo {light.lightingMode === 'auto' ? 'automático' : 'manual'} · Última confirmación: {date(light.stateReportedAtUtc ?? undefined)}</Copy>{!isLightFresh(light) && <Note>El estado de esta luz no tiene una confirmación reciente.</Note>}{light.pendingCommand && <Note>{commandText[light.pendingCommand.status]}</Note>}<Button disabled={blocked || light.lightingMode !== 'manual'} label={light.lightOn ? 'Apagar luz' : 'Encender luz'} onPress={() => track.submit(key => api.light(app.id, light.lightId, 'SetLight', { on: !light.lightOn }, key))} /><Button secondary disabled={blocked} label={light.lightingMode === 'auto' ? 'Cambiar a manual' : 'Cambiar a automático'} onPress={() => track.submit(key => api.light(app.id, light.lightId, 'SetLightingMode', { mode: light.lightingMode === 'auto' ? 'manual' : 'auto' }, key))} /><CommandNotice tracker={track} /></Card>;
}
export function SecurityScreen() {
  const app = useHouse(); const router = useRouter(); const resource = useResource(() => api.security(requireHouse(app.id)), [app.id]);
  const devices = useResource(() => api.resources(requireHouse(app.id)), [app.id]);
  const target = uniqueResource(devices.data, 'security');
  const track = useCommandTracking(`${app.sessionKey}:${app.id}:security:${target?.resourceId ?? ''}`, api.command, async () => { await Promise.all([resource.reload(), devices.reload(), app.reload()]); }, key => api.commandByKey(app.id, key));
  const modeAt = resource.data ? Math.min(Date.parse(resource.data.updatedAtUtc), Date.parse(resource.data.receivedAtUtc)) : NaN;
  const modeFresh = Number.isFinite(modeAt) && modeAt <= Date.now() + 30000 && Date.now() - modeAt <= 60000;
  const blocked = !app.admin || !app.connected || !app.stateAvailable || app.loading || app.stale || !!devices.error || devices.loading || !!resource.error || resource.loading || !target || !isResourceFresh(target) || !resource.data || !modeFresh || track.busy || track.unresolved || !!target.pendingCommand;
  return <><ResourceState {...resource} /><ResourceState {...devices} /><Card title="Protección de tu casa"><Copy>{resource.data ? resource.data.mode === 'armed' ? 'Seguridad armada' : 'Seguridad desarmada' : 'Modo efectivo sin reporte'}</Copy><Copy muted>{date(resource.data?.updatedAtUtc)}</Copy>{!!resource.data && !modeFresh && <Note>El último reporte de seguridad no es reciente.</Note>}{!target && <Note>Esperando el dispositivo de seguridad de la casa.</Note>}{!app.admin && <Note>Armar y desarmar requiere permiso administrativo.</Note>}{target?.pendingCommand && <Note>{commandText[target.pendingCommand.status]}</Note>}<Button disabled={blocked} label={resource.data?.mode === 'armed' ? 'Desarmar seguridad' : 'Armar seguridad'} onPress={() => { if (target && resource.data) confirm('¿Cambiar el modo de seguridad?', () => track.submit(key => api.capability(app.id, target.resourceId, 'SetSecurityMode', { mode: resource.data!.mode === 'armed' ? 'disarmed' : 'armed' }, key))); }} /><CommandNotice tracker={track} /></Card>{resource.data?.incident ? <Item entry={resource.data.incident} onPress={() => router.push({ pathname: '/[screen]', params: { screen: 'incident', id: resource.data!.incident!.id } })} /> : <Empty text="El historial de incidentes aún no está conectado." />}<Button secondary label="Actualizar seguridad" onPress={() => void Promise.all([resource.reload(), devices.reload()])} /></>;
}
export function ListScreen({ kind }: { kind: 'activity' | 'persons' | 'access' | 'captures' | 'members' }) {
  const app = useHouse(); const router = useRouter(); const [filters, setFilters] = useState<Filters>({}); const [items, setItems] = useState<Entry[]>([]); const [cursor, setCursor] = useState<string>(); const op = useOperation();
  const resource = useResource<Page>(() => services().list(kind, requireHouse(app.id), filters), [kind, app.id, filters.type, filters.result, filters.date]);
  useEffect(() => { setItems(resource.data?.items ?? []); setCursor(resource.data?.nextCursor); }, [resource.data]);
  const [dateInput, setDateInput] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  return <><ResourceState {...resource} />{kind === 'activity' && <Card title="Filtrar actividad"><Field label="Tipo de evento" value={filters.type ?? ''} onChangeText={type => setFilters(value => ({ ...value, type }))} /><Field label="Resultado" value={filters.result ?? ''} onChangeText={result => setFilters(value => ({ ...value, result }))} /><Field label="Fecha (AAAA-MM-DD)" value={dateInput} onChangeText={setDateInput} /><Button secondary disabled={!!dateInput && !/^\d{4}-\d{2}-\d{2}$/.test(dateInput)} label="Aplicar fecha" onPress={() => setFilters(old => ({ ...old, date: dateInput }))} /><Button secondary label="Limpiar filtros" onPress={() => { setFilters({}); setDateInput(''); }} /></Card>}{kind === 'persons' && <Button disabled={!app.admin} label="Registrar persona" onPress={() => router.push('/enrollment' as never)} />}{kind === 'access' && <DoorScreen />}{kind === 'members' && app.admin && <Card title="Invitar residente"><Field label="Correo de la persona" value={inviteEmail} onChangeText={setInviteEmail} keyboardType="email-address" autoCapitalize="none" /><Button disabled={app.restoring || op.busy || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail)} label="Enviar invitación" onPress={() => void op.run(() => services().invite(app.id, inviteEmail.trim(), 'resident'), () => { setInviteEmail(''); void resource.reload(); })} /></Card>}{items.map(entry => <Item key={entry.id} entry={entry} onPress={() => router.push({ pathname: '/[screen]', params: { screen: kind === 'persons' ? 'person' : kind === 'captures' ? 'capture' : kind === 'activity' ? 'incident' : 'detail', id: entry.id, kind } })} />)}{!resource.loading && !items.length && <Empty text={resource.error ? 'La lista se mostrará cuando el servicio esté disponible.' : 'No hay registros para mostrar.'} />}{!!cursor && <Button secondary disabled={op.busy} label="Cargar más" onPress={() => void op.run(() => services().list(kind, app.id, { ...filters, cursor }), page => { setItems(old => [...old, ...page.items.filter(item => !old.some(existing => existing.id === item.id))]); setCursor(page.nextCursor); })} />}{!!op.message && <Note error>{op.message}</Note>}<Button secondary label="Actualizar lista" onPress={() => void resource.reload()} /></>;
}
export function DoorScreen() {
  const app = useHouse(); const devices = useResource(() => api.resources(requireHouse(app.id)), [app.id]); const target = uniqueResource(devices.data, 'door');
  const track = useCommandTracking(`${app.sessionKey}:${app.id}:door:${target?.resourceId ?? ''}`, api.command, async () => { await Promise.all([devices.reload(), app.reload()]); }, key => api.commandByKey(app.id, key));
  return <Card title="Acceso principal"><ResourceState {...devices} /><Copy muted>La confirmación indica que se activó el mecanismo. La posición física de la puerta necesita un sensor.</Copy>{!target && <Note>Esperando el dispositivo de la puerta.</Note>}{target?.pendingCommand && <Note>{commandText[target.pendingCommand.status]}</Note>}<Button label="Solicitar apertura" disabled={!app.admin || !app.connected || !app.stateAvailable || app.loading || app.stale || !!devices.error || devices.loading || !target || !isResourceFresh(target) || !!target.pendingCommand || track.busy || track.unresolved} onPress={() => { if (target) confirm('¿Activar el mecanismo de apertura?', () => track.submit(key => api.capability(requireHouse(app.id), target.resourceId, 'OpenDoor', {}, key))); }} /><CommandNotice tracker={track} /><Button secondary disabled={devices.loading} label="Actualizar estado de la puerta" onPress={() => void devices.reload()} /></Card>;
}
export function EnrollmentScreen() {
  const app = useHouse(); const op = useOperation(); const [name, setName] = useState(''); const [until, setUntil] = useState(''); const [method, setMethod] = useState<'face' | 'fingerprint'>('face'); const [entry, setEntry] = useState<Awaited<ReturnType<ReturnType<typeof services>['enroll']>> | null>(null); const [review, setReview] = useState(false);
  const validDate = Number.isFinite(Date.parse(until)) && Date.parse(until) > Date.now();
  return <><Card title={review ? 'Revisar registro' : 'Datos de acceso'}><Field label="Nombre" value={name} onChangeText={setName} editable={!review} /><Field label="Vigencia hasta (AAAA-MM-DD)" value={until} onChangeText={setUntil} editable={!review} /><View style={styles.row}><Button secondary disabled={review} label={method === 'face' ? '✓ Rostro' : 'Rostro'} onPress={() => setMethod('face')} /><Button secondary disabled={review} label={method === 'fingerprint' ? '✓ Huella' : 'Huella'} onPress={() => setMethod('fingerprint')} /></View><Copy muted>{method === 'fingerprint' ? 'La huella se registra en el lector físico de la casa.' : 'El registro facial requiere conectar el servicio de imágenes autorizado de la casa.'}</Copy>{review ? <><Note>No se concederá acceso hasta que el backend confirme el registro completo.</Note><Button disabled={!app.admin || op.busy || !!entry && !['failed', 'cancelled'].includes(entry.status)} label="Solicitar registro" onPress={() => void op.run(() => services().enroll(requireHouse(app.id), { name: name.trim(), method, validUntilUtc: new Date(until).toISOString() }), setEntry)} /><Button secondary disabled={!!entry && !['failed', 'cancelled'].includes(entry.status)} label="Editar datos" onPress={() => { setReview(false); setEntry(null); }} /></> : <Button disabled={!name.trim() || !validDate || !app.admin} label="Revisar" onPress={() => setReview(true)} />}{entry && <Card title="Registro biométrico"><Copy>Estado: {entry.status}</Copy>{entry.instruction && <Copy>{entry.instruction}</Copy>}{entry.error && <Note error>{entry.error}</Note>}{entry.status === 'completed' ? <Note>Registro completado por el servicio.</Note> : entry.status !== 'cancelled' && entry.status !== 'failed' && <><Button secondary disabled={op.busy} label="Consultar avance" onPress={() => void op.run(() => services().enrollment(entry.id), setEntry)} />{method === 'face' && <Button disabled={op.busy} label="Solicitar captura del rostro en casa" onPress={() => void op.run(() => services().captureEnrollment(entry.id), setEntry)} />}<Button secondary disabled={op.busy} label="Cancelar registro" onPress={() => void op.run(() => services().cancelEnrollment(entry.id), setEntry)} /></>}</Card>}{!!op.message && <Note error>{op.message}</Note>}</Card></>;
}
export function DetailScreen({ id, kind = 'activity' }: { id: string; kind?: string }) {
  const app = useHouse(); const router = useRouter(); const op = useOperation();
  const listKind = ['persons', 'captures', 'access', 'members'].includes(kind) ? kind as 'persons' | 'captures' | 'access' | 'members' : 'activity';
  const resource = useResource(async () => { return services().detail(listKind, requireHouse(app.id), id); }, [id, listKind, app.id]);
  return <><ResourceState {...resource} />{resource.data ? <><Item entry={resource.data} />{resource.data.imageUrl && <Image accessibilityLabel="Captura privada de la casa" source={{ uri: resource.data.imageUrl }} style={{ width: '100%', height: 230, borderRadius: 20 }} resizeMode="contain" />}{!!resource.data.analysis && <Card title="Análisis"><Copy>{resource.data.analysis}</Copy></Card>}{listKind === 'persons' && <Button disabled={!app.admin || op.busy || resource.data.status === 'revoked'} label="Revocar acceso" onPress={() => confirm('¿Revocar el permiso de esta persona?', () => void op.run(() => services().revoke(id), () => void resource.reload()))} />}{listKind === 'captures' && <Button disabled={op.busy} label="Solicitar análisis de imagen" onPress={() => void op.run(() => services().analyze(id), () => void resource.reload())} />}{listKind === 'activity' && <><Button secondary label="Consultar capturas" onPress={() => router.push('/captures' as never)} /><Button secondary label="Consultar avisos" onPress={() => router.push('/preferences' as never)} /></>}</> : <Empty text="Sin detalle disponible." />}{!!op.message && <Note error>{op.message}</Note>}</>;
}
export function CameraScreen() {
  const app = useHouse(); const op = useOperation(); const camera = app.cameraSession; const setCamera = app.setCameraSession; const [capture, setCapture] = useState<Entry | null>(null);
  return <><Card title="Cámara de la casa"><View style={{ minHeight: 190, backgroundColor: '#142E40', borderRadius: 16, justifyContent: 'center', padding: 20 }}><Copy muted>{camera ? `Sesión: ${camera.status}` : 'Sin sesión de video'}</Copy></View><Copy muted>La transmisión estará disponible cuando se conecte el servicio de video de la casa.</Copy>{camera && camera.status !== 'ended' && camera.status !== 'failed' && <><CameraPlayer session={camera} /><Button secondary disabled={op.busy} label="Actualizar sesión de cámara" onPress={() => void op.run(() => services().cameraSession(camera.id), setCamera)} /></>}<Button disabled={op.busy || !app.id || !!camera && camera.status !== 'ended' && camera.status !== 'failed'} label="Iniciar sesión de cámara" onPress={() => void op.run(() => services().startCamera(requireHouse(app.id)), setCamera)} /><Button secondary disabled={op.busy || !camera || camera.status === 'ended'} label="Terminar sesión" onPress={() => { if (camera) void op.run(() => services().stopCamera(camera.id), () => setCamera(old => old ? { ...old, status: 'ended' } : null)); }} /><Button secondary disabled={op.busy || !app.id} label="Tomar y guardar captura" onPress={() => void op.run(() => services().capture(requireHouse(app.id), operationKey()), setCapture)} />{capture && <Item entry={capture} />}{!!op.message && <Note error>{op.message}</Note>}</Card><Note>Las capturas guardadas tienen un flujo independiente del video.</Note></>;
}
export function LocationScreen() {
  const app = useHouse(); const op = useOperation(); const [location, setLocation] = useState<Awaited<ReturnType<ReturnType<typeof services>['location']>> | null>(null);
  return <Card title="Ubicación de tu casa"><Copy muted>Se consulta la ubicación configurada de la casa. No se necesita la ubicación de este teléfono.</Copy><Button disabled={op.busy || !app.id} label="Ver ubicación" onPress={() => void op.run(() => services().location(requireHouse(app.id)), setLocation)} />{location && <><Copy>{location.label}</Copy><Copy muted>{location.latitude}, {location.longitude}</Copy><Button secondary label="Abrir mapa" onPress={() => void op.run(async () => { if (!Number.isFinite(location.latitude) || !Number.isFinite(location.longitude) || Math.abs(location.latitude) > 90 || Math.abs(location.longitude) > 180) throw new Error('Coordenadas inválidas.'); await Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`); })} /></>}{!!op.message && <Note error>{op.message}</Note>}</Card>;
}
export function PreferencesScreen() {
  const app = useHouse(); const resource = useResource(() => services().preferences(requireHouse(app.id)), [app.id]); const op = useOperation(); const [draft, setDraft] = useState<Preferences | null>(null); const [delivery, setDelivery] = useState('');
  useEffect(() => setDraft(resource.data), [resource.data]);
  return <><ResourceState {...resource} /><Card title="Evidencias y avisos">{(['captures', 'analysis', 'email'] as const).map((key, index) => <View key={key} style={styles.row}><View style={{ flex: 1 }}><Copy>{['Capturas automáticas', 'Análisis automático', 'Avisos por correo'][index]}</Copy></View><Switch accessibilityLabel={['Capturas automáticas', 'Análisis automático', 'Avisos por correo'][index]} value={draft?.[key] ?? false} disabled={!draft || op.busy || !app.admin} onValueChange={value => setDraft(old => old ? { ...old, [key]: value } : null)} trackColor={{ true: '#087F78' }} /></View>)}<Copy muted>Destino verificado: {draft?.verifiedEmail ?? 'Sin destino recibido'}</Copy><Button disabled={!draft || !app.admin || op.busy} label="Guardar preferencias" onPress={() => { if (draft) void op.run(() => services().savePreferences(app.id, draft), value => { setDraft(value); op.setMessage('Preferencias guardadas por el servicio.'); }); }} /><Button secondary disabled={!draft?.verifiedEmail || op.busy || !app.admin} label="Enviar correo de prueba" onPress={() => void op.run(() => services().testEmail(app.id), value => setDelivery(`Solicitud ${value.id}: ${value.status}. El resultado del proveedor no confirma recepción en la bandeja.`))} />{!!delivery && <Note>{delivery}</Note>}{!!op.message && <Note>{op.message}</Note>}</Card></>;
}
export function AssistantScreen() {
  const app = useHouse(); const op = useOperation(); const [message, setMessage] = useState(''); const [reply, setReply] = useState<{ text: string; updatedAtUtc?: string } | null>(null);
  return <><Card title="Pregunta por tu casa"><Copy muted>Consulta el último estado reportado. El asistente es de solo lectura.</Copy><Field label="Tu consulta" multiline value={message} onChangeText={setMessage} maxLength={2000} /><Button disabled={!message.trim() || !app.id || op.busy} label={op.busy ? 'Consultando…' : 'Consultar'} onPress={() => void op.run(() => api.ask(app.id, message.trim()), setReply)} />{reply && <><Copy>{reply.text}</Copy><Copy muted>Datos consultados: {date(reply.updatedAtUtc)}</Copy></>}{!!op.message && <Note error>{op.message}</Note>}</Card><Note>No puede abrir la puerta, desarmar ni ejecutar órdenes.</Note></>;
}
export function SettingsScreen() {
  const app = useHouse(); const router = useRouter(); const op = useOperation();
  return <><Card title="Tu cuenta"><Copy>{app.profile?.email ?? 'Sin sesión iniciada'}</Copy><Copy muted>{app.house?.role ?? 'Sin rol'} · {app.house?.name ?? 'Sin casa asignada'}</Copy><Copy muted>En Android, la sesión se conserva en almacenamiento protegido. En el navegador dura hasta cerrar o recargar la página.</Copy></Card><Button secondary label="Avisos y preferencias" onPress={() => router.push('/preferences' as never)} /><Button secondary disabled={!app.admin} label="Miembros de la casa" onPress={() => router.push('/members' as never)} /><Button label={app.profile ? 'Cerrar sesión' : 'Iniciar sesión'} disabled={op.busy} onPress={() => { if (!app.profile) router.push('/login' as never); else confirm('¿Cerrar sesión?', () => void op.run(async () => { try { await app.logout(); } finally { router.replace('/login' as never); } })); }} />{!!op.message && <Note error>{op.message}</Note>}</>;
}
export function MoreScreen() {
  const router = useRouter();
  return <>{[['persons', 'Personas autorizadas'], ['access', 'Accesos y puerta'], ['captures', 'Capturas'], ['location', 'Ubicación de la casa'], ['preferences', 'Avisos y preferencias'], ['assistant', 'Asistente'], ['settings', 'Configuración']].map(([screen, label]) => <Button key={screen} secondary label={label} onPress={() => router.push(`/${screen}` as never)} />)}</>;
}
export function UnavailableScreen() { return <Note>{missingService().message}</Note>; }
