import { NextResponse, type NextRequest } from "next/server";

/** Nadaje anonimowy identyfikator (losowy, bez danych osobowych) do zliczania zdarzeń produktowych. */
export function middleware(req: NextRequest) {
  const res = NextResponse.next();
  if (!req.cookies.get("op_aid")) {
    res.cookies.set("op_aid", crypto.randomUUID(), { httpOnly: true, sameSite: "lax", secure: req.nextUrl.protocol === "https:", maxAge: 60 * 60 * 24 * 180, path: "/" });
  }
  return res;
}

export const config = { matcher: ["/((?!_next/|api/auth|favicon|icon|fonts/).*)"] };
