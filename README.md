# sub2api Playground · Image Generation

一个独立的图像生成 Playground,通过 sub2api 网关调用 OpenAI 兼容的图像
API。**与 sub2api 主仓零耦合**——主仓升级随便 pull,这里完全不受影响——
通过主仓的「自定义菜单 + iframe」机制嵌入。

> 不在主仓里改代码 = 上游永远不冲突。

## ✨ 功能

- **4 种 Endpoint 模式**:文生图(`/v1/images/generations`)、图生图
  (`/v1/images/edits`)、对话生图(`/v1/responses` + image_generation 工具,
  支持多轮记忆)、对话兼容(`/v1/chat/completions`)
- **聊天式工作台**:输入 prompt → user 气泡 → 等结果 → bot 气泡显示图,
  历史持久化到 IndexedDB
- **`↻ 继续编辑`**:任意一张已生成图,鼠标悬停就能一键变成参考图,自动切到
  图生图模式,你只需补一句修改描述
- **真对话上下文**(Responses API):带 `previous_response_id`,模型自己判断
  "新画 vs 编辑",ChatGPT 同款 UX
- **多图参考**:图生图模式支持上传多张(拖拽/点击/Ctrl+V 粘贴),
  自动按 OpenAI 规范用 `image[]` 数组提交
- **动态模型列表**:从 sub2api 的 `GET /v1/models` 拉真实可用模型,
  自动按"是否能出图"挑默认值(优先 `gpt-image-2`)
- **完整参数面板**:Size(1K/2K/4K 分组 + 自定义)、Quality
  (low/medium/high/auto)、Background(transparent/opaque/auto)、
  N(1–10)
- **调试面板**:折叠展开,看最后一次请求的原始 JSON 响应

## 🚀 本地开发

```bash
pnpm install
pnpm dev
```

打开 http://localhost:5174/。

第一次进:点右上角设置,或直接在左侧"接口配置"卡里填:

- **Base URL**: sub2api 后端地址,本地开发是 `http://localhost:8080`
- **API Key**: 在 sub2api 主站 → Keys 页面创建一个 key 后粘贴
- **Endpoint 模式**: 默认"文生图(images.generations)"
- **Model**: 填好 key 后会自动从 `/v1/models` 拉真实列表;首选
  `gpt-image-2`,没有就回落

> 配置全保存在浏览器 localStorage,刷新不丢。

## 🔗 接入 sub2api 主站(零侵入)

### 1. CORS 放行

sub2api 主站 → 管理员后台 → 系统设置 / 安全 → CORS,把 playground 的
部署 origin 加入 `allowed_origins`:

- 本地开发:`http://localhost:5174`
- 部署后:你的 CF Pages 域名,如 `https://sub2api-playground-image.pages.dev`

> 改完 CORS 通常需要重启 sub2api 后端才生效。

### 2. 自定义菜单

主站 → 管理员后台 → 自定义菜单 → 新建一项:

| 字段 | 值 |
|------|-----|
| Label | 图像生成 |
| URL | playground 的部署地址 |
| Visibility | user(所有登录用户可见)|

主站侧边栏会自动出现菜单项,点击后通过 `CustomPageView.vue` 用 iframe 嵌入。

## ☁️ 部署到 Cloudflare Pages

### 方式 A · Git 集成(推荐)

仓库 push 到 GitHub 后:

1. https://dash.cloudflare.com → **Workers & Pages** → **Create** → **Pages**
   → **Connect to Git**
2. 选 `sub2api-playground-image` 仓库
3. 构建配置:
   - **Build command**: `pnpm install && pnpm build`
   - **Build output directory**: `dist`
   - **Environment variables**: `NODE_VERSION` = `20`
4. 部署后得到 `https://<project>.pages.dev`,填到主站自定义菜单 URL

之后每次 `git push` 会自动重建。

### 方式 B · Wrangler 直传

```bash
pnpm build
npx wrangler pages deploy dist --project-name sub2api-playground-image
```

## 🛠️ Git 工作流

首次推送到 GitHub:

```bash
cd sub2api-playground-image

git init -b main
git add .
git commit -m "init: image generation playground"

# 在 GitHub 网页 https://github.com/new 建空仓库后:
git remote add origin https://github.com/<你的用户名>/sub2api-playground-image.git
git push -u origin main
```

日常迭代:

```bash
git add -A
git commit -m "feat: ..."  # 或 fix: / chore: / docs:
git push
```

如果接了 CF Pages 自动部署,push 完几十秒后 `*.pages.dev` 就更新了。

## 📁 项目结构

```
src/
├── App.vue                      主布局 + 顶级状态(form / responseId 等)
├── main.ts                      Vue 入口
├── types.ts                     类型定义 + 模型/尺寸/质量/背景预设
├── env.d.ts                     Vue + Vite 类型 shim
│
├── components/
│   ├── AppHeader.vue            sticky 顶栏
│   ├── SettingsCard.vue         接口配置卡(baseUrl / key / model / size / 等)
│   ├── ImageInputCard.vue       图生图模式的多图上传卡
│   ├── Workspace.vue            聊天式工作台 + 输入条 + 上下文徽标
│   └── DebugPanel.vue           折叠的原始响应查看器
│
├── composables/
│   ├── useApiConfig.ts          baseUrl/apiKey,持久化到 localStorage
│   ├── useModels.ts             从 /v1/models 拉真实模型列表
│   ├── useImageGen.ts           4 种 endpoint 模式的请求构建 + 响应解析
│   └── useHistory.ts            历史记录(IndexedDB,跨刷新保留)
│
└── styles/tailwind.css          基础样式 + 自定义组件类
```

## 🎯 关键设计决策

- **不修改 sub2api 主仓任何文件**——独立 git 仓库,主仓 `pull upstream/main`
  永远不会冲突
- **API key 用户自己粘贴 + 存浏览器 localStorage**——playground 是纯前端
  应用,没有自己的服务器,key 不离开用户浏览器
- **历史用 IndexedDB**——一张图常常 ~3MB(b64 PNG),localStorage 5MB 限额装不下;
  IndexedDB 容量基本无限
- **`response_format` 仅对 DALL-E 模型发**——GPT image 模型默认就返
  `b64_json`,显式发 `response_format` 会被严格上游拒
- **图生图首图用 `image`,多图用 `image[]`**——对齐 OpenAI 官方 curl
  示例的 multipart 字段命名
- **Responses 模式的 model 字段是"思考模型"**——不是 `gpt-image-2` 本身。
  出图由 image_generation 工具完成,这个跟 ChatGPT 应用底层一致

## 📜 License

playground 代码与 sub2api 主仓不共享,**MIT License**。

参考资料:[sub2api](https://github.com/Wei-Shaw/sub2api) ·
[OpenAI Images API](https://platform.openai.com/docs/guides/images-vision) ·
[OpenAI Responses API](https://platform.openai.com/docs/guides/migrate-to-responses)
