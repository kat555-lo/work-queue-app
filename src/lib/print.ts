import { STATUSES, baht, balance, longDate, timeLabel, type Gig } from './gigs'

/* A4 at 150 dpi. */
const W = 1240
const H = 1754
const M = 80

/** Installed web apps and in-app browsers ignore window.print(). */
export const needsPdf = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as { standalone?: boolean }).standalone === true ||
  /\b(Line|FBAN|FBAV|Instagram)\b/i.test(navigator.userAgent)

const details = (g: Gig) => {
  const rest = balance(g)
  return [
    `สถานที่: ${g.venue || 'ยังไม่ระบุ'}`,
    [
      g.callTime && `ซาวด์เช็ค ${timeLabel(g.callTime)}`,
      g.startTime && `เริ่มแสดง ${timeLabel(g.startTime)}`,
      g.endTime && `เลิก ${timeLabel(g.endTime)}`,
    ]
      .filter(Boolean)
      .join('  ·  '),
    [
      g.fee != null && `ราคา ${baht(g.fee)}`,
      g.deposit != null && `มัดจำ ${baht(g.deposit)}`,
      rest != null && `คงเหลือ ${baht(rest)}`,
    ]
      .filter(Boolean)
      .join('  ·  '),
    g.dressCode && `การแต่งกาย: ${g.dressCode}`,
    (g.contactName || g.contactPhone) &&
      `ผู้ประสานงาน: ${[g.contactName, g.contactPhone].filter(Boolean).join(' ')}`,
    g.notes && `หมายเหตุ: ${g.notes}`,
  ].filter(Boolean) as string[]
}

/* Thai has no spaces between words, so break with the word segmenter. */
function wrap(ctx: CanvasRenderingContext2D, text: string) {
  const words = new Intl.Segmenter('th', { granularity: 'word' })
  const lines: string[] = []
  for (const part of text.split('\n')) {
    let line = ''
    for (const { segment } of words.segment(part)) {
      if (line && ctx.measureText(line + segment).width > W - M * 2) {
        lines.push(line)
        line = ''
      }
      line += segment
    }
    lines.push(line)
  }
  return lines
}

export function drawPages(title: string, gigs: Gig[]) {
  const pages: HTMLCanvasElement[] = []
  let ctx!: CanvasRenderingContext2D
  let y = 0

  const newPage = () => {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, W, H)
    pages.push(canvas)
    y = M
  }
  const write = (text: string, size: number, weight = 400) => {
    const font = `${weight} ${size}px Anuphan, sans-serif`
    ctx.font = font
    for (const line of wrap(ctx, text)) {
      if (y + size * 1.6 > H - M) newPage()
      ctx.font = font
      ctx.fillStyle = '#111114'
      ctx.textBaseline = 'top'
      ctx.fillText(line, M, y)
      y += size * 1.6
    }
  }

  newPage()
  write(`งานนอก.BN · ${title}`, 40, 700)
  y += 16
  if (!gigs.length) write('ไม่มีคิวงาน', 26)
  for (const gig of gigs) {
    // Keep a heading together with the first lines of its gig.
    if (y > H - M - 260) newPage()
    ctx.fillStyle = '#ccc'
    ctx.fillRect(M, y, W - M * 2, 2)
    y += 22
    write(`${longDate(gig.date)}  ·  ${STATUSES[gig.status]}`, 26, 600)
    write(gig.title, 34, 700)
    for (const line of details(gig)) write(line, 26)
    y += 20
  }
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
