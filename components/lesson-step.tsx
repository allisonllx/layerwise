export default function LessonStep({
  index,
  label,
  active,
  onClick,
  badge,
}: {
  index: number;
  label: string;
  active: boolean;
  onClick: () => void;
  badge?: string;
}) {
  return (
    <button
      className="lesson-nav-step"
      aria-current={active ? 'step' : undefined}
      onClick={onClick}
    >
      <span className="lesson-nav-number">
        {String(index + 1).padStart(2, '0')}
      </span>
      <span className="lesson-nav-label">{label}</span>
      {badge && <small className="lesson-nav-badge">{badge}</small>}
    </button>
  );
}
