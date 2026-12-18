import React, { useMemo } from 'react';
import { renderKatexSafe, splitMathText } from '../math/shorthand';

interface MathTextProps {
  text: string;
  className?: string;
}

function renderPlainLineWithBold(text: string, keyPrefix: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-[var(--chalk-yellow)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{part}</React.Fragment>;
  });
}

export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  const lines = useMemo(() => text.split('\n'), [text]);

  return (
    <div className={`space-y-1.5 leading-relaxed ${className}`}>
      {lines.map((line, lineIdx) => {
        const segments = splitMathText(line);
        return (
          <p key={`line-${lineIdx}`} className="m-0 break-words">
            {segments.map((seg, segIdx) => {
              if (seg.type === 'math') {
                const html = renderKatexSafe(seg.value, seg.display);
                return (
                  <span
                    key={`seg-${lineIdx}-${segIdx}`}
                    className={seg.display ? 'block my-1.5 overflow-x-auto' : 'inline-block align-baseline mx-0.5'}
                    dangerouslySetInnerHTML={{ __html: html }}
                  />
                );
              }
              return (
                <React.Fragment key={`seg-${lineIdx}-${segIdx}`}>
                  {renderPlainLineWithBold(seg.value, `${lineIdx}-${segIdx}`)}
                </React.Fragment>
              );
            })}
          </p>
        );
      })}
    </div>
  );
};
