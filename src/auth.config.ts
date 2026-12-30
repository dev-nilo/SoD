import type { NextAuthConfig } from "next-auth";
import { NextResponse } from "next/server";

import type { UserRole } from "@/lib/user-rules";

declare module "next-auth" {
  interface User {
    role?: UserRole;
    passwordStamp?: string;
  }
  interface Session {
    user: { id: string; name: string; role: UserRole; passwordStamp: string };
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    role?: UserRole;
    passwordStamp?: string;
  }
}

/**
 * The edge-safe half of the Auth.js setup: no DB, no bcrypt, so the
 * middleware can import it. src/auth.ts adds the Credentials provider on top.
 */
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      if (pathname === "/login" || pathname.startsWith("/api/auth")) return true;
      if (auth?.user) return true;
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Sessão expirada. Entre novamente." }, { status: 401 });
      }
      return false; // redireciona para /login
    },
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.sub = user.id;
        token.role = user.role;
        token.passwordStamp = user.passwordStamp;
      }
      // Keeps the session that changed its own password (see keepSessionAfterPasswordChange).
      // Browsers can trigger updates too, so only the stamp is taken, never re-read from the
      // DB here: an outdated session doesn't know the new stamp and can't renew itself.
      if (trigger === "update" && typeof session?.user?.passwordStamp === "string") {
        token.passwordStamp = session.user.passwordStamp;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub ?? "";
      session.user.role = token.role ?? "user";
      session.user.passwordStamp = token.passwordStamp ?? "";
      return session;
    },
  },
} satisfies NextAuthConfig;
