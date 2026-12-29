import { Router } from 'express';
import { query } from '../db/index.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/error.js';

const router = Router();

interface DbComment {
  id: number;
  entity_type: 'document' | 'assignment';
  entity_id: number;
  user_id: number | null;
  user_name: string;
  content: string;
  created_at: string;
}

function mapComment(row: DbComment) {
  return {
    id: row.id,
    entityType: row.entity_type,
    entityId: row.entity_id,
    userId: row.user_id,
    userName: row.user_name,
    content: row.content,
    createdAt: row.created_at,
  };
}

function validateEntityType(entityType: string): 'document' | 'assignment' {
  if (entityType !== 'document' && entityType !== 'assignment') {
    throw new AppError(400, 'Loại đối tượng không hợp lệ');
  }
  return entityType;
}

router.get(
  '/:entityType/:entityId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const entityType = validateEntityType(String(req.params.entityType));
    const entityId = Number(req.params.entityId);
    const result = await query<DbComment>(
      `SELECT * FROM comments
       WHERE entity_type = $1 AND entity_id = $2
       ORDER BY created_at ASC`,
      [entityType, entityId]
    );
    res.json(result.rows.map(mapComment));
  })
);

router.post(
  '/:entityType/:entityId',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const entityType = validateEntityType(String(req.params.entityType));
    const entityId = Number(req.params.entityId);
    const { content } = req.body as { content?: string };

    if (!content?.trim()) {
      throw new AppError(400, 'Nội dung bình luận không được để trống');
    }

    const inserted = await query<DbComment>(
      `INSERT INTO comments (entity_type, entity_id, user_id, user_name, content)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [entityType, entityId, req.user!.userId, req.user!.fullName, content.trim()]
    );

    res.status(201).json(mapComment(inserted.rows[0]));
  })
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const existing = await query<DbComment>('SELECT * FROM comments WHERE id = $1', [
      Number(req.params.id),
    ]);
    const item = existing.rows[0];
    if (!item) {
      throw new AppError(404, 'Không tìm thấy bình luận');
    }

    const isOwner = item.user_id === req.user!.userId;
    const isStaff = req.user!.role === 'admin' || req.user!.role === 'teacher';
    if (!isOwner && !isStaff) {
      throw new AppError(403, 'Bạn không có quyền xóa bình luận này');
    }

    await query('DELETE FROM comments WHERE id = $1', [item.id]);
    res.json({ message: 'Đã xóa bình luận' });
  })
);

export default router;
