import type { ReactNode } from "react";

export function Field({
  label, hint, children,
}: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

/**
 * Percent input. The engine works in decimals throughout; this is the single
 * place percent-to-decimal conversion happens, so 8 can never leak in where 0.08
 * belongs.
 */
export function PercentInput({
  label, hint, value, onChange, step = 0.25,
}: {
  label: string;
  hint?: ReactNode;
  value: number;
  onChange: (decimal: number) => void;
  step?: number;
}) {
  return (
    <Field label={label} hint={hint}>
      <div className="input-suffix">
        <input
          type="number"
          step={step}
          value={Number((value * 100).toFixed(4))}
          onChange={(e) => {
            const next = Number(e.target.value);
            if (Number.isFinite(next)) onChange(next / 100);
          }}
        />
        <span>%</span>
      </div>
    </Field>
  );
}

export function NumberInput({
  label, hint, value, onChange, step = 1,
}: {
  label: string;
  hint?: ReactNode;
  value: number;
  onChange: (value: number) => void;
  step?: number;
}) {
  return (
    <Field label={label} hint={hint}>
      <input
        type="number"
        step={step}
        value={value}
        onChange={(e) => {
          const next = Number(e.target.value);
          if (Number.isFinite(next)) onChange(next);
        }}
      />
    </Field>
  );
}
