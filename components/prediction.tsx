'use client';

import { useState } from 'react';
import { Check, Sparkles } from 'lucide-react';

export type Question = readonly [string, readonly string[], number, string];

export function Prediction({
  question,
  label = 'Predict first',
}: {
  question: Question;
  label?: string;
}) {
  const [answer, choose] = useState<number | null>(null);
  const [title, choices, correct, why] = question;
  return (
    <aside className="predict">
      <div className="over">
        <Sparkles /> {label} <small>Optional</small>
      </div>
      <strong>{title}</strong>
      <div className="answers">
        {choices.map((choice, index) => (
          <button
            key={choice}
            aria-pressed={answer === index}
            className={
              answer !== null && correct === index
                ? 'good'
                : answer === index
                  ? 'wrong'
                  : ''
            }
            onClick={() => choose(index)}
          >
            <span>
              {answer !== null && correct === index ? (
                <Check />
              ) : (
                String.fromCharCode(65 + index)
              )}
            </span>
            {choice}
          </button>
        ))}
      </div>
      {answer !== null && (
        <div className="explain" aria-live="polite">
          <b>
            {answer === correct ? 'That’s right. ' : 'Here’s what happens. '}
          </b>
          {why}
        </div>
      )}
    </aside>
  );
}
