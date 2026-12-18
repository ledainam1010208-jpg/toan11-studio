import { GeometryFormulas } from './GeometryFormulas';
import { useRef, useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { MATH_QUICK_SYMBOLS } from '../math/shorthand';
import { MathText } from './MathText';
import { useSaved, download } from '../storage';

export function EquationScratchpad() {
  const [blocks, setBlocks, saved] = useSaved('notes', ['']);
  const [index, setIndex] = useState(0);
  const ref = useRef<HTMLTextAreaElement>(null);
  const active = blocks[index];
  function update(value: string) {
    setBlocks(blocks.map((b, i) => (i === index ? value : b)));
  }
  function insert(symbol: string) {
    const field = ref.current!;
    const a = field.selectionStart,
      b = field.selectionEnd;
    const left = active.slice(0, a),
      right = active.slice(b);
    const inMath = left.split('$').length % 2 === 0;
    const selected = active.slice(a, b);
    let text = symbol === '$$' ? '$' + selected + '$' : symbol.replace('{}', '{' + selected + '}');
    if (!inMath && symbol !== '$$') text = '$' + text + '$';
    update(left + text + right);
    const caret = text.includes('{}') ? text.indexOf('{}') + 1 : text.length - (text.endsWith('$') ? 1 : 0);
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(a + caret, a + caret);
    });
  }
  return (
    <div className="notes">
      <div className="heading">
        <h2>Ghi chú buổi học</h2>
        <button
          title="Tải ghi chú"
          onClick={() =>
            download(
              'data:text/plain;charset=utf-8,' + encodeURIComponent(blocks.join('\n\n')),
              'ghi-chu.txt'
            )
          }
        >
          <Download />
        </button>
      </div>
      <div className="symbols">
        {MATH_QUICK_SYMBOLS.map((s) => (
          <button key={s.label} title={s.title} onClick={() => insert(s.insert)}>
            {s.label}
          </button>
        ))}
      </div>
      <GeometryFormulas notes insert={insert} />
      <textarea
        ref={ref}
        aria-label="Nội dung ghi chú"
        value={active}
        onChange={(e) => update(e.target.value)}
        rows={5}
        placeholder="Viết lời giải hoặc nhập công thức, ví dụ $SA vuong (ABCD)$"
      />
      <p className="muted">Dùng $…$ cho công thức. Gõ nhanh can(3), vuong, songsong hoặc pi.</p>
      <div className="heading">
        <span className="muted" role="status">
          {saved ? 'Đã lưu trên máy' : 'Không thể lưu trên máy'}
        </span>
        <button
          className="link"
          onClick={() => {
            setIndex(blocks.length);
            setBlocks([...blocks, '']);
            ref.current?.focus();
          }}
        >
          <Plus />
          Thêm dòng
        </button>
      </div>
      {blocks.map((text, i) => (
        <div key={i} className={'note-row ' + (i === index ? 'current' : '')}>
          <button
            aria-label={'Sửa dòng ' + (i + 1)}
            onClick={() => {
              setIndex(i);
              ref.current?.focus();
            }}
          >
            {text ? <MathText text={text} /> : <span className="muted">Dòng {i + 1}</span>}
          </button>
          <button
            title={'Xóa dòng ' + (i + 1)}
            onClick={() => {
              if (text && !confirm('Xóa dòng ghi chú này?')) return;
              setBlocks(blocks.length === 1 ? [''] : blocks.filter((_, j) => j !== i));
              setIndex(Math.max(0, index - (i <= index ? 1 : 0)));
            }}
          >
            <Trash2 />
          </button>
        </div>
      ))}
    </div>
  );
}
