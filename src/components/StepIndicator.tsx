interface StepIndicatorProps {
  steps: { id: string; label: string }[];
  current: number; // 0-indexed
  onJump?: (index: number) => void;
}

export function StepIndicator({ steps, current, onJump }: StepIndicatorProps) {
  return (
    <ol
      className="flex w-full items-center gap-2 mb-6"
      aria-label="Progress"
      role="list"
    >
      {steps.map((step, idx) => {
        const isComplete = idx < current;
        const isCurrent = idx === current;
        const Tag = onJump ? 'button' : 'div';
        return (
          <li key={step.id} className="flex-1 min-w-0">
            <Tag
              {...(onJump
                ? {
                    type: 'button' as const,
                    onClick: () => onJump(idx),
                    disabled: idx > current,
                    'aria-current': isCurrent ? 'step' : undefined,
                  }
                : {})}
              className={`group flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                isCurrent
                  ? 'border-brand-500 bg-brand-50 dark:bg-brand-950/40 text-brand-800 dark:text-brand-200'
                  : isComplete
                    ? 'border-ink-200 dark:border-ink-800 bg-white dark:bg-ink-900 text-ink-700 dark:text-ink-200'
                    : 'border-dashed border-ink-200 dark:border-ink-800 text-ink-400'
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  isCurrent
                    ? 'bg-brand-600 text-white'
                    : isComplete
                      ? 'bg-emerald-500 text-white'
                      : 'bg-ink-200 dark:bg-ink-800 text-ink-500'
                }`}
                aria-hidden="true"
              >
                {isComplete ? '✓' : idx + 1}
              </span>
              <span className="truncate text-sm font-medium">{step.label}</span>
            </Tag>
          </li>
        );
      })}
    </ol>
  );
}
