import { query } from '../db/index.js';

export async function logActivity(params: {
  action: string;
  entityType: string;
  entityId?: number | null;
  entityTitle?: string | null;
  userName?: string | null;
  details?: string | null;
}): Promise<void> {
  try {
    await query(
      `INSERT INTO activity_logs (action, entity_type, entity_id, entity_title, user_name, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        params.action,
        params.entityType,
        params.entityId ?? null,
        params.entityTitle ?? null,
        params.userName ?? null,
        params.details ?? null,
      ]
    );
  } catch (err) {
    console.error('Failed to log activity:', err);
  }
}
