import type { ReactNode } from 'react';

export default function LessonOverview({
  eyebrow,
  title,
  children,
  action,
  onStart,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
  action: string;
  onStart: () => void;
}) {
  return (
    <section
      className="orientation journey-welcome lesson-overview"
      aria-label="Lesson overview"
    >
      <span className="section-label">{eyebrow}</span>
      <h2>{title}</h2>
      <div className="lesson-overview-copy">{children}</div>
      <div className="welcome-rhythm" aria-label="How each step works">
        <span>
          <b>1</b>Read the question
        </span>
        <span>
          <b>2</b>Play or step through
        </span>
        <span>
          <b>3</b>Take one idea with you
        </span>
      </div>
      <p className="orientation-hint">
        Open “Go deeper” when you want dimensions, calculations or code.
      </p>
      <div className="orientation-actions">
        <button className="primary" onClick={onStart}>
          {action} →
        </button>
      </div>
    </section>
  );
}
