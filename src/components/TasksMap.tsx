'use client'

import mapboxgl from 'mapbox-gl'
import { useEffect, useLayoutEffect, useRef } from 'react'
import 'mapbox-gl/dist/mapbox-gl.css'

import { mapboxAccessToken, mapboxStyleUrl } from '@/lib/env'
import {
  UK_MAP_CENTER,
  UK_MAP_ZOOM,
  bboxesEqual,
  type GeoBBox,
} from '@/lib/geo'

export type TaskMapPin = {
  id: string
  title: string
  /** In words. */
  status: string
  lat: number
  lng: number
}

type Props = {
  pins: TaskMapPin[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onOpen: (id: string) => void
  /** The area the list is filtered by. Null: every area. */
  bbox: GeoBBox | null
  /** Someone moved the map to this area, or asked for every area again. */
  onBboxChange: (bbox: GeoBBox | null) => void
}

function boundsToBBox(bounds: mapboxgl.LngLatBounds): GeoBBox {
  const sw = bounds.getSouthWest()
  const ne = bounds.getNorthEast()
  return {
    swLat: sw.lat,
    swLng: sw.lng,
    neLat: ne.lat,
    neLng: ne.lng,
  }
}

function showArea(map: mapboxgl.Map, bbox: GeoBBox) {
  map.fitBounds(
    [
      [bbox.swLng, bbox.swLat],
      [bbox.neLng, bbox.neLat],
    ],
    { duration: 0 },
  )
}

function showPins(map: mapboxgl.Map, pins: TaskMapPin[]) {
  if (pins.length === 1) {
    map.jumpTo({ center: [pins[0]!.lng, pins[0]!.lat], zoom: 11 })
    return
  }
  const bounds = new mapboxgl.LngLatBounds()
  for (const pin of pins) bounds.extend([pin.lng, pin.lat])
  map.fitBounds(bounds, { padding: 48, maxZoom: 12, duration: 0 })
}

/**
 * True when a person moved the map: dragged it, scrolled, pressed a zoom
 * button or a key. The map says the same when the code moves it or when the
 * window changes size, and neither may filter the list.
 */
function movedByHand(event: { originalEvent?: Event }): boolean {
  return Boolean(event.originalEvent && event.originalEvent.type !== 'resize')
}

export function TasksMap({
  pins,
  selectedId,
  onSelect,
  onOpen,
  bbox,
  onBboxChange,
}: Props) {
  const token = mapboxAccessToken()
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const markersRef = useRef<Map<string, mapboxgl.Marker>>(new Map())
  const onBboxChangeRef = useRef(onBboxChange)
  const onSelectRef = useRef(onSelect)
  const onOpenRef = useRef(onOpen)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** The area on the screen, once there is one. */
  const areaRef = useRef<GeoBBox | null>(null)

  useLayoutEffect(() => {
    onBboxChangeRef.current = onBboxChange
    onSelectRef.current = onSelect
    onOpenRef.current = onOpen
  }, [onBboxChange, onSelect, onOpen])

  useEffect(() => {
    const node = containerRef.current
    if (!node || !token) return

    mapboxgl.accessToken = token
    const map = new mapboxgl.Map({
      container: node,
      style: mapboxStyleUrl(),
      center: [UK_MAP_CENTER.lng, UK_MAP_CENTER.lat],
      zoom: UK_MAP_ZOOM,
      attributionControl: true,
    })
    map.addControl(
      new mapboxgl.NavigationControl({ showCompass: false }),
      'top-right',
    )
    mapRef.current = map

    map.on('moveend', (event) => {
      if (!movedByHand(event)) return
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => {
        const bounds = map.getBounds()
        if (!bounds) return
        areaRef.current = boundsToBBox(bounds)
        onBboxChangeRef.current(areaRef.current)
      }, 400)
    })
    const markers = markersRef.current

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      for (const marker of markers.values()) marker.remove()
      markers.clear()
      map.remove()
      mapRef.current = null
    }
  }, [token])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const nextIds = new Set(pins.map((pin) => pin.id))
    for (const [id, marker] of markersRef.current) {
      if (!nextIds.has(id)) {
        marker.remove()
        markersRef.current.delete(id)
      }
    }

    for (const pin of pins) {
      const existing = markersRef.current.get(pin.id)
      if (existing) {
        existing.setLngLat([pin.lng, pin.lat])
        continue
      }
      const el = document.createElement('button')
      el.type = 'button'
      el.className = 'map-pin'
      el.setAttribute('aria-label', pin.title)
      el.innerHTML =
        '<span class="map-pin-dot" aria-hidden="true"></span><span class="map-pin-label"></span>'
      const label = el.querySelector('.map-pin-label')
      if (label) label.textContent = pin.title
      el.addEventListener('click', (event) => {
        event.stopPropagation()
        onSelectRef.current(pin.id)
      })
      el.addEventListener('dblclick', (event) => {
        event.stopPropagation()
        event.preventDefault()
        onOpenRef.current(pin.id)
      })
      const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([pin.lng, pin.lat])
        .addTo(map)
      markersRef.current.set(pin.id, marker)
    }

    for (const [id, marker] of markersRef.current) {
      marker.getElement().classList.toggle('is-selected', id === selectedId)
    }
  }, [pins, selectedId])

  // The map shows what the list shows: one area, or every pin. An area that
  // someone has just moved to is on the screen already.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (bbox && !bboxesEqual(bbox, areaRef.current)) showArea(map, bbox)
    if (!bbox && pins.length > 0) showPins(map, pins)
    areaRef.current = bbox
  }, [bbox, pins])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !selectedId) return
    const pin = pins.find((row) => row.id === selectedId)
    if (!pin) return
    const bounds = map.getBounds()
    if (bounds?.contains([pin.lng, pin.lat])) return
    map.easeTo({
      center: [pin.lng, pin.lat],
      zoom: Math.max(map.getZoom(), 11),
    })
  }, [selectedId, pins])

  if (!token) {
    return (
      <div className="tasks-map tasks-map-placeholder" role="status">
        <p>
          Set <code>NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN</code> to show task pins
          (same Mapbox token as public Slashie).
        </p>
      </div>
    )
  }

  const selected = pins.find((pin) => pin.id === selectedId) ?? null

  return (
    <div className="tasks-map-shell">
      <div
        ref={containerRef}
        className="tasks-map"
        role="application"
        aria-label="Tasks map"
      />
      <div className="tasks-map-meta">
        <div className="tasks-map-area">
          <p className="meta" role="status">
            {bbox ? 'The list shows only this area of the map.' : pinsLine(pins)}
          </p>
          {bbox ? (
            <button
              type="button"
              className="btn btn-small"
              onClick={() => onBboxChange(null)}
            >
              Show all areas
            </button>
          ) : null}
        </div>
        {selected ? (
          <div className="tasks-map-selected">
            <strong>{selected.title}</strong>
            <span className="pill">{selected.status}</span>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onOpen(selected.id)}
            >
              Open task
            </button>
          </div>
        ) : (
          <p className="meta">
            Choose a pin to find its row in the list. Double-click it to open
            the task.
          </p>
        )}
      </div>
    </div>
  )
}

function pinsLine(pins: TaskMapPin[]): string {
  if (pins.length === 0) return 'None of these tasks has a place on the map.'
  return `${pins.length} pin${pins.length === 1 ? '' : 's'} on the map.`
}
