import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Eraser,
  Maximize2,
  Minimize2,
  Moon,
  PenTool,
  Plus,
  Pointer,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { AnnotationOverlay, type OverlayTool } from './components/AnnotationOverlay';
import { GeometryViewport3D } from './components/GeometryViewport3D';
import { SolutionBoard } from './components/SolutionBoard';
import { DEFAULT_LESSONS } from './data/defaultLessons';
import type { BoardTheme, ConstructionItem, LessonSlide, SolidPresetId } from './geometry/types';

const STORAGE_KEY = 'toan11_studio_lessons_v1';

function loadLessons(): LessonSlide[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LESSONS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Fallback to default lessons
  }
  return DEFAULT_LESSONS;
}

export default function App() {
  const [lessons, setLessons] = useState<LessonSlide[]>(loadLessons);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [revealedStep, setRevealedStep] = useState<number>(1);
  const [theme, setTheme] = useState<BoardTheme>('chalkboard');
  const [splitPercent, setSplitPercent] = useState<number>(60);
  const [overlayTool, setOverlayTool] = useState<OverlayTool>('none');
  const [penColor, setPenColor] = useState<string>('#facc15');
  const [clearInkSignal, setClearInkSignal] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const draggingSplitRef = useRef<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentLesson = lessons[activeIndex] ?? lessons[0];

  // Lưu tự động vào localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lessons));
    } catch {
      // Ignore quota errors
    }
  }, [lessons]);

  // Áp theme Bảng Đen / Bảng Trắng
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Theo dõi trạng thái Fullscreen
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const updateCurrentLesson = useCallback(
    (updater: (prev: LessonSlide) => LessonSlide) => {
      setLessons((prev) =>
        prev.map((item, idx) => (idx === activeIndex ? updater(item) : item))
      );
    },
    [activeIndex]
  );

  const handleSelectLesson = (idx: number) => {
    setActiveIndex(idx);
    setRevealedStep(1);
    setClearInkSignal((n) => n + 1);
  };

  const handleAddLesson = () => {
    const num = lessons.length + 1;
    const newLesson: LessonSlide = {
      id: `lesson-${Date.now()}`,
      title: `Bài ${num}: Bài tập mới`,
      topic: 'Hình học không gian 11',
      problem: 'Cho hình chóp $S.ABCD$ có $SA vuong (ABCD)$. Nhập đề bài tại đây...',
      solidId: 'pyramid_sa_perp_square',
      constructions: [],
      steps: [
        {
          id: `step-${Date.now()}`,
          tag: 'Bước 1',
          content: 'Ta có $SA vuong (ABCD) => SA vuong BC$.',
        },
      ],
    };
    setLessons((prev) => [...prev, newLesson]);
    setActiveIndex(lessons.length);
    setRevealedStep(1);
  };

  const handleDeleteCurrentLesson = () => {
    if (lessons.length <= 1) return;
    setLessons((prev) => prev.filter((_, idx) => idx !== activeIndex));
    setActiveIndex((idx) => Math.max(0, idx - 1));
    setRevealedStep(1);
  };

  const handleChangeSolid = (solidId: SolidPresetId) => {
    updateCurrentLesson((prev) => ({
      ...prev,
      solidId,
      constructions: [],
    }));
  };

  const handleAddConstruction = (item: ConstructionItem) => {
    updateCurrentLesson((prev) => ({
      ...prev,
      constructions: [...prev.constructions, item],
    }));
  };

  const handleUpdateCrossSectionOffset = (id: string, offset: number) => {
    updateCurrentLesson((prev) => ({
      ...prev,
      constructions: prev.constructions.map((c) =>
        c.id === id && c.kind === 'cross_section' ? { ...c, offset } : c
      ),
    }));
  };

  const handleUndoConstruction = useCallback(() => {
    updateCurrentLesson((prev) => ({
      ...prev,
      constructions: prev.constructions.slice(0, -1),
    }));
  }, [updateCurrentLesson]);

  const handleClearConstructions = () => {
    updateCurrentLesson((prev) => ({ ...prev, constructions: [] }));
  };

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  // Xuất file bài giảng JSON sao lưu
  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(lessons, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'toan11-bai-giang.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].solidId) {
          setLessons(parsed);
          setActiveIndex(0);
          setRevealedStep(1);
        }
      } catch {
        // Ignore invalid JSON
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Phím tắt đứng lớp (khi không gõ trong input/textarea)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setRevealedStep((s) => Math.min(currentLesson.steps.length, s + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setRevealedStep((s) => Math.max(0, s - 1));
      } else if (e.key.toLowerCase() === 'l') {
        setOverlayTool((t) => (t === 'laser' ? 'none' : 'laser'));
      } else if (e.key.toLowerCase() === 'p') {
        setOverlayTool((t) => (t === 'pen' ? 'none' : 'pen'));
      } else if (e.key.toLowerCase() === 'c') {
        setClearInkSignal((n) => n + 1);
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      } else if (e.key === 'Escape') {
        setOverlayTool('none');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndoConstruction();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentLesson.steps.length, handleUndoConstruction, toggleFullscreen]);

  // Kéo thanh chia đôi 2 khung
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!draggingSplitRef.current) return;
      const pct = (e.clientX / window.innerWidth) * 100;
      setSplitPercent(Math.max(35, Math.min(78, pct)));
    };
    const onUp = () => {
      draggingSplitRef.current = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Lớp phủ Laser / Bút ghi chú toàn màn hình */}
      <AnnotationOverlay
        tool={overlayTool}
        penColor={penColor}
        clearSignal={clearInkSignal}
      />

      {/* Thanh Top Bar Gọn Nhẹ Cho Lớp Học */}
      <header className="z-50 flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)]">
        {/* Logo + Chuyển bài giảng */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 font-bold tracking-tight text-sm text-[var(--text-primary)]">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent)] text-slate-950">
              <BookOpen className="h-4 w-4" />
            </span>
            <span>Toán11 Studio</span>
          </div>

          <div className="h-4 w-px bg-[var(--border-strong)]" />

          <div className="flex items-center gap-1">
            <select
              aria-label="Chọn bài giảng"
              value={activeIndex}
              onChange={(e) => handleSelectLesson(Number(e.target.value))}
              className="max-w-[230px] truncate rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none cursor-pointer"
            >
              {lessons.map((item, idx) => (
                <option key={item.id} value={idx}>
                  {item.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleAddLesson}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
              title="Tạo trang bài tập mới"
            >
              <Plus className="h-3.5 w-3.5" />
              Bài mới
            </button>

            {lessons.length > 1 && (
              <button
                type="button"
                onClick={handleDeleteCurrentLesson}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 text-[var(--text-muted)] hover:border-rose-400 hover:text-rose-400 cursor-pointer"
                title="Xóa trang bài này"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Công cụ đứng lớp (Laser, Bút, Theme, Sao lưu, Toàn màn hình) */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setOverlayTool((t) => (t === 'laser' ? 'none' : 'laser'))}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors ${
              overlayTool === 'laser'
                ? 'bg-rose-500 text-white shadow'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-rose-400'
            }`}
            title="Đèn Laser đỏ chỉ bài (Phím L)"
          >
            <Pointer className="h-3.5 w-3.5" />
            Laser (L)
          </button>

          <button
            type="button"
            onClick={() => setOverlayTool((t) => (t === 'pen' ? 'none' : 'pen'))}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors ${
              overlayTool === 'pen'
                ? 'bg-amber-400 text-slate-950 shadow'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-amber-400'
            }`}
            title="Bút khoanh nhanh đè lên màn hình (Phím P)"
          >
            <PenTool className="h-3.5 w-3.5" />
            Bút (P)
          </button>

          {overlayTool === 'pen' && (
            <div className="flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-1">
              {['#facc15', '#fb7185', '#34d399'].map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setPenColor(hex)}
                  className={`h-3.5 w-3.5 rounded-full cursor-pointer ${
                    penColor === hex ? 'ring-2 ring-white' : 'opacity-70'
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label="Chọn màu bút"
                />
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setClearInkSignal((n) => n + 1)}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] cursor-pointer"
            title="Xóa mực vẽ ghi chú (Phím C)"
          >
            <Eraser className="h-3.5 w-3.5" />
          </button>

          <div className="h-4 w-px bg-[var(--border-strong)]" />

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] cursor-pointer"
            title="Tải file sao lưu bộ bài giảng (.json)"
          >
            <Download className="h-3.5 w-3.5" />
            Lưu
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] cursor-pointer"
            title="Mở file bài giảng (.json)"
          >
            <Upload className="h-3.5 w-3.5" />
            Mở
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'chalkboard' ? 'whiteboard' : 'chalkboard'))}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            title="Chuyển Bảng Đen (phòng tối) / Bảng Trắng (Zoom)"
          >
            {theme === 'chalkboard' ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-sky-600" />}
            {theme === 'chalkboard' ? 'Bảng Trắng' : 'Bảng Đen'}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] cursor-pointer"
            title="Toàn màn hình trình chiếu (Phím F)"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* Khu vực giảng dạy chia đôi (Trái: Hình 3D — Phải: Đề & Lời giải KaTeX) */}
      <main className="flex flex-1 min-h-0 flex-col lg:flex-row">
        <div
          className="h-[54%] lg:h-full min-w-0"
          style={{ flexBasis: `${splitPercent}%` }}
        >
          <GeometryViewport3D
            solidId={currentLesson.solidId}
            constructions={currentLesson.constructions}
            revealedStep={revealedStep}
            theme={theme}
            onChangeSolid={handleChangeSolid}
            onAddConstruction={handleAddConstruction}
            onUpdateCrossSectionOffset={handleUpdateCrossSectionOffset}
            onUndoConstruction={handleUndoConstruction}
            onClearConstructions={handleClearConstructions}
          />
        </div>

        {/* Thanh kéo giãn tỉ lệ 2 khung trên máy tính */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Kéo để thay đổi kích thước khung 3D và bảng giải"
          onPointerDown={() => {
            draggingSplitRef.current = true;
          }}
          className="hidden lg:block w-1.5 cursor-col-resize bg-[var(--border-subtle)] hover:bg-[var(--accent)] transition-colors shrink-0"
        />

        <div className="flex-1 min-h-0 min-w-0">
          <SolutionBoard
            lesson={currentLesson}
            revealedStep={revealedStep}
            onChangeRevealedStep={setRevealedStep}
            onUpdateLesson={updateCurrentLesson}
          />
        </div>
      </main>
    </div>
  );
}
