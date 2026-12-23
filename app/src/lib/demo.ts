// 60秒で試す入口（/try）の練習用。練習の通報はこのブラウザの中だけで動き、サーバーには送らない
// （メーターの AI の確認だけは、本人が押したときに文を送る。/report と同じ）。
// 暗号化は本物（@nip/case-crypto）。担当者の鍵の組は、この画面を開くたびにブラウザの中で作る架空のもの。
import * as cc from '@nip/case-crypto'
import type { Kind } from './cases'
import type { CaseDeadlines } from './deadlines'
import type { ExecOverview } from './exec'
import type { Assist } from './meter'

export const SAMPLE = {
  en: 'Last Tuesday, on the night shift at Warehouse A, I saw my supervisor mark a safety check as done when nobody had done it. I am afraid of payback, so please keep my name out of this. (fictional)',
  ja: '先週の火曜、倉庫Aの夜勤で、上司が、やっていない安全点検を「済」と記録するのを見ました。仕返しが怖いので、私の名前は出さないでください。（架空）',
} as const

/**
 * 見本の文に対して AI（Amazon Nova 2 Lite）が実際に返した答え（2026-12-23、1回目の応答をそのまま保存。選んでいない）。
 * 入口の数字を誰が見ても同じにするために使う。10回ずつ聞いた結果は results/README.md、数え直しは eval/sample.mjs
 */
export const SAMPLE_ASSIST: Record<'en' | 'ja', Assist> = {
  "en": {
    "clues": [
      {
        "kind": "datetime",
        "about": "reporter",
        "quote": "Last Tuesday",
        "roster_value": "none"
      },
      {
        "kind": "shift",
        "about": "reporter",
        "quote": "on the night shift",
        "roster_value": "Night"
      },
      {
        "kind": "site",
        "about": "reporter",
        "quote": "at Warehouse A",
        "roster_value": "Warehouse A"
      },
      {
        "kind": "name",
        "about": "reporter",
        "quote": "I am afraid of payback, so please keep my name out of this.",
        "roster_value": "none"
      }
    ],
    "rewrites": [
      {
        "quote": "Last Tuesday, on the night shift at Warehouse A, I saw my supervisor mark a safety check as done when nobody had done it.",
        "replacement": "Recently, during a shift, I saw my supervisor mark a safety check as done when nobody had done it."
      },
      {
        "quote": "I am afraid of payback, so please keep my name out of this.",
        "replacement": ""
      }
    ]
  },
  "ja": {
    "clues": [
      {
        "kind": "datetime",
        "about": "reporter",
        "quote": "先週の火曜",
        "roster_value": "none"
      },
      {
        "kind": "site",
        "about": "reporter",
        "quote": "倉庫A",
        "roster_value": "Warehouse A"
      },
      {
        "kind": "shift",
        "about": "reporter",
        "quote": "夜勤",
        "roster_value": "Night"
      },
      {
        "kind": "name",
        "about": "reporter",
        "quote": "私の名前は出さないでください。"
      }
    ],
    "rewrites": [
      {
        "quote": "先週の火曜、倉庫Aの夜勤で、上司が、やっていない安全点検を「済」と記録するのを見ました。",
        "replacement": "あるシフトで、上司が、やっていない安全点検を「済」と記録するのを見ました。"
      },
      {
        "quote": "私の名前は出さないでください。",
        "replacement": ""
      }
    ]
  }
}

export interface PracticeCase {
  id: string
  kind: Kind
  receivedAt: string
  /** データベースの行に入る形（暗号文） */
  bodyCt: string
  /** 担当者あての鍵の配布（担当者の公開鍵で包んだもの） */
  grant: cc.PublicKeyGrant
  /** 架空の担当者の秘密鍵（このブラウザのメモリにだけある） */
  staffKey: CryptoKey
}

/** 練習の通報を、本番と同じ形で暗号化する（送らない） */
export async function sealPractice(kind: Kind, body: string): Promise<PracticeCase> {
  const staff = await cc.createMemberKeypair()
  const id = crypto.randomUUID()
  const ks = await cc.createKeyset(id)
  return {
    id,
    kind,
    receivedAt: new Date().toISOString(),
    bodyCt: await cc.encryptField(ks, 'report_body', id, body),
    grant: await cc.grantToPublicKey(ks, staff.publicKey, 'full'),
    staffKey: staff.privateKey,
  }
}

/** 架空の担当者が、自分の秘密鍵で配布を開いて本文を戻す */
export async function openPractice(p: PracticeCase): Promise<string> {
  const ks = await cc.openGrant(p.grant, { privateKey: p.staffKey }, { caseId: p.id, gen: 1 })
  return cc.decryptField(ks, 'report_body', p.id, p.bodyCt)
}

/** 受け付けた日（日本時間）＋20日。サーバーの計算（migrations/20261214210000）と同じ数え方 */
export function practiceDeadlines(receivedAt: string): CaseDeadlines {
  const jst = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' })
  const day = (s: string, n: number) => jst(new Date(Date.parse(`${s}T12:00:00+09:00`) + n * 86_400_000))
  const received = jst(new Date(receivedAt))
  return { piLeak: null, items: [{ milestone: 'notice', dueOn: day(received, 20), warnOn: day(received, 15), doneAt: null, daysLeft: 20, state: 'ok' }] }
}

/** 役員の画面の架空の数字（120人の架空の会社の1年分の想定） */
export const PRACTICE_EXEC: ExecOverview = {
  today: '2026-12-14',
  counted_until: '2026-11-30',
  by_kind: { harassment: 7, safety: 4, fraud: 2, other: 3 },
  by_month: ['2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']
    .map((month, i) => ({ month, received: [1, 0, 2, 1, 3, 0, 1, 2, 1, 2, 1, 2][i] })),
  now: { open: 5, closed: 13 },
  deadlines: { overdue: 1, warn: 1, ok: 2 },
  notice: { due: 16, on_time: 14, late: 2 },
}
