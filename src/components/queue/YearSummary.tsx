import { useState } from 'react'
import { baht, yearTotals, type Gig } from '@/lib/gigs'

export function YearSummary({ gigs, today }: { gigs: Gig[]; today: string }) {
  const current = today.slice(0, 4)
  const years = [...new Set([current, ...gigs.map((g) => g.date.slice(0, 4))])]
    .sort()
    .reverse()
  const [year, setYear] = useState(current)
  const total = yearTotals(gigs, year, today)

  return (
    <section className="year" aria-label="สรุปรายปี">
      <header>
        สรุปรายปี
        <select
          value={year}
          onChange={(e) => setYear(e.target.value)}
          aria-label="เลือกปี"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {Number(y) + 543}
            </option>
          ))}
        </select>
      </header>
      <dl>
        {[
          ['จำนวนงาน', `${total.count} งาน`],
          ['รวมราคา', baht(total.fee)],
          ['มัดจำที่รับแล้ว', baht(total.deposit)],
          ['รอรับจากงานข้างหน้า', baht(total.due)],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
