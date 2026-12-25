import { Choice } from '../modern/ui';
import { queries } from './corpus';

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
