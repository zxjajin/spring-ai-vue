<template>
  <div class="document-view docx-view">
    <div class="document-header">
      <div class="header-main">
        <DocumentTextIcon class="icon" />
        <span class="filename">{{ fileName }}</span>
      </div>
      <button class="toolbar-button" :disabled="!plainText" @click="$emit('copy-document')">复制文本</button>
    </div>
    <div ref="contentRef" class="document-content">
      <div v-if="isLoading" class="status">正在解析 Word 文档...</div>
      <div v-else-if="errorMessage" class="status error">{{ errorMessage }}</div>
      <div v-else class="docx-body" v-html="html"></div>
    </div>
  </div>
</template>

<script setup>
import { nextTick, ref, watch } from 'vue'
import DOMPurify from 'dompurify'
import { DocumentTextIcon } from '@heroicons/vue/24/outline'
import mammoth from 'mammoth/mammoth.browser'

const props = defineProps({
  file: {
    type: [File, null],
    default: null
  },
  fileName: {
    type: String,
    default: ''
  },
  activeTarget: {
    type: Object,
    default: null
  }
})

const emit = defineEmits(['copy-document', 'text-ready', 'locate-result'])

const contentRef = ref(null)
const html = ref('')
const plainText = ref('')
const isLoading = ref(false)
const errorMessage = ref('')

const sanitizeHtml = (value) => DOMPurify.sanitize(value || '', {
  ADD_TAGS: ['table', 'thead', 'tbody', 'tr', 'th', 'td'],
  ADD_ATTR: ['class']
})

const parseDocx = async (file) => {
  html.value = ''
  plainText.value = ''
  errorMessage.value = ''

  if (!file) return

  isLoading.value = true
  try {
    const arrayBuffer = await file.arrayBuffer()
    const [htmlResult, textResult] = await Promise.all([
      mammoth.convertToHtml({ arrayBuffer }),
      mammoth.extractRawText({ arrayBuffer })
    ])
    html.value = sanitizeHtml(htmlResult.value)
    plainText.value = textResult.value || ''
    emit('text-ready', plainText.value)
  } catch (error) {
    console.error('DOCX 预览失败:', error)
    errorMessage.value = 'Word 文档解析失败，可重新上传后再试。'
    emit('text-ready', '')
  } finally {
    isLoading.value = false
  }
}

const normalize = (value) => String(value || '').trim().toLowerCase()

const textTokens = (value) => normalize(value)
  .replace(/[#>*_`-]/g, ' ')
  .split(/\s+/)
  .filter(token => token.length >= 4)
  .slice(0, 8)

const highlightNode = (node) => {
  if (!node) return false
  node.scrollIntoView({ behavior: 'smooth', block: 'center' })
  node.classList.add('located-reference')
  setTimeout(() => {
    node.classList.remove('located-reference')
  }, 1500)
  return true
}

const scrollToTarget = async () => {
  await nextTick()
  const target = props.activeTarget
  if (!target || !contentRef.value) return

  if (target.paragraphIndex != null) {
    const paragraphs = Array.from(contentRef.value.querySelectorAll('p,li,td,h1,h2,h3,h4,h5,h6'))
    const index = Number(target.paragraphIndex)
    if (Number.isFinite(index) && paragraphs[index]) {
      highlightNode(paragraphs[index])
      emit('locate-result', true)
      return
    }
  }

  const label = normalize(target.sectionTitle)
  if (label) {
    const headings = Array.from(contentRef.value.querySelectorAll('h1,h2,h3,h4,h5,h6,strong'))
    const match = headings.find(node => normalize(node.textContent).includes(label))
    if (highlightNode(match)) {
      emit('locate-result', true)
      return
    }
  }

  const tokens = textTokens(target.content || target.cleanedContent || '')
  if (!tokens.length) {
    emit('locate-result', false)
    return
  }
  const blocks = Array.from(contentRef.value.querySelectorAll('p,li,td,h1,h2,h3,h4,h5,h6,strong'))
  const contentMatch = blocks.find(node => {
    const text = normalize(node.textContent)
    return tokens.some(token => text.includes(token))
  })
  emit('locate-result', highlightNode(contentMatch))
}

watch(() => props.file, parseDocx, { immediate: true })
watch(() => props.activeTarget, scrollToTarget, { deep: true })
</script>

<style scoped lang="scss">
.document-view {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  border-right: 1px solid rgba(0, 0, 0, 0.08);
  background: #fff;
}

.document-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(255, 255, 255, 0.96);
}

.header-main {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.icon {
  width: 1.4rem;
  height: 1.4rem;
  color: #6b7280;
  flex-shrink: 0;
}

.filename {
  font-weight: 600;
  color: #111827;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.toolbar-button {
  height: 2rem;
  padding: 0 0.7rem;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 0.55rem;
  background: #fff;
  color: #374151;
  cursor: pointer;

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}

.document-content {
  flex: 1;
  overflow: auto;
  padding: 2rem;
  background: linear-gradient(180deg, #f8fafc 0%, #ffffff 100%);
}

.status {
  color: #64748b;
  font-weight: 600;

  &.error {
    color: #b91c1c;
  }
}

.docx-body {
  color: #1f2937;
  line-height: 1.72;

  :deep(h1), :deep(h2), :deep(h3) {
    margin: 1.3em 0 0.65em;
    color: #111827;
  }

  :deep(p) {
    margin: 0.7rem 0;
  }

  :deep(table) {
    width: 100%;
    border-collapse: collapse;
    margin: 1rem 0;
  }

  :deep(td), :deep(th) {
    border: 1px solid #e5e7eb;
    padding: 0.65rem;
    vertical-align: top;
  }

  :deep(.located-reference) {
    border-radius: 0.35rem;
    background: rgba(250, 204, 21, 0.28);
    box-shadow: 0 0 0 4px rgba(250, 204, 21, 0.18);
    transition: background-color 0.3s ease, box-shadow 0.3s ease;
  }
}
</style>
