import { db } from "../lib/supabase.js";
import { logger } from "../lib/logger.js";

export async function notify(userId, title, message, link = null) {
  const { error } = await db.from("notifications").insert({ user_id: userId, title, message, link });
  if (error) logger.error({ err: error }, "notification insert failed");
}

export async function audit(req, action, entity, entityId, details = {}) {
  const { error } = await db.from("audit_logs").insert({
    actor_id: req?.profile?.id || null,
    action,
    entity,
    entity_id: entityId ? String(entityId) : null,
    details,
    ip: req?.ip || null,
  });
  if (error) logger.error({ err: error }, "audit insert failed");
}
