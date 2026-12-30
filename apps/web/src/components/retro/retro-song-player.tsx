import { Pause, Play, SpeakerHigh } from '@phosphor-icons/react'
import type { RetroSong } from '@sprintkit/shared'
import { useEffect, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import {
  loadSongVolume,
  type PlayerSnapshot,
  parsePlayerMessage,
  playerCommand,
  playerListeningRequest,
  saveSongVolume,
  songEmbedUrl,
  syncActionsFor,
} from '../../lib/song-sync.ts'
import { Button } from '../ui/button.tsx'

interface RetroSongPlayerProps {
  song: RetroSong & { videoId: string }
  isFacilitator: boolean
  onPlayback: (playing: boolean, positionMs: number) => void
}

const SYNC_INTERVAL_MS = 2000

export function RetroSongPlayer({ song, isFacilitator, onPlayback }: RetroSongPlayerProps) {
  const copy = useCopy()
  const frameRef = useRef<HTMLIFrameElement>(null)
  const snapshotRef = useRef<PlayerSnapshot | null>(null)
  const songRef = useRef(song)
  songRef.current = song
  const [volume, setVolume] = useState(() => loadSongVolume(window.localStorage))
  const [listening, setListening] = useState(false)

  function send(func: string, args: unknown[] = []) {
    frameRef.current?.contentWindow?.postMessage(playerCommand(func, args), '*')
  }

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.source !== frameRef.current?.contentWindow) return
      const snapshot = parsePlayerMessage(event.data)
      if (!snapshot) return
      const known = snapshotRef.current
      const merged = {
        currentTime: snapshot.currentTime ?? known?.currentTime,
        playerState: snapshot.playerState ?? known?.playerState,
      }
      if (merged.currentTime !== undefined && merged.playerState !== undefined) {
        snapshotRef.current = { currentTime: merged.currentTime, playerState: merged.playerState }
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  useEffect(() => {
    if (!listening) return
    const ticker = setInterval(() => {
      frameRef.current?.contentWindow?.postMessage(playerListeningRequest(), '*')
      const snapshot = snapshotRef.current
      if (!snapshot) return
      const { playing, positionMs } = songRef.current
      for (const action of syncActionsFor({ playing, positionMs }, snapshot)) {
        send(action.func, action.args)
      }
    }, SYNC_INTERVAL_MS)
    return () => clearInterval(ticker)
  }, [listening])

  useEffect(() => {
    if (listening) send('setVolume', [volume])
  }, [listening, volume])

  function changeVolume(next: number) {
    setVolume(next)
    saveSongVolume(window.localStorage, next)
  }

  function togglePlayback() {
    const position = snapshotRef.current?.currentTime ?? song.positionMs / 1000
    onPlayback(!song.playing, Math.round(position * 1000))
  }

  return (
    <div className="mt-3 flex flex-col gap-3">
      <iframe
        ref={frameRef}
        title={copy.song.playerTitle}
        src={songEmbedUrl(song.videoId, window.location.origin)}
        referrerPolicy="strict-origin-when-cross-origin"
        allow="autoplay; encrypted-media"
        className="aspect-video w-full max-w-[28rem] rounded-md border border-border"
        onLoad={() => setListening(true)}
      />
      <div className="flex flex-wrap items-center gap-3">
        {isFacilitator && (
          <Button variant="outline" onClick={togglePlayback}>
            {song.playing ? (
              <Pause className="size-4" aria-hidden="true" />
            ) : (
              <Play className="size-4" aria-hidden="true" />
            )}
            {song.playing ? copy.song.pause : copy.song.play}
          </Button>
        )}
        <label className="flex min-h-11 items-center gap-2 text-[0.8125rem]">
          <SpeakerHigh className="size-4" aria-hidden="true" />
          <span>{copy.song.volume}</span>
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(event) => changeVolume(Number(event.target.value))}
            className="w-32 accent-primary"
          />
          <span className="w-9 font-mono text-xs text-muted-foreground">{volume}%</span>
        </label>
      </div>
      {!isFacilitator && (
        <p className="text-[0.8125rem] text-muted-foreground">{copy.song.waitingForFacilitator}</p>
      )}
      <p className="text-[0.75rem] text-muted-foreground">{copy.song.privacy}</p>
    </div>
  )
}
