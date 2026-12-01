import { useEffect, useLayoutEffect, useState } from 'react';

interface IntroOverlayProps {
  readonly isReopen?: boolean;
  readonly onDismiss: () => void;
}

interface TargetRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly right: number;
  readonly bottom: number;
  readonly cx: number;
  readonly cy: number;
}

type TopTargetKey = 'tiling' | 'neighbors' | 'theme' | 'settings';

interface CalloutDef {
  readonly key: TopTargetKey;
  readonly accent: string;
  readonly title: string;
  readonly body: string;
}

const TOP_CALLOUTS: readonly CalloutDef[] = [
  {
    key: 'tiling',
    accent: '#60a5fa',
    title: '27 Mathematical Tilings',
    body: 'Browse Penrose P1–P3, Einstein Hat, Spectre, Archimedean & Laves duals — or roll Random.',
  },
  {
    key: 'neighbors',
    accent: '#fbbf24',
    title: 'Vertex vs. Edge Neighbors',
    body: 'Switch whether corner-touching tiles count as neighbors. Hover any tile to preview.',
  },
  {
    key: 'theme',
    accent: '#34d399',
    title: '4 Visual Themes',
    body: 'Play in Geometric Light, Dark, nostalgic Win95 3D bevels, or classic XBomb X11.',
  },
  {
    key: 'settings',
    accent: '#f472b6',
    title: 'No-Guess, Arcs & SFX',
    body: 'Enable pure-deduction No-Guess boards, Penrose matching-rule arcs, or retro Web Audio.',
  },
];

function measureRect(selector: string): TargetRect | null {
  const el = document.querySelector(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return null;
  return {
    left: r.left,
    top: r.top,
    width: r.width,
    height: r.height,
    right: r.right,
    bottom: r.bottom,
    cx: r.left + r.width / 2,
    cy: r.top + r.height / 2,
  };
}

export function IntroOverlay({ isReopen = false, onDismiss }: IntroOverlayProps) {
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const [rects, setRects] = useState<Partial<Record<TopTargetKey | 'board', TargetRect>>>({});

  const updateMeasurements = () => {
    const w = Math.max(window.innerWidth, document.documentElement.clientWidth);
    const h = Math.max(window.innerHeight, document.documentElement.clientHeight);
    setViewport({ w, h });
    const next: Partial<Record<TopTargetKey | 'board', TargetRect>> = {};
    for (const c of TOP_CALLOUTS) {
      const r = measureRect(`[data-intro-target="${c.key}"]`);
      if (r) next[c.key] = r;
    }
    const board = measureRect('[data-intro-target="board"]');
    if (board) next.board = board;
    setRects(next);
  };

  useLayoutEffect(() => {
    updateMeasurements();
    const onResize = () => updateMeasurements();
    window.addEventListener('resize', onResize);
    // Re-measure one frame later in case fonts/layout just settled
    const raf = window.requestAnimationFrame(updateMeasurements);
    return () => {
      window.removeEventListener('resize', onResize);
      window.cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDismiss]);

  const isDesktopAnnotated =
    viewport.w >= 860 &&
    viewport.h >= 560 &&
    TOP_CALLOUTS.every((c) => rects[c.key] !== undefined);

  if (!isDesktopAnnotated) {
    return (
      <div
        className="intro-backdrop intro-backdrop-compact"
        role="dialog"
        aria-modal="true"
        aria-label="Welcome to Penrose Sweeper"
        onClick={onDismiss}
      >
        <div className="intro-compact-card" onClick={(e) => e.stopPropagation()}>
          <div className="intro-hero-row">
            <img src="./favicon.svg" alt="" className="intro-logo" />
            <div>
              <h2>Welcome to Penrose Sweeper</h2>
              <p className="intro-subtitle">Minesweeper on 27 regular &amp; aperiodic tilings</p>
            </div>
          </div>

          <ul className="intro-compact-list">
            {TOP_CALLOUTS.map((c) => (
              <li key={c.key}>
                <span className="intro-dot" style={{ background: c.accent }} />
                <div>
                  <strong>{c.title}</strong> — {c.body}
                </div>
              </li>
            ))}
            <li>
              <span className="intro-dot" style={{ background: '#f87171' }} />
              <div>
                <strong>Board Controls</strong> — Tap/click to reveal, right-click or long-press to
                flag, click revealed numbers to chord, scroll/pinch to zoom, drag to pan.
              </div>
            </li>
          </ul>

          <div className="intro-actions">
            <button type="button" className="btn btn-primary intro-cta" onClick={onDismiss}>
              {isReopen ? 'Back to Game' : 'Start Playing'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Desktop annotated layout: 4 non-overlapping callout cards in a clean horizontal band
  // directly below the top toolbar, each connected by a smooth curved SVG arrow to its control.
  const maxTargetBottom = Math.max(
    ...TOP_CALLOUTS.map((c) => rects[c.key]?.bottom ?? 64),
  );
  const sideMargin = 20;
  const gap = 14;
  const usableW = Math.min(viewport.w - sideMargin * 2, 1180);
  const startX = (viewport.w - usableW) / 2;
  const cardW = Math.floor((usableW - gap * (TOP_CALLOUTS.length - 1)) / TOP_CALLOUTS.length);
  const cardsTop = Math.min(maxTargetBottom + 66, Math.max(130, viewport.h * 0.22));

  const cardPositions = TOP_CALLOUTS.map((c, idx) => {
    const left = startX + idx * (cardW + gap);
    return {
      ...c,
      left,
      top: cardsTop,
      width: cardW,
      anchorX: left + cardW / 2,
      anchorY: cardsTop,
      target: rects[c.key]!,
    };
  });

  const pad = 4;

  return (
    <div
      className="intro-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Penrose Sweeper"
      onClick={onDismiss}
    >
      {/* Fullscreen SVG veil with spotlight cutouts, glowing rings, and curved arrows */}
      <svg
        className="intro-svg"
        width="100%"
        height="100%"
        aria-hidden="true"
      >
        <defs>
          <mask id="intro-spotlight-mask">
            <rect width="100%" height="100%" fill="#ffffff" />
            {cardPositions.map((cp) => (
              <rect
                key={`cut-${cp.key}`}
                x={cp.target.left - pad}
                y={cp.target.top - pad}
                width={cp.target.width + pad * 2}
                height={cp.target.height + pad * 2}
                rx={9}
                fill="#000000"
              />
            ))}
          </mask>

          {cardPositions.map((cp) => (
            <marker
              key={`arrow-${cp.key}`}
              id={`intro-arrow-${cp.key}`}
              viewBox="0 0 12 12"
              refX="9"
              refY="6"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 1 1.5 L 10.5 6 L 1 10.5 z" fill={cp.accent} />
            </marker>
          ))}
        </defs>

        {/* Translucent dark veil with spotlight cutouts */}
        <rect
          width="100%"
          height="100%"
          fill="rgba(15, 23, 42, 0.74)"
          mask="url(#intro-spotlight-mask)"
        />

        {/* Crisp glowing rings around each highlighted control */}
        {cardPositions.map((cp) => (
          <rect
            key={`ring-${cp.key}`}
            x={cp.target.left - pad}
            y={cp.target.top - pad}
            width={cp.target.width + pad * 2}
            height={cp.target.height + pad * 2}
            rx={9}
            fill="none"
            stroke={cp.accent}
            strokeWidth={2}
          />
        ))}

        {/* Curved arrows from each callout card up to its highlighted control */}
        {cardPositions.map((cp) => {
          const sx = cp.anchorX;
          const sy = cp.anchorY - 4;
          const tx = cp.target.cx;
          const ty = cp.target.bottom + pad + 6;
          const midY = (sy + ty) / 2;
          const path = `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${sx.toFixed(1)} ${midY.toFixed(1)}, ${tx.toFixed(1)} ${midY.toFixed(1)}, ${tx.toFixed(1)} ${ty.toFixed(1)}`;
          return (
            <path
              key={`curve-${cp.key}`}
              d={path}
              fill="none"
              stroke={cp.accent}
              strokeWidth={2.4}
              strokeLinecap="round"
              markerEnd={`url(#intro-arrow-${cp.key})`}
            />
          );
        })}
      </svg>

      {/* 4 top-bar callout cards */}
      {cardPositions.map((cp) => (
        <div
          key={cp.key}
          className="intro-callout"
          style={{
            left: `${cp.left}px`,
            top: `${cp.top}px`,
            width: `${cp.width}px`,
            borderTopColor: cp.accent,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="intro-callout-title">
            <span className="intro-dot" style={{ background: cp.accent }} />
            <span>{cp.title}</span>
          </div>
          <p className="intro-callout-body">{cp.body}</p>
        </div>
      ))}

      {/* Center-bottom welcome & board controls card */}
      <div
        className="intro-welcome-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="intro-hero-row">
          <img src="./favicon.svg" alt="" className="intro-logo" />
          <div>
            <h2>Welcome to Penrose Sweeper</h2>
            <p className="intro-subtitle">
              Minesweeper on 27 regular &amp; aperiodic mathematical tilings
            </p>
          </div>
        </div>

        <div className="intro-board-tips">
          <span><strong>Left-click</strong> reveal</span>
          <span><strong>Right-click</strong> flag</span>
          <span><strong>Click number</strong> chord</span>
          <span><strong>Scroll / Drag</strong> zoom &amp; pan</span>
          <span><strong>Hover</strong> highlight neighbors</span>
        </div>

        <div className="intro-actions">
          <button
            type="button"
            className="btn btn-primary intro-cta"
            onClick={onDismiss}
            autoFocus
          >
            {isReopen ? 'Back to Game' : 'Start Playing'}
          </button>
          <span className="intro-hint-key">
            Press <kbd>Esc</kbd> or click anywhere to dismiss • Re-open anytime via <strong>?</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
