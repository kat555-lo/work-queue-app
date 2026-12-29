import { useState } from 'react'
import { AlertTriangle, Save } from 'lucide-react'
import {
  gigInput,
  normalizeTime,
  STATUSES,
  type Gig,
  type GigInput,
  type Status,
} from '@/lib/gigs'
import { Sheet } from './Sheet'

type TextKey = Exclude<keyof GigInput, 'fee' | 'deposit' | 'status' | 'notes'>

export function GigForm({
  initial,
  id,
  gigs,
  onClose,
  onSave,
}: {
  initial: GigInput
  id?: number
  gigs: Gig[]
  onClose: () => void
  onSave: (value: GigInput) => Promise<void>
}) {
  const [value, setValue] = useState(initial)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = <K extends keyof GigInput>(key: K, next: GigInput[K]) =>
    setValue((v) => ({ ...v, [key]: next }))

  const clashes = gigs.filter(
    (g) => g.date === value.date && g.id !== id && g.status !== 'cancelled',
  )

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const parsed = gigInput.safeParse(value)
    if (!parsed.success) return setError(parsed.error.issues[0].message)
    setBusy(true)
    setError('')
    try {
      await onSave(parsed.data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'บันทึกไม่สำเร็จ')
      setBusy(false)
    }
  }

  const field = (
    key: TextKey,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <label className="field">
      <span>{label}</span>
      <input
        value={value[key]}
        onChange={(e) => set(key, e.target.value)}
        {...props}
      />
    </label>
  )

  const timeField = (
    key: 'callTime' | 'startTime' | 'endTime',
    label: string,
    example: string,
  ) =>
    field(key, label, {
      type: 'text',
      placeholder: example,
      maxLength: 40,
      autoComplete: 'off',
      onBlur: (e) => set(key, normalizeTime(e.target.value)),
    })

  const moneyField = (key: 'fee' | 'deposit', label: string) => (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        min={0}
        inputMode="numeric"
        value={value[key] ?? ''}
        onChange={(e) =>
          set(
            key,
            e.target.value === '' ? null : Math.round(Number(e.target.value)),
          )
        }
      />
    </label>
  )

  return (
    <Sheet title={id ? 'แก้ไขคิวงาน' : 'เพิ่มคิวงานใหม่'} onClose={onClose}>
      <form onSubmit={submit} className="sheet-body" noValidate>
        {field('title', 'ชื่องาน *', {
          placeholder: 'เช่น งานแต่งคุณเมย์',
          autoFocus: true,
        })}
        {field('date', 'วันที่ *', { type: 'date' })}
        {clashes.length > 0 && (
          <p className="warning" role="status">
            <AlertTriangle size={15} /> วันนี้มีคิวอยู่แล้ว:{' '}
            {clashes.map((g) => g.title).join(', ')}
          </p>
        )}
        <div className="field-row three">
          {timeField('callTime', 'ซาวด์เช็ค', '17:00')}
          {timeField('startTime', 'เริ่มแสดง', '19:00')}
          {timeField('endTime', 'เลิก', '22:00')}
        </div>
        <p className="hint">พิมพ์เวลาได้เลย เช่น 1830, 18.30 หรือ “หลังพิธี”</p>

        <fieldset className="field">
          <span>สถานะ</span>
          <div className="choices">
            {(Object.keys(STATUSES) as Status[]).map((s) => (
              <label key={s} data-status={s}>
                <input
                  type="radio"
                  name="status"
                  checked={value.status === s}
                  onChange={() => set('status', s)}
                />
                {STATUSES[s]}
              </label>
            ))}
          </div>
        </fieldset>

        {field('venue', 'สถานที่', { placeholder: 'ร้าน / โรงแรม / จังหวัด' })}
        {field('mapUrl', 'ลิงก์แผนที่', {
          type: 'url',
          placeholder: 'https://maps.app.goo.gl/…',
        })}
        {field('dressCode', 'การแต่งกาย', { placeholder: 'เช่น เสื้อเชิ้ตดำ' })}
        <div className="field-row">
          {field('contactName', 'ผู้ประสานงาน')}
          {field('contactPhone', 'เบอร์โทร', { type: 'tel' })}
        </div>
        <div className="field-row">
          {moneyField('fee', 'ราคา (บาท)')}
          {moneyField('deposit', 'มัดจำ (บาท)')}
        </div>
        <label className="field">
          <span>หมายเหตุ / รายการเพลง</span>
          <textarea
            rows={4}
            value={value.notes}
            onChange={(e) => set('notes', e.target.value)}
          />
        </label>

        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="btn btn-primary" disabled={busy}>
          <Save size={16} /> {busy ? 'กำลังบันทึก…' : 'บันทึก'}
        </button>
      </form>
    </Sheet>
  )
}
