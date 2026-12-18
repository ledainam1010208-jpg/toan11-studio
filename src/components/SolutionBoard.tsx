import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { LessonSlide, SolutionStep } from '../geometry/types';
import { MATH_QUICK_SYMBOLS } from '../math/shorthand';
import { MathText } from './MathText';

interface SolutionBoardProps {
  lesson: LessonSlide;
  revealedStep: number;
  onChangeRevealedStep: (step: number) => void;
  onUpdateLesson: (updater: (prev: LessonSlide) => LessonSlide) => void;
}

export const SolutionBoard: React.FC<SolutionBoardProps> = ({
  lesson,
  revealedStep,
  onChangeRevealedStep,
  onUpdateLesson,
}) => {
  const [editingProblem, setEditingProblem] = useState(false);
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const activeTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const totalSteps = lesson.steps.length;

  function insertSymbolAtCursor(
    symbol: string,
    currentVal: string,
    applyValue: (next: string) => void
  ) {
    const el = activeTextareaRef.current;
    if (!el) {
      applyValue(currentVal + symbol);
      return;
    }
    const start = el.selectionStart ?? currentVal.length;
    const end = el.selectionEnd ?? currentVal.length;
    const next = currentVal.slice(0, start) + symbol + currentVal.slice(end);
    applyValue(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = symbol.endsWith('{}') || symbol === '$$' ? start + symbol.length - 1 : start + symbol.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  }

  function addNewStep() {
    const nextIdx = lesson.steps.length + 1;
    const newStep: SolutionStep = {
      id: `step-${Date.now()}`,
      tag: `Bước ${nextIdx}`,
      content: 'Ta có $... => ...$',
    };
    onUpdateLesson((prev) => ({ ...prev, steps: [...prev.steps, newStep] }));
    onChangeRevealedStep(nextIdx);
    setEditingStepId(newStep.id);
  }

  function removeStep(id: string) {
    onUpdateLesson((prev) => ({
      ...prev,
      steps: prev.steps.filter((s) => s.id !== id),
    }));
    if (editingStepId === id) setEditingStepId(null);
  }

  function updateStep(id: string, patch: Partial<SolutionStep>) {
    onUpdateLesson((prev) => ({
      ...prev,
      steps: prev.steps.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  }

  return (
    <aside className="flex h-full flex-col bg-[var(--bg-panel)] border-l border-[var(--border-subtle)] select-text">
      {/* Thanh điều khiển trình chiếu từng bước */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
            Trình chiếu bước
          </span>
          <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--accent)]">
            {revealedStep} / {totalSteps}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeRevealedStep(Math.max(0, revealedStep - 1))}
            disabled={revealedStep <= 0}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-40 cursor-pointer"
            title="Lùi 1 bước (Phím ←)"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Lùi
          </button>

          <button
            type="button"
            onClick={() => onChangeRevealedStep(Math.min(totalSteps, revealedStep + 1))}
            disabled={revealedStep >= totalSteps}
            className="inline-flex items-center gap-1 rounded-md bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-slate-950 hover:opacity-90 disabled:opacity-40 cursor-pointer"
            title="Mở bước tiếp theo + đường phụ 3D (Phím →)"
          >
            Bước tiếp
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onChangeRevealedStep(revealedStep < totalSteps ? totalSteps : 0)}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            title={revealedStep < totalSteps ? 'Hiện toàn bộ lời giải' : 'Ẩn hết để giảng lại từ đầu'}
          >
            {revealedStep < totalSteps ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Nội dung Đề bài + Các bước giải */}
      <div className="studio-scroll flex-1 overflow-y-auto p-4 space-y-4">
        {/* Đề bài */}
        <section className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--chalk-yellow)]">
                {lesson.topic}
              </span>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">{lesson.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => setEditingProblem((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
              {editingProblem ? 'Xong' : 'Sửa đề'}
            </button>
          </div>

          {editingProblem ? (
            <div className="space-y-2">
              <input
                type="text"
                value={lesson.title}
                onChange={(e) => onUpdateLesson((prev) => ({ ...prev, title: e.target.value }))}
                className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                placeholder="Tên bài giảng..."
              />
              <textarea
                ref={activeTextareaRef}
                value={lesson.problem}
                onChange={(e) => onUpdateLesson((prev) => ({ ...prev, problem: e.target.value }))}
                rows={4}
                className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-panel)] p-2.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                placeholder="Gõ đề bài, bọc công thức trong $...$ (vd: $SA vuong (ABCD)$)"
              />
              <div className="flex flex-wrap gap-1">
                {MATH_QUICK_SYMBOLS.map((sym) => (
                  <button
                    key={sym.label}
                    type="button"
                    title={sym.title}
                    onClick={() =>
                      insertSymbolAtCursor(sym.insert, lesson.problem, (next) =>
                        onUpdateLesson((prev) => ({ ...prev, problem: next }))
                      )
                    }
                    className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
                  >
                    {sym.label}
                  </button>
                ))}
              </div>
              <div className="rounded-lg border border-dashed border-[var(--border-subtle)] p-2.5 text-sm">
                <MathText text={lesson.problem} />
              </div>
            </div>
          ) : (
            <MathText text={lesson.problem} className="text-[15px] text-[var(--text-primary)]" />
          )}
        </section>

        {/* Danh sách các bước lời giải */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Lời giải từng bước (đồng bộ nét dựng 3D)
            </h3>
            <button
              type="button"
              onClick={addNewStep}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm bước
            </button>
          </div>

          {lesson.steps.map((step, index) => {
            const stepNumber = index + 1;
            const isVisible = stepNumber <= revealedStep;
            const isEditing = editingStepId === step.id;

            if (!isVisible && !isEditing) {
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => onChangeRevealedStep(stepNumber)}
                  className="flex w-full items-center justify-between rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)]/45 px-4 py-3 text-left text-xs text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <span className="font-medium">
                    Bước {stepNumber}: {step.tag} — đang ẩn
                  </span>
                  <span className="text-[var(--accent)] font-semibold">Bấm để mở →</span>
                </button>
              );
            }

            return (
              <div
                key={step.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  stepNumber === revealedStep
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent)]">
                    <Sparkles className="h-3.5 w-3.5" />
                    {step.tag}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingStepId(isEditing ? null : step.id)}
                      className="rounded px-2 py-0.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-panel)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {isEditing ? 'Xong' : 'Sửa'}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeStep(step.id)}
                      className="rounded p-1 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                      title="Xóa bước này"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={step.tag}
                      onChange={(e) => updateStep(step.id, { tag: e.target.value })}
                      className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    <textarea
                      ref={activeTextareaRef}
                      value={step.content}
                      onChange={(e) => updateStep(step.id, { content: e.target.value })}
                      rows={4}
                      className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-panel)] p-2.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-1">
                      {MATH_QUICK_SYMBOLS.map((sym) => (
                        <button
                          key={sym.label}
                          type="button"
                          title={sym.title}
                          onClick={() =>
                            insertSymbolAtCursor(sym.insert, step.content, (next) =>
                              updateStep(step.id, { content: next })
                            )
                          }
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
                        >
                          {sym.label}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Gõ tắt trong <code>$...$</code>: <code>vuong</code> (⊥), <code>songsong</code> (∥),{' '}
                      <code>can(3)</code> (√3), <code>goc(SC,(ABCD))</code>, <code>=&gt;</code> (⇒),{' '}
                      <code>deg</code> (°).
                    </p>
                    <div className="rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-panel)]/70 p-2.5 text-sm">
                      <MathText text={step.content} />
                    </div>
                  </div>
                ) : (
                  <MathText text={step.content} className="text-[15px] text-[var(--text-primary)]" />
                )}
              </div>
            );
          })}
        </section>
      </div>
    </aside>
  );
};
