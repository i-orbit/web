# web 前端 CI/CD

## 目录

```
ci/
├── jenkinsfile          # 构建、推送 Harbor、部署 K8s
├── dockerfile           # Node 构建 + Nginx 运行
├── dockerfile.verify    # CI 校验镜像（npm ci + lint + test）
├── nginx.conf           # SPA 静态资源 + /healthz
└── k8s/
    ├── deployment.yaml
    ├── service.yaml
    ├── route.yaml
    └── kustomization.yaml
```

## Jenkins 前置条件

- 构建节点已安装 `docker`、`kubectl`、`kustomize`
- Harbor 凭据 ID：`harbor-credentials`
- 镜像仓库地址：Jenkins 全局环境变量 `HARBOR`（与 `authorization` 等模块流水线保持一致，需与 `ci/k8s/kustomization.yaml` 中的镜像地址匹配）
- K8s 命名空间：`orbit`
- 镜像拉取密钥：`harbor-secret`

## 流水线步骤

1. **Verify Frontend**：通过 `ci/dockerfile.verify` 构建校验镜像，在镜像内执行 `npm ci`、`npm run lint`、`npm test`
2. **Build Docker Image**：多阶段构建（Node 构建 `dist`，Nginx 运行）
3. **Push Harbor**：推送 `${VERSION}` 和 `latest`
4. **Deploy Kubernetes**：`kustomize edit set image` + `kubectl apply -k` + 重建 Pod

## 构建产物与 Nginx

- `npm run build` 使用 `web/.env.production`：
  - `VITE_AUTHORIZATION_URL=/authorization`
  - `VITE_API_BASE_URL=/api`
  - `VITE_OAUTH_CLIENT_ID=orbit-web`
- Nginx 只负责：
  - 静态资源与 SPA history 路由回退
  - `/assets/*` 长期缓存，`index.html` 不缓存
  - `/healthz` 供 k8s 探针使用
- 登录 Cookie 依赖同源：`/`（SPA）和 `/authorization`（授权服务器）必须由同一个网关 host 提供。

## 网关路由说明

`route.yaml` 是兜底路由（`PathPrefix /`）。按 Gateway API 最长前缀匹配：

| 路径 | 路由 |
|---|---|
| `/authorization` | `authorization` 模块的 HTTPRoute |
| `/iam` | `iam` 模块的 HTTPRoute |
| `/core` | `core` 模块的 HTTPRoute |
| `/api-docs` | `api-docs` 模块的 HTTPRoute |
| 其他（`/`、`/login`、`/assets/*`） | `web` 模块 |

**注意**：当前仓库里没有 `/api` 的网关路由，而前端生产配置是 `VITE_API_BASE_URL=/api`。需要二选一：

1. 在网关补 `/api` 路由到实际 API 服务；或
2. 修改 `web/.env.production` 的 `VITE_API_BASE_URL` 为已存在的路径（如 `/core`）；或
3. 放开 `ci/nginx.conf` 里注释的 `/api/` 反向代理，并填入实际服务地址。

同理，如果不想依赖统一网关的 `/authorization` 路由，可以放开 nginx 里注释的 `/authorization/` 反向代理；注意保留 `X-Forwarded-Proto`，授权服务器会用它决定登录 Cookie 是否加 `Secure`。

## 常见问题：npm ci 提示找不到 package-lock.json

`web/package-lock.json` 已提交且 `lockfileVersion: 3`。出现该错误通常不是文件缺失，而是
`npm ci` 运行时所在目录/容器工作区不对：

1. Jenkins 任务必须是 **Pipeline script from SCM**，仓库选 `web`，Script Path 为 `ci/jenkinsfile`，
   工作区根目录就是 `web` 仓库根目录。
2. 不要从父级 `orbit` 目录执行流水线或 `docker build`。
3. 手动构建也必须在 `web` 目录执行：`docker build -f ci/dockerfile .`。
4. Verify 阶段已改为通过 `ci/dockerfile.verify` 在 Docker 构建上下文内执行，
   不再依赖 `-v "$PWD":/app` 的 bind mount；同时增加了工作区预检。

如仍失败，Verify 阶段会打印当前目录和文件列表，可据此确认 Jenkins 检出路径。

## 手动构建

```bash
cd web
docker build --platform linux/amd64 -f ci/dockerfile -t orbit/web:0.0.1 .
```

手动校验（lint + test）：

```bash
cd web
docker build -f ci/dockerfile.verify -t orbit/web:verify .
```

## 手动部署

```bash
cd web/ci/k8s
kustomize edit set image 192.168.26.180/orbit/web=192.168.26.180/orbit/web:0.0.1
kubectl apply -k .
kubectl rollout status deployment/web -n orbit
```
