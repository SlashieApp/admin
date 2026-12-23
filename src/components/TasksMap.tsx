'use client'

import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react'
import mapboxgl from 'mapbox-gl'
import Link from 'next/link'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import 'mapbox-gl/dist/mapbox-gl.css'

import { StateWord } from '@/components/StateWord'
import { mapboxAccessToken, mapboxStyleUrl } from '@/lib/env'
import {
  UK_MAP_CENTER,
  UK_MAP_ZOOM,
  bboxToParam,
  type GeoBBox,
} from '@/lib/geo'
import type { StateTone } from '@/lib/stateTone'

export type TaskOnMap = {
  id: string
  title: string
  href: string
  /** "Open, suspended", and how its pin looks. */
  state: string
  tone: StateTone
  /** Its budget and who posted it. */
  about: string
  lat: number
  lng: number
}

type Props = {
  /** Those with a place, in the order of the list. */
  tasks: readonly TaskOnMap[]
  /** "9 tasks, 1 with no place yet". */
  summary: string
  chosenId: string | null
  onChoose: (id: string | null) => void
  /** The task whose row is under the pointer. */
  litId: string | null
  onOpen: (id: string) => void
  /** The area the list is filtered by. Null: every area. */
  area: GeoBBox | null
  onArea: (area: GeoBBox | null) => void
}

/** What the looks of the pins mean, in the order of the filter. */
const PIN_KEYS: readonly { tone: StateTone; label: string }[] = [
  { tone: 'draft', label: 'Draft' },
  { tone: 'open', label: 'Open' },
  { tone: 'done', label: 'Booked' },
  { tone: 'off', label: 'Cancelled' },
  { tone: 'bad', label: 'Suspended' },
]

/** Sent along when the code moves the map, so its last event says to where. */
type Moved = { originalEvent?: Event; area?: string }

/**
 * True when a person moved the map: dragged it, scrolled, pressed a zoom
 * button or a key. The map says the same when the code moves it or when it
 * changes size, and neither is a wish to see another area.
 */
function movedByHand(event: Moved): boolean {
  return Boolean(event.originalEvent && event.originalEvent.type !== 'resize')
}

function areaOnScreen(map: mapboxgl.Map): GeoBBox | null {
  const bounds = map.getBounds()
  if (!bounds) return null
  const sw = bounds.getSouthWest()
  const ne = bounds.getNorthEast()
  return { swLat: sw.lat, swLng: sw.lng, neLat: ne.lat, neLng: ne.lng }
}

function showArea(map: mapboxgl.Map, area: GeoBBox) {
  map.fitBounds(
    [
      [area.swLng, area.swLat],
      [area.neLng, area.neLat],
    ],
    { duration: 0 },
    { area: bboxToParam(area) },
  )
}

/** Every pin in view, and none of them under the words at the foot. */
function showTasks(
  map: mapboxgl.Map,
  tasks: readonly TaskOnMap[],
  words: HTMLElement | null,
) {
  const [first] = tasks
  if (!first) return
  if (tasks.length === 1) {
    map.jumpTo({ center: [first.lng, first.lat], zoom: 11 })
    return
  }
  const bounds = new mapboxgl.LngLatBounds()
  for (const task of tasks) bounds.extend([task.lng, task.lat])
  const height = map.getContainer().clientHeight
  const foot = words ? height - words.offsetTop + 24 : 64
  map.fitBounds(bounds, {
    padding: { top: 76, right: 48, bottom: Math.min(foot, height / 2), left: 48 },
    maxZoom: 12,
    duration: 0,
  })
}

/**
 * The tasks of the list on a map. A press on a pin says which task it is, with
 * a link to it. The list follows the map only when someone asks for that area.
 */
export function TasksMap(props: Props) {
  const token = mapboxAccessToken()
  if (token) return <LiveMap {...props} token={token} />
  return (
    <div className="map-box">
      <p className="map-wait" role="status">
        Set <code>NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN</code> to show task pins (same
        Mapbox token as public Slashie).
      </p>
    </div>
  )
}

function LiveMap({
  tasks,
  summary,
  chosenId,
  onChoose,
  litId,
  onOpen,
  area,
  onArea,
  token,
}: Props & { token: string }) {
  const box = useRef<HTMLDivElement>(null)
  const words = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const markersRef = useRef(new Map<string, mapboxgl.Marker>())
  /** The area that fills the screen, as the address writes it. */
  const [onScreen, setOnScreen] = useState<string | null>(null)
  const areaKey = area ? bboxToParam(area) : null
  const isThisArea = areaKey !== null && areaKey === onScreen
  const choose = useEffectEvent(onChoose)

  useEffect(() => {
    const container = box.current
    if (!container) return
    mapboxgl.accessToken = token
    const map = new mapboxgl.Map({
      container,
      style: mapboxStyleUrl(),
      center: [UK_MAP_CENTER.lng, UK_MAP_CENTER.lat],
      zoom: UK_MAP_ZOOM,
      attributionControl: true,
      // It would follow the window only. The menu and Ask AI change its width too.
      trackResize: false,
    })
    map.addControl(
      new mapboxgl.NavigationControl({ showCompass: false }),
      'top-right',
    )
    map.on('moveend', (event: Moved) => {
      if (event.area) setOnScreen(event.area)
      else if (movedByHand(event)) setOnScreen(null)
    })
    map.on('click', () => choose(null))
    const size = new ResizeObserver(() => map.resize())
    size.observe(container)
    mapRef.current = map
    const markers = markersRef.current

    return () => {
      size.disconnect()
      for (const marker of markers.values()) marker.remove()
      markers.clear()
      map.remove()
      mapRef.current = null
    }
  }, [token])

  // A pin for each task. Those that are there already only change their looks.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const markers = markersRef.current
    const wanted = new Set(tasks.map((task) => task.id))
    for (const [id, marker] of markers) {
      if (wanted.has(id)) continue
      marker.remove()
      markers.delete(id)
    }
    for (const task of tasks) {
      let marker = markers.get(task.id)
      if (!marker) {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'map-pin'
        // The map calls a marker with no role a picture.
        button.setAttribute('role', 'button')
        button.addEventListener('click', (event) => {
          event.stopPropagation()
          choose(task.id)
        })
        marker = new mapboxgl.Marker({ element: button, anchor: 'center' })
        markers.set(task.id, marker)
      }
      marker.setLngLat([task.lng, task.lat])
      const pin = marker.getElement()
      pin.setAttribute('aria-label', `${task.title}, ${task.state}`)
      pin.dataset.tone = task.tone
      if (!pin.isConnected) marker.addTo(map)
    }
  }, [tasks])

  useEffect(() => {
    for (const [id, marker] of markersRef.current) {
      const pin = marker.getElement()
      pin.setAttribute('aria-pressed', String(id === chosenId))
      pin.toggleAttribute('data-lit', id === litId)
    }
  }, [tasks, chosenId, litId])

  // The map shows what the list shows: one area, or every task. The same tasks
  // in another order, or read again, leave it where someone has moved it.
  const places = tasks
    .map((task) => `${task.id} ${task.lng} ${task.lat}`)
    .sort()
    .join()
  const show = useEffectEvent((key: string | null) => {
    const map = mapRef.current
    if (!map) return
    if (!area) showTasks(map, tasks, words.current)
    else if (key !== onScreen) showArea(map, area)
  })
  useEffect(() => show(areaKey), [areaKey, places])

  const chosen = tasks.find((task) => task.id === chosenId) ?? null
  const bringIntoView = useEffectEvent(() => {
    const map = mapRef.current
    if (!map || !chosen) return
    const at: [number, number] = [chosen.lng, chosen.lat]
    if (map.getBounds()?.contains(at)) return
    map.easeTo({ center: at, zoom: Math.max(map.getZoom(), 11) })
  })
  useEffect(() => bringIntoView(), [chosenId])

  function searchHere() {
    if (isThisArea) return onArea(null)
    const here = mapRef.current && areaOnScreen(mapRef.current)
    if (!here) return
    setOnScreen(bboxToParam(here))
    onArea(here)
  }

  /** The task before or after the chosen one, round and round. */
  function step(by: number) {
    const at = tasks.findIndex((task) => task.id === chosenId)
    onChoose(tasks.at((at + by) % tasks.length)?.id ?? null)
  }

  const keys = PIN_KEYS.filter(({ tone }) =>
    tasks.some((task) => task.tone === tone),
  )

  return (
    <div className="map-box">
      <div
        ref={box}
        className="map"
        role="group"
        aria-label="Map of the tasks"
      />
      <button type="button" className="btn map-area" onClick={searchHere}>
        <MapPin size={16} aria-hidden />
        {isThisArea ? 'Search everywhere' : 'Search this area'}
      </button>
      {chosen ? (
        <div className="map-chosen">
          {tasks.length > 1 ? (
            <button
              type="button"
              className="round"
              aria-label="The task before"
              onClick={() => step(-1)}
            >
              <ChevronLeft size={18} aria-hidden />
            </button>
          ) : null}
          <Link href={chosen.href} onClick={() => onOpen(chosen.id)}>
            <strong>{chosen.title}</strong>
            <span className="meta">{chosen.about}</span>
            <StateWord tone={chosen.tone}>{chosen.state}</StateWord>
          </Link>
          {tasks.length > 1 ? (
            <button
              type="button"
              className="round"
              aria-label="The next task"
              onClick={() => step(1)}
            >
              <ChevronRight size={18} aria-hidden />
            </button>
          ) : null}
        </div>
      ) : (
        <div ref={words} className="map-line">
          <p role="status">{summary}</p>
          {keys.map(({ tone, label }) => (
            <span key={tone} className="map-key" data-tone={tone}>
              {label}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
