import type { ReactNode } from 'react';
import { Pictogram } from './Pictogram';

interface EmptyStateProps {
  pictogram: string;
  text: string;
  children?: ReactNode;
}

/** A quiet, designed empty/loading/failure surface: ghosted pictogram + one line. */
export function EmptyState({ pictogram, text, children }: EmptyStateProps) {
  return (
    <div className="grid h-full min-h-64 place-items-center p-10">
      <div className="flex max-w-xs flex-col items-center text-center">
        <Pictogram name={pictogram} size={72} className="text-ink-faint opacity-60" />
        <p className="mt-4 text-sm text-ink-mute">{text}</p>
        {children}
      </div>
    </div>
  );
}
