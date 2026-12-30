import {
  STATUSES,
  baht,
  balance,
  dayOfMonth,
  monthShort,
  timeLabel,
  weekday,
  type Gig,
} from './gigs'

/* A4 at 150 dpi. */
const W = 1240
const H = 1754
const M = 80

/** Installed web apps and in-app browsers ignore window.print(). */
export const needsPdf = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as { standalone?: boolean }).standalone === true ||
  /\b(Line|FBAN|FBAV|Instagram)\b/i.test(navigator.userAgent)

const INK = '#111114'
const MUTED = '#6b6b76'
const RED = '#d92d47'
const CYAN = '#63e6e2'
const PAGE_BG = '#fff'
const LABEL_W = 230
const STATUS_COLOR = {
  confirmed: '#0f7a55',
  pending: '#96600a',
  cancelled: '#c0283a',
} as const

const PAD = 30
const CARD_W = W - M * 2
const INNER = CARD_W - PAD * 2
const BOTTOM = H - 74

type Ctx = CanvasRenderingContext2D
/** One horizontal band of a card: its height and how to paint it at y. */
type Row = { h: number; draw: (ctx: Ctx, y: number) => void }

const font = (ctx: Ctx, size: number, weight = 400) => {
  ctx.font = `${weight} ${size}px Anuphan, sans-serif`
}

function text(
  ctx: Ctx,
  value: string,
  x: number,
  y: number,
  size: number,
  weight = 400,
  color = INK,
  align: CanvasTextAlign = 'left',
) {
  font(ctx, size, weight)
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillText(value, x, y)
  ctx.textAlign = 'left'
}

/* Thai has no spaces between words, so break with the word segmenter. */
function wrap(ctx: Ctx, value: string, width: number) {
  const words = new Intl.Segmenter('th', { granularity: 'word' })
  const lines: string[] = []
  for (const part of value.split('\n')) {
    let line = ''
    for (const { segment } of words.segment(part)) {
      // A single over-long word, such as a link, is cut by character.
      const pieces =
        ctx.measureText(segment).width > width ? [...segment] : [segment]
      for (const piece of pieces) {
        if (line && ctx.measureText(line + piece).width > width) {
          lines.push(line.trimEnd())
          line = ''
        }
        line += piece
      }
    }
    lines.push(line)
  }
  return lines
}

function box(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}

const rule = (ctx: Ctx, y: number) => {
  ctx.fillStyle = '#e6e6ea'
  ctx.fillRect(M + PAD, y, INNER, 2)
}

/** Lines of wrapped text, one row each so that long notes can cross pages. */
function lines(
  ctx: Ctx,
  value: string,
  size: number,
  weight = 400,
  color = INK,
  indent = 0,
): Row[] {
  font(ctx, size, weight)
  return wrap(ctx, value, INNER - indent).map((line) => ({
    h: size * 1.55,
    draw: (c, y) =>
      text(c, line, M + PAD + indent, y + size * 0.78, size, weight, color),
  }))
}

/** Equal columns with a small label above a large value. */
const columns = (items: [string, string, string?][]): Row => ({
  h: 96,
  draw: (ctx, y) => {
    rule(ctx, y + 8)
    const w = INNER / items.length
    items.forEach(([label, value, color], i) => {
      const x = M + PAD + w * i + w / 2
      text(ctx, label, x, y + 34, 21, 400, MUTED, 'center')
      let size = 32
      font(ctx, size, 700)
      while (size > 18 && ctx.measureText(value).width > w - 16)
        font(ctx, --size, 700)
      text(ctx, value, x, y + 70, size, 700, color ?? INK, 'center')
    })
  },
})

function gigRows(ctx: Ctx, gig: Gig): Row[] {
  const DATE_W = 190
  font(ctx, 38, 700)
  const title = wrap(ctx, gig.title, INNER - DATE_W)
  const rows: Row[] = [
    {
      h: Math.max(150, 62 + title.length * 54),
      draw: (c, y) => {
        const color = STATUS_COLOR[gig.status]
        const cx = M + PAD + 70
        const tile = gig.status === 'cancelled' ? '#8a8a93' : INK
        box(c, M + PAD, y, 140, 140, 24, tile)
        text(c, `วัน${weekday(gig.date)}`, cx, y + 28, 22, 600, CYAN, 'center')
        text(
          c,
          String(dayOfMonth(gig.date)),
          cx,
          y + 74,
          60,
          700,
          '#fff',
          'center',
        )
        text(c, monthShort(gig.date), cx, y + 118, 19, 400, '#fff', 'center')
        const x = M + PAD + DATE_W
        font(c, 22, 700)
        const label = STATUSES[gig.status]
        box(c, x, y + 4, c.measureText(label).width + 36, 40, 20, `${color}1f`)
        text(c, label, x + 18, y + 25, 22, 700, color)
        title.forEach((line, i) => {
          const at = y + 80 + i * 54
          text(c, line, x, at, 38, 700)
          // Strike out a cancelled show so it cannot be read as booked.
          if (gig.status === 'cancelled')
            box(c, x, at, c.measureText(line).width, 3, 1, color)
        })
      },
    },
    { h: 22, draw: (c, y) => rule(c, y + 8) },
    {
      h: 32,
      draw: (c, y) => text(c, 'สถานที่', M + PAD, y + 16, 21, 400, MUTED),
    },
    ...lines(ctx, gig.venue || 'ยังไม่ระบุ', 36, 700, RED),
    { h: 10, draw: () => {} },
    columns(
      (
        [
          ['ซาวด์เช็ค', gig.callTime],
          ['เริ่มแสดง', gig.startTime],
          ['เลิก', gig.endTime],
        ] as const
      ).map(([label, value]) => [label, value ? timeLabel(value) : '—']),
    ),
  ]
  if (gig.fee != null || gig.deposit != null) {
    const money = (v: number | null) => (v == null ? '—' : baht(v))
    rows.push(
      columns([
        ['ราคา', money(gig.fee)],
        ['มัดจำ', money(gig.deposit)],
        ['คงเหลือ', money(balance(gig)), RED],
      ]),
    )
  }
  const facts = [
    ['การแต่งกาย', gig.dressCode],
    [
      'ผู้ประสานงาน',
      [gig.contactName, gig.contactPhone].filter(Boolean).join('  '),
    ],
    ['หมายเหตุ / เพลง', gig.notes],
  ].filter(([, value]) => value)
  if (facts.length) rows.push({ h: 22, draw: (c, y) => rule(c, y + 8) })
  // Label on the left, value beside it, so each fact reads as one line.
  for (const [label, value] of facts) {
    const [first, ...rest] = lines(ctx, value, 27, 400, INK, LABEL_W)
    rows.push(
      {
        h: first.h,
        draw: (c, y) => {
          text(c, label, M + PAD, y + first.h / 2, 23, 400, MUTED)
          first.draw(c, y)
        },
      },
      ...rest,
      { h: 6, draw: () => {} },
    )
  }
  return rows
}

export function drawPages(title: string, gigs: Gig[]) {
  const pages: HTMLCanvasElement[] = []
  let ctx!: Ctx
  let y = 0

  const newPage = () => {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    ctx = canvas.getContext('2d')!
    ctx.fillStyle = PAGE_BG
    ctx.fillRect(0, 0, W, H)
    pages.push(canvas)
    y = 50
  }
  newPage()

  // Masthead: the band mark, the list's name and its totals.
  box(ctx, M, y, CARD_W, 160, 32, '#000')
  const logo = document.querySelector<HTMLImageElement>('.mark img')
  const hasLogo = !!logo?.complete && logo.naturalWidth > 0
  if (hasLogo) ctx.drawImage(logo, M + PAD, y + 32, 96, 96)
  const x = M + PAD + (hasLogo ? 130 : 0)
  text(ctx, 'งานนอก.BN', x, y + 50, 28, 600, CYAN)
  text(ctx, title, x, y + 104, 50, 700, '#fff')
  const active = gigs.filter((g) => g.status !== 'cancelled')
  const total = active.reduce((sum, g) => sum + (g.fee ?? 0), 0)
  const right = M + CARD_W - PAD
  text(ctx, `${active.length} งาน`, right, y + 56, 40, 700, '#fff', 'right')
  if (total)
    text(ctx, `รวม ${baht(total)}`, right, y + 108, 26, 400, CYAN, 'right')
  y += 180

  if (!gigs.length)
    text(ctx, 'ไม่มีคิวงาน', W / 2, y + 80, 32, 600, MUTED, 'center')

  for (const gig of gigs) {
    let rows = gigRows(ctx, gig)
    const height = (list: Row[]) => list.reduce((sum, r) => sum + r.h, PAD * 2)
    // Move a whole card to the next page when it fits there.
    if (y + height(rows) > BOTTOM && height(rows) <= BOTTOM - 60) newPage()
    while (rows.length) {
      let used = PAD * 2
      let count = 0
      while (count < rows.length && y + used + rows[count].h <= BOTTOM)
        used += rows[count++].h
      if (!count) {
        newPage()
        continue
      }
      ctx.strokeStyle = '#d4d4da'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(M, y, CARD_W, used, 28)
      ctx.stroke()
      let at = y + PAD
      for (const row of rows.slice(0, count)) {
        row.draw(ctx, at)
        at += row.h
      }
      y += used + 20
      rows = rows.slice(count)
      if (rows.length) newPage()
    }
  }

  pages.forEach((page, i) =>
    text(
      page.getContext('2d')!,
      `หน้า ${i + 1} / ${pages.length}`,
      W / 2,
      H - 45,
      20,
      400,
      MUTED,
      'center',
    ),
  )
  return pages
}

/** A small PDF writer: one full-page JPEG per page. */
export function buildPdf(jpegs: Uint8Array[]) {
  const parts: (string | Uint8Array)[] = ['%PDF-1.4\n']
  const offsets: number[] = []
  let length = parts[0].length
  const push = (part: string | Uint8Array) => {
    parts.push(part)
    length += part.length
  }
  const object = (id: number, dict: string, stream?: string | Uint8Array) => {
    offsets[id] = length
    push(`${id} 0 obj\n${dict}\n`)
    if (stream !== undefined) {
      push('stream\n')
      push(stream)
      push('\nendstream\n')
    }
    push('endobj\n')
  }

  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  const kids = jpegs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')
  object(2, `<< /Type /Pages /Kids [${kids}] /Count ${jpegs.length} >>`)
  jpegs.forEach((jpeg, i) => {
    const id = 3 + i * 3
    const draw = 'q 595 0 0 842 0 0 cm /P Do Q'
    object(
      id,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /P ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`,
    )
    object(id + 1, `<< /Length ${draw.length} >>`, draw)
    object(
      id + 2,
      `<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`,
      jpeg,
    )
  })

  const start = length
  const count = offsets.length
  push(`xref\n0 ${count}\n0000000000 65535 f \n`)
  for (let id = 1; id < count; id++)
    push(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`)
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`)
  return new Blob(parts as BlobPart[], { type: 'application/pdf' })
}

const jpegBytes = (canvas: HTMLCanvasElement) =>
  Uint8Array.from(
    atob(canvas.toDataURL('image/jpeg', 0.9).split(',')[1]),
    (c) => c.charCodeAt(0),
  )

/**
 * Opens the share sheet (which offers printing) with a PDF of the list, or
 * downloads it. Runs without awaiting first, so the tap still counts.
 */
export async function sharePdf(title: string, gigs: Gig[]) {
  const file = new File(
    [buildPdf(drawPages(title, gigs).map(jpegBytes))],
    'ngan-nok-bn.pdf',
    { type: 'application/pdf' },
  )
  if (navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] })
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
