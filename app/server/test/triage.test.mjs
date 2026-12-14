// node --test server/test/*.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanTriage } from '../triage.mjs'

test('知らない値・重なり・多すぎる役割は捨てる', () => {
  const out = cleanTriage({
    kind: 'murder',
    kind_reason: 'x'.repeat(500),
    involve: [{ role: 'hr', reason: 'a' }, { role: 'hr', reason: 'b' }, { role: 'ceo', reason: 'c' }, { role: 'legal', reason: 'd' }, { role: 'finance', reason: 'e' }, { role: 'compliance', reason: 'f' }],
    flags: ['personal_data_leak', 'personal_data_leak', 'call_police'],
  })
  assert.equal(out.kind, 'other')
  assert.equal(out.kind_reason.length, 200)
  assert.deepEqual(out.involve.map((x) => x.role), ['hr', 'legal', 'finance'])
  assert.deepEqual(out.flags, ['personal_data_leak'])
})

test('形が壊れていても落ちず、空の下書きになる', () => {
  assert.deepEqual(cleanTriage(null), { kind: 'other', kind_reason: '', involve: [], flags: [] })
  assert.deepEqual(cleanTriage({ involve: 'hr', flags: 3 }), { kind: 'other', kind_reason: '', involve: [], flags: [] })
})
