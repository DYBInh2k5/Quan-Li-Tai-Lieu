# EduVault — Hệ Thống Quản Lý Tài Liệu & Bài Tập

Phiên bản tái cấu trúc hoàn toàn với **TypeScript**, **Express**, **React 18**, **Vite**, **Tailwind CSS**, **PostgreSQL (Neon)** và **Vercel Blob**.

## Kiến trúc thư mục

- `api/index.ts` — Entrypoint cho Vercel Serverless Functions
- `src/server/` — Express API modular (Auth JWT, Documents, Assignments, Deadlines, Notes, Todos, Stats)
- `src/client/` — React + Vite + Tailwind CSS SPA
- `src/shared/types.ts` — TypeScript types dùng chung giữa client và server

## Cài đặt & chạy Local

1. Cài dependencies:
   ```bash
   npm install
   ```
2. Tạo file `.env` từ `.env.example` và điền `DATABASE_URL` (PostgreSQL / Neon) cùng `JWT_SECRET`:
   ```bash
   cp .env.example .env
   ```
3. Chạy đồng thời API server (`:3001`) và Vite dev server (`:5173`):
   ```bash
   npm run dev
   ```
4. Tài khoản mặc định được tạo tự động khi khởi chạy lần đầu:
   - Username: `admin`
   - Password: `admin123`

## Deploy lên Vercel

1. Kết nối repo với Vercel, giữ Build Command `npm run build` và Output Directory `dist` (đã cấu hình sẵn trong `vercel.json`).
2. Thêm Environment Variables trên Vercel Dashboard:
   - `DATABASE_URL`: Connection string của Neon / PostgreSQL
   - `JWT_SECRET`: Chuỗi bí mật ngẫu nhiên
   - `BLOB_READ_WRITE_TOKEN`: Token của Vercel Blob Storage (để lưu file upload trên serverless; nếu chạy local không cần biến này, file sẽ lưu vào `./uploads`)
