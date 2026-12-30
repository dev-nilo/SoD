import bcrypt from "bcryptjs";
import { describe, expect, it } from "vitest";

import { passwordStamp } from "@/lib/server/password-stamp";

describe("passwordStamp", () => {
  it("is stable for one hash and doesn't contain it", () => {
    const hash = bcrypt.hashSync("12345678", 4);
    expect(passwordStamp(hash)).toBe(passwordStamp(hash));
    expect(passwordStamp(hash)).not.toContain(hash);
  });

  it("changes even when the password is reset to the same text", () => {
    expect(passwordStamp(bcrypt.hashSync("12345678", 4))).not.toBe(passwordStamp(bcrypt.hashSync("12345678", 4)));
  });
});
