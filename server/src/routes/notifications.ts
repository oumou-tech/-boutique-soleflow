import { Router } from 'express';
import { getDb } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';

export const notificationsRouter = Router();

export function createNotification(payload: {
  userId: number;
  type: 'order' | 'payment' | 'promo' | 'system';
  title: string;
  message: string;
  link?: string;
}): void {
  try {
    getDb()
      .prepare(
        `INSERT INTO notifications (user_id, type, title, message, link)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(payload.userId, payload.type, payload.title, payload.message, payload.link || null);
  } catch {
    // Non-blocking notification insert
  }
}

notificationsRouter.use(requireAuth);

notificationsRouter.get('/', (req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, type, title, message, link, is_read, created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT 25`
    )
    .all(req.user!.id) as Record<string, unknown>[];

  const unreadRow = db
    .prepare('SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user!.id) as { cnt: number };

  res.json({
    unreadCount: Number(unreadRow.cnt),
    notifications: rows.map((r) => ({
      id: Number(r.id),
      type: String(r.type) as 'order' | 'payment' | 'promo' | 'system',
      title: String(r.title),
      message: String(r.message),
      link: r.link ? String(r.link) : null,
      isRead: Boolean(r.is_read),
      createdAt: String(r.created_at),
    })),
  });
});

notificationsRouter.patch('/read-all', (req, res) => {
  getDb().prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ ok: true });
});

notificationsRouter.patch('/:id/read', (req, res) => {
  const id = Number(req.params.id);
  getDb()
    .prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?')
    .run(id, req.user!.id);
  res.json({ ok: true });
});
