# 短链接服务部署指南

## 项目结构

```
Duanlianjie/
├── src/
│   └── index.js      # Worker 主代码（包含 API 和管理界面）
├── package.json
└── wrangler.toml     # Cloudflare 配置文件
```

## 部署步骤

### 第一步：安装 Wrangler CLI

```bash
npm install
```

### 第二步：登录 Cloudflare

```bash
npx wrangler login
```
这会打开浏览器，授权 Wrangler 访问你的 Cloudflare 账户。

### 第三步：创建 KV 命名空间

```bash
npx wrangler kv:namespace create SHORTLINK_KV
```

执行后会输出类似这样的内容：
```
{ binding = "SHORTLINK_KV", id = "xxxx..." }
```

复制这个 `id`，然后修改 `wrangler.toml` 文件：

```toml
kv_namespaces = [
  { binding = "SHORTLINK_KV", id = "你刚才复制的id" }
]
```

### 第四步：修改管理密码

编辑 `wrangler.toml`，把 `ADMIN_PASSWORD` 改成你自己的密码：

```toml
[vars]
ADMIN_PASSWORD = "你的安全密码"
```

### 第五步：部署 Worker

```bash
npm run deploy
```

部署成功后会显示 Worker 的 URL，类似：
```
https://shortlink-worker.你的账户.workers.dev
```

### 第六步：绑定自定义域名

1. 打开 Cloudflare 控制台 → Workers & Pages
2. 点击你刚创建的 `shortlink-worker`
3. 进入 Settings → Triggers → Custom Domains
4. 添加自定义域名：`link.liuqingyun.top`

Cloudflare 会自动为这个域名配置 DNS 和 SSL。

## 使用方法

1. 访问 `https://link.liuqingyun.top`
2. 输入管理密码登录
3. 粘贴长网址，点击"生成短链接"
4. 得到类似 `https://link.liuqingyun.top/abc123` 的短链接

## 功能说明

- **随机生成**：6位字母数字组合
- **访问统计**：记录每个短链接的访问次数
- **管理界面**：查看、创建、删除短链接
- **密码保护**：管理操作需要密码验证

## 免费额度

Cloudflare Workers 免费套餐包含：
- 每天 100,000 次请求
- KV 存储 1GB
- 完全够个人使用！
