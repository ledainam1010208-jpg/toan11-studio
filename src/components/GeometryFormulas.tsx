import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const common = [
  ['⊥', 'Vuông góc'],
  ['∥', 'Song song'],
  ['∈', 'Thuộc'],
  ['∩', 'Giao nhau'],
  ['∠', 'Góc'],
  ['√', 'Căn'],
];
const symbols = [
  ['∉', 'Không thuộc', '\\notin '],
  ['⊂', 'Tập con', '\\subset '],
  ['∪', 'Hợp', '\\cup '],
  ['≠', 'Khác', '\\ne '],
  ['≈', 'Xấp xỉ', '\\approx '],
  ['≤', 'Nhỏ hơn hoặc bằng', '\\le '],
  ['≥', 'Lớn hơn hoặc bằng', '\\ge '],
  ['Δ', 'Tam giác', '\\triangle '],
  ['α', 'Anpha', '\\alpha '],
  ['β', 'Bêta', '\\beta '],
  ['π', 'Pi', '\\pi '],
  ['′', 'Phẩy', "'"],
  ['°', 'Độ', '^{\\circ}'],
  ['²', 'Bình phương', '^{2}'],
  ['³', 'Lập phương', '^{3}'],
  ['⇒', 'Suy ra', '\\Rightarrow '],
];
export const templates = [
  ['Đường và mặt', 'SA ⊥ (ABCD)', 'SA\\perp (ABCD)'],
  ['Song song', 'MN ∥ (ABCD)', 'MN\\parallel (ABCD)'],
  ['Điểm chia đoạn', 'M ∈ SA, SM = 1/3 SA', 'M\\in SA,\\ SM=\\frac{1}{3}SA'],
  ['Giao điểm', 'I = AC ∩ BD', 'I=AC\\cap BD'],
  ['Giao tuyến', '(SAC) ∩ (SBD)', '(SAC)\\cap (SBD)'],
  ['Góc đường và mặt', '∠(SC, (ABCD))', '\\angle(SC,(ABCD))'],
  ['Khoảng cách', 'd(A, (SBC))', 'd(A,(SBC))'],
  ['Định lý Pythagore', 'c² = a² + b²', 'c^2=a^2+b^2'],
  ['Diện tích tam giác', 'S = ½ah', 'S=\\frac{1}{2}ah'],
  ['Thể tích khối chóp', 'V = ⅓ S đáy · h', 'V=\\frac{1}{3}S_{\\text{đáy}}\\cdot h'],
  ['Thể tích lăng trụ', 'V = S đáy · h', 'V=S_{\\text{đáy}}\\cdot h'],
  ['Đường chéo lập phương', 'd = a√3', 'd=a\\sqrt{3}'],
];
interface Props {
  notes?: boolean;
  insert: (value: string) => void;
}
export function GeometryFormulas({ notes, insert }: Props) {
  const [open, toggle] = useState(false);
  return (
    <div className="geo-formulas">
      <div>
        {!notes &&
          common.map(([s, desc]) => (
            <button key={s} title={'Chèn ' + desc.toLowerCase()} onClick={() => insert(s)}>
              {s}
            </button>
          ))}
        <button className="more-formulas" aria-expanded={open} onClick={() => toggle(!open)}>
          {notes ? 'Ký hiệu và công thức 3D' : 'Công thức'}
          <ChevronDown size={15} />
        </button>
      </div>
      {open && (
        <>
          <div className="more-signs">
            {symbols.map(([s, desc, latex]) => (
              <button
                key={s}
                title={'Chèn ' + desc.toLowerCase()}
                onClick={() => insert(notes ? latex : s)}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="formula-list">
            {templates.map(([title, plain, latex]) => (
              <button
                key={title}
                onClick={() => {
                  insert(notes ? latex : plain);
                  toggle(false);
                }}
              >
                <span>{title}</span>
                <b>{plain}</b>
              </button>
            ))}
          </div>
          {!notes && (
            <p className="muted">
              Sửa tên đỉnh theo đề của bạn. Các công thức tính dùng để ghi đề và lời giải.
            </p>
          )}
        </>
      )}
    </div>
  );
}
