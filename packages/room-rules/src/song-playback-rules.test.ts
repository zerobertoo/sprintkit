import { describe, expect, it } from 'vitest'
import { createRetroRoom, setRetroSong, setRetroSongPlayback } from './retro-rules.ts'
import { addParticipant, expectOk } from './room-fixtures.ts'
import { toRoomView } from './room-view.ts'
import type { RetroRoom } from './types.ts'

const YOUTUBE = 'https://www.youtube.com/watch?v=abc123'
const SPOTIFY = 'https://open.spotify.com/track/xyz'

function buildRetroWithSong(url = YOUTUBE): RetroRoom {
  const room = createRetroRoom({
    roomId: 'retro-1',
    facilitatorName: 'Ana',
    facilitatorId: 'p1',
    facilitatorToken: 't1',
    columns: [{ id: 'good', title: 'Went well', tone: 'positive' }],
    now: 1000,
  })
  const withBia = addParticipant(room, 'Bia', 'p2', 1100) as RetroRoom
  const withSong = expectOk(setRetroSong(withBia, 'p2', { url }))
  if (withSong.kind !== 'retro') throw new Error('expected a retro room')
  return withSong
}

function songView(room: RetroRoom, now: number) {
  const view = toRoomView(room, 'p2', now)
  if (view.kind !== 'retro') throw new Error('expected a retro view')
  return view.song
}

describe('setRetroSongPlayback', () => {
  it('starts paused at the beginning when a song is set', () => {
    expect(songView(buildRetroWithSong(), 5000)).toMatchObject({ playing: false, positionMs: 0 })
  })

  it('lets only the facilitator play', () => {
    const room = buildRetroWithSong()
    const result = setRetroSongPlayback(room, 'p2', { playing: true, positionMs: 0 }, 2000)
    expect(result).toEqual({ ok: false, error: 'FORBIDDEN' })
  })

  it('fails when there is no song', () => {
    const room = { ...buildRetroWithSong(), song: null }
    const result = setRetroSongPlayback(room, 'p1', { playing: true, positionMs: 0 }, 2000)
    expect(result).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
  })

  it('refuses playback for a song that cannot be embedded', () => {
    const room = buildRetroWithSong(SPOTIFY)
    const result = setRetroSongPlayback(room, 'p1', { playing: true, positionMs: 0 }, 2000)
    expect(result).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
  })

  it('refuses a negative or absurd position', () => {
    const room = buildRetroWithSong()
    for (const positionMs of [-1, Number.NaN, 1e12]) {
      const result = setRetroSongPlayback(room, 'p1', { playing: true, positionMs }, 2000)
      expect(result).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
    }
  })

  it('advances the position with the server clock while playing', () => {
    const room = buildRetroWithSong()
    const playing = expectOk(
      setRetroSongPlayback(room, 'p1', { playing: true, positionMs: 10_000 }, 2000),
    ) as RetroRoom
    expect(songView(playing, 2000)).toMatchObject({ playing: true, positionMs: 10_000 })
    expect(songView(playing, 5000)).toMatchObject({ playing: true, positionMs: 13_000 })
  })

  it('freezes the position while paused', () => {
    const room = buildRetroWithSong()
    const paused = expectOk(
      setRetroSongPlayback(room, 'p1', { playing: false, positionMs: 7000 }, 2000),
    ) as RetroRoom
    expect(songView(paused, 99_000)).toMatchObject({ playing: false, positionMs: 7000 })
  })

  it('goes back to paused at the start when the song is replaced', () => {
    const room = expectOk(
      setRetroSongPlayback(buildRetroWithSong(), 'p1', { playing: true, positionMs: 9000 }, 2000),
    ) as RetroRoom
    const replaced = expectOk(
      setRetroSong(room, 'p2', { url: 'https://youtu.be/other1' }),
    ) as RetroRoom
    expect(songView(replaced, 3000)).toMatchObject({ playing: false, positionMs: 0 })
  })
})
