export type ChatRole = 'user' | 'assistant'

export interface ChatMessage {
  id: string
  role: ChatRole
  content: string
  createdAt: string
  auditId?: string | null
}

export interface ChatTurn {
  message: ChatMessage
  reply: ChatMessage
}
