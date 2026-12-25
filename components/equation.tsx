import { memo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import './equation.css';

/** Only authored TeX and finite numbers belong here. Keep the MathML for assistive technology. */
export const Equation = memo(function Equation({
  children,
  inline = false,
}: {
  children: string;
  inline?: boolean;
}) {
  const html = katex.renderToString(children, {
    displayMode: !inline,
    output: 'htmlAndMathml',
    strict: 'error',
    throwOnError: true,
    trust: false,
  });
  return (
    <span
      className={inline ? 'lw-inline' : 'lw-equation'}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});
