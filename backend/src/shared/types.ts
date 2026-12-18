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

// Character creation, docs/specs/003-character-creation.md.

export interface Character {
  userName: string;
  iconId: string;
}

export interface CharacterResponse {
  character: Character | null;
}

export interface NameSuggestionResponse {
  userName: string;
}

/** 409 when the name was saved by someone else first. `suggestion` is a fresh unused name. */
export interface NameTakenResponse {
  error: "Name taken";
  suggestion: string | null;
}

// Farm setup, docs/specs/004-farm-setup.md.

export interface FarmProfile {
  name: string;
  iconId: string;
}

export interface FarmResponse {
  farm: FarmProfile | null;
}

export interface FarmNameResponse {
  name: string;
}

// Inventory, docs/specs/008-inventory.md.

export interface InventoryResponse {
  items: import("./items").InventoryItem[];
}
