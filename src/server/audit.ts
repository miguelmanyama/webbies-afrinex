import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import type { DbClient } from '@/server/db';

/**
 * Journal d'activité (R18, US-233) — ajout seul : aucune fonction de modification ou de
 * suppression n'existe, et un trigger SQL refuse UPDATE / DELETE sur la table.
 */
export type AuditAction =
  | 'LOGIN'
  | 'LOGOUT'
  | 'PASSWORD_RESET'
  | 'TWO_FACTOR_ENABLED'
  | 'DRAFT'
  | 'PUBLISH'
  | 'UNPUBLISH'
  | 'SCHEDULE'
  | 'DISCARD'
  | 'RESTORE'
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'REORDER'
  | 'MEDIA_UPLOAD'
  | 'MEDIA_DELETE'
  | 'REQUEST_STATUS'
  | 'USER_INVITE'
  | 'USER_ACCEPT'
  | 'USER_ROLE'
  | 'USER_DEACTIVATE'
  | 'USER_REACTIVATE';

export type AuditEntry = {
  /** `null` = Système (tâche planifiée). */
  userId: string | null;
  action: AuditAction;
  entityType: string;
  entityId: string;
  meta?: Prisma.InputJsonValue;
};

export async function audit(client: DbClient, entry: AuditEntry): Promise<void> {
  await client.auditLog.create({
    data: {
      userId: entry.userId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      meta: entry.meta,
    },
  });
}
