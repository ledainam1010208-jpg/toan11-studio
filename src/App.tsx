import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Box,
  Compass,
  Eraser,
  Maximize2,
  Minimize2,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  PenTool,
  Pointer,
  Sparkles,
  Sun,
} from 'lucide-react';
import { AnnotationOverlay, type OverlayTool } from './components/AnnotationOverlay';
import { EquationScratchpad } from './components/EquationScratchpad';
import { GeometryViewport3D } from './components/GeometryViewport3D';
import { LimitGraphStudio } from './components/LimitGraphStudio';
import { SketchPad2D } from './components/SketchPad2D';
import { TrigStudio } from './components/TrigStudio';
import { parseGeometryProblem } from './geometry/problemParser';
import type { BoardTheme, ConstructionItem, SolidPresetId } from './geometry/types';

type StudioTab = 'geometry3d' | 'sketch2d' | 'trig' | 'limits';

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('geometry3d');
  const [theme, setTheme] = useState<BoardTheme>('chalkboard');
  const [showScratchpad, setShowScratchpad] = useState<boolean>(true);
  const [splitPercent, setSplitPercent] = useState<number>(62);

  // Trạng thái Xưởng 3D tự do (không bài cố định)
  const [solidId, setSolidId] = useState<SolidPresetId>('pyramid_sa_perp_square');
  const [constructions, setConstructions] = useState<ConstructionItem[]>([]);
  const [problemText, setProblemText] = useState<string>('');
  const [parsedSummary, setParsedSummary] = useState<string[]>([]);

  // Biểu thức chuyển nhanh sang Xưởng Đồ thị / Giới hạn
  const [graphExprOverride, setGraphExprOverride] = useState<string | undefined>(undefined);

  // Lớp phủ Laser / Bút khoanh nhanh
  const [overlayTool, setOverlayTool] = useState<OverlayTool>('none');
  const [penColor, setPenColor] = useState<string>('#facc15');
  const [clearInkSignal, setClearInkSignal] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const draggingSplitRef = useRef<boolean>(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleAutoBuild3D = useCallback((rawProblem: string) => {
    if (!rawProblem.trim()) return;
    const parsed = parseGeometryProblem(rawProblem);
    setSolidId(parsed.solidId);
    setConstructions(parsed.constructions);
    setParsedSummary(parsed.detectedSummary);
    setActiveTab('geometry3d');
  }, []);

  const handleSendToGraph = useCallback((expr: string) => {
    setGraphExprOverride(expr);
    setActiveTab('limits');
  }, []);

  const handleChangeSolid = (nextId: SolidPresetId) => {
    setSolidId(nextId);
    setConstructions([]);
    setParsedSummary([]);
  };

  const handleAddConstruction = (item: ConstructionItem) => {
    setConstructions((prev) => [...prev, item]);
  };

  const handleUpdateCrossSectionOffset = (id: string, offset: number) => {
    setConstructions((prev) =>
      prev.map((c) => (c.id === id && c.kind === 'cross_section' ? { ...c, offset } : c))
    );
  };

  const handleUndoConstruction = useCallback(() => {
    setConstructions((prev) => prev.slice(0, -1));
  }, []);

  const handleClearConstructions = () => {
    setConstructions([]);
    setParsedSummary([]);
  };

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  // Phím tắt đứng lớp
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key.toLowerCase() === 'l') {
        setOverlayTool((t) => (t === 'laser' ? 'none' : 'laser'));
      } else if (e.key.toLowerCase() === 'p') {
        setOverlayTool((t) => (t === 'pen' ? 'none' : 'pen'));
      } else if (e.key.toLowerCase() === 'c') {
        setClearInkSignal((n) => n + 1);
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      } else if (e.key === 'Escape') {
        setOverlayTool('none');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && activeTab === 'geometry3d') {
        e.preventDefault();
        handleUndoConstruction();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, handleUndoConstruction, toggleFullscreen]);

  // Kéo thanh chia đôi 2 khung
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!draggingSplitRef.current) return;
      const pct = (e.clientX / window.innerWidth) * 100;
      setSplitPercent(Math.max(40, Math.min(80, pct)));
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

  const tabs: { id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'geometry3d', label: 'Hình 3D & Tự Vẽ', icon: Box },
    { id: 'sketch2d', label: 'Vẽ Tay → Tự Chỉnh', icon: Sparkles },
    { id: 'trig', label: 'Lượng Giác (sin/cos/tan)', icon: Compass },
    { id: 'limits', label: 'Giới Hạn & Đồ Thị', icon: Activity },
  ];

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]">
      <AnnotationOverlay
        tool={overlayTool}
        penColor={penColor}
        clearSignal={clearInkSignal}
      />

      {/* Thanh Top Bar: 4 Xưởng Toán 11 Tự Do + Công cụ đứng lớp */}
      <header className="z-50 flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 font-bold tracking-tight text-sm text-[var(--text-primary)]">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent)] text-slate-950">
              <BookOpen className="h-4 w-4" />
            </span>
            <span>Toán11 Studio</span>
          </div>

          <div className="h-4 w-px bg-[var(--border-strong)]" />

          <nav className="flex flex-wrap items-center gap-1" aria-label="Chuyển xưởng giảng dạy">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent)] text-slate-950 shadow-sm'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Công cụ lớp học */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setOverlayTool((t) => (t === 'laser' ? 'none' : 'laser'))}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
              overlayTool === 'laser'
                ? 'bg-rose-500 text-white shadow'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-rose-400'
            }`}
            title="Đèn Laser đỏ chỉ bài (Phím L)"
          >
            <Pointer className="h-3.5 w-3.5" />
            Laser
          </button>

          <button
            type="button"
            onClick={() => setOverlayTool((t) => (t === 'pen' ? 'none' : 'pen'))}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
              overlayTool === 'pen'
                ? 'bg-amber-400 text-slate-950 shadow'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-amber-400'
            }`}
            title="Bút khoanh nhanh đè lên màn hình (Phím P)"
          >
            <PenTool className="h-3.5 w-3.5" />
            Khoanh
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
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] cursor-pointer"
            title="Xóa mực khoanh (Phím C)"
          >
            <Eraser className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowScratchpad((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            title="Ẩn/hiện Bảng Đề Bài & Phương Trình bên phải"
          >
            {showScratchpad ? <PanelRightClose className="h-3.5 w-3.5" /> : <PanelRightOpen className="h-3.5 w-3.5" />}
            Bảng Nháp
          </button>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'chalkboard' ? 'whiteboard' : 'chalkboard'))}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            title={theme === 'chalkboard' ? 'Đổi sang Bảng Trắng' : 'Đổi sang Bảng Đen'}
          >
            {theme === 'chalkboard' ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-sky-600" />}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] cursor-pointer"
            title="Toàn màn hình (Phím F)"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* Khu vực làm việc chính */}
      <main className="flex flex-1 min-h-0 flex-col lg:flex-row">
        <div
          className="h-full min-w-0 flex-1"
          style={showScratchpad ? { flexBasis: `${splitPercent}%`, flexGrow: 0, flexShrink: 0 } : undefined}
        >
          {activeTab === 'geometry3d' && (
            <GeometryViewport3D
              solidId={solidId}
              constructions={constructions}
              revealedStep={999}
              theme={theme}
              onChangeSolid={handleChangeSolid}
              onAddConstruction={handleAddConstruction}
              onUpdateCrossSectionOffset={handleUpdateCrossSectionOffset}
              onUndoConstruction={handleUndoConstruction}
              onClearConstructions={handleClearConstructions}
            />
          )}
          {activeTab === 'sketch2d' && <SketchPad2D theme={theme} />}
          {activeTab === 'trig' && <TrigStudio theme={theme} />}
          {activeTab === 'limits' && (
            <LimitGraphStudio theme={theme} externalExpr={graphExprOverride} />
          )}
        </div>

        {showScratchpad && (
          <>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Kéo để thay đổi kích thước khung"
              onPointerDown={() => {
                draggingSplitRef.current = true;
              }}
              className="hidden lg:block w-1.5 cursor-col-resize bg-[var(--border-subtle)] hover:bg-[var(--accent)] transition-colors shrink-0"
            />
            <div className="flex-1 min-h-0 min-w-0">
              <EquationScratchpad
                problemText={problemText}
                onChangeProblemText={setProblemText}
                onAutoBuild3D={handleAutoBuild3D}
                onSendToGraph={handleSendToGraph}
                parsedSummary={parsedSummary}
              />
            </div>
          </>
        )}
      </main>
    </div>
  );
}
