const BASE_URL = 'http://localhost:8080'

const unwrapResult = async (response) => {
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
  }

  const payload = await response.json()
  if (payload && typeof payload === 'object' && Object.prototype.hasOwnProperty.call(payload, 'ok')) {
    if (payload.ok !== 1) {
      throw new Error(payload.msg || 'Request failed')
    }
    return payload.data
  }

  return payload
}

const unwrapHistoryList = (res) => {
  if (Array.isArray(res)) {
    return res
  }
  if (Array.isArray(res?.data)) {
    return res.data
  }
  if (Array.isArray(res?.data?.data)) {
    return res.data.data
  }
  return []
}

const normalizeHistoryItem = (item, type = 'chat') => {
  const rawItem = item && typeof item === 'object' ? item : { id: item }
  const chatId = String(rawItem.chatId || rawItem.conversationId || rawItem.id || '')
  const suffix = String(chatId || '').slice(-6)
  const fallbackTitle = type === 'pdf'
    ? `PDF对话 ${suffix}`
    : type === 'service'
      ? `咨询 ${suffix}`
      : `对话 ${suffix}`
  const title = rawItem.fileName || rawItem.title || fallbackTitle

  return {
    ...rawItem,
    id: chatId,
    chatId,
    conversationId: chatId,
    title,
    fileName: rawItem.fileName || ''
  }
}

export const chatAPI = {
  async sendMessage(data, chatId) {
    try {
      const url = new URL(`${BASE_URL}/ai/chat`)
      if (chatId) {
        url.searchParams.append('chatId', chatId)
      }

      const response = await fetch(url, {
        method: 'POST',
        body: data instanceof FormData ? data : new URLSearchParams({ prompt: data })
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      return response.body.getReader()
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  async getChatHistory(type = 'chat') {
    try {
      const response = await fetch(`${BASE_URL}/ai/history/${type}`)
      const res = await unwrapResult(response)
      return unwrapHistoryList(res).map(item => normalizeHistoryItem(item, type))
    } catch (error) {
      console.error('API Error:', error)
      return []
    }
  },

  async getChatMessages(chatId, type = 'chat') {
    try {
      const response = await fetch(`${BASE_URL}/ai/history/${type}/${chatId}`)
      const messages = await unwrapResult(response)
      return (messages || []).map(msg => ({
        ...msg,
        timestamp: new Date()
      }))
    } catch (error) {
      console.error('API Error:', error)
      return []
    }
  },

  async sendGameMessage(prompt, chatId) {
    try {
      const response = await fetch(`${BASE_URL}/ai/game?prompt=${encodeURIComponent(prompt)}&chatId=${chatId}`, {
        method: 'GET'
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      return response.body.getReader()
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  async sendServiceMessage(prompt, chatId) {
    try {
      const response = await fetch(`${BASE_URL}/ai/service?prompt=${encodeURIComponent(prompt)}&chatId=${chatId}`, {
        method: 'GET'
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      return response.body.getReader()
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  async sendPdfMessage(prompt, chatId, answerMode = 'interview') {
    try {
      const url = new URL(`${BASE_URL}/ai/pdf/chat`)
      url.searchParams.set('prompt', prompt)
      url.searchParams.set('chatId', chatId)
      url.searchParams.set('answerMode', answerMode)

      const response = await fetch(url, {
        method: 'GET',
        signal: AbortSignal.timeout(30000)
      })

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      return response.body.getReader()
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  async getPdfChatDetail(prompt, chatId, answerMode = 'interview') {
    try {
      const url = new URL(`${BASE_URL}/ai/pdf/chat/detail`)
      url.searchParams.set('prompt', prompt)
      url.searchParams.set('chatId', chatId)
      url.searchParams.set('answerMode', answerMode)

      const response = await fetch(url, {
        method: 'GET'
      })

      return await unwrapResult(response)
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  async uploadPdf(file, chatId) {
    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch(`${BASE_URL}/ai/pdf/upload/${chatId}`, {
        method: 'POST',
        body: formData
      })

      return await unwrapResult(response)
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  async getPdfFile(chatId) {
    try {
      const response = await fetch(`${BASE_URL}/ai/pdf/file/${chatId}`)

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      return response
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  async deletePdfFile(chatId, fileName) {
    try {
      const response = await fetch(`${BASE_URL}/ai/pdf/${chatId}/file?fileName=${encodeURIComponent(fileName)}`, {
        method: 'DELETE'
      })

      return await unwrapResult(response)
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  async uploadDocument(file, chatId) {
    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch(`${BASE_URL}/ai/document/upload/${chatId}`, {
        method: 'POST',
        body: formData
      })

      return await unwrapResult(response)
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  async sendDocumentMessage(prompt, chatId, answerMode = 'interview') {
    try {
      const url = new URL(`${BASE_URL}/ai/document/chat`)
      url.searchParams.set('prompt', prompt)
      url.searchParams.set('chatId', chatId)
      url.searchParams.set('answerMode', answerMode)

      const response = await fetch(url, {
        method: 'GET',
        signal: AbortSignal.timeout(30000)
      })

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      return response.body.getReader()
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  async getDocumentChatDetail(prompt, chatId, answerMode = 'interview') {
    try {
      const url = new URL(`${BASE_URL}/ai/document/chat/detail`)
      url.searchParams.set('prompt', prompt)
      url.searchParams.set('chatId', chatId)
      url.searchParams.set('answerMode', answerMode)

      const response = await fetch(url, {
        method: 'GET'
      })

      return await unwrapResult(response)
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  async deleteDocumentFile(chatId, fileName) {
    try {
      const response = await fetch(`${BASE_URL}/ai/document/${chatId}/file?fileName=${encodeURIComponent(fileName)}`, {
        method: 'DELETE'
      })

      return await unwrapResult(response)
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  async getDocumentFile(chatId) {
    try {
      const response = await fetch(`${BASE_URL}/ai/document/file/${chatId}`)

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      return response
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  }
}
