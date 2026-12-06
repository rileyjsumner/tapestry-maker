import { useEffect, useRef, useState } from 'react'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const formatShortcut = (keys) => (isMac ? keys.replace('Mod+', '\u2318').replace('Shift+', '\u21e7') : keys.replace('Mod+', 'Ctrl+'))

function FileMenu({ items }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const wrapRef = useRef(null)
  const buttonRef = useRef(null)
  const itemRefs = useRef([])
  const visible = items.filter((item) => !item.hidden)

  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event) => {
      if (!wrapRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  useEffect(() => {
    if (open) itemRefs.current[active]?.focus()
  }, [open, active])

  const close = (refocus = true) => {
    setOpen(false)
    if (refocus) buttonRef.current?.focus()
  }

  const move = (delta) => {
    const count = visible.length
    for (let step = 1; step <= count; step += 1) {
      const next = (active + delta * step + count * step) % count
      if (!visible[next].disabled && !visible[next].separator) {
        setActive(next)
        return
      }
    }
  }

  const onMenuKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      move(1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      move(-1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      setActive(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      setActive(visible.length - 1)
    } else if (event.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <div className="file-menu" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`file-menu-button${open ? ' is-open' : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setActive(Math.max(0, visible.findIndex((item) => !item.disabled && !item.separator)))
          setOpen((value) => !value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setActive(Math.max(0, visible.findIndex((item) => !item.disabled && !item.separator)))
            setOpen(true)
          }
        }}
      >
        File
      </button>
      {open && (
        <div className="file-menu-list" role="menu" aria-label="File" onKeyDown={onMenuKeyDown}>
          {visible.map((item, index) =>
            item.separator ? (
              <div key={`sep-${index}`} className="file-menu-separator" role="separator" />
            ) : (
              <button
                key={item.label}
                ref={(node) => {
                  itemRefs.current[index] = node
                }}
                type="button"
                role="menuitem"
                className="file-menu-item"
                disabled={item.disabled}
                title={item.disabled ? item.disabledReason : undefined}
                tabIndex={index === active ? 0 : -1}
                onClick={() => {
                  close(false)
                  item.onSelect()
                }}
              >
                <span>{item.label}</span>
                {item.shortcut && <kbd>{formatShortcut(item.shortcut)}</kbd>}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}

const UNDO_ICON = (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 14L4 9l5-5" />
    <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
  </svg>
)
const REDO_ICON = (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M15 14l5-5-5-5" />
    <path d="M20 9H10a6 6 0 0 0 0 12h3" />
  </svg>
)

function TopNav({ fileItems, projectName, onRename, onUndo, onRedo, canUndo, canRedo }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState(false)
  const inputRef = useRef(null)

  useEffect(() => {
    if (editing) inputRef.current?.select()
  }, [editing])

  const startEditing = () => {
    setDraft(projectName)
    setError(false)
    setEditing(true)
  }

  const commit = () => {
    const next = draft.trim()
    if (!next) {
      // empty names are rejected: keep the old name
      setError(true)
      return false
    }
    if (next !== projectName) onRename(next)
    setEditing(false)
    return true
  }

  const cancel = () => {
    setEditing(false)
    setError(false)
  }

  return (
    <header className="top-nav">
      <div className="top-nav-inner">
        <FileMenu items={fileItems} />

        <div className="top-nav-history">
          <button
            type="button"
            className="top-nav-icon-btn"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
            title={`Undo (${formatShortcut('Mod+Z')})`}
          >
            {UNDO_ICON}
          </button>
          <button
            type="button"
            className="top-nav-icon-btn"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
            title={`Redo (${formatShortcut('Mod+Shift+Z')})`}
          >
            {REDO_ICON}
          </button>
        </div>

        {projectName && (
          editing ? (
            <input
              ref={inputRef}
              className={`top-nav-name-input${error ? ' is-invalid' : ''}`}
              value={draft}
              maxLength={80}
              aria-label="Project name"
              aria-invalid={error}
              placeholder="Project name"
              onChange={(event) => {
                setDraft(event.target.value)
                setError(false)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') commit()
                if (event.key === 'Escape') cancel()
              }}
              onBlur={() => {
                if (!commit()) cancel()
              }}
            />
          ) : (
            <span
              className="top-nav-name"
              title="Double-click to rename"
              onDoubleClick={startEditing}
            >
              {projectName}
            </span>
          )
        )}
      </div>
    </header>
  )
}

export default TopNav
