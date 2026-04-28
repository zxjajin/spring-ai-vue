# Spring AI Vue

基于 Vue 3 + Vite 的 Spring AI 前端项目，提供统一的 AI 应用入口，包含通用 AI 聊天、智能客服、文档知识库问答和 AI 游戏等页面。

项目默认连接本地后端服务 `http://localhost:8080`，适合作为 Spring AI / RAG 应用的前端展示层。

## 功能概览

- 通用 AI 聊天：支持文本输入、历史会话和流式回复。
- 智能客服：面向咨询场景的客服式问答页面。
- 文档知识库问答：支持 PDF、Markdown、DOCX 上传、预览、问答、引用来源展示、复制和文档管理。
- AI 游戏：提供互动式对话游戏体验。
- 全局体验：支持深浅色主题、首页导航和响应式布局。

## 文档知识库问答

文档问答页面仍沿用路由和文件名 `ChatPDF.vue`，页面能力已经演进为多格式 `ChatDocument`。当前采用“一个 `chatId` 绑定一个当前文档”的单文件会话设计。

### 文件支持

- PDF：上传、恢复预览、页码跳转、引用页跳转。
- Markdown：上传、渲染预览、复制原文、按标题或内容片段定位引用。
- DOCX：上传、后端恢复文件流、前端通过 `mammoth` 解析预览、复制解析文本、按段落或内容片段定位引用。

不支持的文件类型会提示：

```text
暂不支持该文件类型，目前仅支持 PDF、Markdown、DOCX。
```

### 问答模式

文档问答支持 `answerMode` 参数，默认 `interview`。

| 中文模式 | value | 说明 |
| --- | --- | --- |
| 面试模式 | `interview` | 保留资料原文风格，整理成适合面试口述的回答 |
| 严格模式 | `strict` | 只根据资料回答，不做额外补充 |
| 解释模式 | `explain` | 在资料依据上补充通用工程解释 |

前端默认使用 detail 接口完成问答，请求一次即可返回 `answer + references/citations`，避免同一次提问同时调用 `/chat` 和 `/chat/detail`。

### 回答体验

- 用户发送问题后立即显示 assistant 等待态，提示“正在检索文档 / 正在生成回答”。
- detail 接口返回后用正式回答替换等待态，失败时替换为错误提示。
- 发送中会禁用发送按钮，避免重复提交。
- AI answer 渲染前会压缩连续空行并清理行尾空格，让解释模式内容更紧凑。
- 历史会话打开后、发送新问题后、回答和引用渲染后，右侧聊天区域会自动滚动到底部。

### 引用来源

引用展示优先使用 `references`，为空时兼容 `citations`。

每条引用会尽量展示：

- `sourceLabel`
- `fileName`
- `fileType`
- `pageNumber`
- `questionTitle`
- `sectionTitle`
- `headingPath`
- `paragraphIndex`
- `chunkIndex`
- `score`
- `content` / `snippet`

引用卡片体验：

- Markdown 引用展示和复制会清洗 `##`、`**`、`>`、列表前缀、代码块围栏等 Markdown 符号。
- PDF / DOCX 引用只做空白 normalize，避免过度清洗。
- 引用默认最多显示 5 行或约 260 字，支持逐条展开和收起。
- 相关性统一展示为 `相关度`、`距离` 或 `分数`，避免同屏混用“相似度 1.170”和“相似度 93.9%”。
- PDF 引用支持点击跳转页码。
- Markdown / DOCX 引用会优先根据标题、段落序号或内容关键字滚动到左侧预览附近，并短暂高亮。
- 无法精确定位时会用 Toast 提示用户可复制后在文档中搜索。

### 复制和提示

复制能力：

- 复制 AI 回答全文。
- 复制代码块。
- 复制引用片段。
- 复制 Markdown 原文。
- 复制 DOCX 解析文本。

复制逻辑统一使用 `src/utils/clipboard.js`，兼容 `navigator.clipboard` 不可用的场景。文档问答页面使用非阻塞 Toast 提示复制成功、复制失败和引用定位结果，不再使用浏览器 `alert` 阻塞页面。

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

- `src/views/Home.vue`：首页导航
- `src/views/AIChat.vue`：通用 AI 聊天
- `src/views/CustomerService.vue`：智能客服
- `src/views/ChatPDF.vue`：文档知识库问答
- `src/views/GameChat.vue`：AI 游戏聊天

核心组件：

- `src/components/ChatMessage.vue`：聊天消息渲染、AI 回答复制、代码块复制
- `src/components/PDFViewer.vue`：PDF 预览与页码跳转
- `src/components/MarkdownViewer.vue`：Markdown 预览、原文复制、引用定位高亮
- `src/components/DocxViewer.vue`：DOCX 解析预览、文本复制、引用定位高亮
- `src/components/ReferenceList.vue`：引用来源展示、折叠、选中、复制和定位入口

接口封装：

- `src/services/api.js`

## 运行环境

- Node.js 18+
- npm 9+
- 后端服务默认地址：`http://localhost:8080`

## 安装依赖

```bash
npm install
```

## 本地开发

```bash
npm run dev
```

启动后按 Vite 控制台输出的地址访问页面。

## 生产构建

```bash
npm run build
```

`mammoth` 浏览器包可能触发 Vite 的 `eval` 警告，PDF worker 和文档预览相关 chunk 也可能触发体积警告；这些警告不代表构建失败。

## 预览构建产物

```bash
npm run preview
```

## 后端接口约定

### 通用接口

- `POST /ai/chat`：通用 AI 聊天
- `GET /ai/history/{type}`：历史会话列表
- `GET /ai/history/{type}/{chatId}`：历史消息
- `GET /ai/service`：智能客服问答
- `GET /ai/game`：AI 游戏问答

### 文档问答接口

- `POST /ai/document/upload/{chatId}`：上传 PDF / Markdown / DOCX
- `GET /ai/document/file/{chatId}`：恢复当前会话原始文件流
- `DELETE /ai/document/{chatId}/file?fileName=xxx`：删除当前文档知识库
- `GET /ai/document/chat/detail?prompt=xxx&chatId=xxx&answerMode=interview`：文档问答详情，返回 answer 和引用
- `GET /ai/document/chat?prompt=xxx&chatId=xxx&answerMode=interview`：文档流式问答接口，当前默认问答不调用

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

前端会优先根据 `X-File-Type`，再根据 `Content-Type` 和文件名后缀识别：

- `pdf`
- `md` / `markdown`
- `docx`

## 历史记录兼容

后端 RAG v2.1 已修复内部 Prompt 污染聊天历史问题。前端仍对旧历史做展示兼容：如果 user 消息包含 `用户原始问题：`、`检索到的资料片段：`、`回答原则：`、`片段 1` 等旧模板内容，会尽量提取真实用户问题展示。

新请求只展示用户原始输入，不会在用户消息中展示 `answerMode`、检索片段或 Prompt 模板。

## 测试建议

### 基础页面

- 首页导航是否正常。
- 普通 AI 聊天是否能发送并接收流式回复。
- 智能客服和 AI 游戏页面是否能正常问答。

### 文档知识库问答

- 上传 PDF 后能显示当前文件、打开 PDF 预览。
- PDF 问答只请求 detail 接口，并能展示 answer 和 references/citations。
- 发送问题后立即出现 assistant loading，回答返回后替换为正式回答。
- 点击带 `pageNumber` 的引用能跳转 PDF 页码。
- 上传 Markdown 后能渲染标题、列表、代码块、引用块、表格。
- Markdown 问答后引用能尽量滚动到对应标题或内容附近，并短暂高亮。
- 上传 DOCX 后能解析段落、标题、表格并预览。
- DOCX 问答后引用能尽量滚动到对应段落、章节或内容附近，并短暂高亮。
- answerMode 三种模式切换后，新提问携带对应英文 value。
- 历史记录中的 user 消息只展示原始问题，打开历史后聊天区默认滚动到底部。
- 复制 AI 回答、复制代码块、复制引用片段、复制 Markdown 原文、复制 DOCX 文本均可用，并显示 Toast。
- 删除当前文档后，当前文件、预览和引用来源清空。
- 上传不支持的文件类型时展示清晰提示。

## 当前状态

项目已具备演示级可用能力，重点能力集中在文档知识库问答页面。后续可继续增强：

- PDF 引用片段页内高亮。
- Markdown / DOCX 更精细的段落锚点定位。
- 文档预览相关依赖按需拆包。
- 更细粒度的引用命中展示和评分解释。
