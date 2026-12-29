import { useState } from 'react'
import {
  CalendarPlus,
  Copy,
  CopyPlus,
  MapPin,
  Music2,
  Pencil,
  Phone,
  Shirt,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  baht,
  balance,
  calendarFile,
  dayOfMonth,
  daysBetween,
  longDate,
  monthShort,
  shareText,
  timeLabel,
  weekday,
  type Gig,
} from '@/lib/gigs'
import { StatusBadge } from './StatusBadge'

/** One gig with every detail on show. */
export function GigCard({
  gig,
  today,
  editor,
  onEdit,
  onDuplicate,
  onDelete,
}: {
  gig: Gig
  today: string
  editor: boolean
  onEdit: () => void
  onDuplicate: () => void
  onDelete: () => Promise<void>
}) {
  const [confirming, setConfirming] = useState(false)
  const away = daysBetween(today, gig.date)
  const rest = balance(gig)

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareText(gig))
      toast.success('คัดลอกแล้ว นำไปวางในไลน์วงได้เลย')
    } catch {
      toast.error('คัดลอกไม่สำเร็จ')
    }
  }

  function download() {
    const url = URL.createObjectURL(
      new Blob([calendarFile(gig)], { type: 'text/calendar' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = `gig-${gig.date}.ics`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const times = [
    ['ซาวด์เช็ค', gig.callTime],
    ['เริ่มแสดง', gig.startTime],
    ['เลิก', gig.endTime],
  ]

  return (
    <article
      id={`gig-${gig.id}`}
      className="gig"
      data-past={gig.date < today || undefined}
      data-cancelled={gig.status === 'cancelled' || undefined}
    >
      <header className="gig-head">
        <p className="gig-date">
          <span className="sr-only">{longDate(gig.date)}</span>
          <span aria-hidden="true">วัน{weekday(gig.date)}</span>
          <strong aria-hidden="true">{dayOfMonth(gig.date)}</strong>
          <span aria-hidden="true">{monthShort(gig.date)}</span>
        </p>
        <div className="gig-heading">
          <div className="gig-tags">
            <StatusBadge gig={gig} today={today} />
            {away >= 0 && gig.status !== 'cancelled' && (
              <span className="soon">
                {away === 0 ? 'วันนี้' : `อีก ${away} วัน`}
              </span>
            )}
          </div>
          <h3>{gig.title}</h3>
        </div>
      </header>

      <div className="gig-place">
        <MapPin size={22} aria-hidden="true" />
        <p>
          <span>สถานที่</span>
          <strong data-empty={!gig.venue || undefined}>
            {gig.venue || 'ยังไม่ระบุ'}
          </strong>
        </p>
        {gig.mapUrl && (
          <a
            className="gig-map no-print"
            href={gig.mapUrl}
            target="_blank"
            rel="noreferrer"
          >
            นำทาง
          </a>
        )}
      </div>

      <dl className="timeline">
        {times.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd data-empty={!value || undefined}>
              {value ? timeLabel(value) : '—'}
            </dd>
          </div>
        ))}
      </dl>

      {(gig.fee != null || gig.deposit != null) && (
        <div className="money">
          <dl>
            {(
              [
                ['ราคา', gig.fee],
                ['มัดจำ', gig.deposit],
                ['คงเหลือ', rest],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value == null ? '—' : baht(value)}</dd>
              </div>
            ))}
          </dl>
          {!!gig.fee && gig.deposit != null && (
            <div className="paid" aria-hidden="true">
              <i
                style={{
                  width: `${Math.min(gig.deposit / gig.fee, 1) * 100}%`,
                }}
              />
            </div>
          )}
        </div>
      )}

      {(gig.dressCode || gig.contactName || gig.contactPhone || gig.notes) && (
        <ul className="facts">
          {gig.dressCode && (
            <li>
              <span className="fact-label">
                <Shirt size={15} aria-hidden="true" /> การแต่งกาย
              </span>
              <span>{gig.dressCode}</span>
            </li>
          )}
          {(gig.contactName || gig.contactPhone) && (
            <li>
              <span className="fact-label">
                <Phone size={15} aria-hidden="true" /> ผู้ประสานงาน
              </span>
              <span>
                {gig.contactName}{' '}
                {gig.contactPhone && (
                  <a
                    className="link"
                    href={`tel:${gig.contactPhone.replace(/[^\d+]/g, '')}`}
                  >
                    {gig.contactPhone}
                  </a>
                )}
              </span>
            </li>
          )}
          {gig.notes && (
            <li>
              <span className="fact-label">
                <Music2 size={15} aria-hidden="true" /> หมายเหตุ / เพลง
              </span>
              <span>{gig.notes}</span>
            </li>
          )}
        </ul>
      )}

      <footer className="gig-actions no-print">
        <button onClick={copy}>
          <Copy size={15} /> ส่งไลน์
        </button>
        <button onClick={download}>
          <CalendarPlus size={15} /> ลงปฏิทิน
        </button>
        {editor && (
          <>
            <button onClick={onEdit}>
              <Pencil size={15} /> แก้ไข
            </button>
            <button onClick={onDuplicate}>
              <CopyPlus size={15} /> ทำสำเนา
            </button>
            <button
              className="danger"
              onClick={() => (confirming ? onDelete() : setConfirming(true))}
              onBlur={() => setConfirming(false)}
            >
              <Trash2 size={15} />
              {confirming ? 'กดอีกครั้งเพื่อลบถาวร' : 'ลบ'}
            </button>
          </>
        )}
      </footer>
    </article>
  )
}
