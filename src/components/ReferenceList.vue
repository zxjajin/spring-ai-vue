<template>
  <div class="reference-panel">
    <div class="reference-header">引用来源</div>
    <div v-if="!items.length" class="reference-empty">暂无引用来源，可能未检索到相关文档片段。</div>
    <article
      v-for="(item, index) in normalizedItems"
      :key="item.key"
      class="reference-card"
      :class="{ selected: selectedKey === item.key, clickable: item.clickable }"
      :role="item.clickable ? 'button' : undefined"
      :tabindex="item.clickable ? 0 : undefined"
      @click="$emit('select', item.target, item.key)"
      @keydown.enter.prevent="$emit('select', item.target, item.key)"
    >
      <div class="reference-source">
        <div class="source-title">
          <span class="source-index">#{{ index + 1 }}</span>
          <span class="source-file">{{ item.fileName || '当前文档' }}</span>
        </div>
        <div class="source-meta">
          <span class="file-type">{{ item.fileTypeLabel }}</span>
          <span v-if="item.sourceLabel">{{ item.sourceLabel }}</span>
          <span v-if="item.questionTitle">问题：{{ item.questionTitle }}</span>
          <span v-if="item.location">{{ item.location }}</span>
          <span v-if="item.scoreLabel">{{ item.scoreLabel }}</span>
        </div>
      </div>

      <div class="reference-body" :class="{ collapsed: item.canToggle && !isExpanded(item.key) }">
        {{ item.content }}
      </div>

      <div class="reference-actions">
        <button class="reference-button" @click.stop="$emit('copy', item.target)">复制引用片段</button>
        <button class="reference-button" @click.stop="$emit('select', item.target, item.key)">定位引用</button>
        <button v-if="item.canToggle" class="reference-button" @click.stop="toggle(item.key)">
          {{ isExpanded(item.key) ? '收起' : '展开' }}
        </button>
        <button v-if="item.pageNumber != null" class="reference-button primary" @click.stop="$emit('scope-page', item.target)">
          仅看本页问答
        </button>
      </div>
    </article>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  items: {
    type: Array,
    default: () => []
  },
  selectedKey: {
    type: String,
    default: ''
  }
})

defineEmits(['select', 'copy', 'scope-page'])

const expandedKeys = ref(new Set())

const normalizeWhitespace = (value) => String(value || '')
  .replace(/\r\n/g, '\n')
  .replace(/[ \t\f\v]+/g, ' ')
  .replace(/([\u4e00-\u9fa5])\s+([\u4e00-\u9fa5])/g, '$1$2')
  .replace(/\n{3,}/g, '\n\n')
  .trim()

const normalizeFileType = (value) => {
  const type = String(value || '').toLowerCase()
  if (type === 'pdf') return 'pdf'
  if (type === 'md' || type === 'markdown') return 'markdown'
  if (type === 'doc' || type === 'docx' || type === 'word') return 'docx'
  return type || 'document'
}

const getFileTypeFromName = (fileName) => {
  const ext = String(fileName || '').split('.').pop()?.toLowerCase()
  return normalizeFileType(ext)
}

const getFileTypeLabel = (fileType) => {
  const type = normalizeFileType(fileType)
  if (type === 'pdf') return 'PDF'
  if (type === 'markdown') return 'Markdown'
  if (type === 'docx') return 'Word'
  return 'Document'
}

const toHeadingPath = (value) => Array.isArray(value) ? value.filter(Boolean).join(' / ') : String(value || '')

const cleanReferenceText = (text, fileType) => {
  const type = normalizeFileType(fileType)
  let value = normalizeWhitespace(text)

  if (type !== 'markdown') {
    return value
  }

  return value
    .replace(/```[a-zA-Z0-9_-]*\n?/g, '')
    .replace(/```/g, '')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+[.)]\s+/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const getReferenceLocation = (ref, index) => {
  const fileType = normalizeFileType(ref.fileType)
  const pageNumber = ref.pageNumber
  const chunkIndex = ref.chunkIndex
  const headingPath = toHeadingPath(ref.headingPath)

  if (fileType === 'pdf' && pageNumber != null) {
    return chunkIndex != null ? `第 ${pageNumber} 页 · 片段 ${chunkIndex}` : `第 ${pageNumber} 页`
  }
  if ((fileType === 'markdown' || fileType === 'docx') && ref.sectionTitle) {
    return ref.sectionTitle
  }
  if (headingPath) {
    return headingPath
  }
  if (ref.paragraphIndex != null) {
    return `段落 ${ref.paragraphIndex}`
  }
  if (chunkIndex != null) {
    return `片段 ${chunkIndex}`
  }
  return `片段 ${index + 1}`
}

const readScoreCandidate = (raw, metadata) => {
  if (raw?.score != null) return { key: 'score', value: raw.score }
  if (metadata?.score != null) return { key: 'score', value: metadata.score }
  if (metadata?.vector_score != null) return { key: 'vector_score', value: metadata.vector_score }
  if (raw?.distance != null) return { key: 'distance', value: raw.distance }
  if (metadata?.distance != null) return { key: 'distance', value: metadata.distance }
  return null
}

const formatReferenceScore = (raw, metadata) => {
  const candidate = readScoreCandidate(raw, metadata)
  if (!candidate) return ''

  const numericScore = Number(candidate.value)
  if (!Number.isFinite(numericScore)) return ''

  if (candidate.key === 'distance') {
    return `距离 ${numericScore.toFixed(3)}`
  }
  if (numericScore >= 0 && numericScore <= 1) {
    return `相关度 ${(numericScore * 100).toFixed(1)}%`
  }
  return `分数 ${numericScore.toFixed(3)}`
}

const normalizedItems = computed(() => props.items.map((raw, index) => {
  const metadata = raw?.metadata || {}
  const fileName = raw?.fileName || metadata.fileName || ''
  const fileType = normalizeFileType(raw?.fileType || metadata.fileType || getFileTypeFromName(fileName))
  const pageNumber = raw?.pageNumber ?? metadata.pageNumber ?? metadata.page
  const paragraphIndex = raw?.paragraphIndex ?? metadata.paragraphIndex
  const sectionTitle = raw?.sectionTitle || metadata.sectionTitle || ''
  const headingPath = raw?.headingPath || metadata.headingPath || ''
  const chunkIndex = raw?.chunkIndex ?? metadata.chunkIndex
  const sourceLabel = raw?.sourceLabel || metadata.sourceLabel || ''
  const questionTitle = raw?.questionTitle || metadata.questionTitle || ''
  const rawContent = raw?.content || raw?.snippet || metadata.content || metadata.snippet || ''
  const content = cleanReferenceText(rawContent, fileType)
  const key = `${index}-${fileName}-${pageNumber ?? ''}-${paragraphIndex ?? ''}-${chunkIndex ?? ''}`
  const target = {
    ...raw,
    fileName,
    fileType,
    pageNumber,
    sectionTitle,
    headingPath,
    paragraphIndex,
    chunkIndex,
    content,
    cleanedContent: content,
    sourceLabel: raw?.sourceLabel || metadata.sourceLabel || '',
    questionTitle
  }

  return {
    target,
    key,
    content,
    canToggle: content.length > 260 || content.split('\n').length > 5,
    clickable: pageNumber != null || paragraphIndex != null || sectionTitle || headingPath || content,
    fileName,
    fileTypeLabel: getFileTypeLabel(fileType),
    location: getReferenceLocation(target, index),
    pageNumber,
    sourceLabel,
    questionTitle,
    scoreLabel: formatReferenceScore(raw, metadata)
  }
}))

const isExpanded = (key) => expandedKeys.value.has(key)

const toggle = (key) => {
  const next = new Set(expandedKeys.value)
  if (next.has(key)) {
    next.delete(key)
  } else {
    next.add(key)
  }
  expandedKeys.value = next
}
</script>

<style scoped lang="scss">
.reference-panel {
  margin-left: 3.5rem;
  margin-top: -0.5rem;
  margin-bottom: 0.75rem;
  padding: 0.8rem 0.9rem;
  border-radius: 0.8rem;
  background: rgba(147, 51, 234, 0.06);
  border: 1px solid rgba(147, 51, 234, 0.12);
}

.reference-header {
  font-size: 0.82rem;
  font-weight: 700;
  color: #7e22ce;
  margin-bottom: 0.6rem;
}

.reference-empty {
  color: #6b7280;
  font-size: 0.9rem;
  line-height: 1.55;
}

.reference-card {
  padding: 0.7rem;
  border-radius: 0.65rem;
  background: rgba(255, 255, 255, 0.84);
  border: 1px solid rgba(147, 51, 234, 0.1);
  transition: background-color 0.2s ease, border-color 0.2s ease;

  & + & {
    margin-top: 0.65rem;
  }

  &.clickable {
    cursor: pointer;
  }

  &.clickable:hover,
  &.selected {
    background: rgba(147, 51, 234, 0.1);
    border-color: rgba(147, 51, 234, 0.28);
  }
}

.source-title {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  color: #4c1d95;
  font-weight: 700;
  line-height: 1.35;
}

.source-index {
  flex-shrink: 0;
}

.source-file {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.source-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 0.6rem;
  margin-top: 0.3rem;
  font-size: 0.78rem;
  color: #6b7280;
  line-height: 1.45;
}

.file-type {
  color: #6b21a8;
  font-weight: 700;
}

.reference-body {
  margin-top: 0.6rem;
  color: #374151;
  font-size: 0.9rem;
  line-height: 1.72;
  white-space: pre-wrap;

  &.collapsed {
    display: -webkit-box;
    -webkit-line-clamp: 5;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
}

.reference-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.reference-button {
  border: 1px solid rgba(147, 51, 234, 0.15);
  border-radius: 999px;
  padding: 0.38rem 0.72rem;
  background: #fff;
  color: #6b21a8;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;

  &.primary {
    background: #7e22ce;
    color: #fff;
  }
}
</style>
