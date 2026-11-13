import { useEvent } from 'expo';
import { VideoView, useVideoPlayer } from 'expo-video';
import type { CameraSession } from '../../core/models';
import { Copy, Note } from './ui';

export function CameraPlayer({ session }: { session: CameraSession }) {
  if (!session.streamUrl) return <Note>Esperando la transmisión de la casa.</Note>;
  if (!session.streamUrl.startsWith('https://')) return <Note error>El servicio debe proporcionar una transmisión privada segura.</Note>;
  if (session.streamType !== 'hls' && session.streamType !== 'progressive') return <Note>El formato de transmisión todavía requiere un adaptador compatible.</Note>;
  return <Stream key={session.streamUrl} url={session.streamUrl} hls={session.streamType === 'hls'} />;
}
function Stream({ url, hls }: { url: string; hls: boolean }) {
  const player = useVideoPlayer({ uri: url, contentType: hls ? 'hls' : 'progressive', useCaching: false }, value => { value.play(); });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  return <><VideoView accessibilityLabel="Video privado de la casa" player={player} style={{ width: '100%', height: 220, borderRadius: 16 }} contentFit="contain" nativeControls />{status === 'error' ? <Note error>No se pudo reproducir el video. Puedes volver a consultar la sesión o terminarla.</Note> : <Copy muted>{isPlaying && status === 'readyToPlay' ? 'Reproduciendo transmisión' : status === 'loading' ? 'Conectando video…' : 'Video en espera'}</Copy>}</>;
}
