import { Choice } from '../modern/ui';
import { docs, queries } from './corpus';

export function QueryPicker({
  index,
  onChange,
}: {
  index: number;
  onChange: (index: number) => void;
}) {
  return (
    <Choice
      label="Search the harbour guide"
      options={queries.map((q) => q.text)}
      value={queries[index].text}
      onChange={(text) => onChange(queries.findIndex((q) => q.text === text))}
    />
  );
}
export function EntryPicker({
  index,
  onChange,
}: {
  index: number;
  onChange: (n: number) => void;
}) {
  return (
    <fieldset className="guide-picker">
      <legend>Inspect a guide entry</legend>
      <div>
        {docs.map(({ id, title }, i) => (
          <button
            key={id}
            aria-pressed={index === i + 1}
            aria-label={id + ' · ' + title}
            onClick={() => onChange(i + 1)}
          >
            {id}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
