// Request/response types shared with the frontend.

export interface HealthResponse {
  ok: true;
  db: boolean;
}

// Passkey sign-in, docs/specs/002-passkey-sign-in.md.

export interface SignedInResponse {
  signedIn: true;
}

export interface AuthErrorResponse {
  error: string;
}
