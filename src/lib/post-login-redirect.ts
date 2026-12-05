import { hasReadAccess } from "@/lib/member-access";
import type { MemberActor } from "@/services/user/user.type";

export const NEXT_QUERY_PARAM = "next";
export const DEFAULT_POST_LOGIN_PATH = "/";

const MAX_NEXT_LENGTH = 2048;
const CONTROL_CHARS_REGEX = /[\u0000-\u001f\u007f]/;
const INTERNAL_ORIGIN = "http://solidarize.local";

const DISALLOWED_NEXT_PREFIXES = [
    "/entrar",
    "/~offline",
    "/api",
    "/_next",
    "/sw.js",
    "/manifest.webmanifest",
] as const;

const ADMIN_ONLY_ROUTE_PREFIXES = [
    "/gestao",
    "/indicadores",
    "/beneficiarios",
    "/cestas",
    "/membros",
    "/auditoria",
] as const;

function matchesRoutePrefix(pathname: string, prefix: string): boolean {
    const normalizedPath = pathname.toLowerCase();
    return normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`);
}

/**
 * Valida e normaliza o parâmetro `next` garantindo que seja uma rota interna segura
 * (proteção contra open redirect, loops em `/entrar` e rotas técnicas).
 */
export function sanitizeNextPath(rawNext: string | null | undefined): string | null {
    if (!rawNext || CONTROL_CHARS_REGEX.test(rawNext)) {
        return null;
    }

    const trimmed = rawNext.trim();
    if (
        trimmed.length === 0
        || trimmed.length > MAX_NEXT_LENGTH
        || !trimmed.startsWith("/")
        || trimmed.startsWith("//")
        || trimmed.includes("\\")
    ) {
        return null;
    }

    let parsed: URL;
    try {
        parsed = new URL(trimmed, INTERNAL_ORIGIN);
    } catch {
        return null;
    }

    if (parsed.origin !== INTERNAL_ORIGIN || !parsed.pathname.startsWith("/")) {
        return null;
    }

    if (
        DISALLOWED_NEXT_PREFIXES.some((prefix) =>
            matchesRoutePrefix(parsed.pathname, prefix),
        )
    ) {
        return null;
    }

    return `${parsed.pathname}${parsed.search}`;
}

/**
 * Indica se o pathname exige acesso administrativo de leitura (`hasReadAccess`).
 */
export function requiresAdminReadAccess(pathname: string): boolean {
    return ADMIN_ONLY_ROUTE_PREFIXES.some((prefix) =>
        matchesRoutePrefix(pathname, prefix),
    );
}

/**
 * Verifica se o usuário autenticado possui permissão (`role`/`permission`)
 * para acessar o caminho informado.
 */
export function canAccessRoute(pathname: string, actor: MemberActor): boolean {
    if (requiresAdminReadAccess(pathname)) {
        return hasReadAccess(actor);
    }

    return true;
}

/**
 * Resolve o destino final pós-login a partir do parâmetro `next` e das permissões do usuário.
 * Retorna `"/"` quando `next` for ausente, inválido ou não permitido para o `role` do usuário.
 */
export function resolvePostLoginRedirect(
    rawNext: string | null | undefined,
    actor: MemberActor,
): string {
    const safeNext = sanitizeNextPath(rawNext);
    if (!safeNext) {
        return DEFAULT_POST_LOGIN_PATH;
    }

    const parsed = new URL(safeNext, INTERNAL_ORIGIN);
    if (!canAccessRoute(parsed.pathname, actor)) {
        return DEFAULT_POST_LOGIN_PATH;
    }

    return safeNext;
}

/**
 * Constrói a URL `/entrar` anexando `?next=...` quando a rota solicitada for interna e diferente de `/`.
 */
export function buildLoginRedirectUrl(
    requestUrl: string | URL,
    pathname: string,
    search = "",
): URL {
    const loginUrl = new URL("/entrar", requestUrl);
    const safeNext = sanitizeNextPath(`${pathname}${search}`);

    if (safeNext && safeNext !== DEFAULT_POST_LOGIN_PATH) {
        loginUrl.searchParams.set(NEXT_QUERY_PARAM, safeNext);
    }

    return loginUrl;
}
