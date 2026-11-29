import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Search,
  Pin,
  PinOff,
  LayoutDashboard,
  Database,
  Clock,
  CalendarDays,
  Wallet,
  Receipt,
  UserPlus,
  Megaphone,
  BarChart3,
  Shield,
  type LucideIcon,
} from 'lucide-react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { flatNavItems } from '@/lib/navConfig'
import { cn } from '@/lib/utils'

type Item = ReturnType<typeof flatNavItems>[number]

const GENERAL = 'General'
const COLS = 5

const SECTION_STYLE: Record<string, { icon: LucideIcon; bg: string }> = {
  [GENERAL]: { icon: LayoutDashboard, bg: 'bg-orange-500' },
  Masters: { icon: Database, bg: 'bg-blue-500' },
  'Time & Attendance': { icon: Clock, bg: 'bg-emerald-500' },
  Leave: { icon: CalendarDays, bg: 'bg-teal-500' },
  Payroll: { icon: Wallet, bg: 'bg-orange-500' },
  'Claims & Loans': { icon: Receipt, bg: 'bg-violet-500' },
  Recruitment: { icon: UserPlus, bg: 'bg-pink-500' },
  Communication: { icon: Megaphone, bg: 'bg-sky-500' },
  Reports: { icon: BarChart3, bg: 'bg-indigo-500' },
  Administration: { icon: Shield, bg: 'bg-slate-500' },
}

const PIN_KEY = 'hrm.search.pinned'
const USE_KEY = 'hrm.search.usage'

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage can be unavailable; the search still works */
  }
}

function isTypingTarget(t: EventTarget | null) {
  const el = t as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

const sectionOf = (i: Item) => i.heading ?? GENERAL

/**
 * Page search. Hidden until the user presses "/" (or Ctrl/Cmd+K), then opens as a popup with
 * category chips, pinned pages, frequently used pages and full-text results.
 */
export function GlobalSearch() {
  const { hasPermission } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string>('All')
  const [active, setActive] = useState(0)
  const [pinned, setPinned] = useState<string[]>(() => readJson<string[]>(PIN_KEY, []))
  const [usage, setUsage] = useState<Record<string, number>>(() => readJson(USE_KEY, {}))
  const inputRef = useRef<HTMLInputElement>(null)

  const allItems = useMemo(() => flatNavItems(hasPermission), [hasPermission])
  const byPath = useMemo(() => new Map(allItems.map((i) => [i.to, i])), [allItems])

  const categories = useMemo(() => {
    const seen: string[] = []
    for (const i of allItems) if (!seen.includes(sectionOf(i))) seen.push(sectionOf(i))
    return ['All', ...seen.filter((s) => s !== GENERAL)]
  }, [allItems])

  const browsing = !query.trim() && category === 'All'

  const pinnedItems = useMemo(
    () => pinned.map((p) => byPath.get(p)).filter((x): x is Item => !!x),
    [pinned, byPath]
  )

  const frequentItems = useMemo(() => {
    const used = Object.entries(usage)
      .sort((a, b) => b[1] - a[1])
      .map(([p]) => byPath.get(p))
      .filter((x): x is Item => !!x && !pinned.includes(x.to))
    const filler = allItems.filter((i) => !pinned.includes(i.to) && !used.includes(i))
    return [...used, ...filler].slice(0, COLS)
  }, [usage, byPath, allItems, pinned])

  const results = useMemo(() => {
    const q = query.toLowerCase().trim()
    return allItems
      .filter((i) => category === 'All' || sectionOf(i) === category)
      .filter(
        (i) =>
          !q ||
          i.label.toLowerCase().includes(q) ||
          i.to.toLowerCase().includes(q) ||
          sectionOf(i).toLowerCase().includes(q)
      )
      .slice(0, 40)
  }, [allItems, query, category])

  // Everything the arrow keys can land on, in on-screen order
  const visible: Item[] = browsing ? [...pinnedItems, ...frequentItems] : results

  const close = useCallback(() => setOpen(false), [])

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
      setCategory('All')
      setActive(0)
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }, [open])

  useEffect(() => setActive(0), [query, category])

  const go = (item: Item) => {
    const next = { ...usage, [item.to]: (usage[item.to] ?? 0) + 1 }
    setUsage(next)
    writeJson(USE_KEY, next)
    close()
    navigate(item.to)
  }

  const togglePin = (item: Item) => {
    const next = pinned.includes(item.to) ? pinned.filter((p) => p !== item.to) : [...pinned, item.to]
    setPinned(next)
    writeJson(PIN_KEY, next)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    const last = visible.length - 1
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
    } else if (e.key === 'ArrowRight') {
      if (!query || e.currentTarget === e.target) {
        // let the caret move while typing; arrows navigate only when the box is empty
        if (!query) {
          e.preventDefault()
          setActive((i) => Math.min(i + 1, last))
        }
      }
    } else if (e.key === 'ArrowLeft') {
      if (!query) {
        e.preventDefault()
        setActive((i) => Math.max(i - 1, 0))
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(i + (browsing ? COLS : 1), last))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - (browsing ? COLS : 1), 0))
    } else if (e.key === 'Enter' && visible[active]) {
      e.preventDefault()
      go(visible[active])
    }
  }

  if (!open) return null

  const Tile = ({ item, index }: { item: Item; index: number }) => {
    const style = SECTION_STYLE[sectionOf(item)] ?? SECTION_STYLE[GENERAL]
    const Icon = style.icon
    const isPinned = pinned.includes(item.to)
    return (
      <div className="group relative">
        <button
          type="button"
          onMouseEnter={() => setActive(index)}
          onClick={() => go(item)}
          className={cn(
            'flex w-full flex-col items-center gap-2 rounded-xl p-2 text-center transition',
            index === active ? 'bg-accent ring-1 ring-orange-500/60' : 'hover:bg-accent/60'
          )}
        >
          <span className={cn('flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow', style.bg)}>
            <Icon className="h-6 w-6" />
          </span>
          <span className="text-xs font-medium leading-tight">{item.label}</span>
        </button>
        <button
          type="button"
          aria-label={isPinned ? 'Unpin' : 'Pin'}
          onClick={() => togglePin(item)}
          className="absolute right-1 top-1 rounded p-1 text-muted-foreground opacity-0 transition hover:text-foreground group-hover:opacity-100"
        >
          {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
        </button>
      </div>
    )
  }

  const Card = ({ item, index }: { item: Item; index: number }) => {
    const style = SECTION_STYLE[sectionOf(item)] ?? SECTION_STYLE[GENERAL]
    const Icon = style.icon
    const isPinned = pinned.includes(item.to)
    return (
      <div className="group relative">
        <button
          type="button"
          onMouseEnter={() => setActive(index)}
          onClick={() => go(item)}
          className={cn(
            'flex h-full w-full flex-col items-center gap-1.5 rounded-xl border bg-card px-2 py-3 text-center transition',
            index === active ? 'border-orange-500/70 bg-accent' : 'hover:bg-accent/60'
          )}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <Icon className="h-4 w-4" />
          </span>
          <span className="text-xs font-medium leading-tight">{item.label}</span>
          <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{sectionOf(item)}</span>
        </button>
        <button
          type="button"
          aria-label={isPinned ? 'Unpin' : 'Pin'}
          onClick={() => togglePin(item)}
          className="absolute right-1 top-1 rounded p-1 text-muted-foreground opacity-0 transition hover:text-foreground group-hover:opacity-100"
        >
          {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
        </button>
      </div>
    )
  }

  // Render on <body>: the top bar uses backdrop-blur, which would otherwise clip a fixed popup to the bar's height.
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/60 px-4 pb-10 pt-[12vh] backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="w-full max-w-3xl" onKeyDown={onKeyDown}>
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages…"
            className="h-12 w-full rounded-xl border-2 border-orange-500/70 bg-popover pl-11 pr-4 text-sm text-popover-foreground outline-none placeholder:text-muted-foreground focus:border-orange-500"
          />
        </div>

        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs transition',
                category === c
                  ? 'border-orange-500 bg-orange-500 text-white'
                  : 'bg-popover/80 text-muted-foreground hover:text-foreground'
              )}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="mt-6 rounded-xl bg-popover/95 p-4 text-popover-foreground shadow-xl">
          {browsing ? (
            <>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Pinned</p>
              {pinnedItems.length === 0 ? (
                <p className="mb-5 text-xs text-muted-foreground">
                  Nothing pinned yet. Hover over a page and click the pin icon to keep it here.
                </p>
              ) : (
                <div className="mb-5 grid grid-cols-5 gap-2">
                  {pinnedItems.map((item, i) => (
                    <Tile key={item.to} item={item} index={i} />
                  ))}
                </div>
              )}
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Frequent</p>
              <div className="grid grid-cols-5 gap-2">
                {frequentItems.map((item, i) => (
                  <Card key={item.to} item={item} index={pinnedItems.length + i} />
                ))}
              </div>
            </>
          ) : results.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No pages match your search.</p>
          ) : (
            <div className="grid max-h-[50vh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-4 md:grid-cols-5">
              {results.map((item, i) => (
                <Card key={item.to} item={item} index={i} />
              ))}
            </div>
          )}
        </div>

        <p className="mt-4 text-center text-[11px] text-white/70">
          ↵ open &nbsp; ↑ ↓ ← → move &nbsp; Esc close
        </p>
      </div>
    </div>,
    document.body
  )
}
