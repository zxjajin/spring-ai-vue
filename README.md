# AI Hub Frontend

基于 Vue 3 和 Vite 的 AI 应用聚合前端项目，用于统一承载聊天、多模态问答、智能客服、ChatPDF 和互动小游戏等能力，并通过 `http://localhost:8080` 与后端服务通信。

## 项目简介

这个项目提供一个 AI 应用中心首页，用户可以在统一入口中进入不同场景：

- `AI 聊天`：支持文本和多模态文件上传
- `AI 智能客服`：面向业务咨询场景
- `ChatPDF`：上传 PDF 后进行文档问答
- `哄哄模拟器`：带有回合与原谅值机制的互动游戏

项目整体采用聊天式交互布局，并支持浅色 / 深色主题切换。

## 功能说明

### 1. AI 聊天

- 支持普通文本对话
- 支持上传图片、音频、视频等多模态文件
- 支持流式显示模型回复内容
- 支持查看历史会话记录

### 2. AI 智能客服

- 提供课程咨询类客服交互页面
- 支持咨询记录回看
- 支持流式回复展示
- 支持展示预约成功信息

### 3. ChatPDF

- 支持按钮上传和拖拽上传 PDF
- 支持 PDF 文档问答
- 支持历史 PDF 会话恢复
- 支持左侧 PDF 预览、右侧问答的分栏布局

### 4. 哄哄模拟器

- 支持输入生气原因开始游戏
- 支持多轮对话推进
- 根据模型回复提取原谅值
- 支持成功 / 失败结果展示

### 5. 交互与界面

- 首页卡片式功能导航
- 支持深色模式切换
- 聊天场景支持消息流式刷新
- 多个页面针对桌面端和移动端做了响应式适配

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
- PDFTron WebViewer

## 目录结构

```text
src/
  assets/        静态样式和资源
  components/    通用组件
  router/        路由配置
  services/      接口请求封装
  stores/        状态管理
  utils/         工具函数
  views/         页面视图
```

## 运行要求

- Node.js 18+
- npm 9+
- 后端服务默认运行在 `http://localhost:8080`

## 安装依赖

```bash
npm install
```

## 本地开发

```bash
npm run dev
```

启动后按 Vite 默认地址访问前端页面。

## 生产构建

```bash
npm run build
```

## 后端接口约定

当前前端默认依赖以下接口：

- `/ai/chat`：通用 AI 聊天
- `/ai/history/*`：历史记录查询
- `/ai/game`：互动游戏聊天
- `/ai/service`：智能客服
- `/ai/pdf/*`：PDF 上传、下载与问答

如果后端地址变化，可以在接口封装文件中统一调整：

- [src/services/api.js](/G:/BaiduNetdiskDownload/资料/spring-ai-protal/src/services/api.js)

## 主要页面

- [src/views/Home.vue](/G:/BaiduNetdiskDownload/资料/spring-ai-protal/src/views/Home.vue)：首页导航
- [src/views/AIChat.vue](/G:/BaiduNetdiskDownload/资料/spring-ai-protal/src/views/AIChat.vue)：AI 聊天
- [src/views/CustomerService.vue](/G:/BaiduNetdiskDownload/资料/spring-ai-protal/src/views/CustomerService.vue)：智能客服
- [src/views/ChatPDF.vue](/G:/BaiduNetdiskDownload/资料/spring-ai-protal/src/views/ChatPDF.vue)：PDF 问答
- [src/views/GameChat.vue](/G:/BaiduNetdiskDownload/资料/spring-ai-protal/src/views/GameChat.vue)：哄哄模拟器

## 开发建议

1. 先启动后端，再启动当前前端项目。
2. 如果新增 AI 场景，优先补充 `router`、`views` 和 `services`。
3. 如果需要修改接口地址，统一从 `src/services/api.js` 入手，避免散落配置。
