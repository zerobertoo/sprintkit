import { RETRO_STAGES, type RetroStage } from '@sprintkit/shared'

export const RETRO_STAGE_ORDER: readonly RetroStage[] = RETRO_STAGES

export function nextRetroStage(stage: RetroStage): RetroStage | null {
  return RETRO_STAGE_ORDER[RETRO_STAGE_ORDER.indexOf(stage) + 1] ?? null
}

export function previousRetroStage(stage: RetroStage): RetroStage | null {
  return RETRO_STAGE_ORDER[RETRO_STAGE_ORDER.indexOf(stage) - 1] ?? null
}
