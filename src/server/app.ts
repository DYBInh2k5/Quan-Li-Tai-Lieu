import express from 'express';
import cors from 'cors';
import path from 'path';
import authRoutes from './routes/auth.routes.js';
import documentsRoutes from './routes/documents.routes.js';
import assignmentsRoutes from './routes/assignments.routes.js';
import deadlinesRoutes from './routes/deadlines.routes.js';
import notesRoutes from './routes/notes.routes.js';
import todosRoutes from './routes/todos.routes.js';
import statsRoutes from './routes/stats.routes.js';
import blobRoutes from './routes/blob.routes.js';
import commentsRoutes from './routes/comments.routes.js';
import { errorHandler } from './middleware/error.js';

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/documents', documentsRoutes);
app.use('/api/assignments', assignmentsRoutes);
app.use('/api/deadlines', deadlinesRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/todos', todosRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/blob', blobRoutes);
app.use('/api/comments', commentsRoutes);

app.use(errorHandler);

export default app;
