import { INTERVALS, type Interval } from '../../shared/plans';

const LABELS: Record<Interval, string> = { monthly: 'Monthly', annual: 'Annual' };

interface Props {
  value: Interval;
  onChange: (interval: Interval) => void;
  /** From `savingPercent`. `null` while loading or when annual saves nothing. */
  savePercent: number | null;
}

/** A native radio group styled as a segmented control, so Tab and the arrow keys work without extra code (AC-7). */
export function BillingToggle({ value, onChange, savePercent }: Props) {
  return (
    <fieldset className="toggle">
      <legend className="visually-hidden">Billing period</legend>
      {INTERVALS.map((interval) => (
        <label key={interval} className="toggle__option">
          <input
            className="toggle__input"
            type="radio"
            name="interval"
            value={interval}
            checked={value === interval}
            onChange={() => onChange(interval)}
          />
          {LABELS[interval]}
          {interval === 'annual' && (
            // Always rendered (hidden while empty), so the switch keeps its width when the percentage arrives (AC-5).
            <span className="toggle__badge">{savePercent === null ? '' : `Save ${savePercent}%`}</span>
          )}
        </label>
      ))}
    </fieldset>
  );
}
