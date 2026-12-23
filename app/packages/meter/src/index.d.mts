export type ClueKind = 'dept' | 'site' | 'shift' | 'tenure' | 'datetime' | 'alone' | 'name';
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
  alsoLLM?: boolean;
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
  /** 人数の幅の下の端（例 [5, 20, 60]）。cells の k はこのどれか、または全体の人数 */
  bands?: number[];
  cells: { dept: string | null; site: string | null; shift: string | null; tenure: string | null; k: number | null }[];
}
/** いちばん小さい人数。null は5人未満 */
export function kFromTable(table: MeterTable, queries: RosterQuery[]): number | null;
export interface LlmClue {
  kind: ClueKind;
  about?: 'reporter' | 'other';
  quote: string;
  roster_value?: string;
}
export interface Rewrite {
  quote: string;
  replacement: string;
  /** AI の答え：この言い方でもまだ分かる値 */
  still_reveals?: { kind: ClueKind; value: string }[];
}
export const ROSTER_VALUES: string[];
export function mergeLLM(text: string, ruleClues: Clue[], llmClues: LlmClue[] | null | undefined): { clues: Clue[]; rejected: (LlmClue & { why: string })[] };
export function applyRewrite(text: string, rewrite: Rewrite): string | null;
export function cluesAfterRewrite(text: string, rewrite: Rewrite, beforeClues: Clue[], afterClues: Clue[]): Clue[];
export type Level = 'red' | 'yellow' | 'green';
export interface Assist {
  clues: LlmClue[];
  rewrites: Rewrite[];
}
export interface CheckedRewrite {
  rewrite: Rewrite;
  text: string;
  k: number | null;
  level: Level;
  /** AI が「まだ分かる」と答え、言い換えの後も残して数えた手がかり */
  kept: Clue[];
}
export function clueId(c: Clue): string;
export function plausibleName(quote: string): boolean;
export function cluesOf(text: string, assist: Assist | null, notMe?: ReadonlySet<string>): Clue[];
export function measure(table: MeterTable, clues: Clue[]): { k: number | null; level: Level };
export function checkedRewrites(text: string, assist: Assist, table: MeterTable, now: { k: number | null; level: Level }): CheckedRewrite[];
export function applyAll(text: string, assist: Assist, table: MeterTable, chosen: CheckedRewrite[]): { text: string; k: number | null; level: Level; kept: Clue[] };
export function carryClues(text: string, kept: Clue[]): Clue[];
export function rewriteProblem(text: string, rewrite: Rewrite, next: string): 'language' | 'determiner' | 'particle' | 'repeat' | null;
