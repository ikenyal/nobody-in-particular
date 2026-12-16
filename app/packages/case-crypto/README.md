# case-crypto

Encrypts a case in the browser so that each reader can open only the parts they hold a key for. Uses WebCrypto only, with no dependencies. Runs in browsers and Node 22.

> Not reviewed by an independent cryptographer. Get that review before you use it for real reports.

## Use

```js
import * as cc from '@nip/case-crypto'

const alice = await cc.createMemberKeypair()
const keys = await cc.createKeyset('case-1')                 // three keys: body, summary, reporter
const sealed = await cc.encryptField(keys, 'report_body', 'row-1', 'What happened (fictional)')

// Give Alice everything. Other scopes: 'redacted' (no name) and 'summary'.
const grant = await cc.grantToPublicKey(keys, alice.publicKey, 'full')

// Alice, in her own browser
const opened = await cc.openGrant(grant, { privateKey: alice.privateKey }, { caseId: 'case-1', gen: 1 })
await cc.decryptField(opened, 'report_body', 'row-1', sealed) // → 'What happened (fictional)'
```

Store `sealed` and `grant` on the server. It can open neither.

## Traps

- **Pass the same row ID when you encrypt and decrypt.** The case, field, row and key generation are all authenticated. If the server swaps two rows, decryption fails.
- **`openGrant` needs the case ID and generation you expect**, not the ones the server sent.
- **Removing a member does not take back what they read.** `rotateKeyset` protects only what is written after it.
- **Grants are not signed.** A malicious server can hand out keys it made itself. Have staff compare `fingerprint` values.

Tests: `npm test`. Design notes (Japanese): [`docs/crypto.md`](../../../docs/crypto.md).
