import { fmt } from '../../modern/ui';
import type { lookup, Title } from './model';

type Run = ReturnType<typeof lookup>;

export function Prompt({
  title,
  swap = false,
}: {
  title: Title;
  swap?: boolean;
}) {
  return (
    <div className="mi-prompt">
      <span>
        Oak <b>{swap ? 'Bo' : 'Ari'}</b>
      </span>
      <span>
        Elm <b>{swap ? 'Ari' : 'Bo'}</b>
      </span>
      <span>
        {title} <b>?</b>
      </span>
    </div>
  );
}

export function Runs({ rows }: { rows: [string, Run][] }) {
  return (
    <table
      className="mi-table"
      aria-label="Head and MLP writes and final Ari minus Bo logit gap"
    >
      <thead>
        <tr>
          <th>Run</th>
          <th>Copy</th>
          <th>Echo</th>
          <th>MLP</th>
          <th>Gap</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, run]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>{fmt(run.x)}</td>
            <td>{fmt(run.y)}</td>
            <td>{fmt(run.mlp)}</td>
            <td>
              <strong>{fmt(run.final.gap)}</strong>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export const pct = (p: number) => fmt(100 * p) + '%';
