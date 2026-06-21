/**
 * Lightweight modal dialog. Renders its children over a dimmed backdrop.
 */

/**
 * Renders a modal when open.
 *
 * @param {{ open: boolean, title: string, onClose: Function, children: React.ReactNode, wide?: boolean }} props
 * @returns {JSX.Element|null} Modal element or null when closed.
 */
export default function Modal({ open, title, onClose, children, wide = false }) {
  if (!open) {
    return null;
  }
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className={`modal ${wide ? 'modal--wide' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal__head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="modal__body">{children}</div>
      </div>
    </div>
  );
}
