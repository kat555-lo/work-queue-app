import { dayOfMonth, longDate, type Gig } from '@/lib/gigs'

const HEADS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']

export function Calendar({
  month,
  today,
  gigs,
  selected,
  onSelect,
}: {
  month: string
  today: string
  gigs: Gig[]
  selected: string | null
  onSelect: (date: string) => void
}) {
  const [year, m] = month.split('-').map(Number)
  const lead = new Date(Date.UTC(year, m - 1, 1)).getUTCDay()
  const length = new Date(Date.UTC(year, m, 0)).getUTCDate()
  const dates = Array.from(
    { length },
    (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`,
  )

  return (
    <div className="calendar">
      {HEADS.map((h) => (
        <span key={h} className="calendar-head">
          {h}
        </span>
      ))}
      {Array.from({ length: lead }, (_, i) => (
        <span key={`lead-${i}`} />
      ))}
      {dates.map((date) => {
        const items = gigs.filter((g) => g.date === date)
        return (
          <button
            key={date}
            className="day"
            data-today={date === today || undefined}
            data-busy={items.some((g) => g.status !== 'cancelled') || undefined}
            aria-pressed={selected === date}
            aria-label={`${longDate(date)} ${items.length ? `${items.length} งาน` : 'ว่าง'}`}
            onClick={() => onSelect(date)}
          >
            {dayOfMonth(date)}
            <span className="dots">
              {items.slice(0, 3).map((g) => (
                <i key={g.id} data-status={g.status} />
              ))}
            </span>
          </button>
        )
      })}
    </div>
  )
}
