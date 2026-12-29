import { put, del } from '@vercel/blob';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { env } from '../config/env.js';

export interface StoredFile {
  fileName: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
}

const LOCAL_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export async function uploadFile(
  file: Express.Multer.File,
  folder: 'documents' | 'assignments'
): Promise<StoredFile> {
  const safeName = sanitizeFilename(file.originalname || 'file');
  const uniqueName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeName}`;

  if (env.blobToken) {
    const blob = await put(`${folder}/${uniqueName}`, file.buffer, {
      access: 'public',
      token: env.blobToken,
      contentType: file.mimetype || 'application/octet-stream',
    });

    return {
      fileName: file.originalname,
      fileUrl: blob.url,
      fileSize: file.size,
      mimeType: file.mimetype,
    };
  }

  // Fallback lưu local khi chạy development không có BLOB_READ_WRITE_TOKEN
  const targetDir = path.join(LOCAL_UPLOAD_DIR, folder);
  await fs.mkdir(targetDir, { recursive: true });
  const targetPath = path.join(targetDir, uniqueName);
  await fs.writeFile(targetPath, file.buffer);

  return {
    fileName: file.originalname,
    fileUrl: `/uploads/${folder}/${uniqueName}`,
    fileSize: file.size,
    mimeType: file.mimetype,
  };
}

export async function deleteStoredFile(fileUrl: string): Promise<void> {
  if (!fileUrl) return;

  if (fileUrl.startsWith('https://') && env.blobToken) {
    try {
      await del(fileUrl, { token: env.blobToken });
    } catch (err) {
      console.error('Failed to delete Vercel Blob:', err);
    }
    return;
  }

  if (fileUrl.startsWith('/uploads/')) {
    const localPath = path.resolve(process.cwd(), fileUrl.replace(/^\//, ''));
    if (localPath.startsWith(LOCAL_UPLOAD_DIR)) {
      await fs.unlink(localPath).catch(() => undefined);
    }
  }
}
