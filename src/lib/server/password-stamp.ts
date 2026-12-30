import { createHash } from "node:crypto";

/**
 * Identifies the password a session was opened with, without revealing it.
 * Any password change yields a new bcrypt hash and so a new stamp, which is
 * what ends the sessions opened before it (see getCurrentUser).
 */
export function passwordStamp(passwordHash: string): string {
  return createHash("sha256").update(passwordHash).digest("base64url");
}
