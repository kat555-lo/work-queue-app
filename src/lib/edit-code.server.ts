import { createHash, timingSafeEqual } from 'node:crypto'

// SHA-256 of the default edit code. Set the EDIT_PASSWORD environment variable to change it.
const DEFAULT_HASH =
  'b493d48364afe44d11c0165cf470a4164d1e2609911ef998be868d46ade3de4e'

const sha256 = (value: string) => createHash('sha256').update(value).digest()

export function isValidCode(code: string) {
  const expected = process.env.EDIT_PASSWORD
    ? sha256(process.env.EDIT_PASSWORD)
    : Buffer.from(DEFAULT_HASH, 'hex')
  return timingSafeEqual(sha256(code), expected)
}

export function canEdit(request: Request) {
  const header = request.headers.get('x-edit-code')
  if (!header) return false
  try {
    return isValidCode(decodeURIComponent(header))
  } catch {
    return false
  }
}

export const denied = () =>
  Response.json({ error: 'รหัสแก้ไขไม่ถูกต้อง' }, { status: 401 })
