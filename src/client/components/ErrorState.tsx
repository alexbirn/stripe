interface Props {
  onRetry: () => void;
  message?: string;
}

/** Shown instead of any plan or price when /api/plans fails (AC-6). Never partial cards. Also the payment panel's failure state. */
export function ErrorState({ onRetry, message = 'Plans are temporarily unavailable.' }: Props) {
  return (
    <div className="error-state" role="status">
      <p className="error-state__message">{message}</p>
      <button type="button" className="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
