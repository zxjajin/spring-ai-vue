<template>
  <div class="chat-pdf" :class="{ dark: isDark }">
    <div class="chat-container">
      <aside class="sidebar">
        <div class="sidebar-header">
          <a href="#" class="logo-link" @click.prevent="handleLogoClick">
            <DocumentTextIcon class="logo" />
            <h1 class="title">ChatDocument</h1>
          </a>
        </div>

        <div class="history-list">
          <div class="history-header">
            <span>历史记录</span>
            <button class="new-chat-btn" @click="startNewChat">
              <PlusIcon class="icon" />
              新会话
            </button>
          </div>
          <div
            v-for="chat in chatHistory"
            :key="getHistoryChatId(chat)"
            class="history-item"
            :class="{ active: currentChatId === getHistoryChatId(chat) }"
            @click="loadChat(getHistoryChatId(chat))"
          >
            <DocumentTextIcon class="icon" />
            <span class="title">{{ getHistoryTitle(chat) }}</span>
          </div>
        </div>
      </aside>

      <main class="chat-main">
        <input
          ref="fileInputRef"
          type="file"
          accept=".pdf,.md,.markdown,.docx"
          :disabled="isUploading"
          class="file-input-global"
          @change="handleFileUpload"
        >

        <section v-if="!currentDocument.fileName" class="upload-welcome">
          <h1 class="main-title">文档知识库问答</h1>
          <div
            class="drop-zone"
            :class="{ dragging: isDragging, uploading: isUploading }"
            @dragover.prevent="handleDragOver"
            @dragleave.prevent="handleDragLeave"
            @drop.prevent="handleDrop"
          >
            <div class="upload-content">
              <div v-if="isUploading" class="upload-status">
                <div class="spinner"></div>
                <div class="upload-progress">
                  <p class="status-text">正在上传文档...</p>
                  <p class="filename">{{ uploadingFileName }}</p>
                </div>
              </div>
              <template v-else>
                <DocumentArrowUpIcon class="upload-icon" />
                <p class="upload-text">点击上传，或将 PDF、Markdown、DOCX 拖拽到此处</p>
                <button class="upload-button" @click="triggerFileInput">
                  <ArrowUpTrayIcon class="icon" />
                  上传文档
                </button>
                <p class="support-text">支持 .pdf / .md / .markdown / .docx</p>
              </template>
            </div>
          </div>
        </section>

        <section v-else class="split-view">
          <PDFViewer
            v-if="currentDocument.fileType === 'pdf'"
            :file="documentFile"
            :file-name="currentDocument.fileName"
            :active-page="activeCitationPage"
          />
          <MarkdownViewer
            v-else-if="currentDocument.fileType === 'markdown'"
            :file-name="currentDocument.fileName"
            :raw-text="documentText"
            :active-target="activeReference"
            @copy-document="copyCurrentDocument"
            @locate-result="handleLocateResult"
          />
          <DocxViewer
            v-else-if="currentDocument.fileType === 'docx'"
            :file="documentFile"
            :file-name="currentDocument.fileName"
            :active-target="activeReference"
            @text-ready="documentText = $event"
            @copy-document="copyCurrentDocument"
            @locate-result="handleLocateResult"
          />

          <div class="chat-view">
            <div class="current-document-bar">
              <div class="current-document-name">
                <DocumentTextIcon class="icon" />
                <span>{{ currentDocument.fileName }}</span>
                <strong>{{ displayFileType }}</strong>
              </div>
              <div class="current-document-actions">
                <button class="doc-action-button" :disabled="!canCopyDocument" @click="copyCurrentDocument">
                  <DocumentDuplicateIcon class="icon" />
                  复制文档内容
                </button>
                <button class="doc-action-button" :disabled="isUploading || isDeletingDocument" @click="triggerFileInput">
                  <ArrowUpTrayIcon class="icon" />
                  重新上传
                </button>
                <button class="doc-action-button danger" :disabled="isUploading || isDeletingDocument" @click="deleteCurrentDocument">
                  <TrashIcon class="icon" />
                  删除
                </button>
              </div>
            </div>

            <div ref="messagesRef" class="messages">
              <div
                v-for="(message, index) in currentMessages"
                :key="`${messageListVersion}-${index}-${message.role}`"
                class="message-block"
              >
                <div v-if="message.isLoading" class="assistant-loading">
                  <div class="loading-avatar">
                    <DocumentTextIcon class="icon" />
                  </div>
                  <div class="loading-card">
                    <div class="loading-title">正在检索文档</div>
                    <div class="loading-subtitle">正在生成回答，请稍候</div>
                    <div class="typing-dots" aria-hidden="true">
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                  </div>
                </div>
                <ChatMessage
                  v-else
                  :message="message"
                  :is-stream="isStreaming && index === currentMessages.length - 1"
                  @copied="handleMessageCopied"
                  @copy-error="showToast('复制失败，请重试', 'error')"
                />
                <ReferenceList
                  v-if="message.citationsLoaded"
                  :items="message.citations || []"
                  :selected-key="selectedReferenceKey"
                  @select="selectReference"
                  @copy="copyCitationSnippet"
                  @scope-page="focusCitationPage"
                />
              </div>
            </div>

            <div class="input-area">
              <div v-if="pageScopedCitation" class="page-scope-banner">
                <span>接下来仅基于第 {{ pageScopedCitation.pageNumber }} 页回答</span>
                <button class="clear-scope-button" @click="clearPageScope">取消</button>
              </div>
              <div class="answer-mode-control">
                <label for="answer-mode">回答模式</label>
                <select id="answer-mode" v-model="answerMode" :disabled="isStreaming || isUploading || isDeletingDocument">
                  <option v-for="mode in answerModeOptions" :key="mode.value" :value="mode.value">
                    {{ mode.label }}
                  </option>
                </select>
                <span>{{ currentAnswerModeDescription }}</span>
              </div>
              <textarea
                ref="inputRef"
                v-model="userInput"
                rows="1"
                placeholder="请输入您的问题..."
                :disabled="isStreaming || isUploading || isDeletingDocument"
                @input="adjustTextareaHeight"
                @keydown.enter.prevent="sendMessage"
              ></textarea>
              <button class="send-button" :disabled="isStreaming || isUploading || isDeletingDocument || !currentDocument.fileName || !userInput.trim()" @click="sendMessage">
                <PaperAirplaneIcon class="icon" />
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
    <Transition name="toast">
      <div v-if="toast.visible" class="toast-message" :class="toast.type">
        {{ toast.message }}
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { useDark } from '@vueuse/core'
import {
  ArrowUpTrayIcon,
  DocumentArrowUpIcon,
  DocumentDuplicateIcon,
  DocumentTextIcon,
  PaperAirplaneIcon,
  PlusIcon,
  TrashIcon
} from '@heroicons/vue/24/outline'
import { useRouter } from 'vue-router'
import ChatMessage from '../components/ChatMessage.vue'
import DocxViewer from '../components/DocxViewer.vue'
import MarkdownViewer from '../components/MarkdownViewer.vue'
import PDFViewer from '../components/PDFViewer.vue'
import ReferenceList from '../components/ReferenceList.vue'
import { chatAPI } from '../services/api'
import { copyText } from '../utils/clipboard'

const isDark = useDark()
const router = useRouter()
const fileInputRef = ref(null)
const inputRef = ref(null)
const messagesRef = ref(null)
const userInput = ref('')
const isStreaming = ref(false)
const isUploading = ref(false)
const isDeletingDocument = ref(false)
const isDragging = ref(false)
const uploadingFileName = ref('')
const currentChatId = ref(null)
const chatHistory = ref([])
const currentMessages = ref([])
const messageListVersion = ref(0)
const documentFile = ref(null)
const documentText = ref('')
const activeCitationPage = ref(1)
const activeReference = ref(null)
const selectedReferenceKey = ref('')
const pageScopedCitation = ref(null)
const toast = ref({
  visible: false,
  message: '',
  type: 'success'
})
const currentDocument = ref({
  fileName: '',
  fileType: ''
})

let toastTimer = null

const supportedExtensions = ['pdf', 'md', 'markdown', 'docx']
const answerMode = ref('interview')
const answerModeOptions = [
  {
    label: '面试模式',
    value: 'interview',
    description: '保留资料原文风格，整理成适合面试口述的回答'
  },
  {
    label: '严格模式',
    value: 'strict',
    description: '只根据资料回答，不做额外补充'
  },
  {
    label: '解释模式',
    value: 'explain',
    description: '在资料依据上补充通用工程解释'
  }
]

const currentAnswerModeDescription = computed(() => (
  answerModeOptions.find(mode => mode.value === answerMode.value)?.description || ''
))

const displayFileType = computed(() => {
  const map = {
    pdf: 'PDF',
    markdown: 'Markdown',
    docx: 'DOCX'
  }
  return map[currentDocument.value.fileType] || 'Document'
})

const canCopyDocument = computed(() => {
  if (currentDocument.value.fileType === 'pdf') return true
  return Boolean(documentText.value)
})

const getHistoryChatId = (item) => String(item?.chatId || item?.conversationId || item?.id || '')

const getHistoryTitle = (item) => {
  const chatId = getHistoryChatId(item)
  return item?.fileName || item?.title || `文档问答 ${String(chatId || '').slice(-6)}`
}

const getFileExtension = (fileName = '') => String(fileName).split('.').pop()?.toLowerCase() || ''

const getFileType = (file) => {
  const ext = getFileExtension(file?.name)
  if (ext === 'pdf') return 'pdf'
  if (ext === 'md' || ext === 'markdown') return 'markdown'
  if (ext === 'docx') return 'docx'
  return ''
}

const getFileTypeFromName = (fileName) => getFileType({ name: fileName })

const normalizeDocumentType = (value, fallback = '') => {
  const type = String(value || fallback || '').toLowerCase()
  if (type === 'pdf') return 'pdf'
  if (type === 'md' || type === 'markdown') return 'markdown'
  if (type === 'doc' || type === 'docx') return 'docx'
  return fallback
}

const readTextFile = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result || ''))
  reader.onerror = () => reject(reader.error)
  reader.readAsText(file, 'utf-8')
})

const getFilenameFromResponse = (response, fallback = 'document.pdf') => {
  const headerFileName = response.headers.get('x-file-name')
  if (headerFileName) return decodeURIComponent(headerFileName)

  const disposition = response.headers.get('content-disposition') || ''
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) return decodeURIComponent(utf8Match[1])
  const normalMatch = disposition.match(/filename=["']?([^"';]+)["']?/i)
  if (normalMatch?.[1]) return decodeURIComponent(normalMatch[1])
  return fallback
}

const getFileTypeFromResponse = (response, fileName) => {
  const headerType = response.headers.get('x-file-type')
  const normalizedHeaderType = normalizeDocumentType(headerType, '')
  if (normalizedHeaderType) return normalizedHeaderType

  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('pdf')) return 'pdf'
  if (contentType.includes('markdown') || contentType.includes('text/plain')) return 'markdown'
  if (contentType.includes('wordprocessingml')) return 'docx'

  return getFileTypeFromName(fileName) || 'pdf'
}

const normalizeUserHistoryContent = (content) => {
  const value = String(content || '')
  if (!value) return value

  if (value.includes('用户原始问题：')) {
    return value
      .split('用户原始问题：')[1]
      .split('检索到的资料片段：')[0]
      .trim()
  }

  const dirtyKeywords = ['检索到的资料片段：', '回答原则：', '片段 1']
  if (dirtyKeywords.some(keyword => value.includes(keyword))) {
    return value.split(/\n(?=检索到的资料片段：|回答原则：|片段 1)/)[0].trim()
  }

  return value
}

const normalizeCitationText = (value) => String(value || '')
  .replace(/[ \t\r\f\v]+/g, ' ')
  .replace(/([\u4e00-\u9fa5])\s+([\u4e00-\u9fa5])/g, '$1$2')
  .replace(/\n{3,}/g, '\n\n')
  .trim()

const normalizeCitation = (citation = {}) => {
  const metadata = citation.metadata || {}
  return {
    ...metadata,
    ...citation,
    fileName: citation.fileName || metadata.fileName || currentDocument.value.fileName,
    fileType: citation.fileType || metadata.fileType || currentDocument.value.fileType,
    pageNumber: citation.pageNumber ?? metadata.pageNumber ?? metadata.page,
    questionTitle: citation.questionTitle || metadata.questionTitle || '',
    sectionTitle: citation.sectionTitle || metadata.sectionTitle || '',
    headingPath: citation.headingPath || metadata.headingPath || '',
    paragraphIndex: citation.paragraphIndex ?? metadata.paragraphIndex,
    chunkIndex: citation.chunkIndex ?? metadata.chunkIndex,
    score: citation.score ?? metadata.score,
    sourceLabel: citation.sourceLabel || metadata.sourceLabel || '',
    content: normalizeCitationText(citation.content || citation.snippet || metadata.content || metadata.snippet || '')
  }
}

const normalizeCitations = (detail = {}) => {
  const references = Array.isArray(detail.references) ? detail.references : []
  const citations = Array.isArray(detail.citations) ? detail.citations : []
  return (references.length ? references : citations).map(normalizeCitation)
}

const showToast = (message, type = 'success') => {
  if (toastTimer) {
    clearTimeout(toastTimer)
  }
  toast.value = {
    visible: true,
    message,
    type
  }
  toastTimer = setTimeout(() => {
    toast.value.visible = false
  }, 1500)
}

const notifySuccess = (message) => showToast(message, 'success')
const notifyError = (message) => showToast(message, 'error')

const normalizeAnswerText = (answer) => String(answer || '')
  .replace(/[ \t]+$/gm, '')
  .replace(/\n{3,}/g, '\n\n')
  .trim()

const adjustTextareaHeight = () => {
  const textarea = inputRef.value
  if (!textarea) return
  textarea.style.height = 'auto'
  textarea.style.height = `${textarea.scrollHeight}px`
}

const scrollChatToBottom = async () => {
  await nextTick()
  const el = messagesRef.value
  if (!el) return

  el.scrollTop = el.scrollHeight
  setTimeout(() => {
    el.scrollTop = el.scrollHeight
  }, 80)
}

const resetDocumentState = () => {
  documentFile.value = null
  documentText.value = ''
  currentDocument.value = { fileName: '', fileType: '' }
  activeCitationPage.value = 1
  activeReference.value = null
  selectedReferenceKey.value = ''
  pageScopedCitation.value = null
}

const cleanupResources = () => {
  messageListVersion.value += 1
  currentMessages.value = []
  currentChatId.value = null
  userInput.value = ''
  isStreaming.value = false
  isUploading.value = false
  isDeletingDocument.value = false
  uploadingFileName.value = ''
  resetDocumentState()
  if (inputRef.value) inputRef.value.style.height = 'auto'
}

const handleLogoClick = () => {
  cleanupResources()
  router.push('/')
}

const startNewChat = () => {
  cleanupResources()
}

const clearMessageCitations = () => {
  currentMessages.value = currentMessages.value.map(message => ({
    ...message,
    citations: [],
    citationsLoaded: false
  }))
  messageListVersion.value += 1
}

const addOrUpdateHistory = () => {
  const id = currentChatId.value
  if (!id) return
  const title = `${displayFileType.value}: ${currentDocument.value.fileName}`
  const next = { id, chatId: id, title, fileName: currentDocument.value.fileName }
  const index = chatHistory.value.findIndex(item => getHistoryChatId(item) === id)
  if (index === -1) {
    chatHistory.value = [next, ...chatHistory.value]
  } else {
    chatHistory.value[index] = { ...chatHistory.value[index], ...next }
  }
}

const loadFileFromResponse = async (response) => {
  const fileName = getFilenameFromResponse(response)
  const fileType = getFileTypeFromResponse(response, fileName)
  const blob = await response.blob()
  const file = new File([blob], fileName, { type: blob.type })
  documentFile.value = file
  currentDocument.value = { fileName, fileType }
  documentText.value = fileType === 'markdown' ? await blob.text() : ''
  activeCitationPage.value = 1
}

const loadChatFile = async (chatId) => {
  try {
    const response = await chatAPI.getDocumentFile(chatId)
    await loadFileFromResponse(response)
  } catch (documentError) {
    console.warn('通用 document 文件恢复失败，尝试旧 PDF 接口:', documentError)
    try {
      const response = await chatAPI.getPdfFile(chatId)
      await loadFileFromResponse(response)
    } catch (pdfError) {
      console.error('文档预览恢复失败:', pdfError)
      resetDocumentState()
      notifyError('文档预览恢复失败，可重新上传文件。')
    }
  }
}

const loadChat = async (chatId) => {
  const id = String(chatId || '')
  if (!id) return

  cleanupResources()
  currentChatId.value = id

  try {
    const messages = await chatAPI.getChatMessages(id, 'pdf')
    currentMessages.value = (messages || []).map(message => ({
      ...message,
      content: message.role === 'user'
        ? normalizeUserHistoryContent(message.content)
        : message.content,
      isMarkdown: message.role === 'assistant'
    }))
    await scrollChatToBottom()
  } catch (error) {
    console.error('加载会话失败:', error)
    currentMessages.value.push({
      role: 'assistant',
      content: '加载文档会话失败，请稍后重试。',
      timestamp: new Date(),
      isMarkdown: true
    })
    await scrollChatToBottom()
  }

  await loadChatFile(id)
}

const loadChatHistory = async () => {
  try {
    const history = await chatAPI.getChatHistory('pdf')
    chatHistory.value = history || []
    if (chatHistory.value.length) {
      await loadChat(getHistoryChatId(chatHistory.value[0]))
    }
  } catch (error) {
    console.error('加载历史记录失败:', error)
    chatHistory.value = []
  }
}

const uploadDocumentFile = async (file) => {
  if (!file) return

  const fileType = getFileType(file)
  if (!fileType || !supportedExtensions.includes(getFileExtension(file.name))) {
    notifyError('暂不支持该文件类型，目前仅支持 PDF、Markdown、DOCX。')
    return
  }

  if (currentDocument.value.fileName) {
    const confirmed = window.confirm('当前会话已有文档，重新上传会替换原知识库，是否继续？')
    if (!confirmed) return
  }

  isUploading.value = true
  uploadingFileName.value = file.name

  try {
    const uploadChatId = currentChatId.value || `document_${Date.now()}`
    let data
    try {
      data = await chatAPI.uploadDocument(file, uploadChatId)
    } catch (documentError) {
      if (fileType !== 'pdf') throw documentError
      console.warn('通用 document 上传失败，PDF 回退旧接口:', documentError)
      data = await chatAPI.uploadPdf(file, uploadChatId)
    }

    const uploadResult = data?.data || data || {}
    currentChatId.value = uploadResult.chatId || uploadChatId
    currentDocument.value = {
      fileName: uploadResult.fileName || file.name,
      fileType: normalizeDocumentType(uploadResult.fileType, fileType)
    }
    documentFile.value = file
    documentText.value = fileType === 'markdown' ? await readTextFile(file) : ''
    activeCitationPage.value = 1
    activeReference.value = null
    selectedReferenceKey.value = ''
    pageScopedCitation.value = null
    currentMessages.value = [{
      role: 'assistant',
      content: `已上传 ${displayFileType.value} 文档：${currentDocument.value.fileName}。您可以开始提问了。`,
      timestamp: new Date(),
      isMarkdown: true
    }]
    messageListVersion.value += 1
    addOrUpdateHistory()
  } catch (error) {
    console.error('文档上传失败:', error)
    notifyError('文档上传失败，请重试。')
  } finally {
    isUploading.value = false
    uploadingFileName.value = ''
  }
}

const handleFileUpload = async (event) => {
  const file = event.target.files?.[0]
  await uploadDocumentFile(file)
  event.target.value = ''
}

const handleDrop = async (event) => {
  isDragging.value = false
  await uploadDocumentFile(event.dataTransfer.files?.[0])
}

const handleDragOver = () => {
  isDragging.value = true
}

const handleDragLeave = () => {
  isDragging.value = false
}

const triggerFileInput = () => {
  fileInputRef.value?.click()
}

const handleLocateResult = (located) => {
  showToast(
    located ? '已定位到引用附近' : '暂无法精确定位该片段，可复制后在文档中搜索',
    located ? 'success' : 'warning'
  )
}

const handleMessageCopied = ({ isUser } = {}) => {
  showToast(isUser ? '已复制内容' : '已复制回答')
}

const selectReference = (citation, key) => {
  selectedReferenceKey.value = key
  activeReference.value = {
    ...citation,
    locateNonce: Date.now()
  }
  const pageNumber = Number(citation?.pageNumber)
  if (Number.isFinite(pageNumber) && pageNumber > 0) {
    activeCitationPage.value = pageNumber
    showToast('已定位到引用附近')
    return
  }

  if (!citation?.sectionTitle && !citation?.headingPath && citation?.paragraphIndex == null && !citation?.content) {
    showToast('暂无法精确定位该片段，可复制后在文档中搜索', 'warning')
  }
}

const focusCitationPage = (citation) => {
  const pageNumber = Number(citation?.pageNumber)
  if (!Number.isFinite(pageNumber) || pageNumber <= 0) return
  activeCitationPage.value = pageNumber
  pageScopedCitation.value = {
    pageNumber,
    snippet: citation.content || ''
  }
  inputRef.value?.focus()
}

const clearPageScope = () => {
  pageScopedCitation.value = null
}

const copyCitationSnippet = async (citation) => {
  try {
    await copyText(citation?.cleanedContent || citation?.content || citation?.snippet || '')
    notifySuccess('引用片段已复制')
  } catch (error) {
    console.error('复制引用失败:', error)
    notifyError('复制引用失败')
  }
}

const copyCurrentDocument = async () => {
  if (currentDocument.value.fileType === 'pdf') {
    notifyError('PDF 原文复制暂不支持，可复制引用片段')
    return
  }

  try {
    await copyText(documentText.value)
    notifySuccess('文档内容已复制')
  } catch (error) {
    console.error('复制文档内容失败:', error)
    notifyError('复制文档内容失败')
  }
}

const requestAnswerDetail = async (prompt, mode = answerMode.value) => {
  try {
    return await chatAPI.getDocumentChatDetail(prompt, currentChatId.value, mode)
  } catch (documentError) {
    if (currentDocument.value.fileType !== 'pdf') throw documentError
    console.warn('通用 document detail 失败，PDF 回退旧接口:', documentError)
    return await chatAPI.getPdfChatDetail(prompt, currentChatId.value, mode)
  }
}

const sendMessage = async () => {
  if (
    !userInput.value.trim() ||
    !currentChatId.value ||
    !currentDocument.value.fileName ||
    isStreaming.value ||
    isUploading.value ||
    isDeletingDocument.value
  ) return

  const rawInput = userInput.value.trim()
  const mode = answerMode.value || 'interview'
  isStreaming.value = true

  currentMessages.value.push({
    role: 'user',
    content: rawInput,
    timestamp: new Date()
  })
  userInput.value = ''
  if (inputRef.value) inputRef.value.style.height = 'auto'
  await scrollChatToBottom()

  const assistantMessageIndex = currentMessages.value.length
  currentMessages.value.push({
    role: 'assistant',
    content: '正在检索文档...\n\n正在生成回答...',
    timestamp: new Date(),
    isMarkdown: true,
    isLoading: true
  })
  await scrollChatToBottom()

  try {
    const detail = await requestAnswerDetail(rawInput, mode)
    currentMessages.value[assistantMessageIndex] = {
      ...currentMessages.value[assistantMessageIndex],
      content: normalizeAnswerText(detail?.answer || ''),
      isLoading: false,
      citations: normalizeCitations(detail),
      citationsLoaded: true
    }
    await scrollChatToBottom()
  } catch (error) {
    console.error('问答失败:', error)
    currentMessages.value[assistantMessageIndex] = {
      role: 'assistant',
      content: '问答失败，请稍后重试。',
      timestamp: new Date(),
      isMarkdown: true,
      isLoading: false,
      citations: [],
      citationsLoaded: true
    }
    await scrollChatToBottom()
  } finally {
    isStreaming.value = false
    pageScopedCitation.value = null
    await scrollChatToBottom()
  }
}
const deleteCurrentDocument = async () => {
  if (!currentChatId.value || !currentDocument.value.fileName || isDeletingDocument.value) return
  const confirmed = window.confirm('确认删除当前文档知识库吗？删除后该会话将不再基于该文件回答。')
  if (!confirmed) return

  isDeletingDocument.value = true
  try {
    try {
      await chatAPI.deleteDocumentFile(currentChatId.value, currentDocument.value.fileName)
    } catch (documentError) {
      if (currentDocument.value.fileType !== 'pdf') throw documentError
      console.warn('通用 document 删除失败，PDF 回退旧接口:', documentError)
      await chatAPI.deletePdfFile(currentChatId.value, currentDocument.value.fileName)
    }
    resetDocumentState()
    clearMessageCitations()
    notifySuccess('当前文档已删除')
  } catch (error) {
    console.error('删除当前文档失败:', error)
    notifyError('删除失败，请稍后重试。')
  } finally {
    isDeletingDocument.value = false
  }
}

onMounted(() => {
  loadChatHistory()
  adjustTextareaHeight()
})
</script>

<style scoped lang="scss">
.chat-pdf {
  position: fixed;
  inset: 64px 0 0;
  display: flex;
  background: var(--bg-color);
  overflow: hidden;
}

.chat-container {
  flex: 1;
  display: flex;
  max-width: 1800px;
  width: 100%;
  height: 100%;
  margin: 0 auto;
  padding: 1.5rem 2rem;
  gap: 1.5rem;
  overflow: hidden;
}

.sidebar {
  width: 300px;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  border-radius: 1rem;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.sidebar-header {
  padding: 1.5rem;
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
}

.logo-link {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: inherit;
  text-decoration: none;
}

.logo {
  width: 2rem;
  height: 2rem;
  color: #9333ea;
}

.title {
  font-size: 1.5rem;
  font-weight: 700;
  background: linear-gradient(120deg, #9333ea 0%, #c026d3 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.history-list {
  flex: 1;
  overflow-y: auto;
  padding: 1rem 0;
}

.history-header {
  padding: 0.5rem 1.5rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #666;
  font-size: 0.875rem;
  font-weight: 600;
}

.new-chat-btn,
.upload-button,
.send-button {
  border: none;
  cursor: pointer;
}

.new-chat-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  border-radius: 0.5rem;
  background: #9333ea;
  color: white;
}

.history-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1.5rem;
  cursor: pointer;

  &:hover,
  &.active {
    background: rgba(147, 51, 234, 0.1);
  }

  &.active .title,
  &.active .icon {
    color: #9333ea;
  }

  .icon {
    width: 1.25rem;
    height: 1.25rem;
    color: #666;
  }

  .title {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.95rem;
    color: #333;
    background: none;
    -webkit-text-fill-color: initial;
  }
}

.chat-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  border-radius: 1rem;
  overflow: hidden;
}

.file-input-global {
  display: none;
}

.upload-welcome {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3rem;
  padding: 2rem;
}

.main-title {
  font-size: 3rem;
  font-weight: 700;
  text-align: center;
}

.drop-zone {
  width: 100%;
  max-width: 640px;
  min-height: 300px;
  border: 2px dashed #e5e7eb;
  border-radius: 1rem;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.5);
  transition: all 0.3s ease;

  &.dragging {
    border-color: #9333ea;
    background: rgba(147, 51, 234, 0.05);
  }
}

.upload-content,
.upload-status {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  text-align: center;
}

.upload-icon {
  width: 4rem;
  height: 4rem;
  color: #9333ea;
}

.upload-text {
  color: #555;
  font-size: 1.2rem;
}

.support-text {
  color: #6b7280;
  font-size: 0.9rem;
}

.upload-button {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: 0.5rem;
  padding: 0.75rem 2rem;
  background: #9333ea;
  color: #fff;
  font-size: 1rem;
}

.spinner {
  width: 48px;
  height: 48px;
  border: 4px solid rgba(0, 124, 240, 0.1);
  border-left-color: #007cf0;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

.status-text {
  color: #007cf0;
  font-size: 1.2rem;
}

.filename {
  color: #666;
}

.split-view {
  flex: 1;
  display: flex;
  min-height: 0;
  overflow: hidden;
}

.chat-view {
  flex: 1;
  min-width: 400px;
  max-width: 50%;
  display: flex;
  flex-direction: column;
  background: #fff;
}

.current-document-bar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.9rem 1.25rem;
  border-bottom: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(249, 250, 251, 0.96);
}

.current-document-name {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: #374151;
  font-weight: 600;

  .icon {
    width: 1.15rem;
    height: 1.15rem;
    color: #7e22ce;
  }

  span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  strong {
    flex-shrink: 0;
    padding: 0.18rem 0.45rem;
    border-radius: 999px;
    background: rgba(147, 51, 234, 0.1);
    color: #6b21a8;
    font-size: 0.75rem;
  }
}

.current-document-actions {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  flex-shrink: 0;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.doc-action-button {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 2.1rem;
  padding: 0 0.75rem;
  border: 1px solid rgba(147, 51, 234, 0.16);
  border-radius: 0.5rem;
  background: #fff;
  color: #6b21a8;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  &.danger {
    color: #b91c1c;
    border-color: rgba(185, 28, 28, 0.16);
  }

  .icon {
    width: 1rem;
    height: 1rem;
  }
}

.messages {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 1.5rem;
}

.message-block {
  margin-bottom: 1rem;
}

.assistant-loading {
  display: flex;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.loading-avatar {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.55rem;
  background: #f3f4f6;
  color: #4b5563;

  .icon {
    width: 1.4rem;
    height: 1.4rem;
  }
}

.loading-card {
  max-width: 80%;
  padding: 0.9rem 1rem;
  border-radius: 1rem 1rem 1rem 0;
  background: rgba(147, 51, 234, 0.07);
  border: 1px solid rgba(147, 51, 234, 0.12);
  color: #374151;
}

.loading-title {
  font-weight: 700;
  color: #4c1d95;
}

.loading-subtitle {
  margin-top: 0.25rem;
  font-size: 0.88rem;
  color: #6b7280;
}

.typing-dots {
  display: flex;
  gap: 0.28rem;
  margin-top: 0.6rem;

  span {
    width: 0.42rem;
    height: 0.42rem;
    border-radius: 999px;
    background: #9333ea;
    animation: typing-dot 1s infinite ease-in-out;

    &:nth-child(2) {
      animation-delay: 0.15s;
    }

    &:nth-child(3) {
      animation-delay: 0.3s;
    }
  }
}

.messages :deep(.markdown-content) {
  p {
    margin: 0.35rem 0;
  }

  ul,
  ol {
    margin: 0.35rem 0;
    padding-left: 1.35rem;
  }

  li {
    margin: 0.16rem 0;
  }

  blockquote {
    margin: 0.45rem 0;
    padding: 0.55rem 0.8rem;
  }

  :not(pre) > code {
    padding: 0.08em 0.28em;
    line-height: 1.25;
  }
}

.input-area {
  flex-shrink: 0;
  padding: 1.5rem 2rem;
  background: rgba(255, 255, 255, 0.98);
  border-top: 1px solid rgba(0, 0, 0, 0.05);
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: flex-end;

  .answer-mode-control {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    color: #6b7280;
    font-size: 0.86rem;

    label {
      flex-shrink: 0;
      font-weight: 700;
      color: #374151;
    }

    select {
      height: 2rem;
      border: 1px solid rgba(147, 51, 234, 0.18);
      border-radius: 0.5rem;
      background: #fff;
      color: #4c1d95;
      font: inherit;
      font-weight: 600;
      padding: 0 0.6rem;
    }

    span {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  textarea {
    flex: 1;
    min-width: 0;
    resize: none;
    border: 1px solid rgba(0, 0, 0, 0.1);
    background: white;
    border-radius: 0.75rem;
    padding: 1rem;
    color: inherit;
    font-family: inherit;
    font-size: 1rem;
    line-height: 1.5;
    max-height: 150px;

    &:focus {
      outline: none;
      border-color: #333;
      box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.1);
    }
  }
}

.page-scope-banner {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.85rem 1rem;
  border-radius: 0.8rem;
  background: rgba(147, 51, 234, 0.08);
  color: #6b21a8;
  font-size: 0.9rem;
}

.clear-scope-button {
  border: none;
  background: rgba(126, 34, 206, 0.12);
  color: #6b21a8;
  border-radius: 999px;
  padding: 0.4rem 0.8rem;
  cursor: pointer;
}

.send-button {
  width: 2.5rem;
  height: 2.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.5rem;
  background: #333;
  color: white;

  &:disabled {
    background: #ccc;
    cursor: not-allowed;
  }

  .icon {
    width: 1.25rem;
    height: 1.25rem;
  }
}

.icon {
  width: 1rem;
  height: 1rem;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes typing-dot {
  0%,
  80%,
  100% {
    opacity: 0.35;
    transform: translateY(0);
  }

  40% {
    opacity: 1;
    transform: translateY(-3px);
  }
}

.toast-message {
  position: fixed;
  right: 1.5rem;
  top: 5.25rem;
  z-index: 1000;
  max-width: min(360px, calc(100vw - 2rem));
  padding: 0.7rem 0.9rem;
  border-radius: 0.7rem;
  background: rgba(17, 24, 39, 0.94);
  color: #fff;
  box-shadow: 0 14px 35px rgba(15, 23, 42, 0.22);
  font-size: 0.9rem;

  &.error {
    background: rgba(153, 27, 27, 0.95);
  }

  &.warning {
    background: rgba(146, 64, 14, 0.95);
  }
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

@media (max-width: 1024px) {
  .split-view {
    flex-direction: column;
  }

  .chat-view {
    min-width: 0;
    max-width: 100%;
    height: 50%;
  }
}

@media (max-width: 768px) {
  .chat-container {
    padding: 0;
  }

  .sidebar {
    display: none;
  }

  .chat-main {
    border-radius: 0;
  }
}
</style>
