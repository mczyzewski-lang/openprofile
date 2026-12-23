import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { randomBytes } from "node:crypto";
import { adsWorkspaceFlag, isDemoMode, publicBaseUrl } from "@/config";
import { q1 } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { rateLimit } from "./rate-limit";

// Hosting bez ręcznej konfiguracji: adres bierzemy z adresu publicznego, a brakujący sekret sesji losujemy przy starcie
// (sesje wygasają wtedy po restarcie — ustaw NEXTAUTH_SECRET, aby były trwałe).
process.env.NEXTAUTH_URL ||= publicBaseUrl();
type G = typeof globalThis & { __ponSecret?: string };
const sessionSecret = (): string => process.env.NEXTAUTH_SECRET || ((globalThis as G).__ponSecret ??= randomBytes(32).toString("base64"));

export type SessionUser = { id: string; email: string; name: string; role: "owner" | "admin" };

export const authOptions: NextAuthOptions = {
  secret: sessionSecret(),
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 14 },
  pages: { signIn: "/logowanie" },
  providers: [
    CredentialsProvider({
      name: "E-mail i hasło",
      credentials: { email: { label: "E-mail", type: "email" }, password: { label: "Hasło", type: "password" } },
      async authorize(credentials) {
        const email = String(credentials?.email ?? "").trim().toLowerCase();
        const password = String(credentials?.password ?? "");
        if (!email || !password || !rateLimit(`login:${email}`, 8, 10 * 60_000)) return null;
        const u = await q1<{ id: string; email: string; name: string; role: "owner" | "admin"; password_hash: string; is_demo: boolean }>(
          `SELECT id, email, name, role, password_hash, is_demo FROM users WHERE email = $1`, [email]);
        if (!u) return null;
        // Konta demonstracyjne działają wyłącznie w lokalnym trybie demo.
        if (u.is_demo && !isDemoMode()) return null;
        if (!(await verifyPassword(password, u.password_hash))) return null;
        return { id: u.id, email: u.email, name: u.name, role: u.role } as never;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.uid = (user as unknown as SessionUser).id;
        token.role = (user as unknown as SessionUser).role;
      }
      return token;
    },
    async session({ session, token }) {
      (session as unknown as { user: SessionUser }).user = {
        id: String(token.uid ?? ""), email: session.user?.email ?? "", name: session.user?.name ?? "", role: (token.role as "owner" | "admin") ?? "owner",
      };
      return session;
    },
  },
};

/** Zalogowany użytkownik zweryfikowany w bazie (rola z bazy, nie z tokenu). */
export async function currentUser(): Promise<SessionUser | null> {
  const s = (await getServerSession(authOptions)) as { user?: SessionUser } | null;
  if (!s?.user?.id) return null;
  const u = await q1<SessionUser & { is_demo: boolean }>(`SELECT id, email, name, role, is_demo FROM users WHERE id = $1`, [s.user.id]);
  if (!u || (u.is_demo && !isDemoMode())) return null;
  return { id: u.id, email: u.email, name: u.name, role: u.role };
}

/**
 * Dostęp do warsztatu reklam: lokalne demo ALBO (flaga ENABLE_ADS_WORKSPACE i zalogowany administrator).
 * Sprawdzane na serwerze dla strony, API i eksportu.
 */
export async function canAccessAds(): Promise<boolean> {
  if (isDemoMode()) return true;
  if (!adsWorkspaceFlag()) return false;
  const u = await currentUser();
  return u?.role === "admin";
}
