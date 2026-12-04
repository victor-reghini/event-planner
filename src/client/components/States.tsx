interface LoadingStateProps {
  label: string;
}

export function LoadingState({ label }: LoadingStateProps) {
  return (
    <div
      className="border p-6 text-sm"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
        color: "var(--text-secondary)",
        borderRadius: "6px",
      }}
      role="status"
      aria-live="polite"
    >
      <span className="font-medium" style={{ color: "var(--text-primary)" }}>
        Carregando:
      </span>{" "}
      {label}
    </div>
  );
}

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div
      className="border p-6"
      style={{
        backgroundColor: "var(--status-danger-bg)",
        borderColor: "var(--status-danger-fg)",
        color: "var(--status-danger-fg)",
        borderRadius: "6px",
      }}
      role="alert"
    >
      <p className="font-semibold text-sm">Nao foi possivel carregar os dados</p>
      <p className="text-sm mt-1">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 min-h-[44px] px-4 py-2 text-sm font-semibold border cursor-pointer"
          style={{
            backgroundColor: "var(--bg-surface)",
            color: "var(--text-primary)",
            borderColor: "var(--border-control)",
            borderRadius: "4px",
          }}
        >
          Tentar novamente
        </button>
      )}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div
      className="border border-dashed p-6 sm:p-8"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-control)",
        borderRadius: "6px",
      }}
    >
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      <p
        className="text-sm mt-1 max-w-xl"
        style={{ color: "var(--text-secondary)" }}
      >
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 min-h-[44px] px-4 py-2 text-sm font-semibold cursor-pointer"
          style={{
            backgroundColor: "var(--accent)",
            color: "var(--accent-fg)",
            borderRadius: "4px",
          }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
