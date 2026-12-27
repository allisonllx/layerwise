import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, StepForward, StepBack } from 'lucide-react';

interface RangeProps {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  unit?: string;
}

export function Range({
  label,
  min,
  max,
  step = 1,
  value,
  onChange,
  unit = '',
}: RangeProps) {
  return (
    <label className="sys-range">
      <span>
        {label}{' '}
        <b>
          {value}
          {unit}
        </b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={value + unit}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
    </label>
  );
}

export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <fieldset className="sys-choice">
      <legend>{label}</legend>
      <div>
        {options.map((option) => (
          <button
            key={option}
            aria-pressed={option === value}
            onClick={() => onChange(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function Playback({
  frame,
  max,
  onChange,
  delay = 1100,
}: {
  frame: number;
  max: number;
  onChange: (frame: number) => void;
  delay?: number;
}) {
  const [running, run] = useState(false);
  const done = frame >= max;
  const playing = running && !done;
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      onChange(frame + 1);
      if (frame + 1 >= max) run(false);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [playing, frame, max, delay, onChange]);
  function seek(n: number) {
    run(false);
    onChange(n);
  }
  return (
    <div className="sys-play">
      <input
        type="range"
        min={0}
        max={max}
        value={frame}
        aria-label="Simulation step"
        aria-valuetext={`Frame ${frame + 1} of ${max + 1}`}
        onChange={(e) => seek(e.target.valueAsNumber)}
      />
      <div>
        <button
          className="action"
          disabled={!max}
          onClick={() => {
            if (done) onChange(0);
            run(!playing);
          }}
        >
          {playing ? <Pause /> : <Play />}
          {playing ? 'Pause' : done ? 'Replay' : 'Play'}
        </button>
        <button
          aria-label="Reset simulation"
          title="Reset"
          onClick={() => seek(0)}
          disabled={!frame && !playing}
        >
          <RotateCcw />
        </button>
        <button
          aria-label="Step back"
          title="Step back"
          disabled={!frame}
          onClick={() => seek(frame - 1)}
        >
          <StepBack />
        </button>
        <button
          aria-label="Step forward"
          title="Step forward"
          disabled={done}
          onClick={() => seek(frame + 1)}
        >
          <StepForward />
        </button>
        <span>
          Frame {frame + 1} / {max + 1}
        </span>
      </div>
    </div>
  );
}
