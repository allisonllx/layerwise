import { Play, Pause, RotateCcw } from 'lucide-react';

export default function PlaybackControls({
  playing,
  progress,
  setPlaying,
  seek,
  mix = false,
}: {
  playing: boolean;
  progress: number;
  setPlaying: (playing: boolean) => void;
  seek: (position: number) => void;
  mix?: boolean;
}) {
  return (
    <div className="transformation-controls">
      <button
        className="secondary"
        onClick={() => {
          if (progress === 1) seek(0);
          setPlaying(!playing);
        }}
      >
        {playing ? <Pause size={16} /> : <Play size={16} />}{' '}
        {playing ? 'Pause' : progress === 1 ? 'Replay' : 'Play'}
      </button>
      <button
        className="mini-button"
        aria-label={
          mix ? 'Reset value mixing transformation' : 'Reset transformation'
        }
        onClick={() => {
          setPlaying(false);
          seek(0);
        }}
      >
        <RotateCcw size={16} />
      </button>
      <label>
        <span className="sr-only">
          {mix
            ? 'Value mixing transformation progress'
            : 'Transformation progress'}
        </span>
        <input
          type="range"
          min="0"
          max="1"
          step=".001"
          value={progress}
          onChange={(e) => {
            setPlaying(false);
            seek(Number(e.target.value));
          }}
        />
      </label>
      <output>{Math.round(progress * 100)}%</output>
    </div>
  );
}
