import Toast from './Toast'

export default function ToastContainer({ toasts = [], onRemove }) {
  return (
    <div className="toast-root">
      {toasts.map((t) => (
        <Toast key={t.id} data={t} onClose={() => onRemove(t.id)} />
      ))}
    </div>
  )
}
