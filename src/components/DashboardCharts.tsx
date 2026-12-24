'use client'

import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react'

import {
  axisTicks,
  dayName,
  namedDays,
  visitWords,
  type VisitDay,
} from '@/lib/dashboardCharts'

/* In rem, so the words in the chart have room at any size of text. */
const HEIGHT = 14.5
const TOP = 0.625
const RIGHT = 0.625
const BOTTOM = 1.625
/** What the name of a day takes, with some space beside it. */
const DAY_NAME = 4.875

/**
 * How many people were on the website each day: this period in green, and the
 * one before in grey. The sentence above it reads one day. That is the day under
 * the pointer, and else the one that was pressed or that the arrow keys went to.
 */
export function VisitsChart({
  days,
  today,
}: {
  days: readonly VisitDay[]
  today: string
}) {
  const frame = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ width: number; rem: number } | null>(null)
  const [kept, setKept] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const last = days.length - 1
  const at = Math.min(over ?? kept ?? last, last)
  const { count, rest } = visitWords(days[at], today)
  const chart = size && layOut(days, size.width, size.rem)

  // The lines are drawn for the width there is. Stretched, the words would be too.
  useLayoutEffect(() => {
    if (!frame.current) return
    const watch = new ResizeObserver(([entry]) => {
      const { fontSize } = getComputedStyle(document.documentElement)
      setSize({ width: entry.contentRect.width, rem: parseFloat(fontSize) })
    })
    watch.observe(frame.current)
    return () => watch.disconnect()
  }, [])

  function dayUnder(event: MouseEvent<HTMLElement>): number {
    if (!chart) return last
    const { left } = event.currentTarget.getBoundingClientRect()
    return within(chart.dayAt(event.clientX - left))
  }

  function within(index: number): number {
    return Math.max(0, Math.min(last, index))
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    // A finger that moves sideways goes from day to day, and stays on the last.
    if (event.pointerType === 'touch') setKept(dayUnder(event))
    else setOver(dayUnder(event))
  }

  function onKeyDown(event: KeyboardEvent) {
    // With one of these it is for the browser: Back, for one.
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const to = {
      ArrowLeft: at - 1,
      ArrowDown: at - 1,
      ArrowRight: at + 1,
      ArrowUp: at + 1,
      Home: 0,
      End: last,
    }[event.key]
    if (to === undefined) return
    event.preventDefault()
    setOver(null)
    setKept(within(to))
  }

  return (
    <>
      <p className="visits-read">
        <strong>{count}</strong> {rest}
      </p>
      <div
        ref={frame}
        className="visits-chart"
        role="slider"
        tabIndex={0}
        aria-label="Day"
        aria-valuemin={1}
        aria-valuemax={days.length}
        aria-valuenow={at + 1}
        aria-valuetext={`${count} ${rest}`}
        onClick={(event) => setKept(dayUnder(event))}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setOver(null)}
        onKeyDown={onKeyDown}
      >
        {chart ? <Lines days={days} at={at} chart={chart} /> : null}
      </div>
    </>
  )
}

type Layout = ReturnType<typeof layOut>

/** Where everything goes in a chart of this width. */
function layOut(days: readonly VisitDay[], width: number, rem: number) {
  const counts = days.flatMap(({ users, before }) => [users, before?.users ?? 0])
  const ticks = axisTicks(Math.max(...counts))
  const highest = ticks[ticks.length - 1]
  const longest = highest.toLocaleString('en-GB').length
  const last = days.length - 1

  const left = (0.875 + 0.5 * longest) * rem
  const right = width - RIGHT * rem
  const top = TOP * rem
  const bottom = (HEIGHT - BOTTOM) * rem
  const step = last === 0 ? 0 : (right - left) / last

  return {
    width,
    height: HEIGHT * rem,
    left,
    right,
    top,
    bottom,
    ticks,
    named: namedDays(days.length, Math.floor(width / (DAY_NAME * rem))),
    // One day alone is in the middle: it is the first and the last.
    x: (index: number) => (step ? left + index * step : (left + right) / 2),
    y: (users: number) => bottom - ((bottom - top) * users) / highest,
    dayAt: (x: number) => (step ? Math.round((x - left) / step) : 0),
  }
}

function Lines({
  days,
  at,
  chart: { width, height, left, right, top, bottom, ticks, named, x, y },
}: {
  days: readonly VisitDay[]
  at: number
  chart: Layout
}) {
  const last = days.length - 1
  const { users, before } = days[at]
  const now = days.map((day, index) => [x(index), y(day.users)] as const)
  const then = days.flatMap((day, index) =>
    day.before ? [[x(index), y(day.before.users)] as const] : [],
  )
  return (
    <svg viewBox={`0 0 ${width} ${height}`} aria-hidden>
      {ticks.map((tick) => (
        <g key={tick}>
          <line className="visits-grid" x1={left} x2={right} y1={y(tick)} y2={y(tick)} />
          <text x={left - 8} y={y(tick)} dy="0.32em" textAnchor="end">
            {tick.toLocaleString('en-GB')}
          </text>
        </g>
      ))}
      {named.map((index) => (
        <text
          key={index}
          x={x(index)}
          y={height - 6}
          textAnchor={
            last === 0 || (index > 0 && index < last)
              ? 'middle'
              : index === 0
                ? 'start'
                : 'end'
          }
        >
          {dayName(days[index].day)}
        </text>
      ))}
      <path className="visits-then" d={path(then)} />
      <path
        className="visits-area"
        d={`${path(now)}L${x(last)} ${bottom}L${x(0)} ${bottom}Z`}
      />
      <path className="visits-now" d={path(now)} />
      <line className="visits-at" x1={x(at)} x2={x(at)} y1={top} y2={bottom} />
      {before ? (
        <circle className="visits-then" cx={x(at)} cy={y(before.users)} r={4.5} />
      ) : null}
      <circle className="visits-now" cx={x(at)} cy={y(users)} r={5} />
    </svg>
  )
}

function path(points: readonly (readonly [x: number, y: number])[]): string {
  return points
    .map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join('')
}
