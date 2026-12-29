import { Router } from 'express';
import multer from 'multer';
import { query } from '../db/index.js';
import { env } from '../config/env.js';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/error.js';
import { uploadFile, deleteStoredFile } from '../services/storage.js';
import { logActivity } from '../services/activity.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxFileSize },
});

interface DbAssignment {
  id: number;
  title: string;
  student_name: string;
  student_email: string | null;
  file_name: string;
  file_url: string;
  file_size: string | number;
  note: string | null;
  status: string;
  grade: number | null;
  feedback: string | null;
  user_id: number | null;
  submit_date: string;
  graded_date: string | null;
  graded_by: string | null;
}

function mapAssignment(row: DbAssignment) {
  return {
    id: row.id,
    title: row.title,
    studentName: row.student_name,
    studentEmail: row.student_email,
    fileName: row.file_name,
    fileUrl: row.file_url,
    fileSize: Number(row.file_size || 0),
    note: row.note,
    status: row.status,
    grade: row.grade !== null ? Number(row.grade) : null,
    feedback: row.feedback,
    userId: row.user_id,
    submitDate: row.submit_date,
    gradedDate: row.graded_date,
    gradedBy: row.graded_by,
  };
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { status, search, sort } = req.query as Record<string, string | undefined>;
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (status && status !== 'all') {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }
    if (search?.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(`(title ILIKE $${params.length} OR student_name ILIKE $${params.length})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    let orderBy = 'submit_date DESC';
    if (sort === 'oldest') orderBy = 'submit_date ASC';
    else if (sort === 'grade-high') orderBy = 'grade DESC NULLS LAST';
    else if (sort === 'grade-low') orderBy = 'grade ASC NULLS LAST';

    const result = await query<DbAssignment>(
      `SELECT * FROM assignments ${whereClause} ORDER BY ${orderBy}`,
      params
    );

    res.json(result.rows.map(mapAssignment));
  })
);

router.post(
  '/',
  requireAuth,
  upload.single('file'),
  asyncHandler(async (req: AuthRequest, res) => {
    const file = req.file;
    if (!file) {
      throw new AppError(400, 'Vui lòng đính kèm tệp bài tập');
    }

    const { title, studentName, studentEmail, note } = req.body as {
      title?: string;
      studentName?: string;
      studentEmail?: string;
      note?: string;
    };

    if (!title?.trim()) {
      throw new AppError(400, 'Vui lòng nhập tên bài tập');
    }

    const stored = await uploadFile(file, 'assignments');
    const finalStudent = studentName?.trim() || req.user!.fullName;

    const inserted = await query<DbAssignment>(
      `INSERT INTO assignments (title, student_name, student_email, file_name, file_url, file_size, note, user_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        title.trim(),
        finalStudent,
        studentEmail?.trim() || null,
        stored.fileName,
        stored.fileUrl,
        stored.fileSize,
        note?.trim() || null,
        req.user!.userId,
      ]
    );

    const item = mapAssignment(inserted.rows[0]);
    await logActivity({
      action: 'submit',
      entityType: 'assignment',
      entityId: item.id,
      entityTitle: item.title,
      userName: finalStudent,
      details: `Nộp bài tập "${item.title}"`,
    });

    res.status(201).json(item);
  })
);

router.post(
  '/metadata',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const { title, studentName, studentEmail, note, fileName, fileUrl, fileSize } =
      req.body as {
        title?: string;
        studentName?: string;
        studentEmail?: string;
        note?: string;
        fileName?: string;
        fileUrl?: string;
        fileSize?: number;
      };

    if (!title?.trim() || !fileUrl?.trim() || !fileName?.trim()) {
      throw new AppError(400, 'Thiếu thông tin bài tập hoặc tệp đính kèm');
    }

    const finalStudent = studentName?.trim() || req.user!.fullName;
    const inserted = await query<DbAssignment>(
      `INSERT INTO assignments (title, student_name, student_email, file_name, file_url, file_size, note, user_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        title.trim(),
        finalStudent,
        studentEmail?.trim() || null,
        fileName.trim(),
        fileUrl.trim(),
        Number(fileSize || 0),
        note?.trim() || null,
        req.user!.userId,
      ]
    );

    const item = mapAssignment(inserted.rows[0]);
    await logActivity({
      action: 'submit',
      entityType: 'assignment',
      entityId: item.id,
      entityTitle: item.title,
      userName: finalStudent,
      details: `Nộp bài tập "${item.title}"`,
    });

    res.status(201).json(item);
  })
);

router.patch(
  '/:id/grade',
  requireAuth,
  requireRole('admin', 'teacher'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { grade, feedback } = req.body as { grade?: number; feedback?: string };
    const numericGrade = Number(grade);

    if (Number.isNaN(numericGrade) || numericGrade < 0 || numericGrade > 10) {
      throw new AppError(400, 'Điểm số phải nằm trong khoảng từ 0 đến 10');
    }

    const updated = await query<DbAssignment>(
      `UPDATE assignments
       SET grade = $1, feedback = $2, status = 'graded', graded_date = NOW(), graded_by = $3
       WHERE id = $4
       RETURNING *`,
      [numericGrade, feedback?.trim() || null, req.user!.fullName, Number(req.params.id)]
    );

    if (updated.rows.length === 0) {
      throw new AppError(404, 'Không tìm thấy bài tập');
    }

    const item = mapAssignment(updated.rows[0]);
    await logActivity({
      action: 'grade',
      entityType: 'assignment',
      entityId: item.id,
      entityTitle: item.title,
      userName: req.user!.fullName,
      details: `Chấm ${numericGrade}/10 điểm cho ${item.studentName}`,
    });

    res.json(item);
  })
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const existing = await query<DbAssignment>('SELECT * FROM assignments WHERE id = $1', [
      Number(req.params.id),
    ]);
    const item = existing.rows[0];
    if (!item) {
      throw new AppError(404, 'Không tìm thấy bài tập');
    }

    const isOwner = item.user_id === req.user!.userId;
    const isStaff = req.user!.role === 'admin' || req.user!.role === 'teacher';
    if (!isOwner && !isStaff) {
      throw new AppError(403, 'Bạn chỉ có thể xóa bài tập do chính mình nộp');
    }

    await query('DELETE FROM assignments WHERE id = $1', [item.id]);
    await deleteStoredFile(item.file_url);

    await logActivity({
      action: 'delete',
      entityType: 'assignment',
      entityId: item.id,
      entityTitle: item.title,
      userName: req.user!.fullName,
      details: 'Xóa bài tập',
    });

    res.json({ message: 'Đã xóa bài tập' });
  })
);

export default router;
