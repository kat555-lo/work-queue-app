import { createFileRoute } from '@tanstack/react-router'
import { eq } from 'drizzle-orm'
import { db } from '../../../db'
import { gigs } from '../../../db/schema'
import { canEdit, denied } from '@/lib/edit-code.server'
import { gigInput } from '@/lib/gigs'

const missing = () =>
  Response.json({ error: 'ไม่พบคิวงานนี้' }, { status: 404 })

export const Route = createFileRoute('/api/gigs/$id')({
  server: {
    handlers: {
      PUT: async ({ request, params }) => {
        if (!canEdit(request)) return denied()
        const id = Number(params.id)
        if (!Number.isSafeInteger(id) || id < 1) return missing()
        const parsed = gigInput.safeParse(
          await request.json().catch(() => null),
        )
        if (!parsed.success) {
          return Response.json(
            { error: parsed.error.issues[0].message },
            { status: 400 },
          )
        }
        const [row] = await db
          .update(gigs)
          .set({ ...parsed.data, updatedAt: new Date() })
          .where(eq(gigs.id, id))
          .returning()
        return row ? Response.json(row) : missing()
      },
      DELETE: async ({ request, params }) => {
        if (!canEdit(request)) return denied()
        const id = Number(params.id)
        if (!Number.isSafeInteger(id) || id < 1) return missing()
        const [row] = await db
          .delete(gigs)
          .where(eq(gigs.id, id))
          .returning({ id: gigs.id })
        return row ? Response.json({ ok: true }) : missing()
      },
    },
  },
})
