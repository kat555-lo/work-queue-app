import { useEffect, useState } from 'react'
import { isClock, type Gig } from '@/lib/gigs'

/** Ticks down to the show, or to the sound check when no show time is set. */
export function Countdown({ gig }: { gig: Gig }) {
  const time = [gig.startTime, gig.callTime].find(isClock)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  if (!time) return null
  const left = Math.floor(
    (new Date(`${gig.date}T${time}:00+07:00`).getTime() - now) / 1000,
  )
  // Further out, the "อีก N วัน" label says it; two day counts would confuse.
  if (left <= 0 || left >= 86400) return null

  const parts = [
    ['ชั่วโมง', Math.floor(left / 3600)],
    ['นาที', Math.floor(left / 60) % 60],
    ['วินาที', left % 60],
  ] as const

  return (
    <div className="countdown" aria-hidden="true">
      <p>นับถอยหลังถึง{time === gig.startTime ? 'เวลาแสดง' : 'ซาวด์เช็ค'}</p>
      {parts.map(([label, value]) => (
        <span key={label}>
          <strong>{String(value).padStart(2, '0')}</strong>
          {label}
        </span>
      ))}
    </div>
  )
}
