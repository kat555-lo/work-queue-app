import { STATUSES, type Gig } from '@/lib/gigs'

export function StatusBadge({ gig, today }: { gig: Gig; today: string }) {
  const done = gig.status === 'confirmed' && gig.date < today
  return (
    <span className="badge" data-status={done ? 'done' : gig.status}>
      {done ? 'เสร็จสิ้น' : STATUSES[gig.status]}
    </span>
  )
}
