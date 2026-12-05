import { timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

import { logSafeServerError } from "@/lib/safe-log";
import {
    AUDIT_LOG_CACHE_TAG,
    purgeExpiredAuditLogs,
} from "@/services/audit/audit.service";

function isAuthorizedCronRequest(request: NextRequest, secret: string): boolean {
    const authHeader = request.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return false;
    }

    const provided = Buffer.from(authHeader.slice("Bearer ".length));
    const expected = Buffer.from(secret);

    if (provided.length !== expected.length) {
        return false;
    }

    return timingSafeEqual(provided, expected);
}

/**
 * Executa a limpeza diária de logs de auditoria expirados (120 dias) via Vercel Cron.
 */
export async function GET(request: NextRequest) {
    const cronSecret = process.env.CRON_SECRET?.trim();

    if (!cronSecret) {
        return NextResponse.json(
            { ok: false, error: "CRON_SECRET não configurado." },
            { status: 500 },
        );
    }

    if (!isAuthorizedCronRequest(request, cronSecret)) {
        return NextResponse.json(
            { ok: false, error: "Não autorizado." },
            { status: 401 },
        );
    }

    try {
        const result = await purgeExpiredAuditLogs();

        if (result.deletedCount > 0) {
            revalidateTag(AUDIT_LOG_CACHE_TAG, "max");
            revalidatePath("/auditoria");
        }

        return NextResponse.json({
            ok: true,
            ...result,
        });
    } catch (error) {
        logSafeServerError("audit-cleanup-cron", error);

        return NextResponse.json(
            { ok: false, error: "Falha ao limpar registros de auditoria." },
            { status: 500 },
        );
    }
}
