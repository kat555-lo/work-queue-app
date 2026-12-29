import {
  date,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'

export const gigs = pgTable(
  'gigs',
  {
    id: serial().primaryKey(),
    title: text().notNull(),
    date: date({ mode: 'string' }).notNull(),
    callTime: text('call_time').notNull().default(''),
    startTime: text('start_time').notNull().default(''),
    endTime: text('end_time').notNull().default(''),
    venue: text().notNull().default(''),
    mapUrl: text('map_url').notNull().default(''),
    status: text().notNull().default('confirmed'),
    contactName: text('contact_name').notNull().default(''),
    contactPhone: text('contact_phone').notNull().default(''),
    dressCode: text('dress_code').notNull().default(''),
    notes: text().notNull().default(''),
    fee: integer(),
    deposit: integer(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('gigs_date_idx').on(t.date)],
)
