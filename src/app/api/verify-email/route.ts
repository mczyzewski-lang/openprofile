import { NextResponse } from "next/server";
import { absoluteUrl } from "@/config";
import { verifyEmailToken } from "@/domain/profiles/owner";

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  const ok = await verifyEmailToken(token);
  return NextResponse.redirect(absoluteUrl(`/dolacz?email=${ok ? "potwierdzony" : "blad"}`), { status: 303 });
}
