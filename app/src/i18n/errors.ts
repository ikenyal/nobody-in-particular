import type { MessageKey } from './messages'

/** 画面に出すための失敗。文言はキーで持ち、表示のときに今の言語で引く。 */
export class UserError extends Error {
  readonly key: MessageKey
  constructor(key: MessageKey) {
    super(key)
    this.key = key
  }
}
