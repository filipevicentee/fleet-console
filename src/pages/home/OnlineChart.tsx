import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import SegmentedControl from '../../components/SegmentedControl'
import Card from '../../components/Card'
import { useUptime } from '../../api/fleet'

type Range = '24h' | '7d'
const HEIGHT = 200
const PAD = { top: 8, right: 8, bottom: 24, left: 28 }

const hourFmt = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })
const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const tipFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

// Devices online per hour. One series, so no legend; hover shows the hour and the count.
export default function OnlineChart({ className }: { className?: string }) {
  const [range, setRange] = useState<Range>('7d')
  const hours = range === '24h' ? 24 : 24 * 7
  const uptime = useUptime(hours / 24)
  // "Now" is when Fleet answered, so the chart does not shift between renders.
  const now = uptime.dataUpdatedAt
  const data = useMemo(() => {
    const from = now - hours * 60 * 60_000
    return (uptime.data?.data ?? []).map((d) => ({ at: Date.parse(d.timestamp), online: d.value })).filter((d) => d.at >= from && d.at <= now)
  }, [uptime.data, hours, now])
  const totalDevices = Math.max(1, uptime.data?.total_hosts ?? 0, ...data.map((d) => d.online))
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(600)
  const [hover, setHover] = useState<number | null>(null)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const plotW = Math.max(1, width - PAD.left - PAD.right)
  const plotH = HEIGHT - PAD.top - PAD.bottom
  const x = (i: number) => PAD.left + (i / (data.length - 1)) * plotW
  const y = (v: number) => PAD.top + plotH - (v / totalDevices) * plotH
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.online).toFixed(1)}`).join('')
  const area = `${line}L${x(data.length - 1)},${y(0)}L${x(0)},${y(0)}Z`
  const ticks = [0, Math.round(totalDevices / 2), totalDevices]

  // x labels: every 6 hours for a day, each midnight for a week
  const xLabels = data
    .map((d, i) => ({ i, date: new Date(d.at) }))
    .filter(({ date }) => (range === '24h' ? date.getHours() % 6 === 0 : date.getHours() === 0))

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const i = Math.round(((e.clientX - rect.left - PAD.left) / plotW) * (data.length - 1))
    setHover(Math.min(data.length - 1, Math.max(0, i)))
  }

  const latest = data[data.length - 1] ?? { at: now, online: 0 }
  const tooFew = data.length < 2
  const point = hover != null ? data[hover] : null
  const tipLeft = hover != null ? Math.min(Math.max(x(hover), 70), width - 70) : 0

  return (
    <Card
      title="Devices online"
      className={className}
      controls={
        <div className="ml-auto w-44">
          <SegmentedControl label="Time range" value={range} onChange={setRange} options={[{ value: '24h', label: '24 hours' }, { value: '7d', label: '7 days' }]} />
        </div>
      }
    >
      <div ref={box} className="relative">
        {tooFew && (
          <div className="absolute inset-0 z-10 flex items-center justify-center text-sm text-text-3">
            {uptime.error ? <span className="text-destructive">Could not load from Fleet: {uptime.error.message}</span> : uptime.isPending ? 'Loading…' : 'No history yet. Fleet keeps it from the moment "Keep hourly devices online history" is on.'}
          </div>
        )}
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`Devices online per hour over the last ${range === '24h' ? '24 hours' : '7 days'}. Now ${latest.online} of ${totalDevices}.`}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          className="block touch-none select-none"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="stroke-border" strokeWidth={1} />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-text-3 text-[11px]">{t}</text>
            </g>
          ))}
          {!tooFew && xLabels.map(({ i, date }) => (
            <text key={i} x={x(i)} y={HEIGHT - 6} textAnchor="middle" className="fill-text-3 text-[11px]">
              {range === '24h' ? hourFmt.format(date) : dayFmt.format(date)}
            </text>
          ))}
          {!tooFew && <path d={area} className="fill-accent/10" />}
          {!tooFew && <path d={line} className="stroke-accent" fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
          {!tooFew && point && hover != null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={y(0)} className="stroke-text-3" strokeWidth={1} strokeDasharray="3 3" />
              <circle cx={x(hover)} cy={y(point.online)} r={5} className="fill-accent stroke-bg" strokeWidth={2} />
            </g>
          )}
        </svg>
        {!tooFew && point && (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border border-border bg-bg px-3 py-2 text-xs shadow-sm"
            style={{ left: tipLeft }}
          >
            <div className="text-text-3">{tipFmt.format(new Date(point.at))}</div>
            <div className="text-text-1">
              {point.online} of {totalDevices} online
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
