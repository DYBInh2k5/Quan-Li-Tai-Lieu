import { Router } from 'express';
import { query } from '../db/index.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/error.js';
import { logActivity } from '../services/activity.js';

const router = Router();

interface DbDeadline {
  id: number;
  title: string;
  description: string | null;
  deadline_date: string;
  type: string;
  status: string;
  priority: string;
  user_id: number | null;
  created_at: string;
  completed_at: string | null;
}

function mapDeadline(row: DbDeadline) {
  let computedStatus = row.status;
  if (row.status !== 'completed' && new Date(row.deadline_date).getTime() < Date.now()) {
    computedStatus = 'overdue';
  }
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    deadlineDate: row.deadline_date,
    type: row.type,
    status: computedStatus,
    priority: row.priority,
    userId: row.user_id,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const result = await query<DbDeadline>(
      'SELECT * FROM deadlines ORDER BY deadline_date ASC'
    );
    res.json(result.rows.map(mapDeadline));
  })
);

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const { title, description, deadlineDate, type, priority } = req.body as {
      title?: string;
      description?: string;
      deadlineDate?: string;
      type?: string;
      priority?: string;
    };

    if (!title?.trim() || !deadlineDate) {
      throw new AppError(400, 'Vui lòng nhập tiêu đề và thời gian');
    }

    const inserted = await query<DbDeadline>(
      `INSERT INTO deadlines (title, description, deadline_date, type, priority, user_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        title.trim(),
        description?.trim() || null,
        new Date(deadlineDate).toISOString(),
        type || 'deadline',
        priority || 'normal',
        req.user!.userId,
      ]
    );

    const item = mapDeadline(inserted.rows[0]);
    await logActivity({
      action: 'create',
      entityType: 'deadline',
      entityId: item.id,
      entityTitle: item.title,
      userName: req.user!.fullName,
      details: `Tạo lịch hẹn (${item.type})`,
    });

    res.status(201).json(item);
  })
);

router.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { status } = req.body as { status?: string };
    const isCompleted = status === 'completed';

    const updated = await query<DbDeadline>(
      `UPDATE deadlines
       SET status = $1, completed_at = $2
       WHERE id = $3
       RETURNING *`,
      [
        isCompleted ? 'completed' : 'upcoming',
        isCompleted ? new Date().toISOString() : null,
        Number(req.params.id),
      ]
    );

    if (updated.rows.length === 0) {
      throw new AppError(404, 'Không tìm thấy lịch hẹn');
    }

    res.json(mapDeadline(updated.rows[0]));
  })
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const existing = await query<DbDeadline>('SELECT * FROM deadlines WHERE id = $1', [
      Number(req.params.id),
    ]);
    const item = existing.rows[0];
    if (!item) {
      throw new AppError(404, 'Không tìm thấy lịch hẹn');
    }
    const isOwner = item.user_id === req.user!.userId;
    const isStaff = req.user!.role === 'admin' || req.user!.role === 'teacher';
    if (!isOwner && !isStaff) {
      throw new AppError(403, 'Bạn không có quyền xóa lịch hẹn này');
    }
    await query('DELETE FROM deadlines WHERE id = $1', [item.id]);
    res.json({ message: 'Đã xóa lịch hẹn' });
  })
);

export default router;
