import "server-only";

import { randomUUID } from "node:crypto";

export type AuditEventType =
  | "AUTH_SIGNED_IN"
  | "AUTH_SIGNED_OUT"
  | "REGISTRATION_REQUESTED"
  | "ROLE_CHANGED"
  | "ACCOUNT_STATE_CHANGED";

export type AuditEvent = {
  eventType: AuditEventType;
  actorId: string | null;
  targetId: string | null;
  metadata?: Record<string, string | number | boolean | null>;
};

export function writeAuditEvent(event: AuditEvent): string {
  const id = randomUUID();
  const record = {
    id,
    occurredAt: new Date().toISOString(),
    ...event,
  };

  // Vercel captures structured server logs. Phase 3 moves the same contract
  // into the transactional audit_logs repository.
  console.info("classsync.audit", JSON.stringify(record));
  return id;
}
