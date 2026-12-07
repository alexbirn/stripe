interface Props {
  onRetry: () => void;
}

/** Shown instead of any plan or price when /api/plans fails (AC-6). Never partial cards. */
export function ErrorState({ onRetry }: Props) {
  return (
    <div className="error-state" role="status">
      <p className="error-state__message">Plans are temporarily unavailable.</p>
      <button type="button" className="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
