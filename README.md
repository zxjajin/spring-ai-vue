# Spring AI Vue

基于 Vue 3 + Vite 的 Spring AI 前端项目，提供统一的 AI 应用入口，包含通用 AI 聊天、智能客服、ChatPDF 文档问答和互动游戏等页面。

项目默认连接本地后端服务 `http://localhost:8080`，适合作为 Spring AI / RAG 应用的前端展示层。

## 功能概览

- 通用 AI 聊天：支持文本输入、历史会话和流式回复。
- 智能客服：面向咨询场景的客服式问答页面。
- ChatPDF：支持 PDF 上传、当前 PDF 管理、PDF 预览、文档问答、引用来源展示和页码跳转。
- AI 游戏：提供互动式对话游戏体验。
- 全局体验：支持深浅色主题、首页导航和响应式布局。

## ChatPDF 能力

ChatPDF 当前采用“一个 chatId 绑定一个当前 PDF”的设计。

- 上传 PDF 后创建或复用当前 PDF 会话。
- 当前会话已有 PDF 时，重新上传会提示确认，并替换该会话的 PDF 知识库。
- 页面展示当前 PDF 文件名。
- 支持删除当前 PDF 知识库。
- 支持恢复历史 PDF 会话和聊天内容。
- 使用 `pdf.js` 渲染 PDF 预览。
- 问答使用流式接口展示回答。
- 回答结束后请求详情接口补充引用来源。
- 引用来源优先使用 `references`，为空时兼容 `citations`。
- 引用项展示文件名、页码、片段序号、内容和相似度。
- 点击带页码的引用可跳转到 PDF 对应页。
- 无引用时展示友好空状态提示。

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
- `src/views/ChatPDF.vue`：PDF 文档问答
- `src/views/GameChat.vue`：AI 游戏聊天

核心组件：

- `src/components/ChatMessage.vue`：聊天消息渲染
- `src/components/PDFViewer.vue`：PDF 预览与页码跳转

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

## 预览构建产物

```bash
npm run preview
```

## 后端接口约定

前端当前依赖以下接口：

- `POST /ai/chat`：通用 AI 聊天
- `GET /ai/history/{type}`：历史会话列表
- `GET /ai/history/{type}/{chatId}`：历史消息
- `GET /ai/service`：智能客服问答
- `GET /ai/game`：AI 游戏问答
- `POST /ai/pdf/upload/{chatId}`：上传 PDF
- `GET /ai/pdf/file/{chatId}`：获取当前会话 PDF 文件
- `DELETE /ai/pdf/{chatId}/file?fileName=xxx.pdf`：删除当前 PDF 知识库
- `GET /ai/pdf/chat?prompt=xxx&chatId=xxx`：PDF 流式问答
- `GET /ai/pdf/chat/detail?prompt=xxx&chatId=xxx`：PDF 问答详情和引用来源

ChatPDF 历史列表支持后端返回：

```json
{
  "ok": 1,
  "msg": "ok",
  "data": [
    {
      "chatId": "pdf_1775116586438",
      "title": "面试错题总结.pdf",
      "fileName": "面试错题总结.pdf"
    }
  ]
}
```

前端会将历史项统一标准化为：

```js
{
  id: chatId,
  chatId,
  conversationId: chatId,
  title,
  fileName
}
```

## 开发说明

1. 先启动后端服务，再启动前端项目。
2. 新增页面时优先在 `views`、`router` 和 `services` 中补齐对应逻辑。
3. 接口请求统一封装在 `src/services/api.js`。
4. ChatPDF 的 PDF 渲染能力集中在 `src/components/PDFViewer.vue`，除非需要调整预览行为，否则不要重写该组件。
5. ChatPDF 页面应只负责状态管理和页面交互，接口细节放在 `api.js`。

## 测试建议

### 基础页面

- 首页导航是否正常。
- 普通 AI 聊天是否能发送并接收流式回复。
- 智能客服和 AI 游戏页面是否能正常问答。

### ChatPDF

- 刷新 `/chat-pdf` 页面后历史记录能正常渲染。
- 历史标题优先显示 PDF 文件名。
- 点击历史记录能恢复对应 PDF 和聊天内容。
- 当前选中的历史项能正确高亮。
- 上传 PDF 后能显示当前 PDF 文件名。
- 当前已有 PDF 时重新上传会出现替换确认。
- 发起 PDF 问答后能显示回答。
- 引用来源能展示 `references`，并兼容 `citations`。
- 点击带 `pageNumber` 的引用能跳转 PDF 页码。
- 删除当前 PDF 后，页面清空当前 PDF、预览和引用来源。

## 当前状态

项目已经具备演示级可用能力，重点能力集中在 ChatPDF 的 PDF RAG 问答交互。后续可继续增强：

- PDF 引用片段页内高亮。
- ChatPDF 多页连续阅读体验。
- 更细粒度的引用命中展示，例如章节标题或小节名。
- 前端包体积优化和按需拆包。
