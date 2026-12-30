import { describe, expect, it } from 'vitest'
import { emptyGig, upcomingFirst, yearTotals } from './gigs'

const gig = (date: string, fee: number | null, deposit: number | null) => ({
  ...emptyGig(date),
  title: 'งาน',
  fee,
  deposit,
})

describe('queue order and yearly totals', () => {
  const list = [
    gig('2026-12-01', 5000, 1000),
    gig('2026-12-31', 8000, 2000),
    gig('2027-01-05', 9000, null),
    { ...gig('2026-12-30', 7000, 500), status: 'cancelled' as const },
  ]

  it('puts finished shows last', () => {
    expect(upcomingFirst(list, '2026-12-29')[0].date).toBe('2026-12-31')
    expect(upcomingFirst(list, '2026-12-29').at(-1)?.date).toBe('2026-12-01')
  })

  it('totals one year without cancelled shows', () => {
    expect(yearTotals(list, '2026', '2026-12-29')).toEqual({
      count: 2,
      fee: 13000,
      deposit: 3000,
      due: 6000,
    })
  })
})
