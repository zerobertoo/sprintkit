export const DEFAULT_SONG_VOLUME = 30
export const DRIFT_TOLERANCE_SECONDS = 3

const VOLUME_STORAGE_KEY = 'sprintkit:song-volume'
const YOUTUBE_PLAYING = 1

export interface PlayerSnapshot {
  currentTime: number
  playerState: number
}

export interface PlayerAction {
  func: 'playVideo' | 'pauseVideo' | 'seekTo'
  args: unknown[]
}

interface VolumeStorage {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

// No-cookie host for privacy; the player API lets the page set volume and read the position.
export function songEmbedUrl(videoId: string, pageOrigin: string): string {
  const url = new URL(`https://www.youtube-nocookie.com/embed/${videoId}`)
  url.searchParams.set('enablejsapi', '1')
  url.searchParams.set('rel', '0')
  url.searchParams.set('playsinline', '1')
  url.searchParams.set('origin', pageOrigin)
  return url.toString()
}

export function playerCommand(func: string, args: unknown[]): string {
  return JSON.stringify({ event: 'command', func, args, channel: 'widget' })
}

export function playerListeningRequest(): string {
  return JSON.stringify({ event: 'listening', id: 'sprintkit', channel: 'widget' })
}

// Only the player's first delivery carries everything, later ones just the changes: callers merge.
export function parsePlayerMessage(raw: unknown): Partial<PlayerSnapshot> | null {
  if (typeof raw !== 'string') return null
  try {
    const message: unknown = JSON.parse(raw)
    if (typeof message !== 'object' || message === null) return null
    const { event, info } = message as { event?: unknown; info?: unknown }
    if (event !== 'initialDelivery' && event !== 'infoDelivery') return null
    if (typeof info !== 'object' || info === null) return null
    const { currentTime, playerState } = info as { currentTime?: unknown; playerState?: unknown }
    const snapshot: Partial<PlayerSnapshot> = {}
    if (typeof currentTime === 'number') snapshot.currentTime = currentTime
    if (typeof playerState === 'number') snapshot.playerState = playerState
    return Object.keys(snapshot).length > 0 ? snapshot : null
  } catch {
    return null
  }
}

export function syncActionsFor(
  room: { playing: boolean; positionMs: number },
  player: PlayerSnapshot,
): PlayerAction[] {
  const targetSeconds = room.positionMs / 1000
  const playerIsPlaying = player.playerState === YOUTUBE_PLAYING
  const actions: PlayerAction[] = []
  const drift = Math.abs(player.currentTime - targetSeconds)
  const shouldSeek = room.playing ? drift > DRIFT_TOLERANCE_SECONDS : drift > 0.5 && !room.playing
  if (shouldSeek) actions.push({ func: 'seekTo', args: [targetSeconds, true] })
  if (room.playing && !playerIsPlaying) actions.push({ func: 'playVideo', args: [] })
  if (!room.playing && playerIsPlaying) actions.push({ func: 'pauseVideo', args: [] })
  return actions
}

const clampVolume = (value: number) => Math.min(100, Math.max(0, Math.round(value)))

export function loadSongVolume(storage: VolumeStorage): number {
  try {
    const stored = Number(storage.getItem(VOLUME_STORAGE_KEY))
    const hasValue = storage.getItem(VOLUME_STORAGE_KEY) !== null
    return hasValue && Number.isFinite(stored) ? clampVolume(stored) : DEFAULT_SONG_VOLUME
  } catch {
    return DEFAULT_SONG_VOLUME
  }
}

export function saveSongVolume(storage: VolumeStorage, volume: number): void {
  try {
    storage.setItem(VOLUME_STORAGE_KEY, String(clampVolume(volume)))
  } catch {
    // Volume is a convenience; a blocked storage just means it is not remembered.
  }
}
