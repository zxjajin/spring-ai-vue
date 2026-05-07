# Spring AI Vue Portal

基于 Vue 3 + Vite 的 Spring AI 前端门户，用于集中展示通用 AI 聊天、智能客服、文档知识库问答和互动对话游戏等能力。项目默认连接本地后端服务 `http://localhost:8080`，适合作为 Spring AI、RAG 和文档问答应用的演示前端。

## 功能概览

- **应用门户**：首页提供统一入口，快速进入不同 AI 应用场景。
- **通用 AI 聊天**：支持会话消息发送、历史记录读取和流式回答展示。
- **智能客服**：面向咨询场景的客服式问答页面。
- **文档知识库问答**：支持 PDF、Markdown、DOCX 上传、预览、问答、引用来源展示、引用定位和文档管理。
- **互动对话游戏**：提供轻量对话式游戏体验。
- **全局体验**：支持深浅色主题、响应式布局和消息复制提示。

## 文档问答能力

文档问答页面当前路由为 `/chat-pdf`，组件文件仍为 `src/views/ChatPDF.vue`，但页面能力已经扩展为多格式 `ChatDocument`。当前采用“一个 `chatId` 绑定一个当前文档”的单文档会话设计。

### 支持的文件类型

| 类型 | 能力 |
| --- | --- |
| PDF | 上传、恢复预览、页码跳转、引用页定位 |
| Markdown | 上传、渲染预览、复制原文、按标题或内容片段定位引用 |
| DOCX | 上传、恢复文件流、前端解析预览、复制解析文本、按段落或内容片段定位引用 |

不支持的文件类型会提示用户当前仅支持 PDF、Markdown 和 DOCX。

### 回答模式

文档问答支持 `answerMode` 参数，默认值为 `interview`。

| 模式 | value | 说明 |
| --- | --- | --- |
| 面试模式 | `interview` | 保留资料原文风格，整理为适合面试口述的回答 |
| 严格模式 | `strict` | 只根据资料回答，不做额外补充 |
| 解释模式 | `explain` | 在资料依据上补充通用工程解释 |

前端默认使用 detail 接口完成文档问答，一次请求返回 `answer` 与 `references/citations`，避免同一次提问同时调用 `/chat` 和 `/chat/detail`。

### 引用与复制

- 引用展示优先使用 `references`，为空时兼容 `citations`。
- 引用卡片支持来源名称、文件名、文件类型、页码、标题路径、段落序号、分片序号、相关度和内容片段等信息。
- PDF 引用支持点击跳转页码。
- Markdown / DOCX 引用会尽量根据标题、段落序号或内容关键字滚动到左侧预览附近，并短暂高亮。
- 支持复制 AI 回答、代码块、引用片段、Markdown 原文和 DOCX 解析文本。
- 复制逻辑统一封装在 `src/utils/clipboard.js`，兼容 `navigator.clipboard` 不可用的场景。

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
- mammoth
- Sass

## 目录结构

```text
src/
  assets/        静态资源与全局样式
  components/    通用组件
  router/        路由配置
  services/      后端接口封装
  stores/        状态管理
  utils/         工具函数
  views/         页面视图
```

主要页面：

- `src/views/Home.vue`：应用门户首页
- `src/views/AIChat.vue`：通用 AI 聊天
- `src/views/CustomerService.vue`：智能客服
- `src/views/ChatPDF.vue`：文档知识库问答
- `src/views/GameChat.vue`：互动对话游戏

核心组件：

- `src/components/ChatMessage.vue`：聊天消息渲染、AI 回答复制、代码块复制
- `src/components/PDFViewer.vue`：PDF 预览与页码跳转
- `src/components/MarkdownViewer.vue`：Markdown 预览、原文复制、引用定位高亮
- `src/components/DocxViewer.vue`：DOCX 解析预览、文本复制、引用定位高亮
- `src/components/ReferenceList.vue`：引用来源展示、折叠、选中、复制和定位入口

接口封装集中在 `src/services/api.js`。

## 环境要求

- Node.js 18+
- npm 9+
- 后端服务默认地址：`http://localhost:8080`

## 快速开始

安装依赖：

```bash
npm install
```

本地开发：

```bash
npm run dev
```

启动后根据 Vite 控制台输出访问页面。

生产构建：

```bash
npm run build
```

预览构建产物：

```bash
npm run preview
```

> `mammoth` 浏览器包可能触发 Vite 的 `eval` 警告，PDF worker 和文档预览相关 chunk 也可能触发体积警告；这些警告不代表构建失败。

## 后端接口约定

### 通用接口

- `POST /ai/chat`：通用 AI 聊天
- `GET /ai/history/{type}`：历史会话列表
- `GET /ai/history/{type}/{chatId}`：历史消息
- `GET /ai/service`：智能客服问答
- `GET /ai/game`：互动游戏问答

### 文档问答接口

- `POST /ai/document/upload/{chatId}`：上传 PDF / Markdown / DOCX
- `GET /ai/document/file/{chatId}`：恢复当前会话原始文件流
- `DELETE /ai/document/{chatId}/file?fileName=xxx`：删除当前文档知识库
- `GET /ai/document/chat/detail?prompt=xxx&chatId=xxx&answerMode=interview`：文档问答详情，返回 `answer` 和引用
- `GET /ai/document/chat?prompt=xxx&chatId=xxx&answerMode=interview`：文档流式问答接口，当前默认问答流程不调用

### 旧 PDF 兼容接口

前端保留旧 PDF API fallback，便于兼容历史会话：

- `POST /ai/pdf/upload/{chatId}`
- `GET /ai/pdf/file/{chatId}`
- `DELETE /ai/pdf/{chatId}/file?fileName=xxx.pdf`
- `GET /ai/pdf/chat/detail?prompt=xxx&chatId=xxx&answerMode=interview`
- `GET /ai/pdf/chat?prompt=xxx&chatId=xxx&answerMode=interview`

### 文件恢复响应头

`GET /ai/document/file/{chatId}` 建议返回：

- `X-File-Name`
- `X-File-Type`
- `Content-Type`
- `Content-Disposition`

前端会优先根据 `X-File-Type` 识别文件类型，再根据 `Content-Type` 和文件名后缀兜底识别 `pdf`、`markdown` 或 `docx`。

## 测试建议

- 首页入口和各页面路由是否正常。
- 通用 AI 聊天是否能发送消息并接收流式回答。
- 智能客服和互动游戏页面是否能正常问答。
- PDF / Markdown / DOCX 上传后是否能显示当前文件并打开预览。
- 文档问答是否只请求 detail 接口，并能展示回答和引用来源。
- 带 `pageNumber` 的 PDF 引用是否能跳转到对应页码。
- Markdown / DOCX 引用是否能尽量定位到对应标题、段落或内容片段。
- 复制 AI 回答、代码块、引用片段、Markdown 原文和 DOCX 文本时是否出现 Toast 提示。
- 删除当前文档后，文件、预览和引用来源是否清空。
- 上传不支持的文件类型时是否展示清晰提示。

## 当前状态

项目已具备演示级可用能力，重点能力集中在文档知识库问答页面。后续可继续增强 PDF 引用片段页内高亮、Markdown / DOCX 更精细的段落锚点定位、文档预览依赖按需拆包，以及更细粒度的引用命中展示和评分解释。
