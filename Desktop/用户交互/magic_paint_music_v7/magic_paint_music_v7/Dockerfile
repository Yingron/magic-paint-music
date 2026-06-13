# 多阶段构建：第一阶段 - 编译前端
FROM node:20-alpine AS frontend-build

WORKDIR /app

# 复制共享依赖和客户端代码
COPY shared/ ./shared/
COPY client/ ./client/

# 安装共享依赖和客户端依赖
RUN cd shared && npm install && cd ../client && npm install

# 编译前端
RUN cd client && npm run build

# 第二阶段 - 编译后端
FROM node:20-alpine AS backend-build

WORKDIR /app

# 复制共享依赖和服务端代码
COPY shared/ ./shared/
COPY server/ ./server/

# 安装共享依赖和服务端依赖
RUN cd shared && npm install && cd ../server && npm install

# 编译服务端
RUN cd server && npm run build

# 第三阶段 - 生产镜像
FROM node:20-alpine AS production

WORKDIR /app

# 设置环境变量
ENV NODE_ENV=production
ENV PORT=3001

# 复制编译后的服务端代码
COPY --from=backend-build /app/server/dist ./server/dist
COPY --from=backend-build /app/server/node_modules ./server/node_modules
COPY --from=backend-build /app/shared ./shared

# 复制编译后的前端静态文件
COPY --from=frontend-build /app/client/dist ./client/dist

# 复制服务端入口文件
COPY server/package.json ./server/package.json

# 创建非 root 用户以提高安全性
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
RUN chown -R appuser:appgroup /app
USER appuser

# 暴露端口
EXPOSE 3001

# 启动命令
CMD ["node", "server/dist/index.js"]
