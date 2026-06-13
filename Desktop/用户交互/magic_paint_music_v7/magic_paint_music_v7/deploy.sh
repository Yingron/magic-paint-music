#!/bin/bash
set -e

# 魔法涂鸦交响团部署脚本

echo "=== 魔法涂鸦交响团部署 ==="

# 配置
APP_NAME="magic-paint-music"
REGISTRY="your-registry.com"
IMAGE_NAME="$REGISTRY/$APP_NAME"
TAG="latest"

# 步骤 1: 构建前端
echo "步骤 1: 构建前端..."
cd client
npm install
npm run build
cd ..

# 步骤 2: 构建后端
echo "步骤 2: 构建后端..."
cd server
npm install
npm run build
cd ..

# 步骤 3: 构建 Docker 镜像
echo "步骤 3: 构建 Docker 镜像..."
docker build -t $IMAGE_NAME:$TAG .

# 步骤 4: 推送镜像到仓库
echo "步骤 4: 推送镜像..."
docker push $IMAGE_NAME:$TAG

echo "=== 部署完成 ==="
echo "镜像已推送: $IMAGE_NAME:$TAG"
echo ""
echo "在服务器上运行:"
echo "  docker-compose up -d"
