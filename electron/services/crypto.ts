import crypto from 'crypto'
import { safeStorage } from 'electron'

const ALGO = 'aes-256-gcm'
const IV_LEN = 16
const TAG_LEN = 16
const KEY_LEN = 32

let masterKey: Buffer | null = null

export function initEncryption(getSetting: (key: string) => string | null, setSetting: (key: string, value: string) => void): void {
  if (!safeStorage.isEncryptionAvailable()) {
    console.warn('safeStorage not available — encryption disabled')
    return
  }

  const stored = getSetting('enc_master_key')
  if (stored) {
    try {
      masterKey = safeStorage.decryptString(Buffer.from(stored, 'base64'))
        ? Buffer.from(safeStorage.decryptString(Buffer.from(stored, 'base64')), 'hex')
        : null
    } catch {
      masterKey = null
    }
  }

  if (!masterKey) {
    const raw = crypto.randomBytes(KEY_LEN)
    masterKey = raw
    const encrypted = safeStorage.encryptString(raw.toString('hex'))
    setSetting('enc_master_key', encrypted.toString('base64'))
  }
}

export function isEncryptionReady(): boolean {
  return masterKey !== null
}

export function encrypt(plaintext: string): string {
  if (!masterKey) return plaintext
  const iv = crypto.randomBytes(IV_LEN)
  const cipher = crypto.createCipheriv(ALGO, masterKey, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `enc:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`
}

export function decrypt(ciphertext: string): string {
  if (!masterKey) return ciphertext
  if (!ciphertext.startsWith('enc:')) return ciphertext
  try {
    const parts = ciphertext.slice(4).split(':')
    if (parts.length !== 3) return ciphertext
    const iv = Buffer.from(parts[0], 'base64')
    const tag = Buffer.from(parts[1], 'base64')
    const data = Buffer.from(parts[2], 'base64')
    const decipher = crypto.createDecipheriv(ALGO, masterKey, iv)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')
  } catch {
    return ciphertext
  }
}

export function encryptBuffer(buf: Buffer): Buffer {
  if (!masterKey) return buf
  const iv = crypto.randomBytes(IV_LEN)
  const cipher = crypto.createCipheriv(ALGO, masterKey, iv)
  const encrypted = Buffer.concat([cipher.update(buf), cipher.final()])
  const tag = cipher.getAuthTag()
  return Buffer.concat([iv, tag, encrypted])
}

export function decryptBuffer(buf: Buffer): Buffer {
  if (!masterKey) return buf
  try {
    const iv = buf.subarray(0, IV_LEN)
    const tag = buf.subarray(IV_LEN, IV_LEN + TAG_LEN)
    const data = buf.subarray(IV_LEN + TAG_LEN)
    const decipher = crypto.createDecipheriv(ALGO, masterKey, iv)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(data), decipher.final()])
  } catch {
    return buf
  }
}
