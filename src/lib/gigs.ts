import { z } from 'zod'

export const STATUSES = {
  confirmed: 'ยืนยันแล้ว',
  pending: 'รอยืนยัน',
  cancelled: 'ยกเลิก',
} as const

export type Status = keyof typeof STATUSES

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/
export const isClock = (value: string) => CLOCK.test(value)

/** Tidies typed times such as 1830 or 18.30 to 18:30; other text is kept. */
export function normalizeTime(value: string) {
  const typed = value.trim()
  const match = typed.match(/^([01]?\d|2[0-3])(?:[:.]?([0-5]\d))?\s*(?:น\.?)?$/)
  return match ? `${match[1].padStart(2, '0')}:${match[2] ?? '00'}` : typed
}

const amount = z.number().int().min(0).max(100_000_000).nullable()
const text = (max: number) =>
  z.string().trim().max(max, `ข้อความยาวเกิน ${max} ตัวอักษร`)
const time = text(40).transform(normalizeTime)

export const gigInput = z.object({
  title: text(120).min(1, 'กรุณากรอกชื่องาน'),
  date: z.iso.date('กรุณาเลือกวันที่'),
  callTime: time,
  startTime: time,
  endTime: time,
  venue: text(200),
  mapUrl: text(500).regex(
    /^$|^https?:\/\//i,
    'ลิงก์แผนที่ต้องขึ้นต้นด้วย http',
  ),
  status: z.enum(['confirmed', 'pending', 'cancelled']),
  contactName: text(80),
  contactPhone: text(40),
  dressCode: text(120),
  notes: text(3000),
  fee: amount,
  deposit: amount,
})

export type GigInput = z.infer<typeof gigInput>
export type Gig = GigInput & { id: number; updatedAt: string }

export const emptyGig = (date: string): GigInput => ({
  title: '',
  date,
  callTime: '',
  startTime: '',
  endTime: '',
  venue: '',
  mapUrl: '',
  status: 'confirmed',
  contactName: '',
  contactPhone: '',
  dressCode: '',
  notes: '',
  fee: null,
  deposit: null,
})

/* Dates are plain YYYY-MM-DD strings, read in Thailand time. */
const asUtc = (date: string) => new Date(`${date}T00:00:00Z`)

const fmt = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('th-TH-u-ca-buddhist', {
    timeZone: 'UTC',
    ...options,
  })

export const longDate = (date: string) =>
  fmt({
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(asUtc(date))
export const weekday = (date: string) =>
  fmt({ weekday: 'short' }).format(asUtc(date))
export const monthShort = (date: string) =>
  fmt({ month: 'short', year: 'numeric' })
    .format(asUtc(date))
    .replace('พ.ศ. ', '')
export const dayOfMonth = (date: string) => asUtc(date).getUTCDate()
export const monthTitle = (month: string) =>
  fmt({ month: 'long', year: 'numeric' })
    .format(asUtc(`${month}-01`))
    .replace('พุทธศักราช ', '')

export const todayInBangkok = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(
    new Date(),
  )

export const shiftMonth = (month: string, by: number) => {
  const d = asUtc(`${month}-01`)
  d.setUTCMonth(d.getUTCMonth() + by)
  return d.toISOString().slice(0, 7)
}

export const daysBetween = (from: string, to: string) =>
  Math.round((asUtc(to).getTime() - asUtc(from).getTime()) / 86_400_000)

/** Today and later first, finished shows after, each still in date order. */
export const upcomingFirst = <T extends { date: string }>(
  list: T[],
  today: string,
) => [
  ...list.filter((g) => g.date >= today),
  ...list.filter((g) => g.date < today),
]

/**
 * Money for one year, without cancelled shows. `due` counts only shows still
 * ahead, since nothing records whether a finished show has been paid.
 */
export function yearTotals(list: GigInput[], year: string, today: string) {
  const inYear = list.filter(
    (g) => g.date.startsWith(year) && g.status !== 'cancelled',
  )
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
  return {
    count: inYear.length,
    fee: sum(inYear.map((g) => g.fee ?? 0)),
    deposit: sum(inYear.map((g) => g.deposit ?? 0)),
    due: sum(
      inYear
        .filter((g) => g.date >= today)
        .map((g) => Math.max((g.fee ?? 0) - (g.deposit ?? 0), 0)),
    ),
  }
}

/** Adds the Thai "o'clock" suffix to clock times, not to free text. */
export const timeLabel = (value: string) =>
  isClock(value) ? `${value} น.` : value

export const timeRange = (gig: GigInput) => {
  if (!gig.startTime) return 'ยังไม่ระบุเวลา'
  return timeLabel(
    gig.endTime ? `${gig.startTime}–${gig.endTime}` : gig.startTime,
  ).replace(/(\d\d:\d\d–\d\d:\d\d)$/, '$1 น.')
}

export const baht = (value: number) => `${value.toLocaleString('th-TH')} บาท`

/** The amount still to be paid, when both figures are known. */
export const balance = ({ fee, deposit }: GigInput) =>
  fee != null && deposit != null ? Math.max(fee - deposit, 0) : null

export function shareText(gig: GigInput) {
  return [
    `แจ้งคิวงาน: ${gig.title}`,
    `สถานะ: ${STATUSES[gig.status]}`,
    `วันที่: ${longDate(gig.date)}`,
    gig.callTime && `ซาวด์เช็ค: ${timeLabel(gig.callTime)}`,
    gig.startTime && `เวลาแสดง: ${timeRange(gig)}`,
    gig.venue && `สถานที่: ${gig.venue}`,
    gig.mapUrl && `แผนที่: ${gig.mapUrl}`,
    gig.dressCode && `การแต่งกาย: ${gig.dressCode}`,
    (gig.contactName || gig.contactPhone) &&
      `ผู้ประสานงาน: ${[gig.contactName, gig.contactPhone].filter(Boolean).join(' ')}`,
    gig.fee != null && `ราคา: ${baht(gig.fee)}`,
    gig.deposit != null && `มัดจำ: ${baht(gig.deposit)}`,
    gig.notes && `หมายเหตุ: ${gig.notes}`,
  ]
    .filter(Boolean)
    .join('\n')
}

/** Builds a calendar file. A show ending before it starts runs past midnight. */
export function calendarFile(gig: Gig) {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '')
  const escape = (s: string) =>
    s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')
  let when: string[]
  if (isClock(gig.startTime)) {
    const at = (t: string) => new Date(`${gig.date}T${t}:00+07:00`)
    const start = at(gig.startTime)
    let end = isClock(gig.endTime)
      ? at(gig.endTime)
      : new Date(start.getTime() + 2 * 3_600_000)
    if (end <= start) end = new Date(end.getTime() + 86_400_000)
    when = [`DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`]
  } else {
    when = [`DTSTART;VALUE=DATE:${gig.date.replace(/-/g, '')}`]
  }
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ngan-nok-bn//TH',
    'BEGIN:VEVENT',
    `UID:gig-${gig.id}@ngan-nok-bn`,
    `DTSTAMP:${stamp(new Date())}`,
    ...when,
    `SUMMARY:${escape(gig.title)}`,
    `LOCATION:${escape(gig.venue)}`,
    `DESCRIPTION:${escape(shareText(gig))}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
}

/** Drops the server-managed columns, leaving the editable fields. */
export const toInput = (gig: Gig): GigInput => gigInput.parse(gig)
