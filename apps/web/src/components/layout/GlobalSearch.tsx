import { useEffect, useMemo, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { flatNavItems } from '@/lib/navConfig'
import { cn } from '@/lib/utils'

function isTypingTarget(t: EventTarget | null) {
  const el = t as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

/**
 * Page search. Hidden until the user presses "/" (or Ctrl/Cmd+K) anywhere in the app,
 * then it opens as a popup. Esc closes it, Enter opens the highlighted page.
 */
export function GlobalSearch() {
  const { hasPermission } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const allItems = useMemo(() => flatNavItems(hasPermission), [hasPermission])

  const results = useMemo(() => {
    const q = query.toLowerCase().trim()
    if (!q) return allItems.slice(0, 10)
    return allItems
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.to.toLowerCase().includes(q) ||
          (item.heading ?? '').toLowerCase().includes(q)
      )
      .slice(0, 30)
  }, [allItems, query])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const slash = e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey
      const ctrlK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'
      if ((slash && !isTypingTarget(e.target)) || ctrlK) {
        e.preventDefault()
        setOpen(true)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (open) {
      setQuery('')
      setActive(0)
      // wait for the input to mount
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }, [open])

  useEffect(() => setActive(0), [query])

  const close = () => setOpen(false)

  const go = (to: string) => {
    close()
    navigate(to)
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/40 px-4 pt-[15vh]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl">
        <div className="relative border-b">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages…"
            className="h-12 w-full bg-transparent pl-11 pr-4 text-sm outline-none placeholder:text-muted-foreground"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                close()
              } else if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActive((i) => Math.min(i + 1, results.length - 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActive((i) => Math.max(i - 1, 0))
              } else if (e.key === 'Enter' && results[active]) {
                e.preventDefault()
                go(results[active].to)
              }
            }}
          />
        </div>
        {results.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">No pages match your search.</p>
        ) : (
          <ul className="max-h-72 overflow-y-auto py-1">
            {results.map((item, i) => (
              <li key={item.to}>
                <button
                  type="button"
                  className={cn(
                    'flex w-full flex-col gap-0.5 px-4 py-2 text-left text-sm transition-colors hover:bg-accent',
                    i === active && 'bg-accent'
                  )}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(item.to)}
                >
                  <span className="font-medium">{item.label}</span>
                  {item.heading && <span className="text-xs text-muted-foreground">{item.heading}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="border-t px-4 py-2 text-xs text-muted-foreground">
          ↑ ↓ to move · Enter to open · Esc to close
        </div>
      </div>
    </div>
  )
}
