import { useCallback, useEffect, useRef, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileClock,
  Plus,
  Link2,
  ListOrdered,
  Lock,
  LockOpen,
  MapPin,
  Printer,
  Search,
} from 'lucide-react'
import { toast } from 'sonner'
import { Calendar } from '@/components/queue/Calendar'
import { GigCard } from '@/components/queue/GigCard'
import { Countdown } from '@/components/queue/Countdown'
import { YearSummary } from '@/components/queue/YearSummary'
import { GigForm } from '@/components/queue/GigForm'
import { UnlockForm } from '@/components/queue/UnlockForm'
import {
  baht,
  daysBetween,
  upcomingFirst,
  emptyGig,
  longDate,
  monthTitle,
  shiftMonth,
  timeRange,
  timeLabel,
  todayInBangkok,
  toInput,
  type Gig,
  type GigInput,
} from '@/lib/gigs'
import { burst, tapEffect } from '@/lib/burst'
import { readSaved, saveCopy, registerOffline } from '@/lib/offline'
import { needsPdf, sharePdf } from '@/lib/print'

export const Route = createFileRoute('/')({ component: Home })

const TABS = [
  { id: 'queue', label: 'คิวงาน', icon: ListOrdered },
  { id: 'calendar', label: 'ปฏิทิน', icon: CalendarDays },
  { id: 'history', label: 'ประวัติ', icon: FileClock },
] as const

type Modal =
  { type: 'unlock' } | { type: 'form'; id?: number; initial: GigInput } | null

const CODE_KEY = 'bn-edit-code'

function Home() {
  const [gigs, setGigs] = useState<Gig[] | null>(null)
  const [failed, setFailed] = useState(false)
  // Set while the list comes from the copy kept on this device.
  const [savedAt, setSavedAt] = useState('')
  const [code, setCode] = useState('')
  const [today, setToday] = useState('')
  const [month, setMonth] = useState('')
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('queue')
  const [day, setDay] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState<Modal>(null)
  const [focus, setFocus] = useState<number | null>(null)
  const [dir, setDir] = useState(0)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const editor = code !== ''

  function changeMonth(by: number) {
    setDir(by)
    setMonth(shiftMonth(month, by))
    setDay(null)
  }

  // Swiping the list sideways moves between months.
  function swipeEnd(e: React.TouchEvent) {
    const from = touch.current
    touch.current = null
    if (!from || tab === 'history') return
    const dx = e.changedTouches[0].clientX - from.x
    const dy = e.changedTouches[0].clientY - from.y
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2)
      changeMonth(dx < 0 ? 1 : -1)
  }

  const load = useCallback(async (editCode: string) => {
    try {
      const res = await fetch('/api/gigs', {
        headers: editCode
          ? { 'x-edit-code': encodeURIComponent(editCode) }
          : {},
      })
      if (!res.ok) throw new Error()
      const rows: Gig[] = await res.json()
      setGigs(rows)
      setFailed(false)
      setSavedAt('')
      saveCopy(rows)
    } catch {
      const saved = readSaved()
      if (!saved) return setFailed(true)
      setGigs(saved.gigs)
      setFailed(false)
      setSavedAt(saved.at)
    }
  }, [])

  // Browser-only values are read after hydration, outside the effect body.
  useEffect(() => {
    queueMicrotask(() => {
      const now = todayInBangkok()
      setToday(now)
      setMonth(now.slice(0, 7))
      setCode(sessionStorage.getItem(CODE_KEY) ?? '')
    })
  }, [])

  useEffect(() => registerOffline(), [])

  // Fetch fresh data as soon as the connection returns.
  useEffect(() => {
    const retry = () => void load(code)
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [code, load])

  // A small ripple wherever a button or link is pressed.
  useEffect(() => {
    document.addEventListener('pointerdown', tapEffect)
    return () => document.removeEventListener('pointerdown', tapEffect)
  }, [])

  // Bring the card picked from the next-gig panel into view.
  useEffect(() => {
    if (focus === null) return
    document
      .getElementById(`gig-${focus}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    queueMicrotask(() => setFocus(null))
  }, [focus])

  // Reload on return to the tab, so friends see changes made meanwhile.
  useEffect(() => {
    if (!today) return
    const refresh = () => {
      if (document.visibilityState !== 'visible') return
      setToday(todayInBangkok())
      void load(code)
    }
    queueMicrotask(() => void load(code))
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [code, today, load])

  function lock() {
    sessionStorage.removeItem(CODE_KEY)
    setCode('')
    setModal(null)
    toast('ออกจากโหมดแก้ไขแล้ว')
  }

  function unlock(next: string) {
    sessionStorage.setItem(CODE_KEY, next)
    setCode(next)
    setModal(null)
    toast.success('เปิดโหมดแก้ไขแล้ว')
    burst()
  }

  async function send(url: string, method: string, body?: GigInput) {
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-edit-code': encodeURIComponent(code),
      },
      body: body && JSON.stringify(body),
    }).catch(() => {
      throw new Error('เชื่อมต่อไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต')
    })
    if (res.status === 401) {
      lock()
      throw new Error('รหัสแก้ไขไม่ถูกต้อง กรุณาเข้าใหม่')
    }
    if (!res.ok) {
      const data = await res.json().catch(() => null)
      throw new Error(data?.error ?? 'ดำเนินการไม่สำเร็จ กรุณาลองใหม่')
    }
    await load(code)
  }

  function print() {
    if (!needsPdf()) return window.print()
    const title =
      tab === 'history'
        ? 'ประวัติงาน'
        : tab === 'calendar' && day
          ? longDate(day)
          : monthTitle(month)
    void sharePdf(title, listed).catch(() =>
      toast.error('สร้างไฟล์พิมพ์ไม่สำเร็จ'),
    )
  }

  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.origin)
      toast.success('คัดลอกลิงก์แล้ว ส่งให้เพื่อนในวงได้เลย')
    } catch {
      toast.error('คัดลอกไม่สำเร็จ')
    }
  }

  const all = gigs ?? []
  const upcoming = all.filter(
    (g) => g.date >= today && g.status !== 'cancelled',
  )
  const next = upcoming[0]
  const inMonth = all.filter((g) => g.date.startsWith(month))
  const active = inMonth.filter((g) => g.status !== 'cancelled')
  const total = active.reduce((sum, g) => sum + (g.fee ?? 0), 0)
  const history = all
    .filter((g) => g.date < today)
    .filter((g) =>
      `${g.title} ${g.venue} ${g.notes}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .reverse()

  const listed =
    tab === 'history'
      ? history
      : tab === 'calendar' && day
        ? inMonth.filter((g) => g.date === day)
        : upcomingFirst(inMonth, today)
  const newGig = (date?: string) =>
    setModal({
      type: 'form',
      initial: emptyGig(
        date ?? (month === today.slice(0, 7) ? today : `${month}-01`),
      ),
    })

  async function remove(id: number) {
    try {
      await send(`/api/gigs/${id}`, 'DELETE')
      toast.success('ลบคิวงานแล้ว')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'ลบไม่สำเร็จ')
    }
  }

  return (
    <>
      <div className="stage">
        <header className="topbar">
          <button
            className="mark"
            onClick={burst}
            aria-label="เล่นเอฟเฟกต์โลโก้"
          >
            <img src="/icons/mark.png" alt="" width={44} height={44} />
          </button>
          <div className="brand">
            <h1>งานนอก.BN</h1>
            <p>ตารางคิวงานของวง</p>
          </div>
          <div className="topbar-actions no-print">
            <button
              className="icon-btn"
              onClick={share}
              aria-label="คัดลอกลิงก์เว็บ"
            >
              <Link2 size={18} />
            </button>
            <button
              className="icon-btn"
              onClick={print}
              disabled={gigs === null || !month}
              aria-label="พิมพ์ตารางงาน"
            >
              <Printer size={18} />
            </button>
            <button
              className="btn lock-btn"
              onClick={editor ? lock : () => setModal({ type: 'unlock' })}
            >
              {editor ? <LockOpen size={16} /> : <Lock size={16} />}
              {editor ? 'เสร็จ' : 'แก้ไข'}
            </button>
          </div>
        </header>

        <section className="hero no-print" aria-label="งานถัดไป">
          {gigs === null ? (
            <div className="skeleton" />
          ) : next ? (
            <>
              <button
                className="hero-body"
                onClick={() => {
                  setTab('queue')
                  setMonth(next.date.slice(0, 7))
                  setDay(null)
                  setFocus(next.id)
                }}
              >
                <span className="eyebrow">
                  งานถัดไป ·{' '}
                  {daysBetween(today, next.date) === 0
                    ? 'วันนี้'
                    : `อีก ${daysBetween(today, next.date)} วัน`}
                </span>
                <span className="hero-date">{longDate(next.date)}</span>
                <span className="hero-venue">
                  <MapPin size={22} aria-hidden="true" />
                  {next.venue || 'ยังไม่ระบุสถานที่'}
                </span>
                <span className="hero-title">{next.title}</span>
                <span className="hero-meta">
                  {[
                    next.callTime && `ซาวด์เช็ค ${timeLabel(next.callTime)}`,
                    next.startTime && `แสดง ${timeRange(next)}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <span className="hero-more">แตะเพื่อดูรายละเอียด</span>
              </button>
              <Countdown gig={next} />
            </>
          ) : (
            <p className="hero-body">ยังไม่มีงานที่กำลังจะมาถึง</p>
          )}
          <dl className="tally">
            <div>
              <dt>งานที่กำลังจะมา</dt>
              <dd>{upcoming.length}</dd>
            </div>
            <div>
              <dt>รอยืนยัน</dt>
              <dd>{upcoming.filter((g) => g.status === 'pending').length}</dd>
            </div>
          </dl>
        </section>
      </div>

      <div className="page" data-editor={editor || undefined}>
        <main>
          <nav className="tabs no-print" aria-label="มุมมอง">
            <span
              className="tab-line"
              aria-hidden="true"
              style={{
                translate: `${TABS.findIndex((t) => t.id === tab) * 100}%`,
              }}
            />
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                aria-current={tab === id ? 'page' : undefined}
                onClick={() => {
                  setDir(0)
                  setTab(id)
                }}
              >
                <Icon size={15} /> {label}
              </button>
            ))}
          </nav>

          {tab === 'history' ? (
            <div className="toolbar">
              <h2>ประวัติงานย้อนหลัง</h2>
              <label className="search no-print">
                <Search size={15} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ค้นหาชื่องาน สถานที่ เพลง"
                  aria-label="ค้นหาประวัติ"
                />
              </label>
            </div>
          ) : (
            <div className="toolbar month-bar">
              <button
                className="icon-btn no-print"
                aria-label="เดือนก่อน"
                onClick={() => changeMonth(-1)}
              >
                <ChevronLeft size={18} />
              </button>
              <div>
                <h2>{month ? monthTitle(month) : '…'}</h2>
                <p>
                  {active.length} งาน
                  {total > 0 && ` · รวมราคา ${baht(total)}`}
                  {month && month !== today.slice(0, 7) && (
                    <button
                      className="link no-print"
                      onClick={() => {
                        setMonth(today.slice(0, 7))
                        setDay(null)
                      }}
                    >
                      กลับไปเดือนนี้
                    </button>
                  )}
                </p>
              </div>
              <button
                className="icon-btn no-print"
                aria-label="เดือนถัดไป"
                onClick={() => changeMonth(1)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}

          {savedAt && (
            <p className="warning no-print" role="status">
              ออฟไลน์อยู่ · ข้อมูลเมื่อ {savedAt}
              <button className="link" onClick={() => load(code)}>
                ลองใหม่
              </button>
            </p>
          )}

          {tab === 'history' && !query && today && (
            <YearSummary gigs={all} today={today} />
          )}

          {tab === 'calendar' && month && (
            <Calendar
              month={month}
              today={today}
              gigs={inMonth}
              selected={day}
              onSelect={(d) => setDay(d === day ? null : d)}
            />
          )}

          <div
            className="list"
            key={`${tab}-${month}-${day}`}
            data-dir={dir || undefined}
            onTouchStart={(e) => {
              touch.current = {
                x: e.touches[0].clientX,
                y: e.touches[0].clientY,
              }
            }}
            onTouchEnd={swipeEnd}
          >
            {failed && (
              <div className="empty" role="alert">
                <p>โหลดข้อมูลไม่สำเร็จ</p>
                <button className="btn" onClick={() => load(code)}>
                  ลองอีกครั้ง
                </button>
              </div>
            )}
            {!failed &&
              gigs === null &&
              [0, 1, 2].map((i) => <div key={i} className="skeleton" />)}
            {gigs !== null && !failed && listed.length === 0 && (
              <div className="empty">
                <p>
                  {tab === 'history'
                    ? query
                      ? 'ไม่พบงานที่ค้นหา'
                      : 'ยังไม่มีประวัติงาน'
                    : day
                      ? `${longDate(day)} ยังว่าง`
                      : 'เดือนนี้ยังไม่มีคิวงาน'}
                </p>
                {editor && tab !== 'history' && (
                  <button
                    className="btn btn-primary no-print"
                    onClick={() => newGig(day ?? undefined)}
                  >
                    <Plus size={16} /> เพิ่มคิวงาน
                  </button>
                )}
              </div>
            )}
            {!failed &&
              listed.map((gig) => (
                <GigCard
                  key={gig.id}
                  gig={gig}
                  today={today}
                  editor={editor}
                  onEdit={() =>
                    setModal({
                      type: 'form',
                      id: gig.id,
                      initial: toInput(gig),
                    })
                  }
                  onDuplicate={() =>
                    setModal({
                      type: 'form',
                      initial: { ...toInput(gig), status: 'pending' },
                    })
                  }
                  onDelete={() => remove(gig.id)}
                />
              ))}
          </div>
        </main>

        <footer>
          {editor
            ? 'อยู่ในโหมดแก้ไข'
            : 'ดูคิวได้ทุกคนที่มีลิงก์ · การแก้ไขต้องใช้รหัส'}
        </footer>

        {editor && (
          <button
            className="fab no-print"
            onClick={() =>
              newGig(tab === 'calendar' ? (day ?? undefined) : undefined)
            }
          >
            <Plus size={18} /> เพิ่มคิว
          </button>
        )}

        {modal?.type === 'unlock' && (
          <UnlockForm onClose={() => setModal(null)} onUnlock={unlock} />
        )}
        {modal?.type === 'form' && (
          <GigForm
            initial={modal.initial}
            id={modal.id}
            gigs={all}
            onClose={() => setModal(null)}
            onSave={async (value) => {
              await send(
                modal.id ? `/api/gigs/${modal.id}` : '/api/gigs',
                modal.id ? 'PUT' : 'POST',
                value,
              )
              setMonth(value.date.slice(0, 7))
              setDay(null)
              if (value.date < today) setTab('history')
              else if (tab === 'history') setTab('queue')
              setModal(null)
              toast.success('บันทึกคิวงานแล้ว')
              burst()
            }}
          />
        )}
      </div>
    </>
  )
}
