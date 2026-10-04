import LessonOverview from '../../../components/lesson-overview';
export default function Orientation({
  token,
  onFinish,
}: {
  token: string;
  onFinish: () => void;
}) {
  return (
    <LessonOverview
      eyebrow="ONE TOKEN · TWELVE SMALL STEPS"
      title="How does a language model decide what comes next?"
      action="Follow this token"
      onStart={onFinish}
    >
              <p>Follow “{token}” and see how the words around it change the information it carries. Then watch that information become scores for possible next words.</p>
              <p>This small example makes the calculations visible. Its settings are hand-picked, so it is not a trained language model.</p>
</LessonOverview>
  );
}
