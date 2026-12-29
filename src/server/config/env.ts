import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 3001),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || 'dev-jwt-secret-change-in-production',
  blobToken: process.env.BLOB_READ_WRITE_TOKEN || '',
  maxFileSize: Number(process.env.MAX_FILE_SIZE || 50 * 1024 * 1024),
};
