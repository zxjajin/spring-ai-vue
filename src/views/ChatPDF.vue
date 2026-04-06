<template>
  <div class="chat-pdf" :class="{ 'dark': isDark }">
    <div class="chat-container">
      <!-- 宸︿晶杈规爮 -->
      <div class="sidebar">
        <div class="sidebar-header">
          <a href="#" class="logo-link" @click="handleLogoClick">
            <DocumentTextIcon class="logo" />
            <h1 class="title">ChatPDF</h1>
          </a>
        </div>

        <div class="history-list">
          <div class="history-header">
            <span>历史记录</span>
            <button class="new-chat-btn" @click="startNewChat">
              <PlusIcon class="icon" />
              新聊天
            </button>
          </div>
          <div 
            v-for="chat in chatHistory" 
            :key="chat.id"
            class="history-item"
            :class="{ 'active': currentChatId === chat.id }"
            @click="loadChat(chat.id)"
          >
            <DocumentTextIcon class="icon" />
            <span class="title">{{ chat.title || 'PDF对话' }}</span>
          </div>
        </div>
      </div>
      
      <!-- 涓昏鍐呭鍖哄煙 -->
      <div class="chat-main">
        <!-- 鏈笂浼犳枃浠舵椂鏄剧ず涓婁紶鐣岄潰 -->
        <div v-show="!currentPdfName" class="upload-welcome">
          <h1 class="main-title">
            与任意 <span class="highlight">PDF</span> 对话
          </h1>
          <div 
            class="drop-zone"
            @dragover.prevent="handleDragOver"
            @dragleave.prevent="handleDragLeave"
            @drop.prevent="handleDrop"
            :class="{ 
              'dragging': isDragging,
              'uploading': isUploading 
            }"
          >
            <div class="upload-content">
              <!-- 娣诲姞涓婁紶鐘舵€佹樉绀?-->
              <div v-if="isUploading" class="upload-status">
                <div class="spinner"></div>
                <div class="upload-progress">
                  <p class="status-text">正在上传文件...</p>
                  <p class="filename">{{ uploadingFileName }}</p>
                </div>
              </div>
              <template v-else>
                <DocumentArrowUpIcon class="upload-icon" />
                <p class="upload-text">点击上传，或将 PDF 拖拽到此处</p>
                <input 
                  type="file"
                  accept=".pdf"
                  @change="handleFileUpload"
                  :disabled="isUploading"
                  class="file-input"
                >
                <button 
                  class="upload-button"
                  :class="{ 'uploading': isUploading }"
                  @click="triggerFileInput"
                >
                  <ArrowUpTrayIcon class="icon" />
                  上传 PDF
                </button>
              </template>
            </div>
          </div>
        </div>

        <!-- 宸蹭笂浼犳枃浠舵椂鏄剧ず鍒嗘爮鐣岄潰 -->
        <div v-show="!!currentPdfName" :key="`split-${currentChatId || 'empty'}-${messageListVersion}`" class="split-view">
          <!-- PDF 棰勮缁勪欢 -->
          <PDFViewer 
            :file="pdfFile"
            :fileName="currentPdfName"
            :activePage="activeCitationPage"
          />

          <!-- 鑱婂ぉ鍖哄煙 -->
          <div class="chat-view">
            <div class="messages" ref="messagesRef">
              <div
                v-for="(message, index) in currentMessages"
                :key="`${messageListVersion}-${index}-${message.role}`"
                class="message-block"
              >
                <ChatMessage
                  :message="message"
                  :is-stream="isStreaming && index === currentMessages.length - 1"
                />
                <div v-if="message.citations?.length" class="citation-panel">
                  <div class="citation-header">引用来源</div>
                  <div
                    v-for="(citation, citationIndex) in message.citations"
                    :key="`${index}-${citationIndex}`"
                    class="citation-item"
                    role="button"
                    tabindex="0"
                    @click="jumpToCitation(citation)"
                    @keydown.enter.prevent="jumpToCitation(citation)"
                  >
                    <div class="citation-meta">
                      <span>第 {{ citation.pageNumber ?? '-' }} 页</span>
                      <span>片段 {{ (citation.chunkIndex ?? 0) + 1 }}</span>
                      <span v-if="citation.score != null">相似度 {{ formatScore(citation.score) }}</span>
                    </div>
                    <div class="citation-snippet">{{ citation.snippet }}</div>
                    <div class="citation-actions">
                      <button class="citation-action ghost" @click.stop="copyCitationSnippet(citation)">
                        复制引用片段
                      </button>
                      <button class="citation-action primary" @click.stop="focusCitationPage(citation)">
                        仅看本页问答
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            <div class="input-area">
              <div v-if="pageScopedCitation" class="page-scope-banner">
                <span>接下来仅基于第 {{ pageScopedCitation.pageNumber }} 页回答</span>
                <button class="clear-scope-button" @click="clearPageScope">取消</button>
              </div>
              <textarea
                v-model="userInput"
                @input="adjustTextareaHeight"
                @keydown.enter.prevent="sendMessage()"
                placeholder="请输入您的问题..."
                rows="1"
                ref="inputRef"
              ></textarea>
              <button 
                class="send-button" 
                @click="sendMessage()"
                :disabled="isStreaming || !userInput.trim()"
              >
                <PaperAirplaneIcon class="icon" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick, watch, onUnmounted } from 'vue'
import { useDark } from '@vueuse/core'
import { 
  DocumentArrowUpIcon,
  DocumentTextIcon,
  PaperAirplaneIcon,
  ArrowUpTrayIcon,
  PlusIcon
} from '@heroicons/vue/24/outline'
import ChatMessage from '../components/ChatMessage.vue'
import { chatAPI } from '../services/api'
import { useRouter } from 'vue-router'
import PDFViewer from '../components/PDFViewer.vue'

const isDark = useDark()
const router = useRouter()
const messagesRef = ref(null)
const inputRef = ref(null)
const userInput = ref('')
const isStreaming = ref(false)
const isUploading = ref(false)
const currentChatId = ref(null)
const currentMessages = ref([])
const chatHistory = ref([])
const currentPdfName = ref('')
const isDragging = ref(false)
const activeCitationPage = ref(1)
const pageScopedCitation = ref(null)
const messageListVersion = ref(0)
const BASE_URL = 'http://localhost:8080'

// 鑷姩璋冩暣杈撳叆妗嗛珮搴?
const adjustTextareaHeight = () => {
  const textarea = inputRef.value
  if (textarea) {
    textarea.style.height = 'auto'
    textarea.style.height = textarea.scrollHeight + 'px'
  }
}

// 婊氬姩鍒板簳閮?
const scrollToBottom = async () => {
  await nextTick()
  if (messagesRef.value) {
    messagesRef.value.scrollTop = messagesRef.value.scrollHeight
  }
}

const formatScore = (score) => {
  if (typeof score !== 'number') return '-'
  return `${(score * 100).toFixed(1)}%`
}

const jumpToCitation = (citation) => {
  const pageNumber = Number(citation?.pageNumber)
  if (Number.isFinite(pageNumber) && pageNumber > 0) {
    activeCitationPage.value = pageNumber
  }
}

const copyCitationSnippet = async (citation) => {
  if (!citation?.snippet) return

  try {
    await navigator.clipboard.writeText(citation.snippet)
  } catch (error) {
    console.error('复制引用片段失败:', error)
  }
}

const focusCitationPage = (citation) => {
  const pageNumber = Number(citation?.pageNumber)
  if (!Number.isFinite(pageNumber) || pageNumber <= 0) return

  activeCitationPage.value = pageNumber
  pageScopedCitation.value = {
    pageNumber,
    snippet: citation.snippet || ''
  }
  inputRef.value?.focus()
}

const clearPageScope = () => {
  pageScopedCitation.value = null
}

// 娣诲姞涓嬭浇鐘舵€?
const isDownloadingPdf = ref(false)

// 娣诲姞 pdfFile ref
const pdfFile = ref(null)

// 淇敼璧勬簮娓呯悊鍑芥暟
const cleanupResources = () => {
  messageListVersion.value += 1
  currentPdfName.value = ''
  currentMessages.value = []
  pdfFile.value = null
  currentChatId.value = null
  isDownloadingPdf.value = false
  isUploading.value = false
  uploadingFileName.value = ''
  userInput.value = ''
  isStreaming.value = false
  activeCitationPage.value = 1
  pageScopedCitation.value = null
  
  // 閲嶇疆杈撳叆妗嗛珮搴?
  if (inputRef.value) {
    inputRef.value.style.height = 'auto'
  }
}

// 淇敼 logo 鐐瑰嚮澶勭悊
const handleLogoClick = (event) => {
  event.preventDefault()
  cleanupResources()
  router.push('/')
}

// 淇敼 startNewChat 鏂规硶
const startNewChat = () => {
  try {
    // 娓呯悊鎵€鏈夌姸鎬?
    cleanupResources()
    
    // 閲嶇疆鏂囦欢鐩稿叧鐘舵€?
    pdfFile.value = null
    currentPdfName.value = ''
    currentChatId.value = null
    
    // 閲嶇疆娑堟伅
    currentMessages.value = []
    
    // 閲嶇疆涓婁紶鐘舵€?
    isUploading.value = false
    uploadingFileName.value = ''
    
    // 閲嶇疆杈撳叆
    userInput.value = ''
    if (inputRef.value) {
      inputRef.value.style.height = 'auto'
    }
    
    // 閲嶇疆婊氬姩浣嶇疆
    if (messagesRef.value) {
      messagesRef.value.scrollTop = 0
    }
  } catch (error) {
    console.error('寮€濮嬫柊瀵硅瘽澶辫触:', error)
  }
}

// 淇敼 loadChat 鏂规硶
const loadChat = async (chatId) => {
  if (!chatId) return
  
  cleanupResources()
  currentChatId.value = chatId
  
  try {
    // 鍔犺浇娑堟伅鍘嗗彶
    const messages = await chatAPI.getChatMessages(chatId, 'pdf')
    messageListVersion.value += 1
    currentMessages.value = messages.map(msg => ({
      ...msg,
      isMarkdown: msg.role === 'assistant'
    }))

    // 浠庢湇鍔″櫒鑾峰彇 PDF
    isDownloadingPdf.value = true
    const response = await fetch(`${BASE_URL}/ai/pdf/file/${chatId}`)
    if (!response.ok) throw new Error('获取 PDF 失败')
    
    // 鑾峰彇鏂囦欢鍚?
    const contentDisposition = response.headers.get('content-disposition')
    let filename = 'document.pdf'
    if (contentDisposition) {
      const matches = contentDisposition.match(/filename=["']?([^"']+)["']?/)
      if (matches && matches[1]) {
        filename = decodeURIComponent(matches[1])
      }
    }
    
    // 鏇存柊褰撳墠鏂囦欢鍚嶅拰鍘嗗彶璁板綍涓殑鏍囬
    currentPdfName.value = filename
    activeCitationPage.value = 1
    pageScopedCitation.value = null
    const chatIndex = chatHistory.value.findIndex(c => c.id === chatId)
    if (chatIndex !== -1) {
      chatHistory.value[chatIndex].title = filename
    }
    
    const blob = await response.blob()
    pdfFile.value = new File([blob], filename, { type: 'application/pdf' })
  } catch (error) {
    console.error('鍔犺浇澶辫触:', error)
    const errorMessage = {
      role: 'assistant',
      content: '加载失败，请重试。',
      timestamp: new Date(),
      isMarkdown: true
    }
    currentMessages.value.push(errorMessage)
  } finally {
    isDownloadingPdf.value = false
  }
}

// 鍔犺浇鑱婂ぉ鍘嗗彶
const loadChatHistory = async () => {
  try {
    const history = await chatAPI.getChatHistory('pdf')
    chatHistory.value = history || []
    if (history && history.length > 0) {
      await loadChat(history[0].id)
    }
  } catch (error) {
    console.error('鍔犺浇鑱婂ぉ鍘嗗彶澶辫触:', error)
    chatHistory.value = []
  }
}

// 澶勭悊鏂囦欢鎷栨斁
const handleDrop = async (event) => {
  event.preventDefault()
  isDragging.value = false
  
  const files = event.dataTransfer.files
  if (files.length === 0) return
  
  // 鑾峰彇绗竴涓枃浠?
  const file = files[0]
  
  // 妫€鏌ユ槸鍚︿负 PDF 鏂囦欢
  if (file.type !== 'application/pdf') {
    alert('请上传 PDF 文件')
    return
  }
  
  // 璁剧疆涓婁紶鐘舵€佸拰鏂囦欢鍚?
  isUploading.value = true
  uploadingFileName.value = file.name
  
  try {
    // 鍒涘缓 FormData
    const formData = new FormData()
    formData.append('file', file)
    
    // 鐢熸垚涓存椂 chatId 鎴栦娇鐢ㄧ幇鏈夌殑
    const uploadChatId = currentChatId.value || `pdf_${Date.now()}`
    
    // 鍙戦€佷笂浼犺姹傦紝淇 API 璺緞
    const response = await fetch(`${BASE_URL}/ai/pdf/upload/${uploadChatId}`, {
      method: 'POST',
      body: formData
    })
    
    if (!response.ok) {
      throw new Error(`上传失败: ${response.status}`)
    }
    
    const data = await response.json()
    
    // 淇濆瓨鑱婂ぉ ID 鍜屾枃浠跺悕
    currentChatId.value = data?.data?.chatId || data?.chatId || uploadChatId
    currentPdfName.value = file.name
    pdfFile.value = file
    activeCitationPage.value = 1
    pageScopedCitation.value = null
    
    // 娣诲姞鍒拌亰澶╁巻鍙?
    const newChat = {
      id: currentChatId.value,
      title: `PDF对话: ${file.name.slice(0, 20)}${file.name.length > 20 ? '...' : ''}`
    }
    
    // 鏇存柊鑱婂ぉ鍘嗗彶 - 閬垮厤閲嶅娣诲姞
    if (!chatHistory.value.some(chat => chat.id === currentChatId.value)) {
      chatHistory.value = [newChat, ...chatHistory.value]
    }
    
    // 娓呯┖娑堟伅
    currentMessages.value = []
    messageListVersion.value += 1
    messageListVersion.value += 1
    
    // 娣诲姞绯荤粺娑堟伅
    currentMessages.value.push({
      role: 'assistant',
      content: `已上传 PDF 文件：${file.name}。您可以开始提问了。`,
      timestamp: new Date(),
      isMarkdown: true
    })
    
  } catch (error) {
    console.error('涓婁紶澶辫触:', error)
    alert('文件上传失败，请重试')
  } finally {
    isUploading.value = false
    uploadingFileName.value = ''
  }
}

// 澶勭悊鎷栨嫿鎮仠
const handleDragOver = (event) => {
  event.preventDefault()
  isDragging.value = true
}

// 澶勭悊鎷栨嫿绂诲紑
const handleDragLeave = (event) => {
  event.preventDefault()
  isDragging.value = false
}

const triggerFileInput = () => {
  const fileInput = document.querySelector('.file-input')
  fileInput.click()
}

// 娣诲姞涓婁紶鏂囦欢鍚嶇姸鎬侊紙濡傛灉杩樻病鏈夌殑璇濓級
const uploadingFileName = ref('')

// 淇敼 sendMessage 鏂规硶
const sendMessage = async () => {
  if (!userInput.value.trim() || isStreaming.value) return
  
  const rawInput = userInput.value.trim()
  const pageScope = pageScopedCitation.value
  const scopedInput = pageScope
    ? `请只基于这份 PDF 的第 ${pageScope.pageNumber} 页回答。如果答案超出该页，请明确说明无法仅凭这一页确认。用户问题：${rawInput}${pageScope.snippet ? `\n\n本页引用片段：${pageScope.snippet}` : ''}`
    : rawInput

  // 娣诲姞鐢ㄦ埛娑堟伅鍒拌亰澶╄褰?
  const userMessage = {
    role: 'user',
    content: rawInput,
    timestamp: new Date()
  }
  currentMessages.value.push(userMessage)
  
  // 娓呯┖杈撳叆妗嗗苟璋冩暣楂樺害
  const input = scopedInput
  userInput.value = ''
  if (inputRef.value) {
    inputRef.value.style.height = 'auto'
  }
  
  // 婊氬姩鍒板簳閮?
  await scrollToBottom()
  
  // 娣诲姞涓€涓┖鐨勫姪鎵嬫秷鎭綔涓烘祦寮忓搷搴旂殑瀹瑰櫒
  const assistantMessageIndex = currentMessages.value.length
  currentMessages.value.push({
    role: 'assistant',
    content: '',
    timestamp: new Date(),
    isMarkdown: true
  })
  
  try {
    isStreaming.value = true
    
    // 鍙戦€佽姹傚埌鏈嶅姟鍣?
    const reader = await chatAPI.sendPdfMessage(input, currentChatId.value)
    const decoder = new TextDecoder()
    let result = ''
    
    // 澶勭悊娴佸紡鍝嶅簲
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      
      const chunk = decoder.decode(value, { stream: true })
      console.log('鏀跺埌娴佸紡鍝嶅簲鍧?', chunk)
      result += chunk
      
      // 浣跨敤绱㈠紩鐩存帴鏇挎崲鏁翠釜娑堟伅瀵硅薄锛屽己鍒惰Е鍙戝搷搴斿紡鏇存柊
      currentMessages.value[assistantMessageIndex] = {
        role: 'assistant',
        content: result,
        timestamp: new Date(),
        isMarkdown: true
      }
      
      // 纭繚 DOM 鏇存柊骞舵粴鍔ㄥ埌搴曢儴
      await nextTick()
      await scrollToBottom()
    }

    try {
      const detail = await chatAPI.getPdfChatDetail(input, currentChatId.value)
      currentMessages.value[assistantMessageIndex] = {
        ...currentMessages.value[assistantMessageIndex],
        content: detail?.answer || result,
        citations: detail?.citations || []
      }
    } catch (detailError) {
      console.error('加载引用来源失败:', detailError)
    }
    
  } catch (error) {
    console.error('鍙戦€佹秷鎭け璐?', error)
    currentMessages.value[assistantMessageIndex] = {
      role: 'assistant',
      content: '发送消息失败，请重试。',
      timestamp: new Date(),
      isMarkdown: true
    }
  } finally {
    isStreaming.value = false
    pageScopedCitation.value = null
    await scrollToBottom()
  }
}

// 鍚屾牱闇€瑕佷慨鏀规枃浠朵笂浼犲鐞嗗嚱鏁?
const handleFileUpload = async (event) => {
  const files = event.target.files
  if (files.length === 0) return
  
  const file = files[0]
  
  // 妫€鏌ユ槸鍚︿负 PDF 鏂囦欢
  if (file.type !== 'application/pdf') {
    alert('请上传 PDF 文件')
    return
  }
  
  // 璁剧疆涓婁紶鐘舵€佸拰鏂囦欢鍚?
  isUploading.value = true
  uploadingFileName.value = file.name
  
  try {
    // 鍒涘缓 FormData
    const formData = new FormData()
    formData.append('file', file)
    
    // 鐢熸垚涓存椂 chatId 鎴栦娇鐢ㄧ幇鏈夌殑
    const uploadChatId = currentChatId.value || `pdf_${Date.now()}`
    
    // 鍙戦€佷笂浼犺姹傦紝淇 API 璺緞
    const response = await fetch(`${BASE_URL}/ai/pdf/upload/${uploadChatId}`, {
      method: 'POST',
      body: formData
    })
    
    if (!response.ok) {
      throw new Error(`上传失败: ${response.status}`)
    }
    
    const data = await response.json()
    
    // 淇濆瓨鑱婂ぉ ID 鍜屾枃浠跺悕
    currentChatId.value = data?.data?.chatId || data?.chatId || uploadChatId
    currentPdfName.value = file.name
    pdfFile.value = file
    activeCitationPage.value = 1
    pageScopedCitation.value = null
    
    // 娣诲姞鍒拌亰澶╁巻鍙?
    const newChat = {
      id: currentChatId.value,
      title: `PDF对话: ${file.name.slice(0, 20)}${file.name.length > 20 ? '...' : ''}`
    }
    
    // 鏇存柊鑱婂ぉ鍘嗗彶 - 閬垮厤閲嶅娣诲姞
    if (!chatHistory.value.some(chat => chat.id === currentChatId.value)) {
      chatHistory.value = [newChat, ...chatHistory.value]
    }
    
    // 娓呯┖娑堟伅
    currentMessages.value = []
    
    // 娣诲姞绯荤粺娑堟伅
    currentMessages.value.push({
      role: 'assistant',
      content: `已上传 PDF 文件：${file.name}。您可以开始提问了。`,
      timestamp: new Date(),
      isMarkdown: true
    })
    
  } catch (error) {
    console.error('涓婁紶澶辫触:', error)
    alert('文件上传失败，请重试')
  } finally {
    isUploading.value = false
    uploadingFileName.value = ''
    // 娓呯┖鏂囦欢杈撳叆锛屽厑璁搁噸鏂伴€夋嫨鍚屼竴鏂囦欢
    event.target.value = ''
  }
}

// 鐩戝惉娓呯悊浜嬩欢
onMounted(() => {
  loadChatHistory()
  adjustTextareaHeight()
})

onUnmounted(() => {
  // 绉婚櫎浜嬩欢鐩戝惉鍣?
  window.removeEventListener('cleanupChatPDF', cleanupResources)
})
</script>

<style scoped lang="scss">
.chat-pdf {
  position: fixed;
  top: 64px;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  background: var(--bg-color);
  overflow: hidden;

  .chat-container {
    flex: 1;
    display: flex;
    max-width: 1800px;
    width: 100%;
    margin: 0 auto;
    padding: 1.5rem 2rem;
    gap: 1.5rem;
    height: 100%;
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
    
    .sidebar-header {
      padding: 1.5rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      border-bottom: 1px solid rgba(0, 0, 0, 0.05);

      .logo-link {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        text-decoration: none;
        color: inherit;
        transition: opacity 0.2s;
        
        &:hover {
          opacity: 0.8;
        }
      }

      .logo {
        width: 2rem;
        height: 2rem;
        color: #9333ea;
      }

      .title {
        font-size: 1.5rem;
        font-weight: bold;
        background: linear-gradient(120deg, #9333ea 0%, #c026d3 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
      }
    }
    
    .history-list {
      flex: 1;
      overflow-y: auto;
      padding: 1rem 0;
      
      .history-header {
        padding: 0.5rem 1.5rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        
        span {
          font-size: 0.875rem;
          font-weight: 500;
          color: #666;
          text-transform: uppercase;
        }

        .new-chat-btn {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.5rem 0.75rem;
          border: none;
          border-radius: 0.5rem;
          background: #9333ea;
          color: white;
          font-size: 0.875rem;
          cursor: pointer;
          transition: all 0.2s;

          &:hover {
            background: #7e22ce;
          }

          .icon {
            width: 1rem;
            height: 1rem;
          }
        }
      }
      
      .history-item {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.75rem 1.5rem;
        cursor: pointer;
        transition: background-color 0.2s;
        
        &:hover {
          background: rgba(0, 0, 0, 0.05);
        }
        
        &.active {
          background: rgba(147, 51, 234, 0.1);
          
          .icon {
            color: #9333ea;
          }
          
          .title {
            color: #9333ea;
          }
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
          color: #333;
        }
      }
    }
  }

  .chat-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    background: rgba(255, 255, 255, 0.95);
    backdrop-filter: blur(10px);
    border-radius: 1rem;
    overflow: hidden;

    .pdf-header {
      flex-shrink: 0;
      padding: 1rem 2rem;
      border-bottom: 1px solid rgba(0, 0, 0, 0.05);
      background: rgba(255, 255, 255, 0.98);
      display: flex;
      align-items: center;
      gap: 0.75rem;

      .icon {
        width: 1.5rem;
        height: 1.5rem;
        color: #666;
      }

      .filename {
        font-size: 1rem;
        color: #333;
      }
    }
    
    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 2rem;

      .empty-state {
        height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        color: #999;
        gap: 1rem;

        .big-icon {
          width: 4rem;
          height: 4rem;
          color: #ccc;
        }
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

      .page-scope-banner {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.85rem 1rem;
        border-radius: 0.9rem;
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
        transition: background-color 0.2s ease;

        &:hover {
          background: rgba(126, 34, 206, 0.18);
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

        &:disabled {
          background: #f5f5f5;
          cursor: not-allowed;
        }
      }
      
      .send-button {
        background: #333;
        color: white;
        border: none;
        border-radius: 0.5rem;
        width: 2.5rem;
        height: 2.5rem;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background-color 0.3s;
        
        &:hover:not(:disabled) {
          background: #000;
        }
        
        &:disabled {
          background: #ccc;
          cursor: not-allowed;
        }
        
        .icon {
          width: 1.25rem;
          height: 1.25rem;
        }
      }
    }
  }
}

.dark {
  .sidebar {
    background: rgba(40, 40, 40, 0.95);

    .sidebar-header {
      border-bottom-color: rgba(255, 255, 255, 0.05);
    }

    .history-list {
      .history-header {
        span {
          color: #999;
        }

        .new-chat-btn {
          background: rgba(147, 51, 234, 0.8);

          &:hover {
            background: #9333ea;
          }
        }
      }

      .history-item {
        &:hover {
          background: rgba(255, 255, 255, 0.05);
        }

        &.active {
          background: rgba(147, 51, 234, 0.15);
        }

        .icon {
          color: #999;
        }

        .title {
          color: #fff;
        }
      }
    }
  }
  
  .chat-main {
    background: rgba(40, 40, 40, 0.95);
    
    .pdf-header {
      background: rgba(30, 30, 30, 0.98);
      border-bottom-color: rgba(255, 255, 255, 0.05);

      .icon {
        color: #999;
      }

      .filename {
        color: #fff;
      }
    }

    .messages {
      .empty-state {
        color: #666;

        .big-icon {
          color: #444;
        }
      }
    }

    .input-area {
      background: rgba(30, 30, 30, 0.98);
      border-top-color: rgba(255, 255, 255, 0.05);

      .page-scope-banner {
        background: rgba(147, 51, 234, 0.16);
        color: #f3e8ff;
      }

      .clear-scope-button {
        background: rgba(255, 255, 255, 0.12);
        color: #f5d0fe;

        &:hover {
          background: rgba(255, 255, 255, 0.18);
        }
      }
      
      textarea {
        background: rgba(50, 50, 50, 0.95);
        border-color: rgba(255, 255, 255, 0.1);
        color: white;
        
        &:focus {
          border-color: #666;
          box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.1);
        }

        &:disabled {
          background: rgba(30, 30, 30, 0.95);
        }
      }
    }
  }
}

.upload-welcome {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  gap: 3rem;

  .main-title {
    font-size: 3rem;
    font-weight: bold;
    text-align: center;

    .highlight {
      color: #9333ea;
      background: linear-gradient(120deg, #9333ea 0%, #c026d3 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
  }

  .drop-zone {
    width: 100%;
    max-width: 600px;
    min-height: 300px;
    border: 2px dashed #e5e7eb;
    border-radius: 1rem;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.3s ease;
    background: rgba(255, 255, 255, 0.5);
    backdrop-filter: blur(10px);

    &.dragging {
      border-color: #9333ea;
      background: rgba(147, 51, 234, 0.05);
    }

    &.uploading {
      border-style: dashed;
      border-color: #007CF0;
      background: rgba(0, 124, 240, 0.05);
    }

    .upload-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1rem;
      padding: 2rem;

      .upload-status {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1.5rem;

        .spinner {
          width: 48px;
          height: 48px;
          border: 4px solid rgba(0, 124, 240, 0.1);
          border-left-color: #007CF0;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        .upload-progress {
          text-align: center;

          .status-text {
            font-size: 1.25rem;
            color: #007CF0;
            margin-bottom: 0.5rem;
          }

          .filename {
            font-size: 0.875rem;
            color: #666;
            max-width: 300px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }
        }
      }

      .upload-icon {
        width: 4rem;
        height: 4rem;
        color: #9333ea;
      }

      .upload-text {
        font-size: 1.25rem;
        color: #666;
      }

      .file-input {
        display: none;
      }

      .upload-button {
        background: #9333ea;
        color: white;
        border: none;
        padding: 0.75rem 2rem;
        border-radius: 0.5rem;
        font-size: 1rem;
        display: flex;
        align-items: center;
        gap: 0.5rem;
        cursor: pointer;
        transition: all 0.3s ease;

        &:hover {
          background: #7e22ce;
        }

        &.uploading {
          background: #9333ea80;
          cursor: not-allowed;
        }

        .icon {
          width: 1.25rem;
          height: 1.25rem;
        }
      }
    }
  }
}

.dark {
  .upload-welcome {
    .drop-zone {
      border-color: #444;
      background: rgba(40, 40, 40, 0.5);

      &.dragging {
        border-color: #9333ea;
        background: rgba(147, 51, 234, 0.1);
      }

      &.uploading {
        border-color: #007CF0;
        background: rgba(0, 124, 240, 0.1);
      }

      .upload-content {
        .upload-status {
          .spinner {
            border-color: rgba(0, 124, 240, 0.2);
            border-left-color: #007CF0;
          }

          .upload-progress {
            .status-text {
              color: #007CF0;
            }

            .filename {
              color: #999;
            }
          }
        }
      }
    }
  }
}

.split-view {
  flex: 1;
  display: flex;
  overflow: hidden;

  .pdf-view {
    flex: 1;
    max-width: 50%;
    display: flex;
    flex-direction: column;
    border-right: 1px solid rgba(0, 0, 0, 0.1);
    background: #fff;

    .pdf-header {
      padding: 1rem 1.5rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      background: #f8f9fa;
      border-bottom: 1px solid rgba(0, 0, 0, 0.1);

      .icon {
        width: 1.5rem;
        height: 1.5rem;
        color: #666;
      }

      .filename {
        flex: 1;
        font-weight: 500;
        color: #333;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .page-control {
        display: flex;
        align-items: center;
        gap: 0.5rem;

        .page-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 2rem;
          height: 2rem;
          border: none;
          border-radius: 0.375rem;
          background: #fff;
          color: #666;
          cursor: pointer;
          transition: all 0.2s;

          &:hover:not(:disabled) {
            background: #f0f0f0;
            color: #333;
          }

          &:disabled {
            opacity: 0.5;
            cursor: not-allowed;
          }

          .icon {
            width: 1.25rem;
            height: 1.25rem;
          }
        }

        .page-info {
          font-size: 0.875rem;
          color: #666;
          min-width: 4rem;
          text-align: center;
        }
      }
    }

    .pdf-content {
      position: relative;  // 娣诲姞鐩稿瀹氫綅
      flex: 1;
      overflow-y: auto;
      background: #f1f1f1;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1rem;

      .pdf-loading {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1rem;
        z-index: 10;  // 纭繚鍔犺浇鎻愮ず鍦ㄦ渶涓婂眰
        background: rgba(255, 255, 255, 0.9);  // 娣诲姞鍗婇€忔槑鑳屾櫙
        padding: 2rem;
        border-radius: 1rem;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);

        .loading-spinner {
          width: 48px;
          height: 48px;
          border: 4px solid rgba(0, 124, 240, 0.1);
          border-left-color: #007CF0;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        .loading-text {
          color: #666;
          font-size: 1rem;
          font-weight: 500;
        }
      }

      canvas {
        background: #fff;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
        max-width: 100%;
        height: auto !important;
        flex-shrink: 0;
      }
    }
  }

  .chat-view {
    flex: 1;
    min-width: 400px;
    max-width: 50%;
    display: flex;
    flex-direction: column;
    background: #fff;

    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 1.5rem;

      .message-block {
        margin-bottom: 1rem;
      }

      .citation-panel {
        margin-left: 3.5rem;
        margin-top: -0.5rem;
        margin-bottom: 0.75rem;
        padding: 0.9rem 1rem;
        border-radius: 0.9rem;
        background: rgba(147, 51, 234, 0.06);
        border: 1px solid rgba(147, 51, 234, 0.12);
      }

      .citation-header {
        font-size: 0.82rem;
        font-weight: 700;
        color: #7e22ce;
        margin-bottom: 0.6rem;
        letter-spacing: 0.02em;
      }

      .citation-item + .citation-item {
        margin-top: 0.7rem;
        padding-top: 0.7rem;
        border-top: 1px solid rgba(147, 51, 234, 0.1);
      }

      .citation-item {
        cursor: pointer;
        border-radius: 0.7rem;
        padding: 0.15rem 0.2rem;
        transition: background-color 0.2s ease, transform 0.2s ease;

        &:hover {
          background: rgba(147, 51, 234, 0.08);
          transform: translateY(-1px);
        }

        &:focus-visible {
          outline: 2px solid rgba(147, 51, 234, 0.45);
          outline-offset: 2px;
        }
      }

      .citation-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 0.6rem;
        margin-bottom: 0.35rem;
        font-size: 0.78rem;
        color: #6b7280;
      }

      .citation-snippet {
        font-size: 0.9rem;
        line-height: 1.55;
        color: #374151;
        white-space: pre-wrap;
      }

      .citation-actions {
        display: flex;
        gap: 0.6rem;
        margin-top: 0.8rem;
        flex-wrap: wrap;
      }

      .citation-action {
        border: none;
        border-radius: 999px;
        padding: 0.45rem 0.9rem;
        font-size: 0.82rem;
        font-weight: 600;
        cursor: pointer;
        transition: transform 0.2s ease, background-color 0.2s ease;

        &:hover {
          transform: translateY(-1px);
        }

        &.ghost {
          background: rgba(255, 255, 255, 0.9);
          color: #6b21a8;
          border: 1px solid rgba(147, 51, 234, 0.15);
        }

        &.primary {
          background: #7e22ce;
          color: #fff;
        }
      }
    }

    .input-area {
      flex-shrink: 0;
      padding: 1.5rem 2rem;
      background: rgba(255, 255, 255, 0.98);
      border-top: 1px solid rgba(0, 0, 0, 0.05);
      display: flex;
      gap: 1rem;
      align-items: flex-end;
      
      textarea {
        flex: 1;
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

        &:disabled {
          background: #f5f5f5;
          cursor: not-allowed;
        }
      }
      
      .send-button {
        background: #333;
        color: white;
        border: none;
        border-radius: 0.5rem;
        width: 2.5rem;
        height: 2.5rem;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background-color 0.3s;
        
        &:hover:not(:disabled) {
          background: #000;
        }
        
        &:disabled {
          background: #ccc;
          cursor: not-allowed;
        }
        
        .icon {
          width: 1.25rem;
          height: 1.25rem;
        }
      }
    }
  }
}

.dark {
  .split-view {
    .pdf-view {
      border-right-color: rgba(255, 255, 255, 0.1);
      background: #1a1a1a;

      .pdf-header {
        background: rgba(30, 30, 30, 0.98);
        border-bottom-color: rgba(255, 255, 255, 0.1);

        .icon {
          color: #999;
        }

        .filename {
          color: #fff;
        }

        .page-control {
          .page-btn {
            background: rgba(255, 255, 255, 0.1);
            color: #999;

            &:hover:not(:disabled) {
              background: rgba(255, 255, 255, 0.2);
              color: #fff;
            }
          }

          .page-info {
            color: #999;
          }
        }
      }

      .pdf-content {
        background: #0d0d0d;

        .pdf-loading {
          .loading-spinner {
            border-color: rgba(0, 124, 240, 0.2);
            border-left-color: #007CF0;
          }

          .loading-text {
            color: #999;
          }
        }

        canvas {
          background: #1a1a1a;
        }
      }
    }

    .chat-view {
      background: #1a1a1a;

      .messages {
        .citation-panel {
          background: rgba(147, 51, 234, 0.12);
          border-color: rgba(192, 38, 211, 0.18);
        }

        .citation-header {
          color: #d8b4fe;
        }

        .citation-item + .citation-item {
          border-top-color: rgba(216, 180, 254, 0.12);
        }

        .citation-item:hover {
          background: rgba(216, 180, 254, 0.08);
        }

        .citation-meta {
          color: #9ca3af;
        }

        .citation-snippet {
          color: #e5e7eb;
        }

        .citation-action {
          &.ghost {
            background: rgba(255, 255, 255, 0.06);
            border-color: rgba(255, 255, 255, 0.08);
            color: #f3e8ff;
          }

          &.primary {
            background: #a855f7;
          }
        }
      }
    }
  }
}

@media (max-width: 1024px) {
  .split-view {
    flex-direction: column;

    .pdf-view {
      height: 50vh;
      border-right: none;
      border-bottom: 1px solid rgba(0, 0, 0, 0.1);
    }

    .chat-view {
      width: 100%;
      min-width: 0;
      height: 50vh;
    }
  }

  .dark .split-view .pdf-view {
    border-bottom-color: rgba(255, 255, 255, 0.1);
  }
}

@media (max-width: 768px) {
  .chat-pdf {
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
}

// 娣诲姞鍔ㄧ敾
@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
</style> 
