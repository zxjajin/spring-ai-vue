<template>
  <div class="pdf-view">
    <div class="pdf-header">
      <div class="header-main">
        <DocumentTextIcon class="icon" />
        <span class="filename">{{ fileName }}</span>
      </div>
      <div v-if="pdfDoc" class="toolbar">
        <button
          class="toolbar-button"
          :disabled="rendering || currentPage <= 1"
          @click="goToPage(currentPage - 1)"
        >
          上一页
        </button>
        <div class="page-indicator">第 {{ currentPage }} / {{ pageCount }} 页</div>
        <button
          class="toolbar-button"
          :disabled="rendering || currentPage >= pageCount"
          @click="goToPage(currentPage + 1)"
        >
          下一页
        </button>
        <button class="toolbar-button" :disabled="rendering" @click="zoomOut">-</button>
        <div class="zoom-indicator">{{ Math.round(scale * 100) }}%</div>
        <button class="toolbar-button" :disabled="rendering" @click="zoomIn">+</button>
      </div>
    </div>
    <div class="pdf-content" ref="containerRef">
      <div v-if="isLoading" class="pdf-loading">
        <div class="loading-spinner"></div>
        <p class="loading-text">正在加载 PDF...</p>
      </div>
      <div v-else-if="errorMessage" class="pdf-error">
        <p>{{ errorMessage }}</p>
      </div>
      <div class="pdf-stage">
        <canvas ref="canvasRef"></canvas>
        <div class="text-layer" ref="textLayerRef"></div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onUnmounted, ref, shallowRef, watch } from 'vue'
import { DocumentTextIcon } from '@heroicons/vue/24/outline'
import * as pdfjsLib from 'pdfjs-dist/build/pdf.mjs'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import standardFontUrl from 'pdfjs-dist/standard_fonts/FoxitSerif.pfb?url'
import cMapUrl from 'pdfjs-dist/cmaps/78-EUC-H.bcmap?url'
pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc

const props = defineProps({
  file: {
    type: [File, null],
    default: null
  },
  fileName: {
    type: String,
    default: ''
  },
  activePage: {
    type: Number,
    default: 1
  }
})

const emit = defineEmits(['page-change', 'document-loaded'])

const DEFAULT_SCALE = 1.25
const MIN_SCALE = 0.8
const MAX_SCALE = 2.4

const canvasRef = ref(null)
const textLayerRef = ref(null)
const containerRef = ref(null)
const isLoading = ref(false)
const rendering = ref(false)
const errorMessage = ref('')
const scale = ref(DEFAULT_SCALE)
const currentPage = ref(1)
const pageCount = ref(0)
const pdfDoc = shallowRef(null)
const pendingPage = ref(null)

let fileUrl = null
let renderTask = null
let documentTask = null
let lastLoadedData = null

const toAssetDirectory = (assetUrl) => {
  if (!assetUrl) return ''
  const normalizedUrl = String(assetUrl)
  const lastSlashIndex = normalizedUrl.lastIndexOf('/')
  return lastSlashIndex >= 0 ? normalizedUrl.slice(0, lastSlashIndex + 1) : normalizedUrl
}

const standardFontDataUrl = toAssetDirectory(standardFontUrl)
const cMapBaseUrl = toAssetDirectory(cMapUrl)

const safeTargetPage = computed(() => {
  const page = Number(props.activePage)
  if (!Number.isFinite(page) || page < 1) return 1
  if (pageCount.value > 0) {
    return Math.min(Math.floor(page), pageCount.value)
  }
  return Math.floor(page)
})

const cleanupObjectUrl = () => {
  if (fileUrl) {
    URL.revokeObjectURL(fileUrl)
    fileUrl = null
  }
}

const cleanupRenderTask = async () => {
  if (renderTask) {
    try {
      await renderTask.cancel()
    } catch (error) {
      if (error?.name !== 'RenderingCancelledException') {
        console.error('取消 PDF 渲染失败:', error)
      }
    } finally {
      renderTask = null
    }
  }
}

const cleanupDocumentTask = async () => {
  if (documentTask) {
    try {
      await documentTask.destroy()
    } catch (error) {
      console.error('销毁 PDF 加载任务失败:', error)
    } finally {
      documentTask = null
    }
  }
}

const cleanupPdf = async () => {
  await cleanupRenderTask()
  if (pdfDoc.value) {
    try {
      await pdfDoc.value.destroy()
    } catch (error) {
      console.error('销毁 PDF 文档失败:', error)
    } finally {
      pdfDoc.value = null
    }
  }
  await cleanupDocumentTask()
  cleanupObjectUrl()
  lastLoadedData = null
}

const clearLayers = () => {
  if (canvasRef.value) {
    const context = canvasRef.value.getContext('2d')
    if (context) {
      context.clearRect(0, 0, canvasRef.value.width, canvasRef.value.height)
    }
  }
  if (textLayerRef.value) {
    textLayerRef.value.innerHTML = ''
    textLayerRef.value.style.width = '0px'
    textLayerRef.value.style.height = '0px'
  }
}

const renderPage = async (pageNumber) => {
  if (!pdfDoc.value || !canvasRef.value || !textLayerRef.value) return

  rendering.value = true
  errorMessage.value = ''
  await cleanupRenderTask()

  try {
    const page = await pdfDoc.value.getPage(pageNumber)
    const viewport = page.getViewport({ scale: scale.value })
    const canvas = canvasRef.value
    const context = canvas.getContext('2d')

    canvas.width = viewport.width
    canvas.height = viewport.height
    canvas.style.width = `${viewport.width}px`
    canvas.style.height = `${viewport.height}px`

    const textLayer = textLayerRef.value
    textLayer.innerHTML = ''
    textLayer.style.width = `${viewport.width}px`
    textLayer.style.height = `${viewport.height}px`

    renderTask = page.render({
      canvasContext: context,
      viewport
    })
    await renderTask.promise

    // Keep text layer best-effort only.
    // Page preview should remain available even if the text-layer API
    // changes across pdf.js versions.
    try {
      if (typeof page.streamTextContent === 'function' && typeof pdfjsLib.TextLayer === 'function') {
        const textContentSource = await page.streamTextContent()
        const textLayerInstance = new pdfjsLib.TextLayer({
          container: textLayer,
          textContentSource,
          viewport
        })
        await textLayerInstance.render()
      } else {
        const textContent = await page.getTextContent()
        textLayer.dataset.textItems = String(textContent.items?.length || 0)
      }
    } catch (textLayerError) {
      console.warn('Text layer 初始化失败，已退回纯预览模式:', textLayerError)
      textLayer.innerHTML = ''
    }

    currentPage.value = pageNumber
    pendingPage.value = null
    emit('page-change', pageNumber)
    await nextTick()
    containerRef.value?.scrollTo({ top: 0, behavior: 'smooth' })
  } catch (error) {
    if (error?.name !== 'RenderingCancelledException') {
      console.error('PDF 页面渲染失败:', error)
      errorMessage.value = `PDF 预览加载失败：${error?.message || '请稍后重试。'}`
    }
  } finally {
    renderTask = null
    rendering.value = false
    isLoading.value = false
  }
}

const loadPdf = async (file) => {
  await cleanupPdf()
  clearLayers()

  if (!file) {
    pageCount.value = 0
    currentPage.value = 1
    return
  }

  try {
    isLoading.value = true
    errorMessage.value = ''
    scale.value = DEFAULT_SCALE

    const fileBuffer = await file.arrayBuffer()
    lastLoadedData = new Uint8Array(fileBuffer)
    fileUrl = URL.createObjectURL(file)
    documentTask = pdfjsLib.getDocument({
      data: lastLoadedData,
      cMapUrl: cMapBaseUrl,
      cMapPacked: true,
      standardFontDataUrl,
      useWorkerFetch: false
    })

    pdfDoc.value = await documentTask.promise
    pageCount.value = pdfDoc.value.numPages
    emit('document-loaded', { pageCount: pageCount.value })
    await renderPage(Math.min(safeTargetPage.value, pageCount.value))
  } catch (error) {
    console.error('PDF 文档加载失败:', error)
    errorMessage.value = `无法打开这个 PDF：${error?.message || '请重新上传后重试。'}`
    isLoading.value = false
  }
}

const goToPage = async (pageNumber) => {
  if (!pdfDoc.value) return
  const nextPage = Math.min(Math.max(pageNumber, 1), pageCount.value)
  if (rendering.value) {
    pendingPage.value = nextPage
    return
  }
  if (nextPage === currentPage.value && !isLoading.value) return
  await renderPage(nextPage)
}

const zoomIn = async () => {
  if (scale.value >= MAX_SCALE) return
  scale.value = Math.min(MAX_SCALE, Number((scale.value + 0.2).toFixed(2)))
  await renderPage(currentPage.value)
}

const zoomOut = async () => {
  if (scale.value <= MIN_SCALE) return
  scale.value = Math.max(MIN_SCALE, Number((scale.value - 0.2).toFixed(2)))
  await renderPage(currentPage.value)
}

watch(() => props.file, async (file) => {
  await loadPdf(file)
}, { immediate: true })

watch(() => props.activePage, async (pageNumber) => {
  if (!pdfDoc.value) return
  const targetPage = Number(pageNumber)
  if (!Number.isFinite(targetPage)) return
  if (targetPage !== currentPage.value) {
    await goToPage(targetPage)
  }
})

watch(rendering, async (isRendering) => {
  if (isRendering || pendingPage.value == null) return
  if (pendingPage.value !== currentPage.value) {
    const targetPage = pendingPage.value
    pendingPage.value = null
    await goToPage(targetPage)
  }
})

onUnmounted(async () => {
  await cleanupPdf()
})
</script>

<style scoped lang="scss">
@import 'pdfjs-dist/web/pdf_viewer.css';

.pdf-view {
  flex: 1;
  display: flex;
  flex-direction: column;
  border-right: 1px solid rgba(0, 0, 0, 0.08);
  background: #fff;

  .pdf-header {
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

  .toolbar {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
    justify-content: flex-end;
  }

  .toolbar-button {
    min-width: 3rem;
    height: 2rem;
    padding: 0 0.7rem;
    border: 1px solid rgba(0, 0, 0, 0.08);
    border-radius: 0.55rem;
    background: #fff;
    color: #374151;
    cursor: pointer;
    transition: background-color 0.2s ease, border-color 0.2s ease;

    &:hover:not(:disabled) {
      background: #f3f4f6;
      border-color: rgba(0, 0, 0, 0.14);
    }

    &:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
  }

  .page-indicator,
  .zoom-indicator {
    min-width: 5.5rem;
    text-align: center;
    font-size: 0.88rem;
    color: #4b5563;
  }

  .pdf-content {
    position: relative;
    flex: 1;
    overflow: auto;
    padding: 1rem;
    background:
      radial-gradient(circle at top, rgba(59, 130, 246, 0.08), transparent 40%),
      linear-gradient(180deg, #eef2ff 0%, #f8fafc 100%);
  }

  .pdf-stage {
    position: relative;
    width: fit-content;
    margin: 0 auto;
  }

  canvas {
    display: block;
    background: #fff;
    box-shadow: 0 20px 45px rgba(15, 23, 42, 0.12);
    border-radius: 0.25rem;
    max-width: 100%;
  }

  .text-layer {
    position: absolute;
    inset: 0;
    overflow: hidden;
    opacity: 0;
    line-height: 1;
    pointer-events: none;
    color: transparent;
    user-select: none;
  }

  .text-layer :deep(span),
  .text-layer :deep(br) {
    color: transparent;
    opacity: 0;
  }

  .pdf-loading,
  .pdf-error {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1rem;
    z-index: 2;
  }

  .pdf-loading {
    background: rgba(248, 250, 252, 0.86);
    backdrop-filter: blur(6px);
  }

  .pdf-error {
    color: #b91c1c;
    text-align: center;
    padding: 2rem;
  }

  .loading-spinner {
    width: 44px;
    height: 44px;
    border: 4px solid rgba(59, 130, 246, 0.15);
    border-left-color: #2563eb;
    border-radius: 999px;
    animation: spin 1s linear infinite;
  }

  .loading-text {
    color: #475569;
    font-weight: 600;
  }
}

.dark {
  .pdf-view {
    background: #111827;
    border-right-color: rgba(255, 255, 255, 0.08);

    .pdf-header {
      background: rgba(17, 24, 39, 0.95);
      border-bottom-color: rgba(255, 255, 255, 0.08);
    }

    .filename {
      color: #f9fafb;
    }

    .icon {
      color: #cbd5e1;
    }

    .toolbar-button {
      background: rgba(30, 41, 59, 0.9);
      color: #e5e7eb;
      border-color: rgba(255, 255, 255, 0.08);

      &:hover:not(:disabled) {
        background: rgba(51, 65, 85, 0.96);
      }
    }

    .page-indicator,
    .zoom-indicator {
      color: #cbd5e1;
    }

    .pdf-content {
      background:
        radial-gradient(circle at top, rgba(14, 165, 233, 0.16), transparent 38%),
        linear-gradient(180deg, #020617 0%, #111827 100%);
    }

    canvas {
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
    }

    .pdf-loading {
      background: rgba(2, 6, 23, 0.72);
    }

    .loading-text {
      color: #e2e8f0;
    }
  }
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }

  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 1024px) {
  .pdf-view {
    .pdf-header {
      align-items: flex-start;
      flex-direction: column;
    }

    .toolbar {
      width: 100%;
      justify-content: flex-start;
    }
  }
}
</style>
