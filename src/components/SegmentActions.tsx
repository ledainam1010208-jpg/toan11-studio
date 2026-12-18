import { EyeOff, Trash2, X, Minus } from 'lucide-react';

export const ratios = [
  [1, 2],
  [1, 3],
  [2, 3],
  [1, 4],
  [3, 4],
  [1, 5],
  [2, 5],
  [3, 5],
  [4, 5],
];

export function RatioPicker({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <select aria-label="Tỉ lệ k" value={value} onChange={(e) => onChange(+e.target.value)}>
      {ratios.map(([a, b]) => (
        <option key={a / b} value={a / b}>
          k = {a}/{b}
        </option>
      ))}
    </select>
  );
}

interface Options {
  label: string;
  color: string;
  dashed: boolean;
  hideOnly?: boolean;
  divide?: (k: number) => void;
  update: (edit: { color?: string; dashed?: boolean }) => void;
  remove: () => void;
  close: () => void;
  children?: React.ReactNode;
}

export function SegmentActions({
  label,
  color,
  dashed,
  hideOnly,
  divide,
  update,
  remove,
  close,
  children,
}: Options) {
  return (
    <div className="segment-actions floatbar" role="group" aria-label="Thao tác với nét chọn">
      <strong>{label}</strong>
      {divide && (
        <>
          <button
            className="half"
            title="Lấy trung điểm"
            aria-label={'Lấy trung điểm ' + label}
            onClick={() => divide(0.5)}
          >
            <span>Trung điểm</span>
          </button>
          <select aria-label="Chia đoạn đã chọn" value="" onChange={(e) => divide(+e.target.value)}>
            <option disabled value="">
              Chia tỉ lệ
            </option>
            {ratios.slice(1).map(([a, b]) => (
              <option key={a / b} value={a / b}>
                {a}/{b}
              </option>
            ))}
          </select>
        </>
      )}
      {children}
      <label className="ink-picker" title="Đổi màu nét">
        <input
          aria-label="Đổi màu nét"
          type="color"
          value={color}
          onChange={(e) => update({ color: e.target.value })}
        />
      </label>
      <button
        title={dashed ? 'Đổi sang nét liền' : 'Đổi sang nét đứt'}
        onClick={() => update({ dashed: !dashed })}
      >
        {dashed ? (
          <Minus />
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2 12h20" stroke="currentColor" strokeWidth="2.5" strokeDasharray="5 3" />
          </svg>
        )}
      </button>
      <button className="danger" title={hideOnly ? 'Ẩn đoạn có sẵn' : 'Xóa nét đã chọn'} onClick={remove}>
        {hideOnly ? <EyeOff /> : <Trash2 />}
      </button>
      <button title="Bỏ chọn" onClick={close}>
        <X />
      </button>
    </div>
  );
}
