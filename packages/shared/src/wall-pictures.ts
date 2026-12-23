export const WALL_PICTURE_SLOTS = ['landscape', 'portrait', 'square', 'panorama'] as const
export type WallPictureSlot = (typeof WALL_PICTURE_SLOTS)[number]
export const WALL_PICTURES_ROUTE = '/api/wall-pictures'

// A refresh changes the walls of every room on the server, so it is kept rare.
export const WALL_PICTURE_REFRESH_COOLDOWN_MS = 60 * 60 * 1000

export interface WallPictureListing {
  pictures: WallPictureCredit[]
  /** Which set is up; it changes weekly and on a refresh. */
  edition: number
  nextChangeAt: number
  /** Zero when nobody has refreshed yet. */
  refreshAvailableAt: number
}

export interface WallPictureCredit {
  slot: WallPictureSlot
  title: string
  artist: string | null
  date: string | null
  url: string | null
}
