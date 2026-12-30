import type { Gig } from './gigs'

const KEY = 'bn-gigs'

/** Keeps the last loaded list, for opening the queue without a connection. */
export function saveCopy(gigs: Gig[]) {
  try {
    const at = new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date())
    localStorage.setItem(KEY, JSON.stringify({ at, gigs }))
  } catch {
    // Storage can be full or blocked; the live list still works.
  }
}

export function readSaved(): { at: string; gigs: Gig[] } | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}

/** Installs the service worker and hands it the files this page already uses. */
export function registerOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  void navigator.serviceWorker
    .register('/sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(({ active }) =>
      active?.postMessage([
        '/',
        ...performance.getEntriesByType('resource').map((e) => e.name),
      ]),
    )
    .catch(() => {})
}
