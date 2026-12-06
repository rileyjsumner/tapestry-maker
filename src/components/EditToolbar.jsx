import { TOOLS } from './editTools'

const icon = (children) => (
  <svg
    viewBox="0 0 24 24"
    width="22"
    height="22"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
)

const ICONS = {
  // paintbrush
  brush: icon(
    <>
      <path d="M18.4 2.6a2 2 0 0 1 2.9 2.9L12 14.8l-3-3z" />
      <path d="M9 11.8C6.5 12 5 13.4 5 15.5c0 1.4-.8 2.5-2 3 1 1.2 2.6 1.9 4.5 1.9 3 0 5-1.9 5-4.4" />
    </>,
  ),
  // eraser
  eraser: icon(
    <>
      <path d="M20 20H9.5L3.7 14.2a1.5 1.5 0 0 1 0-2.1l8.4-8.4a1.5 1.5 0 0 1 2.1 0l6 6a1.5 1.5 0 0 1 0 2.1L12 19" />
      <path d="M7 9.5l7.5 7.5" />
    </>,
  ),
  // eraser over a block of cells
  chunk: icon(
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" strokeDasharray="2.2 2" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14.5 21l-1.7-1.7a1 1 0 0 1 0-1.4l3.8-3.8a1 1 0 0 1 1.4 0l2.7 2.7a1 1 0 0 1 0 1.4L19 21z" />
    </>,
  ),
  // paint bucket
  fill: icon(
    <>
      <path d="M5 11l7-7 7 7-7 7z" />
      <path d="M3 11h18" />
      <path d="M20 15.5s2 2.2 2 3.5a2 2 0 0 1-4 0c0-1.3 2-3.5 2-3.5z" />
    </>,
  ),
  // two merging arrows
  merge: icon(
    <>
      <path d="M5 4l7 8v8" />
      <path d="M19 4l-7 8" />
      <path d="M9 17l3 3 3-3" />
    </>,
  ),
}

function EditToolbar({ editTool, onEditToolChange, onOpenMergeModal }) {
  return (
    <div className="edit-toolbar" role="toolbar" aria-label="Editing tools" aria-orientation="vertical">
      {TOOLS.map((tool) => (
        <button
          key={tool.id}
          type="button"
          className={`edit-tool-btn ${editTool === tool.id ? 'is-active' : ''}`}
          onClick={() => onEditToolChange(tool.id)}
          aria-label={tool.label}
          aria-pressed={editTool === tool.id}
          data-tip={`${tool.label} (${tool.key.toUpperCase()})`}
        >
          {ICONS[tool.id]}
        </button>
      ))}
      <div className="edit-toolbar-divider" />
      <button
        type="button"
        className="edit-tool-btn"
        onClick={onOpenMergeModal}
        aria-label="Merge brushes"
        data-tip="Merge brushes (M)"
      >
        {ICONS.merge}
      </button>
    </div>
  )
}

export default EditToolbar
