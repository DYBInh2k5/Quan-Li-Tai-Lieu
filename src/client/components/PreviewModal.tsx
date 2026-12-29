import { ExternalLink, X } from 'lucide-react';
import type { DocumentItem } from '../../shared/types';
import { CommentsPanel } from './CommentsPanel';

interface PreviewModalProps {
  doc: DocumentItem;
  onClose: () => void;
}

export function PreviewModal({ doc, onClose }: PreviewModalProps) {
  const mime = (doc.mimeType || '').toLowerCase();
  const urlLower = doc.fileUrl.toLowerCase();

  const isImage = mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)(\?|$)/.test(urlLower);
  const isPdf = mime === 'application/pdf' || /\.pdf(\?|$)/.test(urlLower);
  const isVideo = mime.startsWith('video/') || /\.(mp4|webm|ogg)(\?|$)/.test(urlLower);
  const isAudio = mime.startsWith('audio/') || /\.(mp3|wav|m4a)(\?|$)/.test(urlLower);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">{doc.title}</h2>
            {doc.description && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{doc.description}</p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={doc.fileUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Mở tab mới
            </a>
            <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden">
          {isImage ? (
            <img src={doc.fileUrl} alt={doc.title} className="max-h-[55vh] mx-auto object-contain" />
          ) : isPdf ? (
            <iframe src={doc.fileUrl} title={doc.title} className="w-full h-[55vh]" />
          ) : isVideo ? (
            <video src={doc.fileUrl} controls className="w-full max-h-[55vh]" />
          ) : isAudio ? (
            <div className="p-6">
              <audio src={doc.fileUrl} controls className="w-full" />
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-slate-500">
              Định dạng tệp chưa hỗ trợ xem trực tiếp. Nhấn <strong>Mở tab mới</strong> để xem hoặc tải xuống.
            </div>
          )}
        </div>

        <CommentsPanel entityType="document" entityId={doc.id} />
      </div>
    </div>
  );
}
