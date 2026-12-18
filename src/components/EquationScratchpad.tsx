import React, { useRef, useState } from 'react';
import { Box, Eraser, Plus, Sparkles, Trash2, TrendingUp } from 'lucide-react';
import { MATH_QUICK_SYMBOLS } from '../math/shorthand';
import { MathText } from './MathText';

interface EquationScratchpadProps {
  problemText: string;
  onChangeProblemText: (val: string) => void;
  onAutoBuild3D: (problem: string) => void;
  onSendToGraph: (expr: string) => void;
  parsedSummary: string[];
}

interface NoteBlock {
  id: string;
  text: string;
}

const QUICK_PROBLEMS = [
  {
    label: 'Chóp SA⊥đáy + AH⊥SB',
    text: 'Cho hình chóp S.ABCD có đáy là hình vuông, SA vuông góc đáy. Kẻ AH vuông góc SB. Tính góc giữa SC và (ABCD).',
  },
  {
    label: 'Thiết diện (MNP)',
    text: 'Cho hình chóp S.ABCD có đáy là hình bình hành. Gọi M, N, P lần lượt là trung điểm của SA, SB và BC. Tìm thiết diện cắt bởi mặt phẳng (MNP).',
  },
  {
    label: 'Lăng trụ đứng',
    text: "Cho lăng trụ đứng ABC.A'B'C'. Gọi M là trung điểm BC, nối A'M.",
  },
];

export const EquationScratchpad: React.FC<EquationScratchpadProps> = ({
  problemText,
  onChangeProblemText,
  onAutoBuild3D,
  onSendToGraph,
  parsedSummary,
}) => {
  const [blocks, setBlocks] = useState<NoteBlock[]>([
    {
      id: 'b-1',
      text: 'Gõ phương trình tự do trong $...$, ví dụ: $\\lim_{x \\to 2} \\frac{x^2 - 4}{x - 2} = 4$ hoặc $SA vuong (ABCD) => SA vuong BC$',
    },
  ]);
  const [activeBlockId, setActiveBlockId] = useState<string>('b-1');
  const [quickExpr, setQuickExpr] = useState<string>('(x^2 - 4)/(x - 2)');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeBlock = blocks.find((b) => b.id === activeBlockId) ?? blocks[0];

  function updateBlock(id: string, text: string) {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, text } : b)));
  }

  function addBlock() {
    const id = `b-${Date.now()}`;
    setBlocks((prev) => [...prev, { id, text: '$ $' }]);
    setActiveBlockId(id);
  }

  function insertSymbol(sym: string) {
    if (!activeBlock) return;
    const el = textareaRef.current;
    if (!el) {
      updateBlock(activeBlock.id, activeBlock.text + sym);
      return;
    }
    const start = el.selectionStart ?? activeBlock.text.length;
    const end = el.selectionEnd ?? activeBlock.text.length;
    const next = activeBlock.text.slice(0, start) + sym + activeBlock.text.slice(end);
    updateBlock(activeBlock.id, next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = sym.endsWith('{}') || sym === '$$' ? start + sym.length - 1 : start + sym.length;
      el.setSelectionRange(pos, pos);
    });
  }

  return (
    <aside className="flex h-full flex-col bg-[var(--bg-panel)] border-l border-[var(--border-subtle)] overflow-hidden">
      <div className="studio-scroll flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* Khu 1: Dán/Nhập đề bài ngoài -> Tự vẽ hình 3D */}
        <section className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
              <Box className="h-3.5 w-3.5" />
              Nhập đề bài → Tự vẽ hình 3D
            </h2>
            {problemText && (
              <button
                type="button"
                onClick={() => onChangeProblemText('')}
                className="text-[11px] text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
              >
                Xóa đề
              </button>
            )}
          </div>

          <textarea
            value={problemText}
            onChange={(e) => onChangeProblemText(e.target.value)}
            rows={3}
            placeholder="Dán hoặc gõ bất kỳ đề bài ngoài nào vào đây (vd: Cho hình chóp S.ABCD có SA vuông góc đáy, M là trung điểm SC, kẻ AH vuông góc SB...)"
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {QUICK_PROBLEMS.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => {
                    onChangeProblemText(q.text);
                    onAutoBuild3D(q.text);
                  }}
                  className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {q.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onAutoBuild3D(problemText)}
              disabled={!problemText.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-bold text-slate-950 hover:opacity-90 disabled:opacity-40 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Tự vẽ hình 3D
            </button>
          </div>

          {parsedSummary.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1 border-t border-[var(--border-subtle)]">
              {parsedSummary.map((item, i) => (
                <span
                  key={i}
                  className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent)]"
                >
                  {item}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Khu 2: Đưa nhanh hàm số sang Xưởng Đồ thị / Giới hạn */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--chalk-mint)]">
            Vẽ nhanh hàm số / Giới hạn
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={quickExpr}
              onChange={(e) => setQuickExpr(e.target.value)}
              placeholder="vd: sin(x)/x, tan(x), x^3 - 3x"
              className="flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onSendToGraph(quickExpr)}
              className="inline-flex items-center gap-1 rounded-md bg-emerald-400 px-2.5 py-1.5 text-xs font-bold text-slate-950 hover:opacity-90 cursor-pointer"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Vẽ ngay
            </button>
          </div>
        </section>

        {/* Khu 3: Bảng viết phương trình & Nháp KaTeX tự do */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--chalk-yellow)]">
              Bảng Viết Phương Trình & Nháp (KaTeX)
            </h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={addBlock}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Dòng mới
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = `b-${Date.now()}`;
                  setBlocks([{ id, text: '' }]);
                  setActiveBlockId(id);
                }}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                title="Xóa sạch bảng nháp"
              >
                <Eraser className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Thanh ký hiệu nhanh */}
          <div className="flex flex-wrap gap-1">
            {MATH_QUICK_SYMBOLS.map((sym) => (
              <button
                key={sym.label}
                type="button"
                title={sym.title}
                onClick={() => insertSymbol(sym.insert)}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
              >
                {sym.label}
              </button>
            ))}
          </div>

          {/* Ô gõ nhanh cho dòng đang chọn */}
          {activeBlock && (
            <div className="space-y-1">
              <textarea
                ref={textareaRef}
                value={activeBlock.text}
                onChange={(e) => updateBlock(activeBlock.id, e.target.value)}
                rows={3}
                placeholder="Gõ công thức trong $...$ (hỗ trợ gõ tắt: vuong, songsong, can(3), goc(SC,(ABCD)), =>, deg, pi)"
                className="w-full rounded-lg border border-[var(--accent)] bg-[var(--bg-elevated)] p-2.5 font-mono text-xs text-[var(--text-primary)] focus:outline-none"
              />
              <p className="text-[11px] text-[var(--text-muted)]">
                Gõ tắt trong <code>$...$</code>: <code>vuong</code>, <code>songsong</code>, <code>can(3)</code>,{' '}
                <code>=&gt;</code>, <code>\lim_&#123;x \to 0&#125;</code>, <code>\frac&#123;a&#125;&#123;b&#125;</code>
              </p>
            </div>
          )}

          {/* Hiển thị bản đẹp công thức trên bảng */}
          <div className="space-y-2">
            {blocks.map((block, idx) => (
              <div
                key={block.id}
                onClick={() => setActiveBlockId(block.id)}
                className={`group relative rounded-xl border p-3.5 cursor-pointer transition-colors ${
                  block.id === activeBlockId
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="mb-1 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span className="font-mono">Dòng {idx + 1}</span>
                  {blocks.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setBlocks((prev) => prev.filter((b) => b.id !== block.id));
                      }}
                      className="opacity-60 hover:opacity-100 hover:text-rose-400 cursor-pointer"
                      title="Xóa dòng này"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                {block.text.trim() ? (
                  <MathText text={block.text} className="text-[15px] text-[var(--text-primary)]" />
                ) : (
                  <span className="text-xs italic text-[var(--text-muted)]">
                    Bấm vào đây để gõ phương trình...
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </aside>
  );
};
