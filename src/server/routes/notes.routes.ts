import { Router } from 'express';
import { query } from '../db/index.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/error.js';

const router = Router();

interface DbNote {
  id: number;
  title: string;
  content: string;
  color: string;
  is_pinned: boolean;
  user_id: number | null;
  created_at: string;
  updated_at: string;
}

function mapNote(row: DbNote) {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    color: row.color,
    isPinned: row.is_pinned,
    userId: row.user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const result = await query<DbNote>(
      'SELECT * FROM notes WHERE user_id = $1 ORDER BY is_pinned DESC, updated_at DESC',
      [req.user!.userId]
    );
    res.json(result.rows.map(mapNote));
  })
);

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const { title, content, color, isPinned } = req.body as {
      title?: string;
      content?: string;
      color?: string;
      isPinned?: boolean;
    };

    if (!title?.trim()) {
      throw new AppError(400, 'Vui lòng nhập tiêu đề ghi chú');
    }

    const inserted = await query<DbNote>(
      `INSERT INTO notes (title, content, color, is_pinned, user_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        title.trim(),
        content?.trim() || '',
        color || 'slate',
        Boolean(isPinned),
        req.user!.userId,
      ]
    );

    res.status(201).json(mapNote(inserted.rows[0]));
  })
);

router.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const { title, content, color, isPinned } = req.body as {
      title?: string;
      content?: string;
      color?: string;
      isPinned?: boolean;
    };

    const existing = await query<DbNote>(
      'SELECT * FROM notes WHERE id = $1 AND user_id = $2',
      [Number(req.params.id), req.user!.userId]
    );
    const current = existing.rows[0];
    if (!current) {
      throw new AppError(404, 'Không tìm thấy ghi chú');
    }

    const updated = await query<DbNote>(
      `UPDATE notes
       SET title = $1, content = $2, color = $3, is_pinned = $4, updated_at = NOW()
       WHERE id = $5 AND user_id = $6
       RETURNING *`,
      [
        title !== undefined ? title.trim() : current.title,
        content !== undefined ? content : current.content,
        color !== undefined ? color : current.color,
        isPinned !== undefined ? Boolean(isPinned) : current.is_pinned,
        current.id,
        req.user!.userId,
      ]
    );

    res.json(mapNote(updated.rows[0]));
  })
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const deleted = await query<DbNote>(
      'DELETE FROM notes WHERE id = $1 AND user_id = $2 RETURNING *',
      [Number(req.params.id), req.user!.userId]
    );
    if (deleted.rows.length === 0) {
      throw new AppError(404, 'Không tìm thấy ghi chú');
    }
    res.json({ message: 'Đã xóa ghi chú' });
  })
);

export default router;
