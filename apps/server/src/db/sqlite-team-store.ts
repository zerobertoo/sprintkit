import { DatabaseSync } from 'node:sqlite'
import type { SongRotation, TeamRecord, TeamStore } from '@sprintkit/room-rules'

// Append only: PRAGMA user_version counts the entries already applied.
const MIGRATIONS = [
  `CREATE TABLE teams (
     id TEXT PRIMARY KEY,
     invite_hash TEXT NOT NULL UNIQUE,
     admin_hash TEXT NOT NULL UNIQUE,
     rotation TEXT NOT NULL,
     created_at INTEGER NOT NULL
   )`,
]

interface TeamRow {
  id: string
  rotation: string
  created_at: number
}

export class SqliteTeamStore implements TeamStore {
  private readonly database: DatabaseSync

  constructor(path: string) {
    this.database = new DatabaseSync(path)
    this.database.exec('PRAGMA journal_mode = WAL')
    this.migrate()
  }

  create(record: TeamRecord, inviteHash: string, adminHash: string): void {
    this.database
      .prepare(
        'INSERT INTO teams (id, invite_hash, admin_hash, rotation, created_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run(record.id, inviteHash, adminHash, JSON.stringify(record.rotation), record.createdAt)
  }

  findByInviteHash(inviteHash: string): TeamRecord | undefined {
    return this.findBy('invite_hash', inviteHash)
  }

  findByAdminHash(adminHash: string): TeamRecord | undefined {
    return this.findBy('admin_hash', adminHash)
  }

  saveRotation(teamId: string, rotation: SongRotation): void {
    this.database
      .prepare('UPDATE teams SET rotation = ? WHERE id = ?')
      .run(JSON.stringify(rotation), teamId)
  }

  replaceInviteHash(teamId: string, inviteHash: string): void {
    this.database.prepare('UPDATE teams SET invite_hash = ? WHERE id = ?').run(inviteHash, teamId)
  }

  close(): void {
    this.database.close()
  }

  private findBy(column: 'invite_hash' | 'admin_hash', hash: string): TeamRecord | undefined {
    const row = this.database
      .prepare(`SELECT id, rotation, created_at FROM teams WHERE ${column} = ?`)
      .get(hash) as TeamRow | undefined
    if (!row) return undefined
    return {
      id: row.id,
      rotation: JSON.parse(row.rotation) as SongRotation,
      createdAt: row.created_at,
    }
  }

  private migrate(): void {
    const row = this.database.prepare('PRAGMA user_version').get() as { user_version: number }
    for (let version = row.user_version; version < MIGRATIONS.length; version++) {
      this.database.exec(MIGRATIONS[version] as string)
      this.database.exec(`PRAGMA user_version = ${version + 1}`)
    }
  }
}
