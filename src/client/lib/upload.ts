import { upload } from '@vercel/blob/client';
import { apiFetch, getToken } from './api';

let cachedBlobEnabled: boolean | null = null;

export async function isClientUploadEnabled(): Promise<boolean> {
  if (cachedBlobEnabled !== null) return cachedBlobEnabled;
  try {
    const res = await apiFetch<{ clientUploadEnabled: boolean }>('/api/blob/status');
    cachedBlobEnabled = res.clientUploadEnabled;
    return cachedBlobEnabled;
  } catch {
    return false;
  }
}

export interface DirectUploadResult {
  fileName: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
}

export async function tryDirectBlobUpload(
  file: File,
  folder: 'documents' | 'assignments'
): Promise<DirectUploadResult | null> {
  const enabled = await isClientUploadEnabled();
  if (!enabled) return null;

  const token = getToken();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const pathname = `${folder}/${Date.now()}-${safeName}`;

  const blob = await upload(pathname, file, {
    access: 'public',
    handleUploadUrl: '/api/blob/upload',
    clientPayload: token ? JSON.stringify({ token }) : undefined,
  });

  return {
    fileName: file.name,
    fileUrl: blob.url,
    fileSize: file.size,
    mimeType: file.type || 'application/octet-stream',
  };
}
