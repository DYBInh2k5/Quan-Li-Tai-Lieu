import { Router } from 'express';
import { query } from '../db/index.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/error.js';

const router = Router();

interface DbTodo {
  id: number;
  title: string;
  completed: boolean;
  priority: string;
  due_date: string | null;
  user_id: number | null;
  created_at: string;
}

function mapTodo(row: DbTodo) {
  return {
    id: row.id,
    title: row.title,
    completed: row.completed,
    priority: row.priority,
    dueDate: row.due_date,
    userId: row.user_id,
    createdAt: row.created_at,
  };
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const result = await query<DbTodo>(
      'SELECT * FROM todos WHERE user_id = $1 ORDER BY completed ASC, created_at DESC',
      [req.user!.userId]
    );
    res.json(result.rows.map(mapTodo));
  })
);

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const { title, priority, dueDate } = req.body as {
      title?: string;
      priority?: string;
      dueDate?: string;
    };

    if (!title?.trim()) {
      throw new AppError(400, 'Vui lòng nhập nội dung công việc');
    }

    const inserted = await query<DbTodo>(
      `INSERT INTO todos (title, priority, due_date, user_id)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [
        title.trim(),
        priority || 'normal',
        dueDate ? new Date(dueDate).toISOString() : null,
        req.user!.userId,
      ]
    );

    res.status(201).json(mapTodo(inserted.rows[0]));
  })
);

router.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const { completed, title, priority } = req.body as {
      completed?: boolean;
      title?: string;
      priority?: string;
    };

    const existing = await query<DbTodo>(
      'SELECT * FROM todos WHERE id = $1 AND user_id = $2',
      [Number(req.params.id), req.user!.userId]
    );
    const current = existing.rows[0];
    if (!current) {
      throw new AppError(404, 'Không tìm thấy công việc');
    }

    const updated = await query<DbTodo>(
      `UPDATE todos
       SET completed = $1, title = $2, priority = $3
       WHERE id = $4 AND user_id = $5
       RETURNING *`,
      [
        completed !== undefined ? Boolean(completed) : current.completed,
        title !== undefined ? title.trim() : current.title,
        priority !== undefined ? priority : current.priority,
        current.id,
        req.user!.userId,
      ]
    );

    res.json(mapTodo(updated.rows[0]));
  })
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const deleted = await query<DbTodo>(
      'DELETE FROM todos WHERE id = $1 AND user_id = $2 RETURNING *',
      [Number(req.params.id), req.user!.userId]
    );
    if (deleted.rows.length === 0) {
      throw new AppError(404, 'Không tìm thấy công việc');
    }
    res.json({ message: 'Đã xóa công việc' });
  })
);

export default router;
