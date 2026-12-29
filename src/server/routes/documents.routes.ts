import { Router } from 'express';
import multer from 'multer';
import { query } from '../db/index.js';
import { env } from '../config/env.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/error.js';
import { uploadFile, deleteStoredFile } from '../services/storage.js';
import { logActivity } from '../services/activity.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxFileSize },
});

interface DbDocument {
  id: number;
  title: string;
  category: string;
  description: string | null;
  file_name: string;
  file_url: string;
  file_size: string | number;
  mime_type: string | null;
  uploaded_by: string | null;
  user_id: number | null;
  tags: string;
  is_favorite: boolean;
  download_count: number;
  created_at: string;
  updated_at: string;
}

function mapDoc(row: DbDocument) {
  let tags: string[] = [];
  try {
    tags = JSON.parse(row.tags || '[]');
  } catch {
    tags = [];
  }
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    description: row.description,
    fileName: row.file_name,
    fileUrl: row.file_url,
    fileSize: Number(row.file_size || 0),
    mimeType: row.mime_type,
    uploadedBy: row.uploaded_by,
    userId: row.user_id,
    tags,
    isFavorite: row.is_favorite,
    downloadCount: row.download_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { search, category, sort, favorite } = req.query as Record<string, string | undefined>;
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (category && category !== 'all') {
      params.push(category);
      conditions.push(`category = $${params.length}`);
    }
    if (favorite === 'true') {
      conditions.push(`is_favorite = TRUE`);
    }
    if (search?.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(`(title ILIKE $${params.length} OR description ILIKE $${params.length} OR file_name ILIKE $${params.length})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    let orderBy = 'created_at DESC';
    if (sort === 'oldest') orderBy = 'created_at ASC';
    else if (sort === 'name') orderBy = 'title ASC';
    else if (sort === 'downloads') orderBy = 'download_count DESC';

    const result = await query<DbDocument>(
      `SELECT * FROM documents ${whereClause} ORDER BY ${orderBy}`,
      params
    );

    res.json(result.rows.map(mapDoc));
  })
);

router.post(
  '/',
  requireAuth,
  upload.single('file'),
  asyncHandler(async (req: AuthRequest, res) => {
    const file = req.file;
    if (!file) {
      throw new AppError(400, 'Vui lòng chọn tệp để tải lên');
    }

    const { title, category, description, tags } = req.body as {
      title?: string;
      category?: string;
      description?: string;
      tags?: string;
    };

    const docTitle = title?.trim() || file.originalname;
    const stored = await uploadFile(file, 'documents');
    const parsedTags = tags
      ? JSON.stringify(
          tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        )
      : '[]';

    const inserted = await query<DbDocument>(
      `INSERT INTO documents (title, category, description, file_name, file_url, file_size, mime_type, uploaded_by, user_id, tags)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        docTitle,
        category || 'other',
        description?.trim() || null,
        stored.fileName,
        stored.fileUrl,
        stored.fileSize,
        stored.mimeType,
        req.user!.fullName,
        req.user!.userId,
        parsedTags,
      ]
    );

    const doc = mapDoc(inserted.rows[0]);
    await logActivity({
      action: 'upload',
      entityType: 'document',
      entityId: doc.id,
      entityTitle: doc.title,
      userName: req.user!.fullName,
      details: `Tải lên tài liệu (${doc.category})`,
    });

    res.status(201).json(doc);
  })
);

router.post(
  '/metadata',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const { title, category, description, tags, fileName, fileUrl, fileSize, mimeType } =
      req.body as {
        title?: string;
        category?: string;
        description?: string;
        tags?: string;
        fileName?: string;
        fileUrl?: string;
        fileSize?: number;
        mimeType?: string;
      };

    if (!fileUrl?.trim() || !fileName?.trim()) {
      throw new AppError(400, 'Thiếu thông tin tệp đã tải lên');
    }

    const docTitle = title?.trim() || fileName.trim();
    const parsedTags = tags
      ? JSON.stringify(
          tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        )
      : '[]';

    const inserted = await query<DbDocument>(
      `INSERT INTO documents (title, category, description, file_name, file_url, file_size, mime_type, uploaded_by, user_id, tags)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        docTitle,
        category || 'other',
        description?.trim() || null,
        fileName.trim(),
        fileUrl.trim(),
        Number(fileSize || 0),
        mimeType || 'application/octet-stream',
        req.user!.fullName,
        req.user!.userId,
        parsedTags,
      ]
    );

    const doc = mapDoc(inserted.rows[0]);
    await logActivity({
      action: 'upload',
      entityType: 'document',
      entityId: doc.id,
      entityTitle: doc.title,
      userName: req.user!.fullName,
      details: `Tải lên tài liệu (${doc.category})`,
    });

    res.status(201).json(doc);
  })
);

router.post(
  '/from-url',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const { title, url, category, description, tags } = req.body as {
      title?: string;
      url?: string;
      category?: string;
      description?: string;
      tags?: string;
    };

    if (!title?.trim() || !url?.trim()) {
      throw new AppError(400, 'Vui lòng nhập tiêu đề và đường dẫn tài liệu');
    }

    const fileName = url.split('/').pop()?.split('?')[0] || title.trim();
    const parsedTags = tags
      ? JSON.stringify(
          tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        )
      : '[]';

    const inserted = await query<DbDocument>(
      `INSERT INTO documents (title, category, description, file_name, file_url, file_size, mime_type, uploaded_by, user_id, tags)
       VALUES ($1, $2, $3, $4, $5, 0, 'text/uri-list', $6, $7, $8)
       RETURNING *`,
      [
        title.trim(),
        category || 'reference',
        description?.trim() || null,
        fileName,
        url.trim(),
        req.user!.fullName,
        req.user!.userId,
        parsedTags,
      ]
    );

    const doc = mapDoc(inserted.rows[0]);
    await logActivity({
      action: 'upload',
      entityType: 'document',
      entityId: doc.id,
      entityTitle: doc.title,
      userName: req.user!.fullName,
      details: 'Thêm tài liệu từ URL',
    });

    res.status(201).json(doc);
  })
);

router.post(
  '/metadata',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const { title, category, description, tags, fileName, fileUrl, fileSize, mimeType } =
      req.body as {
        title?: string;
        category?: string;
        description?: string;
        tags?: string;
        fileName?: string;
        fileUrl?: string;
        fileSize?: number;
        mimeType?: string;
      };

    if (!fileUrl?.trim() || !fileName?.trim()) {
      throw new AppError(400, 'Thiếu thông tin tệp đã tải lên');
    }

    const docTitle = title?.trim() || fileName.trim();
    const parsedTags = tags
      ? JSON.stringify(
          tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        )
      : '[]';

    const inserted = await query<DbDocument>(
      `INSERT INTO documents (title, category, description, file_name, file_url, file_size, mime_type, uploaded_by, user_id, tags)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        docTitle,
        category || 'other',
        description?.trim() || null,
        fileName.trim(),
        fileUrl.trim(),
        Number(fileSize || 0),
        mimeType || 'application/octet-stream',
        req.user!.fullName,
        req.user!.userId,
        parsedTags,
      ]
    );

    const doc = mapDoc(inserted.rows[0]);
    await logActivity({
      action: 'upload',
      entityType: 'document',
      entityId: doc.id,
      entityTitle: doc.title,
      userName: req.user!.fullName,
      details: `Tải lên tài liệu (${doc.category})`,
    });

    res.status(201).json(doc);
  })
);

router.patch(
  '/:id/favorite',
  requireAuth,
  asyncHandler(async (req, res) => {
    const updated = await query<DbDocument>(
      `UPDATE documents SET is_favorite = NOT is_favorite, updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [Number(req.params.id)]
    );
    if (updated.rows.length === 0) {
      throw new AppError(404, 'Không tìm thấy tài liệu');
    }
    res.json(mapDoc(updated.rows[0]));
  })
);

router.post(
  '/:id/download',
  requireAuth,
  asyncHandler(async (req, res) => {
    const updated = await query<DbDocument>(
      `UPDATE documents SET download_count = download_count + 1 WHERE id = $1 RETURNING *`,
      [Number(req.params.id)]
    );
    if (updated.rows.length === 0) {
      throw new AppError(404, 'Không tìm thấy tài liệu');
    }
    res.json(mapDoc(updated.rows[0]));
  })
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const existing = await query<DbDocument>('SELECT * FROM documents WHERE id = $1', [
      Number(req.params.id),
    ]);
    const doc = existing.rows[0];
    if (!doc) {
      throw new AppError(404, 'Không tìm thấy tài liệu');
    }

    const isOwner = doc.user_id === req.user!.userId;
    const isStaff = req.user!.role === 'admin' || req.user!.role === 'teacher';
    if (!isOwner && !isStaff) {
      throw new AppError(403, 'Bạn chỉ có thể xóa tài liệu do chính mình tải lên');
    }

    await query('DELETE FROM documents WHERE id = $1', [doc.id]);
    await deleteStoredFile(doc.file_url);

    await logActivity({
      action: 'delete',
      entityType: 'document',
      entityId: doc.id,
      entityTitle: doc.title,
      userName: req.user!.fullName,
      details: 'Xóa tài liệu',
    });

    res.json({ message: 'Đã xóa tài liệu' });
  })
);

export default router;
