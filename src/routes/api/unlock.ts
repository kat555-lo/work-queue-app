import { createFileRoute } from '@tanstack/react-router'
import { canEdit, denied } from '@/lib/edit-code.server'

export const Route = createFileRoute('/api/unlock')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (canEdit(request)) return Response.json({ ok: true })
        // Slow down repeated guessing.
        await new Promise((resolve) => setTimeout(resolve, 800))
        return denied()
      },
    },
  },
})
