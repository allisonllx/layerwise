import type { RefObject } from 'react';
import { heatmapCell } from '../../lib/reader-heatmap';
import { format, kernels, featureNames } from './model';
export default function ChannelOverview({
  maps,
  trained,
  channel,
  amount,
  onInspect,
  flatten = false,
  selectedGridRef,
  hideSelectedGrid = false,
  convolution = false,
  vectorRef,
  hideVector = false,
  colorScale,
}: {
  maps: number[][][];
  trained: boolean;
  channel: number;
  amount: number;
  onInspect: (channel: number, index: number) => void;
  flatten?: boolean;
  selectedGridRef?: RefObject<HTMLDivElement | null>;
  hideSelectedGrid?: boolean;
  convolution?: boolean;
  vectorRef?: RefObject<HTMLDivElement | null>;
  hideVector?: boolean;
  colorScale?: number;
}) {
  const scale = colorScale ?? Math.max(0.1, ...maps.flat(2).map(Math.abs));
  return (
    <section
      className="cnn-channel-overview"
      aria-label="All feature channels"
      style={{ opacity: amount }}
    >
      <div className="cnn-overview-intro">
        <span className="section-label">
          {flatten
            ? 'ALL CHANNELS → ONE VECTOR'
            : 'ZOOM OUT · ALL FEATURE CHANNELS'}
        </span>
        <p>
          {flatten
            ? 'Read four values from each channel, in order from channel 0 through channel 2.'
            : convolution
              ? 'All filters scan the same picture. Each produces its own map.'
              : 'The focused result belongs to one map. All maps continue together into the next step.'}
        </p>
      </div>
      <div className="cnn-channel-cards" data-count={maps.length}>
        {maps.map((map, c) => (
          <section
            key={c}
            className={
              'cnn-channel-card ' + (channel === c ? 'is-inspected' : '')
            }
          >
            <h3>
              Feature channel {c}
              <small>
                {trained
                  ? 'Your filter ' + (c + 1)
                  : maps.length === 3
                    ? featureNames[c]
                    : kernels[c].name}
                {channel === c ? ' · inspected' : ''}
              </small>
            </h3>
            <div
              className="cnn-grid"
              ref={c === channel ? selectedGridRef : undefined}
              style={{
                gridTemplateColumns: `repeat(${map[0].length},1fr)`,
                visibility:
                  c === channel && hideSelectedGrid ? 'hidden' : undefined,
              }}
            >
              {map.flat().map((value, i) => {
                const color = heatmapCell(value, scale, false);
                return (
                  <button
                    className="cnn-cell"
                    key={i}
                    onClick={() => onInspect(c, i)}
                    aria-label={`Inspect channel ${c}, row ${Math.floor(i / map[0].length)}, column ${i % map[0].length}: ${format(value)}`}
                    style={{
                      background: color.color,
                      color: 'var(--ink)',
                    }}
                  >
                    {format(value)}
                  </button>
                );
              })}
            </div>
            {flatten && (
              <p className="cnn-caption">
                Vector positions {c * map.flat().length}–
                {(c + 1) * map.flat().length - 1}
              </p>
            )}
          </section>
        ))}
      </div>
      {flatten && (
        <div className="cnn-overview-vector">
          <h3>One feature vector · channels 0, 1 and 2</h3>
          <div
            className="cnn-stage-grid"
            ref={vectorRef}
            style={{
              visibility: hideVector ? 'hidden' : undefined,
              gridTemplateColumns: `repeat(4, minmax(0, 1fr))`,
            }}
          >
            {maps.flat(2).map((value, i) => {
              const count = maps[0].flat().length;
              const color = heatmapCell(value, scale, false);
              return (
                <button
                  key={i}
                  className="cnn-cell"
                  aria-label={`Inspect feature ${i}, channel ${Math.floor(i / count)}: ${format(value)}`}
                  onClick={() => onInspect(Math.floor(i / count), i % count)}
                  style={{
                    background: color.color,
                    color: 'var(--ink)',
                  }}
                >
                  {format(value)}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <p className="cnn-caption">
        One colour scale across all channels. Select a cell to return to its
        calculation.
      </p>
    </section>
  );
}
