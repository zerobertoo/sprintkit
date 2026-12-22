import { PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { projectToStage } from './project-to-stage.ts'

const size = { width: 800, height: 600 }
const camera = new PerspectiveCamera(60, size.width / size.height)
camera.updateMatrixWorld()

describe('projectToStage', () => {
  it('lands what is straight ahead in the middle of the stage', () => {
    expect(projectToStage(new Vector3(0, 0, -2), camera, size)).toEqual({
      x: 400,
      y: 300,
      behind: false,
    })
  })

  it('says when a point is behind the camera, where the projection is mirrored', () => {
    expect(projectToStage(new Vector3(0.1, 0, 2), camera, size).behind).toBe(true)
  })
})
