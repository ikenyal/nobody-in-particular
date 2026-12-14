export type ClueKind = 'dept' | 'site' | 'shift' | 'tenure' | 'datetime' | 'alone';
export interface Clue {
  kind: ClueKind;
  value: string;
  quote: string;
  start: number;
  end: number;
  source: 'rule' | 'llm';
  lang?: 'ja' | 'en';
  /** 他人を指す形が続いた（「物流の同僚」）。数えるのはやめない。外すかは本人が決める */
  maybeOther: boolean;
  counted: boolean;
}
export interface RosterQuery {
  p_dept?: string;
  p_site?: string;
  p_shift?: string;
  p_tenure?: string;
}
export const ROSTER: Record<'dept' | 'site' | 'shift', Record<string, { ja: string[]; en: string[] }>>;
export const TENURE: { short: string; long: string };
export const KINDS: ClueKind[];
export function extractByRules(text: string): Clue[];
export function toRosterQueries(clues: Clue[]): RosterQuery[];
export function level(k: number | null, clues: Clue[]): 'red' | 'yellow' | 'green';
export interface MeterTable {
  total: number;
  cells: { dept: string | null; site: string | null; shift: string | null; tenure: string | null; k: number | null }[];
}
/** いちばん小さい人数。null は5人未満 */
export function kFromTable(table: MeterTable, queries: RosterQuery[]): number | null;
