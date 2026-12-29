import { Router } from 'express';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { requireAuth, type AuthPayload } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/error.js';

const router = Router();

router.get('/status', requireAuth, (_req, res) => {
  res.json({ clientUploadEnabled: Boolean(env.blobToken) });
});

router.post(
  '/upload',
  asyncHandler(async (req, res) => {
    if (!env.blobToken) {
      throw new AppError(400, 'BLOB_READ_WRITE_TOKEN chưa được cấu hình');
    }

    const body = req.body as HandleUploadBody;

    const jsonResponse = await handleUpload({
      body,
      request: req,
      token: env.blobToken,
      onBeforeGenerateToken: async (_pathname, clientPayload) => {
        const header = req.headers.authorization;
        let token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
        if (!token && clientPayload) {
          try {
            const parsed = JSON.parse(clientPayload) as { token?: string };
            token = parsed.token;
          } catch {
            // ignore
          }
        }
        if (!token) {
          throw new AppError(401, 'Vui lòng đăng nhập để tải tệp lên');
        }
        let user: AuthPayload;
        try {
          user = jwt.verify(token, env.jwtSecret) as AuthPayload;
        } catch {
          throw new AppError(401, 'Phiên đăng nhập không hợp lệ');
        }

        return {
          maximumSizeInBytes: 100 * 1024 * 1024, // 100MB
          tokenPayload: JSON.stringify({
            userId: user.userId,
            clientPayload,
          }),
        };
      },
      onUploadCompleted: async () => {
        // Metadata is persisted via /api/documents/metadata or /api/assignments/metadata
      },
    });

    res.json(jsonResponse);
  })
);

export default router;
