// index.mjs の型。実装を変えたらここも合わせる。

export type KeyName = 'body' | 'summary' | 'reporter';
export type Scope = 'full' | 'redacted' | 'summary';
export type Field = 'report_body' | 'message' | 'attachment' | 'triage' | 'summary' | 'reporter_name';

export interface Keyset {
  caseId: string;
  gen: number;
  scope?: Scope;
  keys: Partial<Record<KeyName, CryptoKey>>;
}

export interface PrivateKeyRecord {
  v: 'v1';
  kdf: 'pbkdf2-sha256' | 'prf-hkdf-sha256';
  iterations?: number;
  salt: string;
  iv: string;
  wrapped: string;
}

export interface PublicKeyGrant {
  v: 'v1';
  kind: 'member' | 'recovery' | 'reporter';
  caseId: string;
  gen: number;
  scope: Scope;
  wrapped: Partial<Record<KeyName, string>>;
}
export interface SecretGrant {
  v: 'v1';
  kind: 'secret';
  caseId: string;
  gen: number;
  scope: 'full';
  kdf: 'pbkdf2-sha256';
  iterations: number;
  salt: string;
  wrapped: Record<KeyName, string>;
}
export type Grant = PublicKeyGrant | SecretGrant;

export type KeyProtection = { passphrase: string } | { prf: Uint8Array };
export type GrantOpener = { privateKey: CryptoKey } | { receiptNo: string; passphrase: string };

export const VERSION: 'v1';
export const KEY_NAMES: readonly KeyName[];
export const SCOPES: Readonly<Record<Scope, readonly KeyName[]>>;
export const FIELD_KEY: Readonly<Record<Field, KeyName>>;
export const PBKDF2_ITERATIONS: number;

export function b64u(bytes: ArrayBuffer | Uint8Array): string;
export function unb64u(str: string): Uint8Array;

export function createKeyset(caseId: string, gen?: number): Promise<Keyset>;
export function rotateKeyset(prev: Keyset): Promise<Keyset>;
export function encryptField(keyset: Keyset, field: Field, recordId: string, plaintext: string | Uint8Array): Promise<string>;
export function envelopeGen(envelope: string): number;
export function decryptField(keysets: Keyset | Map<number, Keyset>, field: Field, recordId: string, envelope: string): Promise<string>;
export function decryptField(keysets: Keyset | Map<number, Keyset>, field: Field, recordId: string, envelope: string, opts: { asBytes: true }): Promise<Uint8Array>;

export function createMemberKeypair(): Promise<CryptoKeyPair>;
export function exportPublicKey(publicKey: CryptoKey): Promise<string>;
export function importPublicKey(spkiB64u: string): Promise<CryptoKey>;
export function fingerprint(publicKeyOrSpki: CryptoKey | string): Promise<string>;
export function protectPrivateKey(privateKey: CryptoKey, how: KeyProtection): Promise<PrivateKeyRecord>;
export function unlockPrivateKey(record: PrivateKeyRecord, how: KeyProtection): Promise<CryptoKey>;

export function grantToPublicKey(keyset: Keyset, publicKey: CryptoKey | string, scope: Scope, kind?: 'member' | 'recovery' | 'reporter'): Promise<PublicKeyGrant>;
export function grantToSecret(keyset: Keyset, receiptNo: string, passphrase: string): Promise<SecretGrant>;
export function openGrant(grant: Grant, opener: GrantOpener, expect: { caseId: string; gen: number }): Promise<Keyset>;
export function keyring(...keysets: Keyset[]): Map<number, Keyset>;

export function exportRecoveryPrivateKey(privateKey: CryptoKey): Promise<string>;
export function importRecoveryPrivateKey(pkcs8B64u: string): Promise<CryptoKey>;

export function newReceiptNo(): string;
export function newPassphrase(): string;
export function normalizeReceiptNo(input: string): string;
export function receiptHash(receiptNo: string): Promise<string>;

/** 報告者の証明（16進64文字）。サーバーはこの SHA-256 だけを持つ。 */
export function reporterProof(receiptNo: string, passphrase: string): Promise<string>;

/** 報告者の鍵の組。publicKey と record をサーバーに置く（record は受付番号＋合言葉で包んだ秘密鍵）。 */
export function createReporterKey(receiptNo: string, passphrase: string): Promise<{ publicKey: string; record: PrivateKeyRecord }>;
export function unlockReporterKey(record: PrivateKeyRecord, receiptNo: string, passphrase: string): Promise<CryptoKey>;
