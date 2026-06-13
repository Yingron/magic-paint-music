/**
 * 作品持久化 API
 *
 * 提供作品保存和加载功能
 */
import type { Request, Response } from 'express';

// 内存存储（实际生产环境应使用数据库）
interface SavedWork {
  id: string;
  userId: string;
  name: string;
  strokes: unknown[];
  thumbnail?: string;
  createdAt: number;
  updatedAt: number;
}

// 内存存储（生产环境应使用数据库）
const savedWorks = new Map<string, SavedWork>();

/**
 * 保存作品
 * POST /api/works/save
 */
export function saveWork(req: Request, res: Response): void {
  const userId = (req.body.userId as string) || req.socket.remoteAddress || 'anonymous';
  const { name, strokes, thumbnail } = req.body;

  if (!strokes || !Array.isArray(strokes)) {
    res.status(400).json({ ok: false, error: '无效的线条数据' });
    return;
  }

  const workId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const work: SavedWork = {
    id: workId,
    userId,
    name: name || `作品 ${new Date().toLocaleString('zh-CN')}`,
    strokes,
    thumbnail,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  savedWorks.set(workId, work);
  console.log(`[works] 保存作品 ${workId}，用户 ${userId}，${strokes.length} 条线条`);

  res.json({ ok: true, workId, work });
}

/**
 * 加载作品
 * GET /api/works/:workId
 */
export function loadWork(req: Request, res: Response): void {
  const workId = req.params.workId as string;

  const work = savedWorks.get(workId);
  if (!work) {
    res.status(404).json({ ok: false, error: '作品不存在' });
    return;
  }

  res.json({ ok: true, work });
}

/**
 * 获取用户的所有作品列表
 * GET /api/works/list
 */
export function listWorks(req: Request, res: Response): void {
  const userId = (req.query.userId as string) || req.socket.remoteAddress || 'anonymous';

  const userWorks = [...savedWorks.values()]
    .filter((w) => w.userId === userId)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((w) => ({
      id: w.id,
      name: w.name,
      strokeCount: w.strokes.length,
      thumbnail: w.thumbnail,
      createdAt: w.createdAt,
      updatedAt: w.updatedAt,
    }));

  res.json({ ok: true, works: userWorks });
}

/**
 * 删除作品
 * DELETE /api/works/:workId
 */
export function deleteWork(req: Request, res: Response): void {
  const workId = req.params.workId as string;
  const userId = ((req.query.userId as string) || req.socket.remoteAddress) as string;

  const work = savedWorks.get(workId);
  if (!work) {
    res.status(404).json({ ok: false, error: '作品不存在' });
    return;
  }

  // 简单权限检查（生产环境应更严格）
  if (work.userId !== userId) {
    res.status(403).json({ ok: false, error: '无权删除此作品' });
    return;
  }

  savedWorks.delete(workId);
  console.log(`[works] 删除作品 ${workId}`);

  res.json({ ok: true });
}
