import { createFileRoute } from '@tanstack/react-router'
import { asc } from 'drizzle-orm'
import { db } from '../../../db'
import { gigs } from '../../../db/schema'
import { canEdit, denied } from '@/lib/edit-code.server'
import { gigInput } from '@/lib/gigs'

export const Route = createFileRoute('/api/gigs')({
  server: {
    handlers: {
      GET: async () => {
        const rows = await db
          .select()
          .from(gigs)
          .orderBy(asc(gigs.date), asc(gigs.startTime))
        return Response.json(rows, {
          headers: { 'Cache-Control': 'no-store' },
        })
      },
      POST: async ({ request }) => {
        if (!canEdit(request)) return denied()
        const parsed = gigInput.safeParse(
          await request.json().catch(() => null),
        )
        if (!parsed.success) {
          return Response.json(
            { error: parsed.error.issues[0].message },
            { status: 400 },
          )
        }
        const [row] = await db.insert(gigs).values(parsed.data).returning()
        return Response.json(row, { status: 201 })
      },
    },
  },
})
