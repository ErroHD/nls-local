import { filesOf } from '../../shared/stills.js'

export const RETENTION_DAYS = 7

/**
 * Deletes finished videos older than RETENTION_DAYS: files first, then the job rows.
 * If the files can't be removed, the rows stay so the next run tries again.
 * @param {{ expired(days:number):Promise<{id:string,storage_path:string}[]>, removeObjects(paths:string[]):Promise<void>, deleteJobs(ids:string[]):Promise<void> }} db
 * @returns {Promise<number>} how many videos were removed
 */
export async function cleanupExpired(db, log) {
  const rows = await db.expired(RETENTION_DAYS)
  if (!rows.length) return 0
  try {
    // the still next to each file (slideshow .png, video .jpg) goes with it
    await db.removeObjects(rows.flatMap((r) => filesOf(r.storage_path)))
  } catch (err) {
    log(`Aufräumen: Dateien nicht gelöscht (${err.message}), nächster Versuch morgen`)
    return 0
  }
  await db.deleteJobs(rows.map((r) => r.id))
  log(`Aufräumen: ${rows.length} Video(s) älter als ${RETENTION_DAYS} Tage gelöscht`)
  return rows.length
}
