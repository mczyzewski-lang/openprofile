import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { assertOwner } from "@/domain/profiles/owner";
import { reindexAndWait } from "@/domain/search/indexing";
import { pool } from "@/lib/db";
import { jsonError, jsonOk, limited, sameOrigin } from "@/server/http";
import { ownerErrorResponse, requireUser } from "@/server/owner";

export const UPLOAD_DIR = join(process.cwd(), "data", "uploads");
const MAX = 2 * 1024 * 1024;

/** Rozpoznanie typu po sygnaturze pliku — nie ufamy nazwie ani nagłówkowi Content-Type. */
function sniff(b: Buffer): "jpg" | "png" | "webp" | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.length > 12 && b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return "webp";
  return null;
}

export async function POST(req: Request) {
  if (!(await sameOrigin())) return jsonError(403, "forbidden", "Nieprawidłowe źródło żądania.");
  const lim = await limited("photo", 10, 10 * 60_000);
  if (lim) return lim;
  const user = await requireUser();
  if (user instanceof Response) return user;
  try {
    const form = await req.formData();
    const expertId = String(form.get("expertId") ?? "");
    const e = await assertOwner({ userId: user.id }, expertId);
    const file = form.get("photo");
    if (!(file instanceof File)) return jsonError(400, "invalid", "Wybierz plik ze zdjęciem.");
    if (file.size > MAX) return jsonError(400, "invalid", "Zdjęcie może mieć maksymalnie 2 MB.");
    const buf = Buffer.from(await file.arrayBuffer());
    const ext = sniff(buf);
    if (!ext) return jsonError(400, "invalid", "Dozwolone formaty: JPG, PNG lub WebP.");
    await mkdir(UPLOAD_DIR, { recursive: true });
    const name = `${randomBytes(12).toString("hex")}.${ext}`;
    await writeFile(join(UPLOAD_DIR, name), buf);
    await pool().query(`UPDATE experts SET photo_path = $2, updated_at = now() WHERE id = $1`, [expertId, name]);
    if (e.status === "published") await reindexAndWait(expertId);
    return jsonOk({ photoUrl: `/api/photos/${name}` });
  } catch (e) {
    return ownerErrorResponse(e);
  }
}

export async function DELETE(req: Request) {
  if (!(await sameOrigin())) return jsonError(403, "forbidden", "Nieprawidłowe źródło żądania.");
  const user = await requireUser();
  if (user instanceof Response) return user;
  try {
    const expertId = new URL(req.url).searchParams.get("expertId") ?? "";
    await assertOwner({ userId: user.id }, expertId);
    await pool().query(`UPDATE experts SET photo_path = NULL, updated_at = now() WHERE id = $1`, [expertId]);
    return jsonOk({ ok: true });
  } catch (e) {
    return ownerErrorResponse(e);
  }
}
