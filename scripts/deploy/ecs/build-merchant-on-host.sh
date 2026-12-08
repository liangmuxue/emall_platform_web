#!/usr/bin/env bash
# 在 ECS 宿主机上构建商家前端容器（不经过 Coolify 拉 GitHub）。
# 适用：Coolify helper 容器内 github.com:443 超时，但宿主机 git/docker 可用。
#
# 用法（SSH 登录 emall@ECS 后）：
#   chmod +x scripts/deploy/ecs/build-merchant-on-host.sh
#   ./scripts/deploy/ecs/build-merchant-on-host.sh
#
# 环境变量（可选）：
#   REPO_DIR     代码目录，默认 ~/apps/emall_platform_web
#   GIT_REMOTE   克隆地址，默认 GitHub；国内可先 export GIT_REMOTE=https://gitee.com/<你>/emall_platform_web.git
#   IMAGE_TAG    默认 emall-merchant:latest
#   HOST_PORT    默认 8081

set -euo pipefail

REPO_DIR="${REPO_DIR:-$HOME/apps/emall_platform_web}"
GIT_REMOTE="${GIT_REMOTE:-https://github.com/liangmuxue/emall_platform_web.git}"
IMAGE_TAG="${IMAGE_TAG:-emall-merchant:latest}"
CONTAINER_NAME="${CONTAINER_NAME:-emall-merchant}"
HOST_PORT="${HOST_PORT:-8081}"
BRANCH="${BRANCH:-main}"

clone_or_update() {
  if [[ -d "$REPO_DIR/.git" ]]; then
    echo "==> 更新已有仓库: $REPO_DIR"
    git -C "$REPO_DIR" fetch origin "$BRANCH" --depth=1
    git -C "$REPO_DIR" checkout "$BRANCH"
    git -C "$REPO_DIR" reset --hard "origin/$BRANCH"
  else
    echo "==> 克隆 $GIT_REMOTE"
    mkdir -p "$(dirname "$REPO_DIR")"
    local n=0
    until git clone --depth=1 -b "$BRANCH" "$GIT_REMOTE" "$REPO_DIR"; do
      n=$((n + 1))
      if [[ $n -ge 8 ]]; then
        echo "ERROR: git clone 失败 8 次。可改用 Gitee: export GIT_REMOTE=https://gitee.com/<用户>/emall_platform_web.git"
        exit 1
      fi
      echo "重试 clone ($n/8)..."
      sleep 5
      rm -rf "$REPO_DIR"
    done
  fi
}

echo "==> 检查 Docker"
docker version >/dev/null

clone_or_update

echo "==> 宿主机构建 dist（避免 Docker 内 pnpm 超时）"
if ! command -v pnpm >/dev/null 2>&1; then
  corepack enable
  corepack prepare pnpm@latest --activate
fi
export NPM_CONFIG_FETCH_TIMEOUT=900000
# 与 Dockerfile.merchant 相同：跳过会编译未安装包的根 postinstall。
node -e "const fs=require('fs'); const f=process.argv[1]; const p=JSON.parse(fs.readFileSync(f,'utf8')); delete p.scripts.postinstall; fs.writeFileSync(f, JSON.stringify(p));" "$REPO_DIR/package.json"
pnpm -C "$REPO_DIR" install --frozen-lockfile --filter "@vben/web-merchant..." --filter "@vben/vite-config..."
pnpm -C "$REPO_DIR" -r --filter "@vben/web-merchant..." --filter "@vben/vite-config..." run --if-present stub
pnpm -C "$REPO_DIR" -F @vben/web-merchant run build

echo "==> 打包 Nginx 镜像（Dockerfile.merchant.static）"
docker build -f "$REPO_DIR/Dockerfile.merchant.static" -t "$IMAGE_TAG" "$REPO_DIR"

echo "==> 启动容器 ${CONTAINER_NAME} on 127.0.0.1:${HOST_PORT}"
docker stop "$CONTAINER_NAME" 2>/dev/null || true
docker rm "$CONTAINER_NAME" 2>/dev/null || true
docker run -d \
  --name "$CONTAINER_NAME" \
  --restart unless-stopped \
  -p "127.0.0.1:${HOST_PORT}:80" \
  "$IMAGE_TAG"

echo "==> 自检"
curl -fsSI "http://127.0.0.1:${HOST_PORT}/" | head -5
echo "OK. Nginx 将 www 的 location / 反代到 http://127.0.0.1:${HOST_PORT}"