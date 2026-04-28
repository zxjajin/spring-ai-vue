<template>
  <div class="document-view markdown-view">
    <div class="document-header">
      <div class="header-main">
        <DocumentTextIcon class="icon" />
        <span class="filename">{{ fileName }}</span>
      </div>
      <button class="toolbar-button" :disabled="!rawText" @click="$emit('copy-document')">复制原文</button>
    </div>
    <div ref="contentRef" class="document-content markdown-body" v-html="html"></div>
  </div>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { DocumentTextIcon } from '@heroicons/vue/24/outline'

const props = defineProps({
  fileName: {
    type: String,
    default: ''
  },
  rawText: {
    type: String,
    default: ''
  },
  activeTarget: {
    type: Object,
    default: null
  }
})

defineEmits(['copy-document'])

marked.setOptions({
  breaks: true,
  gfm: true
})

const contentRef = ref(null)

const html = computed(() => {
  const rendered = marked.parse(props.rawText || '暂无可预览内容')
  return DOMPurify.sanitize(rendered, {
    ADD_TAGS: ['table', 'thead', 'tbody', 'tr', 'th', 'td', 'code', 'pre', 'blockquote'],
    ADD_ATTR: ['class', 'id']
  })
})

const normalize = (value) => String(value || '').trim().toLowerCase()

const scrollToHeading = async () => {
  await nextTick()
  const target = props.activeTarget
  if (!target || !contentRef.value) return

  const labels = [
    target.sectionTitle,
    Array.isArray(target.headingPath) ? target.headingPath[target.headingPath.length - 1] : target.headingPath
  ].filter(Boolean).map(normalize)

  if (!labels.length) return

  const headings = Array.from(contentRef.value.querySelectorAll('h1,h2,h3,h4,h5,h6'))
  const match = headings.find(node => labels.some(label => normalize(node.textContent).includes(label)))
  match?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

watch(() => props.activeTarget, scrollToHeading, { deep: true })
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

.markdown-body {
  color: #1f2937;
  line-height: 1.72;

  :deep(h1), :deep(h2), :deep(h3) {
    margin: 1.3em 0 0.65em;
    color: #111827;
  }

  :deep(h1:first-child), :deep(h2:first-child), :deep(h3:first-child) {
    margin-top: 0;
  }

  :deep(pre) {
    overflow-x: auto;
    padding: 1rem;
    border-radius: 0.6rem;
    background: #111827;
    color: #f9fafb;
  }

  :deep(code) {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }

  :deep(:not(pre) > code) {
    padding: 0.15rem 0.35rem;
    border-radius: 0.3rem;
    background: rgba(147, 51, 234, 0.09);
    color: #6b21a8;
  }

  :deep(blockquote) {
    margin: 1rem 0;
    padding: 0.75rem 1rem;
    border-left: 4px solid #9333ea;
    background: rgba(147, 51, 234, 0.06);
    color: #4b5563;
  }

  :deep(table) {
    width: 100%;
    border-collapse: collapse;
    margin: 1rem 0;
  }

  :deep(th), :deep(td) {
    border: 1px solid #e5e7eb;
    padding: 0.65rem;
    text-align: left;
  }

  :deep(th) {
    background: #f3f4f6;
  }
}
</style>
