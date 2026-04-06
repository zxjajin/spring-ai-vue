# AI Hub Frontend

基于 Vue 3 + Vite 的 AI 应用聚合前端，用统一的聊天式界面承载多场景能力，包括通用 AI 对话、智能客服、ChatPDF 和互动小游戏。

项目默认通过 `http://localhost:8080` 与后端服务通信，适合作为 Spring AI / RAG 类应用的前端展示层。

## 功能概览

- AI 聊天：支持文本输入、历史会话、多模态附件上传与流式回复。
- 智能客服：面向咨询场景的对话页，支持流式展示与历史回看。
- ChatPDF：支持上传 PDF、文档问答、会话恢复、引用来源展示和页码跳转。
- 哄哄模拟器：带原谅值推进机制的互动对话页面。
- 全局体验：支持深浅色主题、卡片式首页导航和响应式布局。

## ChatPDF 当前能力

ChatPDF 是当前项目里集成度最高的模块，前后端已经打通以下链路：

- 上传 PDF 后创建独立会话。
- 左侧使用 `pdf.js` 进行 PDF 预览。
- 右侧使用流式接口展示回答内容。
- 流式返回结束后，再请求详情接口补充引用来源。
- 支持显示引用页码、片段序号、相似度和来源摘要。
- 支持点击引用跳转页码。
- 支持“复制引用片段”。
- 支持“仅看本页问答”交互，为后续页内高亮和精确定位打基础。

当前已接入的详情接口：

- `GET /ai/pdf/chat/detail`

接口返回结构包含：

- `answer`
- `pageNumber`
- `chunkIndex`
- `snippet`
- `score`

## 技术栈

- Vue 3
- Vite
- Vue Router
- VueUse
- Pinia
- Naive UI
- Heroicons
- Marked
- DOMPurify
- highlight.js
- pdfjs-dist

## 目录结构

```text
src/
  assets/        静态资源与全局样式
  components/    通用组件
  router/        路由配置
  services/      接口请求封装
  stores/        状态管理
  utils/         工具函数
  views/         页面视图
```

主要页面：

- `src/views/Home.vue`：首页导航
- `src/views/AIChat.vue`：通用 AI 聊天
- `src/views/CustomerService.vue`：智能客服
- `src/views/ChatPDF.vue`：PDF 问答
- `src/views/GameChat.vue`：哄哄模拟器

## 运行环境

- Node.js 18+
- npm 9+
- 后端服务默认监听：`http://localhost:8080`

## 安装依赖

```bash
npm install
```

## 本地开发

```bash
npm run dev
```

启动后按 Vite 控制台输出地址访问。

## 生产构建

```bash
npm run build
```

## 后端接口约定

前端当前默认依赖以下接口：

- `/ai/chat`：通用 AI 聊天
- `/ai/history/*`：历史记录查询
- `/ai/game`：互动游戏聊天
- `/ai/service`：智能客服
- `/ai/pdf/upload/:chatId`：上传 PDF
- `/ai/pdf/file/:chatId`：下载 / 恢复 PDF
- `/ai/pdf/chat`：PDF 流式问答
- `/ai/pdf/chat/detail`：PDF 问答详情与引用来源

统一请求封装位置：

- `src/services/api.js`

## 开发说明

1. 先启动后端，再启动前端。
2. 如果新增场景，优先补充 `views`、`router` 和 `services`。
3. 如果调整接口地址，统一从 `src/services/api.js` 修改。
4. ChatPDF 后续若继续做页内高亮，优先在 `src/components/PDFViewer.vue` 上扩展，不建议回退到 iframe 方案。

## 当前状态

项目已经具备演示级可用能力，尤其适合展示：

- 聊天式 AI 应用聚合前端
- 流式响应展示
- 基于 PDF 的 RAG 问答交互
- 引用来源卡片与页码联动

如果继续迭代，优先建议补强：

- PDF 引用片段的页内高亮
- ChatPDF 的多页连续阅读体验
- 更细粒度的引用命中展示，例如 `sectionTitle`
- 更细的代码分包，减小大体积 chunk
