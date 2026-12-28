import { db } from "@/lib/db";
import { requireUser, destroySession, errorResponse } from "@/lib/auth";
import { promises as fs } from "fs";
import path from "path";

/** DELETE /api/account/delete — KVKK/GDPR right to erasure */
export async function DELETE() {
  try {
    const user = await requireUser();
    // remove uploaded files; if this fails the account stays, so the user can retry
    for (const scope of ["ai", "progress"]) {
      await fs.rm(path.join(process.cwd(), "upload", scope, user.id), { recursive: true, force: true });
    }
    await destroySession();
    // cascade deletes all related rows
    await db.user.delete({ where: { id: user.id } });
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
