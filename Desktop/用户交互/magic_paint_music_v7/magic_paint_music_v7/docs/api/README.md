**魔法涂鸦交响团 API 文档**

***

# 魔法涂鸦交响团（Magic Paint Music）

面向全年龄段的实时多人协同音乐绘画 Web 应用。画线即演奏，线条可拖拽变声，支持多人合奏与现场投影。

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | React 18 + TypeScript + Vite + Pixi.js 7 |
| 音频 | Tone.js 14（Web Audio API） |
| 协作 | Node.js + Express 5 + Socket.IO 4.8 |
| 协议 | `shared/` 共享 DTO + Zod 校验 |

## 快速开始

```bash
# 终端 1 — 协作服务
cd server && npm install && npm run dev    # http://localhost:3001

# 终端 2 — 前端
cd client && npm install && npm run dev    # http://localhost:5173
```

## 功能概览

- **四色声音画笔**：蓝钢琴 / 橙吉他 / 绿鼓 / 红贝斯（图标 + 快捷键 1–4）
- **形状识别**：圆 → 循环乐句，直线 → 琶音，点 → 鼓点
- **活乐谱**：拖拽/旋转/拉伸线条实时改变音高、声像、速度
- **和谐模式**：五声 / 大调 / 自由音高
- **笔触粗细** → 音量
- **多人房间**：6 位码、`stroke:start/move/end` 增量同步、最多 10 人
- **投影模式**：`?mode=projection&room=XXXXXX`（详见 [docs/CONCERT_GUIDE.md](_media/CONCERT_GUIDE.md)）

## 目录

```
client/src/
  canvas/          Pixi 画板 + strokeCore
  audio/           Tone.js 引擎 + 调式量化
  collaboration/   CollabClient (Socket.IO)
  ui/              Toolbar、新手引导
  modes/           ProjectionBoard
server/src/
  middleware/      Zod 校验、限流
  roomManager.ts   房间 + 1h 空闲回收
shared/            events.ts + protocol.ts
docs/
  ARCHITECTURE.md
  CONCERT_GUIDE.md
  DEMO.md
```

## 生产部署

```bash
cd client && npm run build
cd ../server && npm run build && npm start
# 服务托管 client/dist 静态文件 + Socket.IO
```

## 无障碍

- 画笔按钮含 `aria-label` 与乐器 emoji
- 快捷键：`1–4` 切换画笔，`M` 静音
- 画布 `touch-action: none` 适配触摸设备
