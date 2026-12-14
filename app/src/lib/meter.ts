// 特定しやすさのメーター。抜き出しも人数を数えるのも、このブラウザの中。
// サーバーからは「5人未満を伏せた人数の表」をページを開いたときに1回だけ取る。打っている途中は何も送らない。
import { extractByRules, kFromTable, level, toRosterQueries, type Clue, type MeterTable } from '@nip/meter'
import { backend, backendError } from './backend'

export type { Clue, MeterTable }
export type Level = 'red' | 'yellow' | 'green'

export const clueId = (c: Clue) => `${c.kind}:${c.start}:${c.end}`

export function cluesOf(text: string, notMe: ReadonlySet<string>): Clue[] {
  return extractByRules(text).map((c) => (notMe.has(clueId(c)) ? { ...c, counted: false } : c))
}

let tablePromise: Promise<MeterTable> | null = null
export function loadMeterTable(): Promise<MeterTable> {
  tablePromise ??= (async () => {
    const { data, error } = await backend.rpc('meter_table')
    if (error) throw backendError(error)
    const t = data as MeterTable
    return { total: Number(t.total), cells: t.cells.map((c) => ({ ...c, k: c.k === null ? null : Number(c.k) })) }
  })().catch((e) => {
    tablePromise = null
    throw e
  })
  return tablePromise
}

export { kFromTable, level, toRosterQueries }
