import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { isoBase64URL, isoCBOR } from "@simplewebauthn/server/helpers";

// A software passkey for tests: it builds and signs answers the way a phone does (ES256,
// "none" attestation), so the server's real checks run against it.

const enc = new TextEncoder();
type Bytes = Uint8Array<ArrayBuffer>;

async function sha256(data: Uint8Array): Promise<Bytes> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", data as Bytes));
}

function concat(...parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) {
    out.set(p, i);
    i += p.length;
  }
  return out;
}

function u32(n: number): Uint8Array {
  return new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
}

/** WebCrypto signs ECDSA as raw r||s; WebAuthn wants ASN.1 DER. */
function toDer(raw: Uint8Array): Bytes {
  const int = (b: Uint8Array) => {
    let i = 0;
    while (i < b.length - 1 && b[i] === 0) i++;
    let v: Bytes = new Uint8Array(b.slice(i));
    if (v[0]! & 0x80) v = concat(new Uint8Array([0]), v);
    return concat(new Uint8Array([0x02, v.length]), v);
  };
  const body = concat(int(raw.slice(0, 32)), int(raw.slice(32)));
  return concat(new Uint8Array([0x30, body.length]), body);
}

export interface Where {
  origin: string;
  rpID?: string;
}

export class SoftPasskey {
  counter = 0;
  userHandle = "";

  private constructor(
    private readonly keys: CryptoKeyPair,
    readonly rawId: Bytes,
  ) {}

  static async create(): Promise<SoftPasskey> {
    const keys = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
      "sign",
      "verify",
    ])) as CryptoKeyPair;
    return new SoftPasskey(keys, crypto.getRandomValues(new Uint8Array(16)));
  }

  get id(): string {
    return isoBase64URL.fromBuffer(this.rawId);
  }

  private clientData(type: string, challenge: string, origin: string): string {
    return isoBase64URL.fromUTF8String(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
  }

  async register(options: PublicKeyCredentialCreationOptionsJSON, where: Where): Promise<RegistrationResponseJSON> {
    const rpID = where.rpID ?? options.rp.id!;
    this.userHandle = options.user.id;
    const raw = new Uint8Array((await crypto.subtle.exportKey("raw", this.keys.publicKey)) as ArrayBuffer);
    const cose = isoCBOR.encode(
      new Map<number, number | Bytes>([
        [1, 2],
        [3, -7],
        [-1, 1],
        [-2, raw.slice(1, 33)],
        [-3, raw.slice(33, 65)],
      ]),
    );
    const authData = concat(
      await sha256(enc.encode(rpID)),
      new Uint8Array([0x01 | 0x04 | 0x40]), // user present, user verified, has credential data
      u32(this.counter),
      new Uint8Array(16), // AAGUID
      new Uint8Array([0, this.rawId.length]),
      this.rawId,
      cose,
    );
    const attestationObject = isoCBOR.encode(
      new Map<string, unknown>([
        ["fmt", "none"],
        ["attStmt", new Map()],
        ["authData", authData],
      ]) as never,
    );
    return {
      id: this.id,
      rawId: this.id,
      type: "public-key",
      clientExtensionResults: {},
      authenticatorAttachment: "platform",
      response: {
        clientDataJSON: this.clientData("webauthn.create", options.challenge, where.origin),
        attestationObject: isoBase64URL.fromBuffer(attestationObject),
        transports: ["internal"],
      },
    };
  }

  async login(options: PublicKeyCredentialRequestOptionsJSON, where: Where): Promise<AuthenticationResponseJSON> {
    const rpID = where.rpID ?? options.rpId!;
    this.counter += 1;
    const authData = concat(await sha256(enc.encode(rpID)), new Uint8Array([0x01 | 0x04]), u32(this.counter));
    const clientDataJSON = this.clientData("webauthn.get", options.challenge, where.origin);
    const signed = concat(authData, await sha256(isoBase64URL.toBuffer(clientDataJSON)));
    const raw = new Uint8Array(
      await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, this.keys.privateKey, signed),
    );
    return {
      id: this.id,
      rawId: this.id,
      type: "public-key",
      clientExtensionResults: {},
      response: {
        clientDataJSON,
        authenticatorData: isoBase64URL.fromBuffer(authData),
        signature: isoBase64URL.fromBuffer(toDer(raw)),
        userHandle: this.userHandle,
      },
    };
  }
}
