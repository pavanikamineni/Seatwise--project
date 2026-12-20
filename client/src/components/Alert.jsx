export default function Alert({ type = 'error', children, onClose }) {
  if (!children) return null;
  return (
    <div className={`alert ${type}`}>
      <div>{children}</div>
      {onClose && (
        <button className="alert-x" onClick={onClose} aria-label="Dismiss">
          ×
        </button>
      )}
    </div>
  );
}
