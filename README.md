# Spring AI 多格式文档 RAG 问答系统前端

Document Chat v2.1.1：多格式文档问答 + 流式回答 + 引用展示 + 体验修复版。

本项目是 **Spring AI 多格式文档 RAG 问答系统前端**，主要对接后端项目 [spring-ai](https://gitee.com/HiAJin/spring-ai)。前端仓库地址为 [spring-ai-vue](https://gitee.com/HiAJin/spring-ai-vue)。

项目保留普通聊天、AI 客服、AI 游戏等基础 AI 页面，但当前核心能力集中在 Document Chat：面向 PDF / Markdown / DOCX 的文档上传、预览、Document RAG 问答、流式回答、references/citations 引用展示、历史会话恢复和暗色模式适配。

## 功能特性

### 多格式文档上传

- 支持 PDF 上传。
- 支持 Markdown / md 上传。
- 支持 DOCX 上传。
- 当前采用一个 `chatId` 绑定一个当前文档的会话模型。

### 多格式文档预览

- PDF 使用 `PDFViewer` 预览，支持页码跳转。
- Markdown 使用 `MarkdownViewer` 渲染，支持原文复制和引用定位。
- DOCX 使用 `DocxViewer` + `mammoth` 解析预览，支持解析文本复制。
- 历史会话打开后会尽量恢复对应文档预览。

### Document RAG 问答

- 优先使用通用 `/ai/document/**` 接口。
- 保留旧 `/ai/pdf/**` fallback，用于兼容早期 ChatPDF 历史数据。
- 支持 `answerMode` 三种模式：
  - `interview`：面试模式，整理为适合口述的回答。
  - `strict`：严格模式，只根据资料回答。
  - `explain`：解释模式，在资料依据上补充工程解释。
- 支持 `references / citations` 展示。
- 支持引用复制、引用定位、引用卡片折叠 / 展开。
- Markdown / DOCX 没有 `pageNumber` 时，仍可通过 `sectionTitle`、`headingPath`、`paragraphIndex`、`chunkIndex` 展示引用位置。

前端支持“流式回答”和“引用模式”两种问答方式。开启流式回答时调用 `/ai/document/chat`，通过 `fetch` + `ReadableStream` 逐段展示 answer；关闭流式回答时调用 `/ai/document/chat/detail`，一次性返回 answer 与 `references/citations`。前端不会在同一次正常提问中同时调用 stream 和 detail，避免重复生成回答。

### 流式回答

- 开启“流式回答”时调用 `GET /ai/document/chat`。
- 使用 `fetch` + `ReadableStream` 逐 chunk 输出 answer。
- 支持停止生成。
- 流式失败时才 fallback 到 detail 接口。
- 正常提问不会同一次同时调用 stream 和 detail，避免重复生成。
- Document Chat 不调用普通聊天接口 `/ai/chat`。

### 历史会话

- 支持加载历史问答。
- 修复旧 RAG prompt 污染展示，尽量只展示用户原始问题。
- 打开历史会话后聊天区自动滚动到底部。
- 使用独立聊天滚动容器 + `bottomAnchorRef` 底部哨兵元素 + 异步补滚机制，优化长对话定位体验。
- 支持恢复历史会话对应的文档预览。

### 体验优化

- 页面级 Toast 替代浏览器 `alert`。
- Toast 限定在文档问答主工作区，避免提示跑到全局页面边缘。
- Toast 位置修复。
- 暗色模式适配。
- 中文乱码修复。
- 右侧聊天区独立滚动。
- 支持 AI 回答复制、代码块复制、引用复制。
- 支持 Markdown 原文复制和 DOCX 解析文本复制。

## 技术栈

- Vue 3
- Vite
- JavaScript
- Vue Router
- VueUse
- Pinia
- Naive UI
- Heroicons
- marked
- DOMPurify
- highlight.js
- mammoth
- pdfjs-dist / PDF preview 相关组件
- Fetch ReadableStream
- CSS variables / dark mode
- Clipboard API + fallback
- Sass

## 页面功能说明

### 首页

`src/views/Home.vue`

提供前端应用入口，保留普通聊天、AI 客服、AI 游戏和 Document Chat 的导航。

### 普通 AI 聊天

`src/views/AIChat.vue`

用于普通 AI 对话，支持消息发送、历史记录读取和流式回答展示。

### AI 智能客服

`src/views/CustomerService.vue`

面向咨询场景的客服式问答页面。

### AI 游戏

`src/views/GameChat.vue`

保留对话式游戏场景，用于展示非文档类 AI 交互。

### Document Chat

`src/views/ChatPDF.vue`

当前核心页面。文件名和路由仍沿用早期 `ChatPDF` 命名，但实际能力已经演进为多格式 Document Chat：

- 上传 PDF / Markdown / DOCX。
- 恢复历史文档文件流。
- 左侧文档预览，右侧问答面板。
- 支持流式回答开关。
- 支持停止生成。
- 支持 answerMode 模式切换。
- 支持 references/citations 引用展示。
- 支持引用复制、定位、折叠 / 展开。
- 支持文档删除和重新上传。
- 支持 Toast、暗色模式、独立滚动容器和底部补滚。

## 接口对接说明

后端默认地址：`http://localhost:8080`。

### 通用文档接口

`POST /ai/document/upload/{chatId}`

上传 PDF / Markdown / DOCX。

`GET /ai/document/chat?prompt=xxx&chatId=xxx&answerMode=interview`

文档流式问答接口，流式回答开启时调用，返回文本流。

`GET /ai/document/chat/detail?prompt=xxx&chatId=xxx&answerMode=interview`

文档详细问答接口，流式回答关闭时调用，返回 `answer` + `references/citations`。

`GET /ai/document/file/{chatId}`

恢复历史会话文档预览。

`DELETE /ai/document/{chatId}/file?fileName=xxx`

删除当前会话文档。

### 旧 PDF fallback

为兼容早期 ChatPDF 历史数据，前端保留以下旧 PDF fallback：

- `POST /ai/pdf/upload/{chatId}`
- `GET /ai/pdf/chat`
- `GET /ai/pdf/chat/detail`
- `GET /ai/pdf/file/{chatId}`
- `DELETE /ai/pdf/{chatId}/file`

### 通用 AI 接口

- `POST /ai/chat`：普通 AI 聊天。
- `GET /ai/history/{type}`：历史会话列表。
- `GET /ai/history/{type}/{chatId}`：历史消息。
- `GET /ai/service`：智能客服问答。
- `GET /ai/game`：AI 游戏问答。

说明：Document Chat 的文档问答流程使用 `/ai/document/chat` 或 `/ai/document/chat/detail`，不调用普通聊天 `/ai/chat`。

## 流式回答与引用模式

当前后端有两类 Document RAG 问答接口：

1. `/ai/document/chat`
   - 返回文本流，后端形态为 `Flux<String>`。
   - 适合快速显示 answer。
   - 当前不稳定同步返回 references。

2. `/ai/document/chat/detail`
   - 返回 JSON。
   - 包含 `answer` + `references/citations`。
   - 不是流式接口。

因此前端当前设计为：

- 开启“流式回答”：
  - 只走 `/ai/document/chat`。
  - 使用 `ReadableStream` 逐段展示 answer。
  - 不自动请求 detail，避免同一问题重复调用模型。
  - 只有流式请求失败时才 fallback 到 detail。

- 关闭“流式回答”：
  - 只走 `/ai/document/chat/detail`。
  - 展示完整 answer 和 references/citations。

当前版本没有实现、也不声称实现“流式 answer + references 同请求返回”。该能力计划在后续 v2.2 通过后端 SSE `stream-detail` 实现。

## 本地启动步骤

安装依赖：

```bash
npm install
```

启动开发服务：

```bash
npm run dev
```

生产构建：

```bash
npm run build
```

预览构建产物：

```bash
npm run preview
```

## 环境配置

前端默认对接后端服务：

```text
http://localhost:8080
```

当前接口基础地址在 `src/services/api.js` 中配置为：

```js
const BASE_URL = 'http://localhost:8080'
```

如果需要使用 Vite proxy，可以按需在 `vite.config.js` 或 `vite.config.ts` 中增加类似配置：

```js
server: {
  proxy: {
    '/ai': {
      target: 'http://localhost:8080',
      changeOrigin: true
    }
  }
}
```

## 构建说明

执行：

```bash
npm run build
```

构建过程包含类型检查和 Vite 生产构建。当前项目中 `mammoth` 浏览器包可能触发 Vite 的 `eval` warning，PDF worker 和文档预览相关 chunk 也可能触发 chunk size warning。这些警告不代表构建失败。

## 版本迭代记录

### v1.0

基础页面，普通聊天、AI 客服、AI 游戏。

### v1.5

ChatPDF，PDF 上传、问答、引用展示。

### v2.0

PDF RAG 引用增强，支持 `references/citations` 展示、复制、页码跳转。

### v2.1

Document Chat：

- 支持 PDF / Markdown / DOCX。
- 支持 `/ai/document/**`。
- 支持 Markdown / DOCX 预览。
- 支持 answerMode。
- 支持历史文档恢复。

### v2.1.1

接入 `/ai/document/chat` 流式回答、流式回答开关、停止生成、历史会话滚到底、`bottomAnchorRef` 补滚、Toast 替代 alert、Toast 位置修复、中文乱码修复、暗色模式适配。

## 常见问题

### 1. 为什么流式回答没有引用？

因为 `/ai/document/chat` 当前返回文本流，引用主要在 `/ai/document/chat/detail` 中返回。为避免重复调用模型，流式模式不自动请求 detail。

### 2. 如何查看引用？

关闭“流式回答”，使用 detail 模式，即可展示 `references/citations`。

### 3. Markdown / DOCX 为什么没有页码？

Markdown / DOCX 天然没有 PDF 页码，前端使用 `sectionTitle`、`headingPath`、`paragraphIndex`、`chunkIndex` 展示位置。

### 4. 为什么 DOCX 构建有 mammoth eval warning？

`mammoth` 浏览器包内部使用 `eval`，当前不影响构建结果。

### 5. 为什么有 Vite chunk size warning？

Vite 构建产物较大，主要来自文档预览依赖，可后续通过动态 import 优化。

## 简历亮点

前端实现多格式文档 RAG 问答交互，支持 PDF / Markdown / DOCX 预览、流式回答、answerMode 模式切换、引用来源展示与复制、历史会话恢复和暗色主题适配；通过独立滚动容器、`bottomAnchorRef` 底部哨兵元素和异步补滚机制优化长对话定位体验，并使用页面级 Toast 替代阻塞式弹窗，提升文档问答可用性。
