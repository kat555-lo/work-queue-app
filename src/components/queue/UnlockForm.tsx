import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { Sheet } from './Sheet'

export function UnlockForm({
  onClose,
  onUnlock,
}: {
  onClose: () => void
  onUnlock: (code: string) => void
}) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/unlock', {
        method: 'POST',
        headers: { 'x-edit-code': encodeURIComponent(code.trim()) },
      })
      if (res.ok) return onUnlock(code.trim())
      setError(
        res.status === 401
          ? 'รหัสไม่ถูกต้อง กรุณาลองใหม่'
          : 'ระบบขัดข้อง กรุณาลองใหม่',
      )
    } catch {
      setError('เชื่อมต่อไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต')
    }
    setAttempt((n) => n + 1)
    setBusy(false)
  }

  return (
    <Sheet title="ใส่รหัสเพื่อแก้ไข" onClose={onClose}>
      <form onSubmit={submit} className="sheet-body">
        <label
          className="field"
          key={attempt}
          data-shake={error ? true : undefined}
        >
          <span>รหัสแก้ไข</span>
          <input
            type="password"
            autoFocus
            autoComplete="current-password"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="btn btn-primary" disabled={busy || !code.trim()}>
          <KeyRound size={16} /> {busy ? 'กำลังตรวจสอบ…' : 'ยืนยันรหัส'}
        </button>
      </form>
    </Sheet>
  )
}
