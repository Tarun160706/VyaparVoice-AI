import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
export const businessDay = (date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
export function openLedger(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec(
    "PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS entries(id TEXT PRIMARY KEY, type TEXT NOT NULL CHECK(type IN ('SALE','EXPENSE')),description TEXT NOT NULL CHECK(length(trim(description))>0),quantity REAL CHECK(quantity>0),unit TEXT,amountPaise INTEGER NOT NULL CHECK(amountPaise BETWEEN 1 AND 100000000000),createdAt TEXT NOT NULL,day TEXT NOT NULL,transcript TEXT NOT NULL,language TEXT NOT NULL CHECK(language IN ('ta-IN','en-IN'))) STRICT; CREATE INDEX IF NOT EXISTS entries_day_time ON entries(day,createdAt DESC);"
  )
  const one = db.prepare('SELECT * FROM entries WHERE id=?')
  return {
    close: () => db.close(),
    ping: () => db.prepare('SELECT 1').get(),
    get: (id) => one.get(id),
    save(d) {
      db.prepare('INSERT INTO entries VALUES(?,?,?,?,?,?,?,?,?,?)').run(
        d.id,
        d.type,
        d.description,
        d.quantity,
        d.unit,
        d.amountPaise,
        d.createdAt,
        businessDay(new Date(d.createdAt)),
        d.transcript,
        d.language
      )
      return one.get(d.id)
    },
    recentSales(day) {
      return db
        .prepare(
          "SELECT * FROM entries WHERE day=? AND type='SALE' ORDER BY createdAt DESC,rowid DESC LIMIT 5"
        )
        .all(day)
    },
    history(day) {
      return db
        .prepare(
          'SELECT * FROM entries WHERE day=? ORDER BY createdAt DESC,rowid DESC LIMIT 100'
        )
        .all(day)
    },
    summary(day) {
      const row = db
        .prepare(
          "SELECT count(*) AS count,coalesce(sum(CASE WHEN type='SALE' THEN amountPaise ELSE 0 END),0) AS sales,coalesce(sum(CASE WHEN type='EXPENSE' THEN amountPaise ELSE 0 END),0) AS expenses FROM entries WHERE day=?"
        )
        .get(day)
      return { ...row, net: row.sales - row.expenses, day }
    },
  }
}
