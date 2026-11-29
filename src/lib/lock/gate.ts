/**
 * The app's one PIN.
 *
 * The PIN itself is not written anywhere in this code or repository. What is here is a one-way fingerprint
 * of it (PBKDF2-SHA256, 600,000 rounds, with a random salt): enough to check an entered PIN, not to read the
 * PIN back. A 6-digit PIN has only a million possibilities, though, so someone determined could still work it
 * out from this fingerprint with a fast computer. The fingerprint keeps casual visitors out; it is not a vault.
 *
 * To change the PIN, replace GATE with the output of:
 *   node -e "const c=require('crypto'),s=c.randomBytes(16);console.log(JSON.stringify({salt:s.toString('base64'),iterations:600000,hash:c.pbkdf2Sync(process.argv[1],s,600000,32,'sha256').toString('base64')}))" NEWPIN
 */
import { fromBase64, toBase64 } from './crypto'

export interface Gate {
  /** base64 */
  salt: string
  iterations: number
  /** base64 of the 32-byte PBKDF2-SHA256 result */
  hash: string
}

const GATE: Gate = {"salt":"URP+IDA4FApZxaKbWR0G1A==","iterations":600000,"hash":"q3Qp35WffymXPPyRYmtUoTpWF5BUSTItFXD0MrTwq78="}

const validGate = (g: unknown): g is Gate => {
  const x = g as Gate
  return !!x && typeof x.salt === 'string' && typeof x.hash === 'string' && Number.isInteger(x.iterations) && x.iterations >= 1
}

/** Tests build the app with their own PIN (VITE_PIN_GATE); a normal build uses GATE. */
function fromBuild(): Gate | null {
  const raw: unknown = import.meta.env?.VITE_PIN_GATE
  if (typeof raw !== 'string' || !raw) return null
  try {
    const g: unknown = JSON.parse(raw)
    return validGate(g) ? g : null
  } catch {
    return null
  }
}

let gate: Gate = fromBuild() ?? GATE

export const builtInGate = (): Gate => GATE

async function fingerprint(pin: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array<ArrayBuffer>> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, material, 256))
}

/** True when `pin` is the app's PIN. Compares every byte, so the time taken says nothing about how close a guess was. */
export async function gateMatches(pin: string): Promise<boolean> {
  const want = fromBase64(gate.hash)
  const got = await fingerprint(pin, fromBase64(gate.salt), gate.iterations)
  if (got.length !== want.length) return false
  let diff = 0
  for (let i = 0; i < got.length; i++) diff |= got[i] ^ want[i]
  return diff === 0
}

/** Makes a fingerprint for a PIN (used by tests). */
export async function makeGate(pin: string, iterations: number): Promise<Gate> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return { salt: toBase64(salt), iterations, hash: toBase64(await fingerprint(pin, salt, iterations)) }
}

/** Test helper: check against another PIN. */
export function setGateForTests(g: Gate): void {
  gate = g
}
