import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db/index.js';
import { requireAuth, signToken, type AuthRequest } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/error.js';
import type { UserRole } from '../../shared/types.js';

const router = Router();

interface DbUser {
  id: number;
  username: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: UserRole;
  created_at: string;
  last_login: string | null;
}

function toPublicUser(u: DbUser) {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    fullName: u.full_name,
    role: u.role,
    createdAt: u.created_at,
    lastLogin: u.last_login,
  };
}

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { fullName, email, username, password, role } = req.body as {
      fullName?: string;
      email?: string;
      username?: string;
      password?: string;
      role?: UserRole;
    };

    if (!fullName?.trim() || !email?.trim() || !username?.trim() || !password) {
      throw new AppError(400, 'Vui lòng điền đầy đủ thông tin bắt buộc');
    }
    if (password.length < 6) {
      throw new AppError(400, 'Mật khẩu phải có ít nhất 6 ký tự');
    }

    const existing = await query<{ id: number }>(
      'SELECT id FROM users WHERE username = $1 OR email = $2',
      [username.trim(), email.trim().toLowerCase()]
    );
    if (existing.rows.length > 0) {
      throw new AppError(409, 'Tên đăng nhập hoặc email đã tồn tại');
    }

    const safeRole: UserRole = role === 'teacher' ? 'teacher' : 'student';
    const passwordHash = await bcrypt.hash(password, 10);

    const inserted = await query<DbUser>(
      `INSERT INTO users (username, email, password_hash, full_name, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [username.trim(), email.trim().toLowerCase(), passwordHash, fullName.trim(), safeRole]
    );

    const user = inserted.rows[0];
    const token = signToken({
      userId: user.id,
      username: user.username,
      role: user.role,
      fullName: user.full_name,
    });

    res.status(201).json({
      token,
      user: toPublicUser(user),
      message: 'Đăng ký tài khoản thành công',
    });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { username, password } = req.body as {
      username?: string;
      password?: string;
    };

    if (!username?.trim() || !password) {
      throw new AppError(400, 'Vui lòng nhập tên đăng nhập và mật khẩu');
    }

    const found = await query<DbUser>(
      'SELECT * FROM users WHERE username = $1 OR email = $1',
      [username.trim()]
    );
    const user = found.rows[0];
    if (!user) {
      throw new AppError(401, 'Tên đăng nhập hoặc mật khẩu không đúng');
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      throw new AppError(401, 'Tên đăng nhập hoặc mật khẩu không đúng');
    }

    await query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);

    const token = signToken({
      userId: user.id,
      username: user.username,
      role: user.role,
      fullName: user.full_name,
    });

    res.json({
      token,
      user: toPublicUser(user),
      message: 'Đăng nhập thành công',
    });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const found = await query<DbUser>('SELECT * FROM users WHERE id = $1', [
      req.user!.userId,
    ]);
    const user = found.rows[0];
    if (!user) {
      throw new AppError(404, 'Không tìm thấy người dùng');
    }
    res.json({ user: toPublicUser(user) });
  })
);

router.patch(
  '/profile',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const { fullName, email } = req.body as { fullName?: string; email?: string };
    if (!fullName?.trim() || !email?.trim()) {
      throw new AppError(400, 'Họ tên và email không được để trống');
    }

    const updated = await query<DbUser>(
      `UPDATE users SET full_name = $1, email = $2 WHERE id = $3 RETURNING *`,
      [fullName.trim(), email.trim().toLowerCase(), req.user!.userId]
    );
    res.json({ user: toPublicUser(updated.rows[0]), message: 'Cập nhật hồ sơ thành công' });
  })
);

router.post(
  '/change-password',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };

    if (!currentPassword || !newPassword || newPassword.length < 6) {
      throw new AppError(400, 'Mật khẩu mới phải có ít nhất 6 ký tự');
    }

    const found = await query<DbUser>('SELECT * FROM users WHERE id = $1', [
      req.user!.userId,
    ]);
    const user = found.rows[0];
    if (!user) {
      throw new AppError(404, 'Không tìm thấy người dùng');
    }

    const valid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!valid) {
      throw new AppError(400, 'Mật khẩu hiện tại không đúng');
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await query('UPDATE users SET password_hash = $1 WHERE id = $2', [
      newHash,
      user.id,
    ]);

    res.json({ message: 'Đổi mật khẩu thành công' });
  })
);

export default router;
