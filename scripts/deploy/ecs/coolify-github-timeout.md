# Coolify 拉 GitHub 超时（exit 128）

## 现象

```
fatal: unable to access 'https://github.com/liangmuxue/emall_platform_web.git/':
Failed to connect to github.com:443 after 130828 ms
```

发生在 **coolify-helper 容器内**；与「本机已 push 成功」无关，是 **ECS 到 GitHub 443 不稳定**（国内常见）。

## 路径 A：先上线商家（宿主机构建，推荐立刻做）

在 ECS 上执行（见同目录 `build-merchant-on-host.sh`）：

```bash
mkdir -p ~/apps
cd ~/apps
git clone --depth=1 -b main https://github.com/liangmuxue/emall_platform_web.git || true
cd emall_platform_web
chmod +x scripts/deploy/ecs/build-merchant-on-host.sh
./scripts/deploy/ecs/build-merchant-on-host.sh
```

若宿主机 `git clone` GitHub 也失败，先把仓库推到 **Gitee**，再：

```bash
export GIT_REMOTE=https://gitee.com/<你的用户名>/emall_platform_web.git
./scripts/deploy/ecs/build-merchant-on-host.sh
```

Nginx `www`：`location /` → `proxy_pass http://127.0.0.1:8081;`（`/api/` 仍走 8080）。

## 路径 B：继续用 Coolify 自动部署 → 换 Gitee 源

1. 在 [Gitee](https://gitee.com) 新建仓库 `emall_platform_web`（可与 GitHub 同名）。
2. 本机增加远程并推送（与 push GitHub 一样，可多试几次）：
   ```bash
   git remote add gitee https://gitee.com/<用户>/emall_platform_web.git
   git push gitee main
   ```
3. Coolify → **Sources** → 添加 **Private Git**（Gitee HTTPS + 私人令牌，或 Deploy Key）。
4. 商家应用改为从 **Gitee 仓库** 部署，Dockerfile 仍为根目录 **`Dockerfile.merchant`**，映射 **8081:80**。

Gitee 从国内 ECS/Docker 拉取通常比 GitHub 稳定。

## 路径 C：排查 Docker 内 GitHub（可选）

在 ECS 上对比宿主机与容器：

```bash
curl -sI --connect-timeout 10 https://github.com | head -1
docker run --rm curlimages/curl:8.5.0 -sI --connect-timeout 15 https://github.com | head -1
```

仅容器失败时，可尝试在 `/etc/docker/daemon.json` 增加 DNS（需重启 Docker，会短暂停容器）：

```json
{
  "dns": ["223.5.5.5", "119.29.29.29"]
}
```

成功后 Coolify 再 Deploy；仍失败则优先 **路径 B**。

## 商家应用 Coolify 配置核对

| 项         | 值                                  |
| ---------- | ----------------------------------- |
| Dockerfile | `Dockerfile.merchant`（仓库根目录） |
| 容器端口   | 80                                  |
| 映射       | `8081:80` 或 `127.0.0.1:8081:80`    |
