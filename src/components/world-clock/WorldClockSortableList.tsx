import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { WorldClockData } from '../../electron';
import {
  getDragOverlayTop,
  getInsertionBeforeId,
  hasOrderChanged,
  type DragRowGeometry,
} from '../../features/world-clock/dragGeometry';
import { reorderById } from '../../features/world-clock/reorderWorldClocks';
import { didCrossDragThreshold, getBeforeId, moveActiveId, type SortMove } from '../../features/world-clock/sortableState';
import type { WorldClockTimePresentation } from '../../features/world-clock/timePresentation';
import type { TimeRelationship } from '../../features/world-clock/timeRelationship';
import { WorldClockCard } from './WorldClockCard';

interface ClockPresentation {
  displayName: string;
  metadata: string;
  time: WorldClockTimePresentation;
  relationship: TimeRelationship;
}

interface SortableLabels {
  dialSelected: string;
  setDial: string;
  useLocal: string;
  addNote: string;
  editNote: string;
  delete: string;
  reorder: (name: string) => string;
  pickedUp: (name: string, position: number, total: number) => string;
  moved: (name: string, position: number, total: number) => string;
  saved: (name: string, position: number, total: number) => string;
  cancelled: string;
}

interface WorldClockSortableListProps {
  clocks: WorldClockData[];
  dialClockId: string | null;
  onDialChange: (id: string | null) => void;
  disabled: boolean;
  labels: SortableLabels;
  present: (clock: WorldClockData) => ClockPresentation;
  onEdit: (clock: WorldClockData) => void;
  onDelete: (id: string) => void;
  onReorder: (activeId: string, beforeId: string | null, preview: WorldClockData[]) => Promise<boolean>;
}

interface PointerSession {
  activeId: string;
  pointerId: number;
  startX: number;
  startY: number;
  latestClientX: number;
  latestClientY: number;
  pointerOffsetY: number;
  initialRect: DOMRect;
  dragging: boolean;
  snapshot: WorldClockData[];
  lastBeforeId: string | null | undefined;
}

interface DragOverlayState {
  clock: WorldClockData;
  left: number;
  top: number;
  width: number;
  height: number;
}

const FLIP_DURATION_MS = 160;
const EDGE_SCROLL_ZONE_PX = 76;
const MAX_EDGE_SCROLL_PX = 14;

export function WorldClockSortableList({
  clocks,
  dialClockId,
  onDialChange,
  disabled,
  labels,
  present,
  onEdit,
  onDelete,
  onReorder,
}: WorldClockSortableListProps) {
  const [preview, setPreview] = useState(clocks);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [keyboardActive, setKeyboardActive] = useState(false);
  const [pointerDragging, setPointerDragging] = useState(false);
  const [dragOverlay, setDragOverlay] = useState<DragOverlayState | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef(preview);
  const pointerRef = useRef<PointerSession | null>(null);
  const pointerFrameRef = useRef<number | null>(null);
  const flipRectsRef = useRef<Map<string, DOMRect> | null>(null);
  const keyboardSnapshotRef = useRef<WorldClockData[] | null>(null);
  const finishPointerRef = useRef<(cancelled: boolean) => void>(() => undefined);
  const handlePointerMoveRef = useRef<(event: globalThis.PointerEvent) => void>(() => undefined);

  useEffect(() => {
    previewRef.current = preview;
  }, [preview]);

  useEffect(() => {
    if (!activeId) setPreview(clocks);
  }, [activeId, clocks]);

  useEffect(() => () => {
    if (pointerFrameRef.current !== null) window.cancelAnimationFrame(pointerFrameRef.current);
  }, []);

  useLayoutEffect(() => {
    const previousRects = flipRectsRef.current;
    flipRectsRef.current = null;
    if (!previousRects || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rows = listRef.current?.querySelectorAll<HTMLElement>('.world-clock-row[data-clock-id]');
    rows?.forEach(row => {
      const id = row.dataset.clockId;
      const previous = id ? previousRects.get(id) : undefined;
      if (!previous) return;
      const deltaY = previous.top - row.getBoundingClientRect().top;
      if (Math.abs(deltaY) < 0.5) return;
      row.getAnimations().forEach(animation => animation.cancel());
      row.animate(
        [{ transform: `translate3d(0, ${deltaY}px, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
        { duration: FLIP_DURATION_MS, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
      );
    });
  }, [preview]);

  const captureFlipRects = () => {
    const rects = new Map<string, DOMRect>();
    listRef.current?.querySelectorAll<HTMLElement>('.world-clock-row[data-clock-id]').forEach(row => {
      if (row.dataset.clockId) rects.set(row.dataset.clockId, row.getBoundingClientRect());
    });
    flipRectsRef.current = rects;
  };

  const setPreviewOrder = (next: WorldClockData[], animate = false) => {
    if (animate) captureFlipRects();
    previewRef.current = next;
    setPreview(next);
  };

  const announcePosition = (id: string, formatter: SortableLabels['moved']) => {
    const index = previewRef.current.findIndex(clock => clock.id === id);
    const name = previewRef.current[index]?.name || '';
    setAnnouncement(formatter(name, index + 1, previewRef.current.length));
  };

  const getEdgeScrollDelta = (clientY: number) => {
    const container = listRef.current?.closest('.page-body');
    if (!(container instanceof HTMLElement)) return { container: null, delta: 0 };
    const rect = container.getBoundingClientRect();
    const topDistance = clientY - rect.top;
    const bottomDistance = rect.bottom - clientY;
    if (topDistance < EDGE_SCROLL_ZONE_PX) {
      return { container, delta: -Math.ceil(MAX_EDGE_SCROLL_PX * (1 - Math.max(0, topDistance) / EDGE_SCROLL_ZONE_PX)) };
    }
    if (bottomDistance < EDGE_SCROLL_ZONE_PX) {
      return { container, delta: Math.ceil(MAX_EDGE_SCROLL_PX * (1 - Math.max(0, bottomDistance) / EDGE_SCROLL_ZONE_PX)) };
    }
    return { container, delta: 0 };
  };

  const getRowGeometry = (): DragRowGeometry[] => Array.from(
    listRef.current?.querySelectorAll<HTMLElement>('[data-clock-id]') || [],
    row => {
      const rect = row.getBoundingClientRect();
      return { id: row.dataset.clockId || '', top: rect.top, height: rect.height };
    },
  );

  const processPointerFrame = (session: PointerSession, continueEdgeScroll: boolean) => {
    if (pointerRef.current !== session || !session.dragging) return;
    const overlayTop = getDragOverlayTop(session.latestClientY, session.pointerOffsetY);
    const translateY = overlayTop - session.initialRect.top;
    if (overlayRef.current) overlayRef.current.style.transform = `translate3d(0, ${translateY}px, 0)`;

    const { container, delta } = getEdgeScrollDelta(session.latestClientY);
    if (container && delta) container.scrollTop += delta;

    const beforeId = getInsertionBeforeId(getRowGeometry(), session.activeId, session.latestClientY);
    if (beforeId !== session.lastBeforeId) {
      session.lastBeforeId = beforeId;
      const next = reorderById(previewRef.current, session.activeId, beforeId);
      if (next && hasOrderChanged(
        previewRef.current.map(clock => clock.id),
        next.map(clock => clock.id),
      )) setPreviewOrder(next, true);
    }
    if (continueEdgeScroll && delta) queuePointerFrame(session);
  };

  const queuePointerFrame = (session: PointerSession) => {
    if (pointerFrameRef.current !== null) return;
    pointerFrameRef.current = window.requestAnimationFrame(() => {
      pointerFrameRef.current = null;
      processPointerFrame(session, true);
    });
  };

  const stopPointerFrame = () => {
    if (pointerFrameRef.current !== null) window.cancelAnimationFrame(pointerFrameRef.current);
    pointerFrameRef.current = null;
  };

  const clearPointerVisuals = () => {
    stopPointerFrame();
    setDragOverlay(null);
    setPointerDragging(false);
  };

  const finishPointer = async (cancelled: boolean) => {
    const session = pointerRef.current;
    if (!session) return;
    stopPointerFrame();
    if (session.dragging && !cancelled) processPointerFrame(session, false);
    pointerRef.current = null;
    if (cancelled || !session.dragging) {
      setPreviewOrder(session.snapshot);
      clearPointerVisuals();
      setActiveId(null);
      return;
    }
    const next = previewRef.current;
    clearPointerVisuals();
    const saved = await onReorder(session.activeId, getBeforeId(next.map(clock => clock.id), session.activeId), next);
    if (!saved) setPreviewOrder(session.snapshot);
    else announcePosition(session.activeId, labels.saved);
    setActiveId(null);
  };

  useEffect(() => {
    if (!activeId) return;
    const cancelActiveInteraction = () => {
      const pointerSession = pointerRef.current;
      if (pointerSession) {
        pointerRef.current = null;
        setPreviewOrder(pointerSession.snapshot);
        clearPointerVisuals();
        setActiveId(null);
        return;
      }
      if (keyboardActive) {
        if (keyboardSnapshotRef.current) setPreviewOrder(keyboardSnapshotRef.current);
        keyboardSnapshotRef.current = null;
        setKeyboardActive(false);
        setActiveId(null);
        setAnnouncement(labels.cancelled);
      }
    };
    window.addEventListener('blur', cancelActiveInteraction);
    return () => window.removeEventListener('blur', cancelActiveInteraction);
  }, [activeId, keyboardActive, labels.cancelled]);

  const handlePointerDown = (clock: WorldClockData, event: PointerEvent<HTMLButtonElement>) => {
    if (disabled || event.button !== 0 || pointerRef.current || keyboardActive) return;
    const row = event.currentTarget.closest<HTMLElement>('[data-clock-id]');
    if (!row) return;
    const initialRect = row.getBoundingClientRect();
    event.currentTarget.setPointerCapture(event.pointerId);
    pointerRef.current = {
      activeId: clock.id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      latestClientX: event.clientX,
      latestClientY: event.clientY,
      pointerOffsetY: event.clientY - initialRect.top,
      initialRect,
      dragging: false,
      snapshot: [...previewRef.current],
      lastBeforeId: undefined,
    };
    setActiveId(clock.id);
  };

  const handlePointerMove = (event: globalThis.PointerEvent) => {
    const session = pointerRef.current;
    if (!session || session.pointerId !== event.pointerId) return;
    session.latestClientX = event.clientX;
    session.latestClientY = event.clientY;
    if (!session.dragging && didCrossDragThreshold(
      { x: session.startX, y: session.startY },
      { x: event.clientX, y: event.clientY },
    )) {
      session.dragging = true;
      const clock = previewRef.current.find(item => item.id === session.activeId);
      if (!clock) return;
      setDragOverlay({
        clock,
        left: session.initialRect.left,
        top: session.initialRect.top,
        width: session.initialRect.width,
        height: session.initialRect.height,
      });
      setPointerDragging(true);
    }
    if (!session.dragging) return;
    event.preventDefault();
    queuePointerFrame(session);
  };

  finishPointerRef.current = cancelled => void finishPointer(cancelled);
  handlePointerMoveRef.current = handlePointerMove;

  useEffect(() => {
    const handlePointerUp = (event: globalThis.PointerEvent) => {
      if (pointerRef.current?.pointerId === event.pointerId) finishPointerRef.current(false);
    };
    const handlePointerCancel = (event: globalThis.PointerEvent) => {
      if (pointerRef.current?.pointerId === event.pointerId) finishPointerRef.current(true);
    };
    const handleWindowPointerMove = (event: globalThis.PointerEvent) => handlePointerMoveRef.current(event);
    window.addEventListener('pointermove', handleWindowPointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, []);

  const handleKeyboardMove = (active: string, move: SortMove) => {
    const ids = moveActiveId(previewRef.current.map(clock => clock.id), active, move);
    const byId = new Map(previewRef.current.map(clock => [clock.id, clock]));
    setPreviewOrder(ids.map(id => byId.get(id)).filter((clock): clock is WorldClockData => Boolean(clock)), true);
    announcePosition(active, labels.moved);
  };

  const handleKeyDown = async (clock: WorldClockData, event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (pointerRef.current && event.key === 'Escape') {
      event.preventDefault();
      await finishPointer(true);
      setAnnouncement(labels.cancelled);
      return;
    }
    if (!keyboardActive && event.key === ' ') {
      event.preventDefault();
      keyboardSnapshotRef.current = [...previewRef.current];
      setKeyboardActive(true);
      setActiveId(clock.id);
      const index = previewRef.current.findIndex(item => item.id === clock.id);
      setAnnouncement(labels.pickedUp(clock.name, index + 1, previewRef.current.length));
      return;
    }
    if (!keyboardActive || activeId !== clock.id) return;
    const moves: Record<string, SortMove | undefined> = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      Home: 'first',
      End: 'last',
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      handleKeyboardMove(clock.id, move);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      if (keyboardSnapshotRef.current) setPreviewOrder(keyboardSnapshotRef.current);
      keyboardSnapshotRef.current = null;
      setKeyboardActive(false);
      setActiveId(null);
      setAnnouncement(labels.cancelled);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const snapshot = keyboardSnapshotRef.current || clocks;
      const next = previewRef.current;
      const saved = await onReorder(clock.id, getBeforeId(next.map(item => item.id), clock.id), next);
      if (!saved) setPreviewOrder(snapshot);
      else announcePosition(clock.id, labels.saved);
      keyboardSnapshotRef.current = null;
      setKeyboardActive(false);
      setActiveId(null);
    }
  };

  const renderCard = (clock: WorldClockData, overlay = false) => {
    const presentation = present(clock);
    return (
      <WorldClockCard
        key={overlay ? undefined : clock.id}
        clock={clock}
        {...presentation}
        addNoteLabel={labels.addNote}
        editNoteLabel={labels.editNote}
        deleteLabel={`${labels.delete} ${presentation.displayName}${clock.note ? ' · ' + clock.note : ''}`}
        selectedForDial={clock.id === dialClockId}
        dialLabel={clock.id === dialClockId ? labels.dialSelected : labels.setDial}
        dialAction={clock.id === dialClockId ? labels.useLocal : `${labels.setDial} · ${presentation.displayName}`}
        onDialChange={() => onDialChange(clock.id === dialClockId ? null : clock.id)}
        reorderLabel={labels.reorder(presentation.displayName)}
        disabled={disabled || overlay}
        dragging={overlay}
        placeholder={!overlay && activeId === clock.id && pointerDragging}
        keyboardGrabbed={!overlay && activeId === clock.id && keyboardActive}
        onEdit={() => onEdit(clock)}
        onDelete={() => onDelete(clock.id)}
        onHandlePointerDown={event => handlePointerDown(clock, event)}
        onHandleKeyDown={event => void handleKeyDown(clock, event)}
      />
    );
  };

  return (
    <>
      <div ref={listRef} className={`world-clock-list${pointerDragging ? ' is-sorting' : ''}`}>
        {preview.map(clock => renderCard(clock))}
      </div>
      {dragOverlay && (
        <div
          ref={overlayRef}
          className="world-clock-drag-overlay"
          style={{
            left: dragOverlay.left,
            top: dragOverlay.top,
            width: dragOverlay.width,
            height: dragOverlay.height,
          }}
          aria-hidden="true"
        >
          {renderCard(dragOverlay.clock, true)}
        </div>
      )}
      <div className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</div>
    </>
  );
}
