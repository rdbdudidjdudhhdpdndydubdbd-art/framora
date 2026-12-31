import { useEffect, useMemo, useRef, useState } from 'react'
import { Compass, Moon, Pause, Play, RotateCcw, Sun } from 'lucide-react'
import type { Language } from '../types'

type City = {
  name: string
  nameEn: string
  lon: number
  lat: number
  landmark: string
  landmarkEn: string
  upcoming?: boolean
}

// 旅行足迹路线：去过的地方 + 2027 年 1 月即将出发的四城，首尾回到太原循环。
const CITIES: City[] = [
  { name: '广灵', nameEn: 'Guangling', lon: 114.27, lat: 39.76, landmark: '老家 · 水神堂', landmarkEn: 'Hometown' },
  { name: '保德', nameEn: 'Baode', lon: 111.09, lat: 39.02, landmark: '黄河岸边 · 单位所在地', landmarkEn: 'Yellow River bank' },
  { name: '榆林', nameEn: 'Yulin', lon: 109.73, lat: 38.29, landmark: '家 · 镇北台', landmarkEn: 'Home · Zhenbeitai' },
  { name: '鄂尔多斯', nameEn: 'Ordos', lon: 109.78, lat: 39.61, landmark: '草原与沙漠之间', landmarkEn: 'Grassland & desert' },
  { name: '太原', nameEn: 'Taiyuan', lon: 112.55, lat: 37.87, landmark: '汾河 · 晋祠', landmarkEn: 'Fen River · Jinci' },
  { name: '长治', nameEn: 'Changzhi', lon: 113.12, lat: 36.2, landmark: '太行山下', landmarkEn: 'Taihang Mountains' },
  { name: '西安', nameEn: "Xi'an", lon: 108.94, lat: 34.34, landmark: '古城墙 · 大雁塔', landmarkEn: 'City Wall · Big Wild Goose Pagoda' },
  { name: '广州', nameEn: 'Guangzhou', lon: 113.26, lat: 23.13, landmark: '广州塔 · 珠江', landmarkEn: 'Canton Tower', upcoming: true },
  { name: '珠海', nameEn: 'Zhuhai', lon: 113.58, lat: 22.27, landmark: '情侣路 · 日月贝', landmarkEn: 'Lovers Road', upcoming: true },
  { name: '深圳', nameEn: 'Shenzhen', lon: 114.06, lat: 22.55, landmark: '华强北', landmarkEn: 'Huaqiangbei', upcoming: true },
  { name: '上海', nameEn: 'Shanghai', lon: 121.47, lat: 31.23, landmark: '外滩 · 东方明珠', landmarkEn: 'The Bund', upcoming: true },
]

const SEGMENTS = CITIES.map((city, i) => ({
  from: city,
  to: CITIES[(i + 1) % CITIES.length],
}))

function haversineKm(a: City, b: City) {
  const R = 6371
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLon = ((b.lon - a.lon) * Math.PI) / 180
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

const SEGMENT_KM = SEGMENTS.map((s) => haversineKm(s.from, s.to))
const TOTAL_KM = SEGMENT_KM.reduce((sum, km) => sum + km, 0)
const SEGMENT_MS = 2600

function toVec(lon: number, lat: number): [number, number, number] {
  const lo = (lon * Math.PI) / 180
  const la = (lat * Math.PI) / 180
  return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]
}

function slerp(a: City, b: City, t: number): [number, number] {
  const va = toVec(a.lon, a.lat)
  const vb = toVec(b.lon, b.lat)
  const dot = Math.min(1, Math.max(-1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]))
  const omega = Math.acos(dot)
  if (omega < 1e-6) return [a.lon, a.lat]
  const so = Math.sin(omega)
  const ka = Math.sin((1 - t) * omega) / so
  const kb = Math.sin(t * omega) / so
  const x = ka * va[0] + kb * vb[0]
  const y = ka * va[1] + kb * vb[1]
  const z = ka * va[2] + kb * vb[2]
  return [(Math.atan2(y, x) * 180) / Math.PI, (Math.asin(z) * 180) / Math.PI]
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

// 按经度粗算地方太阳时，判断目的地昼夜（全程同一时区，靠经度差体现）。
function solarInfo(lon: number) {
  const now = new Date()
  const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60
  const solar = (utcHours + lon / 15 + 24) % 24
  const isDay = solar > 6.2 && solar < 18.4
  const hh = Math.floor(solar)
  const mm = Math.floor((solar - hh) * 60)
  return {
    isDay,
    clock: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
  }
}

export default function GlobeHero({ language }: { language: Language }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [segment, setSegment] = useState(0)
  const [mileage, setMileage] = useState(0)
  const stateRef = useRef({ segment: 0, progress: 0, playing: true, speed: 1 })
  stateRef.current.playing = playing
  stateRef.current.speed = speed

  const zh = language === 'zh-CN'
  const destination = SEGMENTS[segment].to
  const solar = useMemo(() => solarInfo(destination.lon), [destination.lon, segment])

  const jumpTo = (index: number) => {
    // 跳到以该城市为终点的航段开头
    const seg = (index - 1 + CITIES.length) % CITIES.length
    stateRef.current.segment = seg
    stateRef.current.progress = 0
    setSegment(seg)
  }

  const restart = () => {
    stateRef.current.segment = 0
    stateRef.current.progress = 0
    setSegment(0)
    setPlaying(true)
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    let last = performance.now()
    let uiTick = 0
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const draw = (now: number) => {
      const dt = Math.min(now - last, 100)
      last = now
      const st = stateRef.current
      if (st.playing && !reduced) {
        st.progress += (dt * st.speed) / SEGMENT_MS
        while (st.progress >= 1) {
          st.progress -= 1
          st.segment = (st.segment + 1) % SEGMENTS.length
        }
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr
        canvas.height = h * dpr
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      const seg = SEGMENTS[st.segment]
      const t = easeInOut(Math.min(st.progress, 1))
      const [planeLon, planeLat] = slerp(seg.from, seg.to, t)
      // 镜头中心跟随飞机，略偏向目的地
      const [centerLon, centerLat] = slerp(
        { ...seg.from, lon: planeLon, lat: planeLat },
        seg.to,
        0.18,
      )

      const cx = w / 2
      const cy = h / 2
      const radius = Math.min(w, h) * 0.46

      const project = (lon: number, lat: number) => {
        const lo = ((lon - centerLon) * Math.PI) / 180
        const la = (lat * Math.PI) / 180
        const cl = (centerLat * Math.PI) / 180
        const cosc =
          Math.sin(cl) * Math.sin(la) + Math.cos(cl) * Math.cos(la) * Math.cos(lo)
        return {
          x: cx + radius * Math.cos(la) * Math.sin(lo),
          y:
            cy -
            radius *
              (Math.cos(cl) * Math.sin(la) - Math.sin(cl) * Math.cos(la) * Math.cos(lo)),
          visible: cosc > 0.02,
          cosc,
        }
      }

      // 地球本体：蓝色径向渐变 + 高光
      const grad = ctx.createRadialGradient(
        cx - radius * 0.35,
        cy - radius * 0.4,
        radius * 0.1,
        cx,
        cy,
        radius * 1.05,
      )
      grad.addColorStop(0, '#7cc4ff')
      grad.addColorStop(0.45, '#2f8fe8')
      grad.addColorStop(1, '#14509e')
      ctx.beginPath()
      ctx.arc(cx, cy, radius, 0, Math.PI * 2)
      ctx.fillStyle = grad
      ctx.fill()

      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, radius, 0, Math.PI * 2)
      ctx.clip()

      // 经纬网
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'
      ctx.lineWidth = 1
      for (let lon = -180; lon < 180; lon += 15) {
        ctx.beginPath()
        let started = false
        for (let lat = -85; lat <= 85; lat += 3) {
          const p = project(lon, lat)
          if (!p.visible) {
            started = false
            continue
          }
          if (!started) {
            ctx.moveTo(p.x, p.y)
            started = true
          } else ctx.lineTo(p.x, p.y)
        }
        ctx.stroke()
      }
      for (let lat = -75; lat <= 75; lat += 15) {
        ctx.beginPath()
        let started = false
        for (let lon = centerLon - 90; lon <= centerLon + 90; lon += 3) {
          const p = project(lon, lat)
          if (!p.visible) {
            started = false
            continue
          }
          if (!started) {
            ctx.moveTo(p.x, p.y)
            started = true
          } else ctx.lineTo(p.x, p.y)
        }
        ctx.stroke()
      }

      // 夜侧压暗：按太阳直射经度粗算
      const nowDate = new Date()
      const sunLon = 180 - (nowDate.getUTCHours() + nowDate.getUTCMinutes() / 60) * 15
      const night = ctx.createLinearGradient(cx - radius, cy, cx + radius, cy)
      const sunOffset = ((sunLon - centerLon + 540) % 360) - 180
      const stop = Math.min(1, Math.max(0, 0.5 + sunOffset / 180))
      night.addColorStop(0, 'rgba(6,24,64,0.42)')
      night.addColorStop(Math.max(0, stop - 0.18), 'rgba(6,24,64,0.42)')
      night.addColorStop(Math.min(1, stop + 0.18), 'rgba(6,24,64,0)')
      night.addColorStop(1, 'rgba(6,24,64,0)')
      ctx.fillStyle = night
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2)

      // 航线：已完成段全亮，当前段按进度点亮，未到段淡显
      SEGMENTS.forEach((s, i) => {
        const done = i < st.segment
        const current = i === st.segment
        const upto = done ? 1 : current ? t : 1
        ctx.beginPath()
        let started = false
        const steps = 48
        for (let k = 0; k <= steps * upto; k++) {
          const [lon, lat] = slerp(s.from, s.to, k / steps)
          const p = project(lon, lat)
          if (!p.visible) {
            started = false
            continue
          }
          if (!started) {
            ctx.moveTo(p.x, p.y)
            started = true
          } else ctx.lineTo(p.x, p.y)
        }
        ctx.strokeStyle = done || current ? 'rgba(255,214,120,0.95)' : 'rgba(255,255,255,0.28)'
        ctx.lineWidth = done || current ? 2.4 : 1.4
        ctx.setLineDash(done || current ? [] : [4, 5])
        ctx.stroke()
        ctx.setLineDash([])
      })

      // 城市点与标签
      ctx.font = '600 12px system-ui, sans-serif'
      CITIES.forEach((city, i) => {
        const p = project(city.lon, city.lat)
        if (!p.visible) return
        const lit = i <= st.segment || i === (st.segment + 1) % CITIES.length
        ctx.beginPath()
        ctx.arc(p.x, p.y, lit ? 4 : 3, 0, Math.PI * 2)
        ctx.fillStyle = city.upcoming ? '#ffd678' : '#ffffff'
        ctx.fill()
        ctx.strokeStyle = 'rgba(10,60,120,0.55)'
        ctx.lineWidth = 1
        ctx.stroke()
        ctx.fillStyle = 'rgba(255,255,255,0.95)'
        ctx.shadowColor = 'rgba(8,47,102,0.7)'
        ctx.shadowBlur = 4
        ctx.fillText(zh ? city.name : city.nameEn, p.x + 7, p.y - 6)
        ctx.shadowBlur = 0
      })

      // 飞机标记
      const pp = project(planeLon, planeLat)
      if (pp.visible) {
        const [aheadLon, aheadLat] = slerp(seg.from, seg.to, Math.min(t + 0.02, 1))
        const pa = project(aheadLon, aheadLat)
        const angle = Math.atan2(pa.y - pp.y, pa.x - pp.x)
        ctx.save()
        ctx.translate(pp.x, pp.y)
        ctx.rotate(angle)
        ctx.beginPath()
        ctx.moveTo(11, 0)
        ctx.lineTo(-7, -6)
        ctx.lineTo(-4, 0)
        ctx.lineTo(-7, 6)
        ctx.closePath()
        ctx.fillStyle = '#ffffff'
        ctx.shadowColor = 'rgba(8,47,102,0.6)'
        ctx.shadowBlur = 6
        ctx.fill()
        ctx.restore()
      }

      ctx.restore()

      // 地球边缘光晕
      ctx.beginPath()
      ctx.arc(cx, cy, radius, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(125,196,255,0.65)'
      ctx.lineWidth = 1.5
      ctx.stroke()

      // 节流同步 React 状态（里程滚动 + 当前航段）
      if (now - uiTick > 90) {
        uiTick = now
        const doneKm = SEGMENT_KM.slice(0, st.segment).reduce((s, km) => s + km, 0)
        setMileage(Math.round(doneKm + SEGMENT_KM[st.segment] * t))
        setSegment((prev) => (prev === st.segment ? prev : st.segment))
      }

      raf = requestAnimationFrame(draw)
    }

    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [zh])

  return (
    <div className="relative">
      <div className="glass-card relative overflow-hidden rounded-[2rem] p-4 sm:p-6">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-sky-300/30 blur-3xl" />
        <div className="pointer-events-none absolute -left-20 bottom-0 h-56 w-56 rounded-full bg-blue-400/20 blur-3xl" />

        <div className="relative grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <canvas
            ref={canvasRef}
            aria-label={zh ? '旅行足迹地球动画' : 'Travel footprint globe animation'}
            className="mx-auto aspect-square w-full max-w-[560px]"
          />

          <div className="space-y-3">
            <div className="glass-chip rounded-3xl p-5">
              <p className="flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-sky-700/70">
                <Compass className="h-4 w-4" aria-hidden="true" />
                {zh ? '旅行足迹' : 'Travel Footprint'}
              </p>
              <p className="mt-2 text-4xl font-semibold tabular-nums tracking-tight text-slate-800">
                {mileage.toLocaleString()}
                <span className="ml-1 text-base font-normal text-slate-500">
                  / {Math.round(TOTAL_KM).toLocaleString()} km
                </span>
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {zh ? SEGMENTS[segment].from.name : SEGMENTS[segment].from.nameEn}
                {' → '}
                {zh ? destination.name : destination.nameEn}
                {destination.upcoming && (
                  <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700">
                    {zh ? '1 月出发' : 'January'}
                  </span>
                )}
              </p>
            </div>

            <div className="glass-chip rounded-3xl p-5">
              <p className="text-lg font-medium text-slate-800">
                {zh ? destination.name : destination.nameEn}
              </p>
              <p className="mt-0.5 text-sm text-slate-500">
                {zh ? destination.landmark : destination.landmarkEn}
              </p>
              <p className="mt-3 flex items-center gap-2 text-sm text-slate-600">
                {solar.isDay ? (
                  <Sun className="h-4 w-4 text-amber-500" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4 text-indigo-500" aria-hidden="true" />
                )}
                {zh ? '当地太阳时约' : 'Local solar time ~'} {solar.clock} ·{' '}
                {solar.isDay ? (zh ? '白昼' : 'Daytime') : zh ? '夜晚' : 'Night'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? (zh ? '暂停' : 'Pause') : zh ? '播放' : 'Play'}
                className="glass-btn flex h-11 w-11 items-center justify-center rounded-full text-sky-700"
              >
                {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              </button>
              <button
                type="button"
                onClick={() => setSpeed((s) => (s === 1 ? 2 : s === 2 ? 0.5 : 1))}
                className="glass-btn h-11 rounded-full px-4 text-sm font-medium text-sky-700"
              >
                {speed}×
              </button>
              <button
                type="button"
                onClick={restart}
                aria-label={zh ? '重播' : 'Replay'}
                className="glass-btn flex h-11 w-11 items-center justify-center rounded-full text-sky-700"
              >
                <RotateCcw className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        <div className="relative mt-4 flex flex-wrap gap-2">
          {CITIES.map((city, i) => (
            <button
              key={city.name}
              type="button"
              onClick={() => jumpTo(i)}
              className={`rounded-full px-3 py-1.5 text-sm transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-0.5 ${
                destination.name === city.name
                  ? 'bg-sky-600 text-white shadow-lg shadow-sky-600/30'
                  : 'glass-chip text-slate-600'
              }`}
            >
              {zh ? city.name : city.nameEn}
              {city.upcoming && <span className="ml-1 text-xs opacity-70">1月</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
