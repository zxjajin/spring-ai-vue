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
      @click="$emit('select', item.raw, item.key)"
      @keydown.enter.prevent="$emit('select', item.raw, item.key)"
    >
      <div class="reference-source">
        <div class="source-title">#{{ index + 1 }} {{ item.label }}</div>
        <div class="source-meta">
          <span v-if="item.fileName">{{ item.fileName }}</span>
          <span v-if="item.fileType">{{ item.fileType }}</span>
          <span v-if="item.pageNumber != null">第 {{ item.pageNumber }} 页</span>
          <span v-if="item.questionTitle">问题：{{ item.questionTitle }}</span>
          <span v-if="item.sectionTitle">章节：{{ item.sectionTitle }}</span>
          <span v-if="item.headingPath">路径：{{ item.headingPath }}</span>
          <span v-if="item.paragraphIndex != null">段落 {{ item.paragraphIndex }}</span>
          <span v-if="item.chunkIndex != null">片段 {{ item.chunkIndex }}</span>
          <span v-if="item.score != null">相似度 {{ item.score }}</span>
        </div>
      </div>

      <div class="reference-body">
        {{ isExpanded(item.key) ? item.content : item.preview }}
      </div>

      <div class="reference-actions">
        <button class="reference-button" @click.stop="$emit('copy', item.raw)">复制引用片段</button>
        <button v-if="item.canToggle" class="reference-button" @click.stop="toggle(item.key)">
          {{ isExpanded(item.key) ? '收起' : '展开' }}
        </button>
        <button v-if="item.pageNumber != null" class="reference-button primary" @click.stop="$emit('scope-page', item.raw)">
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

const normalizeText = (value) => String(value || '')
  .replace(/[ \t\r\f\v]+/g, ' ')
  .replace(/([\u4e00-\u9fa5])\s+([\u4e00-\u9fa5])/g, '$1$2')
  .replace(/\n{3,}/g, '\n\n')
  .trim()

const formatScore = (score) => {
  const numericScore = Number(score)
  if (!Number.isFinite(numericScore)) return null
  return numericScore <= 1 ? `${(numericScore * 100).toFixed(1)}%` : numericScore.toFixed(3)
}

const toHeadingPath = (value) => Array.isArray(value) ? value.join(' / ') : value

const normalizedItems = computed(() => props.items.map((raw, index) => {
  const metadata = raw?.metadata || {}
  const content = normalizeText(raw?.content || raw?.snippet || metadata.content || metadata.snippet || '')
  const fileName = raw?.fileName || metadata.fileName || ''
  const fileType = String(raw?.fileType || metadata.fileType || '').toUpperCase()
  const pageNumber = raw?.pageNumber ?? metadata.pageNumber ?? metadata.page
  const paragraphIndex = raw?.paragraphIndex ?? metadata.paragraphIndex
  const sectionTitle = raw?.sectionTitle || metadata.sectionTitle || ''
  const headingPath = toHeadingPath(raw?.headingPath || metadata.headingPath || '')
  const sourceLabel = raw?.sourceLabel || metadata.sourceLabel || ''
  const key = `${index}-${fileName}-${pageNumber ?? ''}-${paragraphIndex ?? ''}-${raw?.chunkIndex ?? metadata.chunkIndex ?? ''}`

  return {
    raw,
    key,
    content,
    preview: content.length > 260 ? `${content.slice(0, 260)}...` : content,
    canToggle: content.length > 260,
    clickable: pageNumber != null || paragraphIndex != null || sectionTitle || headingPath,
    label: sourceLabel || sectionTitle || headingPath || fileName || '文档片段',
    fileName,
    fileType,
    pageNumber,
    questionTitle: raw?.questionTitle || metadata.questionTitle || '',
    sectionTitle,
    headingPath,
    paragraphIndex,
    chunkIndex: raw?.chunkIndex ?? metadata.chunkIndex,
    score: formatScore(raw?.score ?? metadata.score)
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
  padding: 0.9rem 1rem;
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
  padding: 0.75rem;
  border-radius: 0.7rem;
  background: rgba(255, 255, 255, 0.78);
  border: 1px solid rgba(147, 51, 234, 0.1);
  transition: background-color 0.2s ease, border-color 0.2s ease;

  & + & {
    margin-top: 0.75rem;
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
  font-weight: 700;
  color: #4c1d95;
  margin-bottom: 0.35rem;
}

.source-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem 0.65rem;
  font-size: 0.78rem;
  color: #6b7280;
}

.reference-body {
  margin-top: 0.65rem;
  color: #374151;
  font-size: 0.9rem;
  line-height: 1.6;
  white-space: pre-wrap;
}

.reference-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  margin-top: 0.8rem;
}

.reference-button {
  border: 1px solid rgba(147, 51, 234, 0.15);
  border-radius: 999px;
  padding: 0.42rem 0.8rem;
  background: #fff;
  color: #6b21a8;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;

  &.primary {
    background: #7e22ce;
    color: #fff;
  }
}
</style>
