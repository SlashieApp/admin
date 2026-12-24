import { describe, expect, it } from 'vitest'

import { bboxToParam, parseBBoxParam, taskCoordinates } from './geo'

describe('parseBBoxParam', () => {
  it('reads swLat,swLng,neLat,neLng', () => {
    expect(parseBBoxParam('51.4,-0.2,51.6,0.1')).toEqual({
      swLat: 51.4,
      swLng: -0.2,
      neLat: 51.6,
      neLng: 0.1,
    })
  })

  it('rejects inverted or incomplete values', () => {
    expect(parseBBoxParam('')).toBeNull()
    expect(parseBBoxParam('51.4,-0.2,51.6')).toBeNull()
    expect(parseBBoxParam('51.6,-0.2,51.4,0.1')).toBeNull()
  })
})

describe('bboxToParam', () => {
  it('round-trips at 5 decimal places', () => {
    const bbox = parseBBoxParam('51.501234,-0.12789,51.61,0.1')
    expect(bbox).not.toBeNull()
    expect(bboxToParam(bbox!)).toBe('51.50123,-0.12789,51.61,0.1')
    expect(parseBBoxParam(bboxToParam(bbox!))).toEqual(bbox)
  })
})

describe('taskCoordinates', () => {
  it('returns lat/lng when both are real numbers', () => {
    expect(taskCoordinates({ lat: 51.5, lng: -0.12 })).toEqual({
      lat: 51.5,
      lng: -0.12,
    })
  })

  it('skips missing and 0,0 placeholders', () => {
    expect(taskCoordinates(null)).toBeNull()
    expect(taskCoordinates({ lat: 51.5, lng: null })).toBeNull()
    expect(taskCoordinates({ lat: 0, lng: 0 })).toBeNull()
  })
})
