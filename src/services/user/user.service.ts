import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { headers } from "next/headers";
import { APIError } from "better-auth/api";

import { serverFailure, serverSuccess, type ServerFailure, type ServerResponse } from "@/@types/server-response";
import { Prisma } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import { isUserBanned } from "@/lib/member-access";
import prisma from "@/lib/prisma";
import { ADDRESS_COMPLEMENT_MAX_LENGTH, isValidAddressNumber } from "@/lib/validate-address";
import { formatContact, normalizeContact } from "@/lib/validate-contact";
import { formatCpf, normalizeCpf } from "@/lib/validate-cpf";
import { formatDateOfBirth, isBirthDateInputValid, parseBrazilianDate } from "@/lib/validate-date-of-birth";
import { normalizeSearchKey } from "@/lib/utils";
import { verifyAdminPassword } from "@/lib/verify-admin-password";
import { recordAuditLog } from "@/services/audit/audit.service";
import { isBrazilianState } from "@/services/beneficiary/beneficiary.type";
import {
    userGenders,
    type ChangeOwnPasswordInput,
    type DeleteMemberInput,
    type Member,
    type MemberActor,
    type MemberCredentials,
    type MemberInput,
    type ProfileInput,
    type SetMemberPasswordInput,
    type UpdateMemberInput,
    type UserAccess,
    type UserGender,
    type UserPermission,
    type UserProfile,
    type UserRole,
    type WithdrawalResponsibleOption,
} from "@/services/user/user.type";

export const USER_CACHE_TAG = "users";

const PASSWORD_LENGTH = 12;
const PASSWORD_LOWER = "abcdefghijkmnopqrstuvwxyz";
const PASSWORD_UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const PASSWORD_DIGITS = "23456789";
const PASSWORD_SYMBOLS = "!@#$%&*";
const PASSWORD_ALL = `${PASSWORD_LOWER}${PASSWORD_UPPER}${PASSWORD_DIGITS}${PASSWORD_SYMBOLS}`;

type ProfileRecord = {
    id: string;
    name: string;
    email: string;
    cpf: string;
    contact: string;
    dateOfBirth: Date;
    gender: string;
    street: string | null;
    number: string | null;
    complement: string | null;
    neighborhood: string | null;
    city: string | null;
    state: string | null;
    sector: string | null;
};

type MemberRecord = ProfileRecord & {
    role: string | null;
    banned: boolean | null;
    banExpires: Date | null;
    permission: string;
};

const LIKE_ESCAPE = "\\";

const profileSelect = {
    id: true,
    name: true,
    email: true,
    cpf: true,
    contact: true,
    dateOfBirth: true,
    gender: true,
    street: true,
    number: true,
    complement: true,
    neighborhood: true,
    city: true,
    state: true,
    sector: true,
} as const;

const memberSelect = {
    ...profileSelect,
    role: true,
    banned: true,
    banExpires: true,
    permission: true,
} as const;

export async function listMembers(): Promise<Member[]> {
    "use cache";
    cacheTag(USER_CACHE_TAG);
    cacheLife("minutes");

    const users = await prisma.user.findMany({
        select: memberSelect,
        orderBy: { name: "asc" },
    });

    return users.map(toMember);
}

/**
 * Lista os administradores ativos do sistema em ordem alfabética para seleção em retiradas de cestas.
 */
export async function listActiveAdmins(): Promise<WithdrawalResponsibleOption[]> {
    "use cache";
    cacheTag(USER_CACHE_TAG);
    cacheLife("minutes");

    const admins = await prisma.user.findMany({
        where: { role: "admin" },
        select: {
            id: true,
            name: true,
            role: true,
            sector: true,
            banned: true,
            banExpires: true,
        },
        orderBy: { name: "asc" },
    });

    return admins
        .filter((admin) => !isUserBanned(admin))
        .map((admin) => ({
            id: admin.id,
            name: admin.name,
            role: "admin" as const,
            sector: admin.sector ?? "",
        }));
}

/**
 * Busca os dados de perfil próprio do usuário autenticado.
 */
export async function getUserProfile(userId: string): Promise<UserProfile | null> {
    "use cache";
    cacheTag(USER_CACHE_TAG);
    cacheLife("minutes");

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: profileSelect,
    });

    return user ? toUserProfile(user) : null;
}

/**
 * Atualiza os dados pessoais, endereço e setor do próprio usuário autenticado,
 * sem permitir alteração de papel, acesso ou permissões.
 */
export async function updateMyProfile(
    actor: MemberActor,
    input: ProfileInput,
): Promise<ServerResponse<UserProfile>> {
    const current = await prisma.user.findUnique({
        where: { id: actor.id },
        select: profileSelect,
    });

    if (!current) {
        return serverFailure("Usuário não encontrado.");
    }

    const prepared = prepareProfileInput(input);

    if (!prepared.ok) {
        return prepared;
    }

    const emailOwner = await findEmailOwner(prepared.email);

    if (emailOwner && emailOwner.id !== current.id) {
        return serverFailure("Este e-mail já está em uso.");
    }

    const cpfOwner = await findCpfOwner(prepared.cpf);

    if (cpfOwner && cpfOwner.id !== current.id) {
        return serverFailure("Este CPF já está em uso.");
    }

    let updated: ProfileRecord;

    try {
        updated = await prisma.user.update({
            where: { id: current.id },
            data: {
                name: prepared.name,
                email: prepared.email,
                cpf: prepared.cpf,
                contact: prepared.contact,
                dateOfBirth: prepared.dateOfBirth,
                gender: prepared.gender,
                street: prepared.street,
                number: prepared.number,
                complement: prepared.complement,
                neighborhood: prepared.neighborhood,
                city: prepared.city,
                state: prepared.state,
                sector: prepared.sector,
            },
            select: profileSelect,
        });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            const target = Array.isArray(error.meta?.target)
                ? error.meta.target.join(" ")
                : String(error.meta?.target ?? "");

            if (target.includes("email")) {
                return serverFailure("Este e-mail já está em uso.");
            }

            if (target.includes("cpf")) {
                return serverFailure("Este CPF já está em uso.");
            }
        }

        throw error;
    }

    const changedFields = collectChangedProfileFields(current, prepared);
    const requestHeaders = await headers();

    await recordAuditLog({
        action: "member.update",
        entityType: "user",
        entityId: current.id,
        entityLabel: prepared.name,
        description: `Perfil próprio de "${prepared.name}" atualizado`,
        actorId: current.id,
        actorName: prepared.name,
        metadata: {
            selfEdit: true,
            changedFields,
        },
        headers: requestHeaders,
    });

    return serverSuccess(toUserProfile(updated), "Perfil atualizado com sucesso.");
}

/**
 * Altera a própria senha do usuário autenticado após confirmar a senha atual,
 * revogando as demais sessões ativas.
 */
export async function changeMyPassword(
    actor: MemberActor,
    input: ChangeOwnPasswordInput,
): Promise<ServerResponse> {
    const actorName = actor.name ?? "Usuário";
    const authCheck = await verifyAdminPassword(
        input.password,
        { id: actor.id, name: actorName },
        { failureDescription: "Senha incorreta ao alterar a própria senha" },
    );

    if (!authCheck.ok) {
        return authCheck;
    }

    const requestHeaders = await headers();

    try {
        await auth.api.changePassword({
            body: {
                currentPassword: input.password,
                newPassword: input.newPassword,
                revokeOtherSessions: false,
            },
            headers: requestHeaders,
        });

        await auth.api.revokeOtherSessions({
            headers: requestHeaders,
        });
    } catch (error) {
        if (error instanceof APIError) {
            const code = readErrorCode(error);

            if (code === "INVALID_PASSWORD") {
                return serverFailure("Senha incorreta.");
            }

            if (code === "PASSWORD_TOO_SHORT") {
                return serverFailure("A senha deve ter pelo menos 8 caracteres.");
            }

            if (code === "PASSWORD_TOO_LONG") {
                return serverFailure("A senha é longa demais.");
            }

            return authFailure(error, "Não foi possível alterar a senha.");
        }

        throw error;
    }

    await recordAuditLog({
        action: "member.set_password",
        entityType: "user",
        entityId: actor.id,
        entityLabel: actorName,
        description: `Senha própria de "${actorName}" alterada e demais sessões revogadas`,
        actorId: actor.id,
        actorName,
        metadata: {
            selfChange: true,
            sessionsRevoked: true,
        },
        headers: requestHeaders,
    });

    return serverSuccess(undefined, "Senha alterada com sucesso.");
}

export async function searchMembers(query: string): Promise<Member[]> {
    "use cache";
    cacheTag(USER_CACHE_TAG);
    cacheLife("minutes");

    const nameWords = query.match(/\p{L}+/gu) ?? [];
    const digits = query.replace(/\D/g, "");

    if (nameWords.length === 0 && digits.length === 0) {
        return [];
    }

    const nameClause = nameWords.length > 0
        ? Prisma.sql`(${Prisma.join(nameWords.map(nameWordClause), " AND ")})`
        : Prisma.sql`FALSE`;
    const cpfClause = digits.length > 0
        ? Prisma.sql`cpf LIKE ${`%${digits}%`}`
        : Prisma.sql`FALSE`;

    const users = await prisma.$queryRaw<RawMemberRow[]>`
        SELECT
            id,
            name,
            email,
            cpf,
            contact,
            "dateOfBirth",
            gender,
            street,
            "number",
            complement,
            neighborhood,
            city,
            state,
            sector,
            role,
            banned,
            "banExpires",
            permission
        FROM "system-auth"."user"
        WHERE (${nameClause} OR ${cpfClause})
        ORDER BY name ASC
    `;

    return users.map((user) => toMember(normalizeMemberRecord(user)));
}

export async function listInitialMemberSectors(limit = 5): Promise<string[]> {
    "use cache";
    cacheTag(USER_CACHE_TAG);
    cacheLife("minutes");

    const safeLimit = Math.max(1, Math.min(20, Math.trunc(limit)));

    const rows = await prisma.$queryRaw<Array<{ value: string }>>`
        WITH grouped AS (
            SELECT
                btrim(u.sector) AS value,
                "system-auth".immutable_unaccent(lower(btrim(u.sector))) AS norm,
                count(*) AS variant_freq
            FROM "system-auth"."user" u
            WHERE btrim(u.sector) <> ''
            GROUP BY btrim(u.sector)
        ),
        deduped AS (
            SELECT
                value,
                sum(variant_freq) OVER (PARTITION BY norm) AS total_freq,
                row_number() OVER (PARTITION BY norm ORDER BY variant_freq DESC, value ASC) AS rn
            FROM grouped
        )
        SELECT value
        FROM deduped
        WHERE rn = 1
        ORDER BY total_freq DESC, value ASC
        LIMIT ${safeLimit}
    `;

    return rows.map((row) => row.value);
}

/**
 * Busca setores distintos já cadastrados em membros para sugestão em formulário,
 * ignorando acentuação e diferença entre maiúsculas e minúsculas.
 */
export async function searchMemberSectors(query: string): Promise<string[]> {
    const normalizedKey = normalizeSearchKey(query);

    if (!normalizedKey) {
        return [];
    }

    return searchMemberSectorsCached(normalizedKey);
}

async function searchMemberSectorsCached(normalizedKey: string): Promise<string[]> {
    "use cache";
    cacheTag(USER_CACHE_TAG);
    cacheLife("minutes");

    const words = normalizedKey.split(" ").filter(Boolean);

    if (words.length === 0) {
        return [];
    }

    const sectorMatches = Prisma.join(
        words.map(sectorWordClause),
        " AND ",
    );
    const prefixPattern = Prisma.sql`("system-auth".immutable_unaccent(lower(${escapeLike(normalizedKey)})) || '%')`;

    const rows = await prisma.$queryRaw<Array<{ value: string }>>`
        WITH matches AS (
            SELECT btrim(u.sector) AS value
            FROM "system-auth"."user" u
            WHERE u.sector IS NOT NULL
              AND btrim(u.sector) <> ''
              AND ${sectorMatches}
        ),
        grouped AS (
            SELECT
                value,
                "system-auth".immutable_unaccent(lower(value)) AS norm,
                count(*) AS variant_freq
            FROM matches
            GROUP BY value
        ),
        deduped AS (
            SELECT
                value,
                norm,
                sum(variant_freq) OVER (PARTITION BY norm) AS total_freq,
                row_number() OVER (PARTITION BY norm ORDER BY variant_freq DESC, value ASC) AS rn
            FROM grouped
        )
        SELECT value
        FROM deduped
        WHERE rn = 1
        ORDER BY
            CASE
                WHEN norm LIKE ${prefixPattern} ESCAPE ${LIKE_ESCAPE} THEN 0
                ELSE 1
            END,
            total_freq DESC,
            value ASC
        LIMIT 10
    `;

    return rows.map((row) => row.value);
}

export async function createMember(
    actor: MemberActor,
    input: MemberInput,
): Promise<ServerResponse<MemberCredentials>> {
    const prepared = prepareMemberInput(input);

    if (!prepared.ok) {
        return prepared;
    }

    const emailOwner = await findEmailOwner(prepared.email);

    if (emailOwner) {
        return serverFailure("Este e-mail já está em uso.");
    }

    const cpfOwner = await findCpfOwner(prepared.cpf);

    if (cpfOwner) {
        return serverFailure("Este CPF já está em uso.");
    }

    const password = generatePassword();
    const requestHeaders = await headers();
    let createdUserId: string;

    try {
        const created = await auth.api.createUser({
            body: {
                email: prepared.email,
                password,
                name: prepared.name,
                role: prepared.role,
                data: {
                    cpf: prepared.cpf,
                    contact: prepared.contact,
                    dateOfBirth: prepared.dateOfBirth,
                    gender: prepared.gender,
                    street: prepared.street,
                    number: prepared.number,
                    complement: prepared.complement,
                    neighborhood: prepared.neighborhood,
                    city: prepared.city,
                    state: prepared.state,
                    sector: prepared.sector,
                    permission: prepared.permission,
                },
            },
            headers: requestHeaders,
        });

        createdUserId = created.user.id;

        if (prepared.access === "inactive") {
            try {
                await auth.api.banUser({
                    body: {
                        userId: createdUserId,
                        banReason: "Acesso inativo",
                    },
                    headers: requestHeaders,
                });
            } catch (error) {
                if (error instanceof APIError) {
                    await recordAuditLog({
                        action: "member.create",
                        entityType: "user",
                        entityId: createdUserId,
                        entityLabel: prepared.name,
                        description: `Membro "${prepared.name}" cadastrado (acesso não desativado)`,
                        actorId: actor.id,
                        actorName: actor.name ?? "Administrador",
                        metadata: {
                            role: prepared.role,
                            permission: prepared.permission,
                            access: "active",
                            sector: prepared.sector,
                        },
                        headers: requestHeaders,
                    });

                    return serverSuccess(
                        { email: prepared.email, password },
                        "Membro adicionado, mas o acesso não pôde ser desativado.",
                    );
                }

                throw error;
            }
        }
    } catch (error) {
        if (error instanceof APIError) {
            return authFailure(error, "Não foi possível adicionar o membro.");
        }

        throw error;
    }

    await recordAuditLog({
        action: "member.create",
        entityType: "user",
        entityId: createdUserId,
        entityLabel: prepared.name,
        description: `Membro "${prepared.name}" cadastrado`,
        actorId: actor.id,
        actorName: actor.name ?? "Administrador",
        metadata: {
            role: prepared.role,
            permission: prepared.permission,
            access: prepared.access,
            sector: prepared.sector,
        },
        headers: requestHeaders,
    });

    return serverSuccess(
        { email: prepared.email, password },
        "Membro adicionado com sucesso.",
    );
}

export async function updateMember(
    actor: MemberActor,
    input: UpdateMemberInput,
): Promise<ServerResponse> {
    const current = await prisma.user.findUnique({
        where: { id: input.id },
        select: memberSelect,
    });

    if (!current) {
        return serverFailure("Membro não encontrado.");
    }

    const prepared = prepareMemberInput(input);

    if (!prepared.ok) {
        return prepared;
    }

    const selfEditError = getSelfEditError(actor, current.id, prepared);

    if (selfEditError) {
        return serverFailure(selfEditError);
    }

    const emailOwner = await findEmailOwner(prepared.email);

    if (emailOwner && emailOwner.id !== current.id) {
        return serverFailure("Este e-mail já está em uso.");
    }

    const cpfOwner = await findCpfOwner(prepared.cpf);

    if (cpfOwner && cpfOwner.id !== current.id) {
        return serverFailure("Este CPF já está em uso.");
    }

    if (current.role === "admin" && prepared.role !== "admin") {
        const otherAdmins = await prisma.user.count({
            where: {
                role: "admin",
                id: { not: current.id },
            },
        });

        if (otherAdmins === 0) {
            return serverFailure("É necessário manter ao menos um administrador.");
        }
    }

    const requestHeaders = await headers();
    const currentMember = toMember(current);
    const privilegeDowngraded =
        (currentMember.role === "admin" && prepared.role !== "admin")
        || (currentMember.permission === "full" && prepared.permission !== "full");

    try {
        await auth.api.adminUpdateUser({
            body: {
                userId: current.id,
                data: {
                    name: prepared.name,
                    email: prepared.email,
                    cpf: prepared.cpf,
                    contact: prepared.contact,
                    dateOfBirth: prepared.dateOfBirth,
                    gender: prepared.gender,
                    street: prepared.street,
                    number: prepared.number,
                    complement: prepared.complement,
                    neighborhood: prepared.neighborhood,
                    city: prepared.city,
                    state: prepared.state,
                    sector: prepared.sector,
                    permission: prepared.permission,
                },
            },
            headers: requestHeaders,
        });

        if (currentMember.role !== prepared.role) {
            await auth.api.setRole({
                body: {
                    userId: current.id,
                    role: prepared.role,
                },
                headers: requestHeaders,
            });
        }

        if (currentMember.access !== prepared.access) {
            if (prepared.access === "inactive") {
                await auth.api.banUser({
                    body: {
                        userId: current.id,
                        banReason: "Acesso inativo",
                    },
                    headers: requestHeaders,
                });
            } else {
                await auth.api.unbanUser({
                    body: {
                        userId: current.id,
                    },
                    headers: requestHeaders,
                });
            }
        }

        if (privilegeDowngraded && actor.id !== current.id) {
            await auth.api.revokeUserSessions({
                body: {
                    userId: current.id,
                },
                headers: requestHeaders,
            });
        }
    } catch (error) {
        if (error instanceof APIError) {
            return authFailure(error, "Não foi possível editar o membro.");
        }

        throw error;
    }

    const changedFields = collectChangedMemberFields(current, prepared);
    const actorName = actor.name ?? "Administrador";

    await recordAuditLog({
        action: "member.update",
        entityType: "user",
        entityId: current.id,
        entityLabel: prepared.name,
        description: `Dados de "${prepared.name}" atualizados`,
        actorId: actor.id,
        actorName,
        metadata: {
            changedFields,
            roleBefore: currentMember.role,
            roleAfter: prepared.role,
            permissionBefore: currentMember.permission,
            permissionAfter: prepared.permission,
            accessBefore: currentMember.access,
            accessAfter: prepared.access,
            privilegeSessionsRevoked: privilegeDowngraded && actor.id !== current.id,
        },
        headers: requestHeaders,
    });

    if (currentMember.access !== prepared.access) {
        await recordAuditLog({
            action: prepared.access === "inactive" ? "member.ban" : "member.unban",
            entityType: "user",
            entityId: current.id,
            entityLabel: prepared.name,
            description:
                prepared.access === "inactive"
                    ? `Acesso de "${prepared.name}" desativado`
                    : `Acesso de "${prepared.name}" reativado`,
            actorId: actor.id,
            actorName,
            headers: requestHeaders,
        });
    }

    return serverSuccess(undefined, "Membro atualizado com sucesso.");
}

export async function deleteMember(
    actor: MemberActor,
    input: DeleteMemberInput,
): Promise<ServerResponse> {
    const actorName = actor.name ?? "Administrador";
    const authCheck = await verifyAdminPassword(input.password, {
        id: actor.id,
        name: actorName,
    });

    if (!authCheck.ok) {
        return authCheck;
    }

    const current = await prisma.user.findUnique({
        where: { id: input.id },
        select: { id: true, name: true, role: true },
    });

    if (!current) {
        return serverFailure("Membro não encontrado.");
    }

    if (actor.id === current.id) {
        return serverFailure("Você não pode excluir a própria conta.");
    }

    if (current.role === "admin") {
        const otherAdmins = await prisma.user.count({
            where: {
                role: "admin",
                id: { not: current.id },
            },
        });

        if (otherAdmins === 0) {
            return serverFailure("É necessário manter ao menos um administrador.");
        }
    }

    const requestHeaders = await headers();

    try {
        await auth.api.removeUser({
            body: { userId: current.id },
            headers: requestHeaders,
        });
    } catch (error) {
        if (error instanceof APIError) {
            if (readErrorCode(error) === "YOU_CANNOT_REMOVE_YOURSELF") {
                return serverFailure("Você não pode excluir a própria conta.");
            }

            return authFailure(error, "Não foi possível excluir o membro.");
        }

        throw error;
    }

    await recordAuditLog({
        action: "member.delete",
        entityType: "user",
        entityId: current.id,
        entityLabel: current.name,
        description: `Membro "${current.name}" excluído`,
        actorId: actor.id,
        actorName,
        metadata: {
            targetRole: current.role,
        },
        headers: requestHeaders,
    });

    return serverSuccess(undefined, "Membro excluído com sucesso.");
}

export async function setMemberPassword(
    actor: MemberActor,
    input: SetMemberPasswordInput,
): Promise<ServerResponse> {
    const actorName = actor.name ?? "Administrador";
    const authCheck = await verifyAdminPassword(input.password, {
        id: actor.id,
        name: actorName,
    });

    if (!authCheck.ok) {
        return authCheck;
    }

    const current = await prisma.user.findUnique({
        where: { id: input.id },
        select: { id: true, name: true },
    });

    if (!current) {
        return serverFailure("Membro não encontrado.");
    }

    const requestHeaders = await headers();
    const isSelf = actor.id === current.id;

    try {
        await auth.api.setUserPassword({
            body: {
                userId: current.id,
                newPassword: input.newPassword,
            },
            headers: requestHeaders,
        });

        if (isSelf) {
            await auth.api.revokeOtherSessions({
                headers: requestHeaders,
            });
        } else {
            await auth.api.revokeUserSessions({
                body: {
                    userId: current.id,
                },
                headers: requestHeaders,
            });
        }
    } catch (error) {
        if (error instanceof APIError) {
            const code = readErrorCode(error);

            if (code === "PASSWORD_TOO_SHORT") {
                return serverFailure("A senha deve ter pelo menos 8 caracteres.");
            }

            if (code === "PASSWORD_TOO_LONG") {
                return serverFailure("A senha é longa demais.");
            }

            if (code === "USER_NOT_FOUND") {
                return serverFailure("Membro não encontrado.");
            }

            return authFailure(error, "Não foi possível alterar a senha.");
        }

        throw error;
    }

    await recordAuditLog({
        action: "member.set_password",
        entityType: "user",
        entityId: current.id,
        entityLabel: current.name,
        description: `Senha de "${current.name}" redefinida e sessões revogadas`,
        actorId: actor.id,
        actorName,
        metadata: {
            selfChange: isSelf,
            sessionsRevoked: true,
        },
        headers: requestHeaders,
    });

    return serverSuccess(undefined, "Senha alterada com sucesso.");
}

function generatePassword(): string {
    const required = [
        randomChar(PASSWORD_LOWER),
        randomChar(PASSWORD_UPPER),
        randomChar(PASSWORD_DIGITS),
        randomChar(PASSWORD_SYMBOLS),
    ];
    const rest = Array.from(
        { length: PASSWORD_LENGTH - required.length },
        () => randomChar(PASSWORD_ALL),
    );
    const chars = [...required, ...rest];

    for (let index = chars.length - 1; index > 0; index -= 1) {
        const swapIndex = randomIndex(index + 1);
        const current = chars[index];
        chars[index] = chars[swapIndex] ?? current;
        chars[swapIndex] = current;
    }

    return chars.join("");
}

function randomChar(charset: string): string {
    return charset[randomIndex(charset.length)] ?? charset[0] ?? "a";
}

function randomIndex(length: number): number {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    return (values[0] ?? 0) % length;
}

type PreparedProfile = {
    ok: true;
    name: string;
    email: string;
    cpf: string;
    contact: string;
    street: string;
    number: string;
    complement: string;
    neighborhood: string;
    city: string;
    state: string;
    sector: string;
    dateOfBirth: Date;
    gender: UserGender;
};

type PreparedMember = PreparedProfile & {
    role: UserRole;
    access: UserAccess;
    permission: UserPermission;
};

function prepareProfileInput(input: ProfileInput): PreparedProfile | ServerFailure {
    const dateOfBirth = parseBrazilianDate(input.dateOfBirth);

    if (!dateOfBirth || !isBirthDateInputValid(input.dateOfBirth)) {
        return serverFailure("Informe uma data de nascimento válida.");
    }

    const street = input.street.trim();
    const number = input.number.trim();
    const complement = input.complement.trim();
    const neighborhood = input.neighborhood.trim();
    const city = input.city.trim();
    const state = input.state.trim();
    const sector = input.sector.trim();

    if (street.length < 2) {
        return serverFailure("Informe a rua.");
    }

    if (!isValidAddressNumber(number)) {
        return serverFailure("Informe um número válido.");
    }

    if (complement.length === 0 || complement.length > ADDRESS_COMPLEMENT_MAX_LENGTH) {
        return serverFailure("Informe o complemento.");
    }

    if (neighborhood.length < 2) {
        return serverFailure("Informe o bairro.");
    }

    if (city.length < 2) {
        return serverFailure("Informe a cidade.");
    }

    if (!isBrazilianState(state)) {
        return serverFailure("Selecione a UF.");
    }

    if (sector.length < 2) {
        return serverFailure("Informe o setor.");
    }

    if (sector.length > 100) {
        return serverFailure("O setor deve ter no máximo 100 caracteres.");
    }

    return {
        ok: true,
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        cpf: normalizeCpf(input.cpf),
        contact: normalizeContact(input.contact),
        street,
        number,
        complement,
        neighborhood,
        city,
        state,
        sector,
        dateOfBirth,
        gender: toGender(input.gender),
    };
}

function prepareMemberInput(input: MemberInput): PreparedMember | ServerFailure {
    const profile = prepareProfileInput(input);

    if (!profile.ok) {
        return profile;
    }

    return {
        ...profile,
        role: input.role,
        access: input.access,
        permission: input.permission,
    };
}

function getSelfEditError(
    actor: MemberActor,
    memberId: string,
    input: PreparedMember,
): string | null {
    if (actor.id !== memberId) {
        return null;
    }

    if (input.access === "inactive") {
        return "Você não pode desativar o próprio acesso.";
    }

    if (input.role !== "admin") {
        return "Você não pode alterar o próprio papel.";
    }

    if (input.permission !== "full") {
        return "Você não pode remover a própria permissão total.";
    }

    return null;
}

function findEmailOwner(email: string) {
    return prisma.user.findFirst({
        where: {
            email: {
                equals: email,
                mode: "insensitive",
            },
        },
        select: { id: true },
    });
}

function findCpfOwner(cpf: string) {
    return prisma.user.findUnique({
        where: { cpf },
        select: { id: true },
    });
}

function nameWordClause(word: string) {
    return Prisma.sql`"system-auth".immutable_unaccent(lower(name)) LIKE ('%' || "system-auth".immutable_unaccent(lower(${escapeLike(word)})) || '%') ESCAPE ${LIKE_ESCAPE}`;
}

function sectorWordClause(word: string) {
    return Prisma.sql`"system-auth".immutable_unaccent(lower(u.sector)) LIKE ('%' || "system-auth".immutable_unaccent(lower(${escapeLike(word)})) || '%') ESCAPE ${LIKE_ESCAPE}`;
}

function escapeLike(value: string): string {
    return value.replace(/[\\%_]/g, "\\$&");
}

type RawMemberRow = Omit<MemberRecord, "dateOfBirth" | "banExpires"> & {
    dateOfBirth: Date | string;
    banExpires: Date | string | null;
};

function normalizeMemberRecord(row: RawMemberRow): MemberRecord {
    return {
        id: row.id,
        name: row.name,
        email: row.email,
        cpf: row.cpf,
        contact: row.contact,
        dateOfBirth: toDate(row.dateOfBirth),
        gender: row.gender,
        street: row.street,
        number: row.number,
        complement: row.complement,
        neighborhood: row.neighborhood,
        city: row.city,
        state: row.state,
        sector: row.sector,
        role: row.role,
        banned: row.banned,
        banExpires: row.banExpires ? toDate(row.banExpires) : null,
        permission: row.permission,
    };
}

function toDate(value: Date | string): Date {
    return value instanceof Date ? value : new Date(value);
}

function toUserProfile(user: ProfileRecord): UserProfile {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        cpf: formatCpf(user.cpf),
        contact: formatContact(user.contact),
        street: user.street ?? "",
        number: user.number ?? "",
        complement: user.complement ?? "",
        neighborhood: user.neighborhood ?? "",
        city: user.city ?? "",
        state: user.state ?? "",
        sector: user.sector ?? "",
        dateOfBirth: formatDateOfBirth(user.dateOfBirth),
        gender: toGender(user.gender),
    };
}

function toMember(user: MemberRecord): Member {
    return {
        ...toUserProfile(user),
        role: user.role === "admin" ? "admin" : "member",
        access: toAccess(user.banned, user.banExpires),
        permission: user.permission === "full" ? "full" : "read",
    };
}

function toGender(value: string): UserGender {
    return userGenders.find((gender) => gender === value) ?? "unspecified";
}

function toAccess(banned: boolean | null, banExpires: Date | null): UserAccess {
    if (!banned) {
        return "active";
    }

    if (banExpires && banExpires.getTime() <= Date.now()) {
        return "active";
    }

    return "inactive";
}

function authFailure(error: APIError, fallback: string): ServerFailure {
    const code = readErrorCode(error);

    if (code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
        return serverFailure("Este e-mail já está em uso.");
    }

    if (error.status === 403) {
        return serverFailure("Você não tem permissão para esta ação.");
    }

    return serverFailure(fallback);
}

function collectChangedProfileFields(
    current: ProfileRecord,
    prepared: PreparedProfile,
): string[] {
    const changed: string[] = [];

    if (current.name !== prepared.name) changed.push("name");
    if (current.email.toLowerCase() !== prepared.email.toLowerCase()) changed.push("email");
    if (current.cpf !== prepared.cpf) changed.push("cpf");
    if (current.contact !== prepared.contact) changed.push("contact");
    if ((current.street ?? "") !== prepared.street) changed.push("street");
    if ((current.number ?? "") !== prepared.number) changed.push("number");
    if ((current.complement ?? "") !== prepared.complement) changed.push("complement");
    if ((current.neighborhood ?? "") !== prepared.neighborhood) changed.push("neighborhood");
    if ((current.city ?? "") !== prepared.city) changed.push("city");
    if ((current.state ?? "") !== prepared.state) changed.push("state");
    if ((current.sector ?? "") !== prepared.sector) changed.push("sector");
    if (formatDateOfBirth(current.dateOfBirth) !== formatDateOfBirth(prepared.dateOfBirth)) changed.push("dateOfBirth");
    if (toGender(current.gender) !== prepared.gender) changed.push("gender");

    return changed;
}

function collectChangedMemberFields(
    current: MemberRecord,
    prepared: PreparedMember,
): string[] {
    const changed = collectChangedProfileFields(current, prepared);

    if ((current.role === "admin" ? "admin" : "member") !== prepared.role) changed.push("role");
    if (toAccess(current.banned, current.banExpires) !== prepared.access) changed.push("access");
    if ((current.permission === "full" ? "full" : "read") !== prepared.permission) changed.push("permission");

    return changed;
}

function readErrorCode(error: APIError): string | null {
    const body = error.body;

    if (!body || typeof body !== "object" || !("code" in body)) {
        return null;
    }

    return typeof body.code === "string" ? body.code : null;
}
