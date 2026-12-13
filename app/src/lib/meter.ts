// 特定しやすさのメーター。抜き出しは @nip/meter の規則（このブラウザの中）。
// サーバーに送るのは組織図の値の組だけで、文は送らない。
import { extractByRules, level, toRosterQueries, type Clue, type RosterQuery } from '@nip/meter'
import { backend, backendError } from './backend'

export type { Clue }
export type Level = 'red' | 'yellow' | 'green'
export interface Measure {
  clues: Clue[]
  /** 当てはまる人数。null は5人未満 */
  k: number | null
  total: number
  level: Level
}

export const clueId = (c: Clue) => `${c.kind}:${c.start}:${c.end}`

export function cluesOf(text: string, notMe: ReadonlySet<string>): Clue[] {
  return extractByRules(text).map((c) => (notMe.has(clueId(c)) ? { ...c, counted: false } : c))
}

export async function countRoster(queries: RosterQuery[]): Promise<{ k: number | null; total: number }> {
  const { data, error } = await backend.rpc('meter_k', { p_queries: queries })
  if (error) throw backendError(error)
  const o = data as { k: number | null; total: number }
  return { k: o.k === null ? null : Number(o.k), total: Number(o.total) }
}

export { level, toRosterQueries }
