export const WALL_PICTURE_SLOTS = ['landscape', 'portrait', 'square', 'panorama'] as const
export type WallPictureSlot = (typeof WALL_PICTURE_SLOTS)[number]
export const WALL_PICTURES_ROUTE = '/api/wall-pictures'
