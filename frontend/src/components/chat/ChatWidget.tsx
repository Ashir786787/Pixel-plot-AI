import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { useToast } from '@/components/ui/toast-context'
import {
  IconChat,
  IconClose,
  IconSend,
  IconSparkles,
  IconTrash,
} from '@/components/ui/icons'
import {
  ApiError,
  clearChatMessages,
  getChatMessages,
  sendChatMessage,
} from '@/services/api'
import type { ChatMessage } from '@/types/chat'
import { cn } from '@/utils/cn'

const suggestions = [
  'What should I fix first?',
  'Which finding affects accessibility?',
  'Suggest a verification plan.',
]

function currentAuditId(pathname: string): string | undefined {
  const match = /^\/audits\/([^/]+)/.exec(pathname)
  if (!match) return undefined
  try {
    return decodeURIComponent(match[1])
  } catch {
    return match[1]
  }
}

function messageTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

export function ChatWidget() {
  const { pathname } = useLocation()
  const { showToast } = useToast()
  const auditId = currentAuditId(pathname)

  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string>()
  const [input, setInput] = useState('')
  const [clearOpen, setClearOpen] = useState(false)
  const [clearing, setClearing] = useState(false)

  const toggleRef = useRef<HTMLButtonElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const requestedRef = useRef(false)

  useEffect(() => {
    if (!open || requestedRef.current) return
    requestedRef.current = true
    setLoading(true)
    getChatMessages()
      .then((transcript) => {
        setMessages(transcript)
        setError(undefined)
      })
      .catch((caught) => {
        setError(
          caught instanceof ApiError
            ? caught.message
            : 'The conversation could not be loaded.',
        )
      })
      .finally(() => {
        setLoading(false)
      })
  }, [open])

  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 0)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    const element = listRef.current
    if (element) element.scrollTop = element.scrollHeight
  }, [messages, sending, open])

  function closePanel() {
    setOpen(false)
    window.requestAnimationFrame(() => toggleRef.current?.focus())
  }

  async function handleSend() {
    const text = input.trim()
    if (!text || sending) return
    const pending: ChatMessage = {
      id: `pending-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
      auditId,
    }
    setMessages((current) => [...current, pending])
    setInput('')
    setSending(true)
    setError(undefined)
    try {
      const turn = await sendChatMessage(text, auditId)
      setMessages((current) => [
        ...current.filter((message) => message.id !== pending.id),
        turn.message,
        turn.reply,
      ])
    } catch (caught) {
      setMessages((current) => current.filter((message) => message.id !== pending.id))
      setInput(text)
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'The assistant could not reply. Try again.',
      )
    } finally {
      setSending(false)
    }
  }

  async function handleClear() {
    if (clearing) return
    setClearing(true)
    setError(undefined)
    try {
      await clearChatMessages()
      setMessages([])
      setClearOpen(false)
      showToast('Assistant conversation cleared.', 'info')
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'The conversation could not be cleared.',
      )
    } finally {
      setClearing(false)
    }
  }

  return (
    <>
      <button
        ref={toggleRef}
        type="button"
        onClick={() => (open ? closePanel() : setOpen(true))}
        aria-expanded={open}
        aria-controls="assistant-panel"
        aria-label={open ? 'Close the AI assistant' : 'Open the AI assistant'}
        className="focus-ring fixed bottom-4 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full border border-brand-500/40 bg-brand text-xl text-white shadow-[0_18px_40px_-18px_rgba(124,58,237,0.95)] transition-colors hover:bg-brand-hover active:bg-brand-hover sm:bottom-6 sm:right-6"
      >
        {open ? <IconClose aria-hidden="true" /> : <IconSparkles aria-hidden="true" />}
      </button>

      {open ? (
        <section
          id="assistant-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="assistant-title"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation()
              closePanel()
            }
          }}
          className="fixed bottom-20 right-4 z-40 flex max-h-[min(36rem,calc(100dvh-7rem))] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-card border border-line bg-surface shadow-2xl sm:right-6 sm:w-[24rem]"
        >
          <header className="flex items-start gap-3 border-b border-line-soft p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-brand-500/25 bg-brand-50 text-brand-600">
              <IconChat aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 id="assistant-title" className="text-sm font-semibold text-ink">
                Pixel Pilot assistant
              </h2>
              <p className="mt-0.5 text-[11px] leading-relaxed text-ink-soft">
                {auditId
                  ? 'Using the open analysis as context.'
                  : 'Open an analysis to add report context.'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setClearOpen(true)}
                disabled={messages.length === 0 || sending}
                aria-label="Clear assistant conversation"
                className="focus-ring flex h-9 w-9 items-center justify-center rounded-control text-ink-faint transition-colors hover:bg-surface-raised hover:text-ink disabled:pointer-events-none disabled:opacity-40"
              >
                <IconTrash aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={closePanel}
                aria-label="Close the AI assistant"
                className="focus-ring flex h-9 w-9 items-center justify-center rounded-control text-ink-faint transition-colors hover:bg-surface-raised hover:text-ink"
              >
                <IconClose aria-hidden="true" />
              </button>
            </div>
          </header>

          <div
            ref={listRef}
            className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4"
            role="log"
            aria-label="Assistant conversation"
          >
            {loading ? (
              <div className="flex items-center gap-2 text-xs text-ink-soft" role="status">
                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
                Loading conversation…
              </div>
            ) : messages.length === 0 ? (
              <div className="space-y-3">
                <p className="text-sm leading-relaxed text-ink-soft">
                  Ask about a finding, the next change to make, or how to verify a fix.
                  Answers use your stored audit context, not measured user behaviour.
                </p>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => {
                        setInput(suggestion)
                        textareaRef.current?.focus()
                      }}
                      className="focus-ring rounded-full border border-line bg-surface-raised px-3 py-1.5 text-left text-xs text-ink-soft transition-colors hover:border-brand-500/40 hover:text-ink"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <ol className="space-y-3">
                {messages.map((message) => {
                  const isUser = message.role === 'user'
                  return (
                    <li
                      key={message.id}
                      className={cn('flex', isUser ? 'justify-end' : 'justify-start')}
                    >
                      <div
                        className={cn(
                          'max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm leading-relaxed',
                          isUser
                            ? 'rounded-br-md bg-brand text-white'
                            : 'rounded-bl-md border border-line bg-surface-raised text-ink',
                        )}
                      >
                        <span className="sr-only">
                          {isUser ? 'You said: ' : 'Assistant said: '}
                        </span>
                        {message.content}
                        <span
                          className={cn(
                            'mt-1 block text-[10px]',
                            isUser ? 'text-white/90' : 'text-ink-faint',
                          )}
                        >
                          {messageTime(message.createdAt)}
                        </span>
                      </div>
                    </li>
                  )
                })}
                {sending ? (
                  <li className="flex justify-start" role="status">
                    <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-line bg-surface-raised px-3 py-2 text-xs text-ink-soft">
                      <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
                      Thinking…
                    </div>
                  </li>
                ) : null}
              </ol>
            )}
          </div>

          {error ? (
            <div className="px-4 pb-2">
              <Alert tone="danger" onDismiss={() => setError(undefined)}>
                {error}
              </Alert>
            </div>
          ) : null}

          <form
            className="border-t border-line-soft p-3"
            onSubmit={(event) => {
              event.preventDefault()
              void handleSend()
            }}
          >
            <label htmlFor="assistant-input" className="sr-only">
              Message the assistant
            </label>
            <div className="flex items-end gap-2">
              <textarea
                id="assistant-input"
                ref={textareaRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    void handleSend()
                  }
                }}
                rows={2}
                maxLength={4000}
                placeholder="Ask about your analysis…"
                className="focus-ring min-h-[44px] w-full resize-none rounded-control border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-faint"
              />
              <button
                type="submit"
                aria-label="Send message"
                disabled={!input.trim() || sending}
                className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-brand-500/50 bg-brand text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {sending ? (
                  <span
                    aria-hidden="true"
                    className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                  />
                ) : (
                  <IconSend aria-hidden="true" />
                )}
              </button>            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-ink-faint">
              AI guidance only. It is not a measured behaviour, compliance, or
              conversion result.
            </p>
          </form>
        </section>
      ) : null}

      <Dialog
        open={clearOpen}
        onClose={() => {
          if (!clearing) setClearOpen(false)
        }}
        title="Clear this conversation?"
        description="This removes the stored assistant messages for your account. Analyses and reports are not affected."
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => setClearOpen(false)}
              disabled={clearing}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={clearing}
              onClick={handleClear}
              icon={<IconTrash />}
            >
              {clearing ? 'Clearing…' : 'Clear conversation'}
            </Button>
          </div>
        }
      />
    </>
  )
}
