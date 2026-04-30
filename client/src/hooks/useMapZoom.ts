import { useCallback, useEffect, useRef, useState } from 'react';

import { clamp, MAX_SCALE, MIN_SCALE, ZOOM_STEP } from '../constants/mapConfig';
import type { Building } from '../types';

export interface BubbleState {
  showRight: boolean;
  style: React.CSSProperties;
}

const MAP_ASPECT = 2816 / 1536; // 1.8333

/**
 * Manages map zoom, pan, drag, and bubble positioning.
 * Accepts the current active building to compute the bubble's screen-space position.
 */
export const useMapZoom = (activeBuilding: Building | null) => {
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragOrigin = useRef({ mx: 0, my: 0, tx: 0, ty: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setContainerSize({ w: entry.contentRect.width, h: entry.contentRect.height });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const innerSize = {
    w: containerSize.w ? Math.max(containerSize.w, containerSize.h * MAP_ASPECT) : 1000,
    h: containerSize.h ? Math.max(containerSize.h, containerSize.w / MAP_ASPECT) : 1000,
  };

  // ── Clamp translate so map always fills viewport ──
  const clampT = useCallback((tx: number, ty: number, s: number) => {
    const cont = containerRef.current;
    if (!cont) return { x: tx, y: ty };

    const cw = cont.clientWidth;
    const ch = cont.clientHeight;
    const iw = Math.max(cw, ch * MAP_ASPECT);
    const ih = Math.max(ch, cw / MAP_ASPECT);

    const overflowX = iw * s - cw;
    const overflowY = ih * s - ch;

    return {
      x: clamp(tx, -Math.max(0, overflowX), 0),
      y: clamp(ty, -Math.max(0, overflowY), 0),
    };
  }, []);

  // ── Wheel zoom (zoom at cursor) ──
  const handleWheel = useCallback(
    (e: WheelEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('.campus-bubble') || target.closest('.global-search-bar')) {
        return;
      }
      e.preventDefault();
      const cont = containerRef.current;
      if (!cont) return;
      const rect = cont.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      setScale((prev) => {
        const next = clamp(prev + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP), MIN_SCALE, MAX_SCALE);
        setTranslate((pt) =>
          clampT(cx - (cx - pt.x) * (next / prev), cy - (cy - pt.y) * (next / prev), next)
        );
        return next;
      });
    },
    [clampT]
  );

  useEffect(() => {
    const cont = containerRef.current;
    if (!cont) return;
    cont.addEventListener('wheel', handleWheel, { passive: false });
    return () => cont.removeEventListener('wheel', handleWheel);
  }, [handleWheel]);

  // ── Drag pan ──
  const onMouseDown = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('.campus-bubble') || target.closest('.global-search-bar')) return;

    const cont = containerRef.current;
    if (!cont) return;

    const cw = cont.clientWidth;
    const ch = cont.clientHeight;
    const iw = Math.max(cw, ch * MAP_ASPECT);
    const ih = Math.max(ch, cw / MAP_ASPECT);

    const overflowX = iw * scale - cw;
    const overflowY = ih * scale - ch;

    // Prevent dragging if there is no overflow (i.e. perfectly fits)
    if (overflowX <= 0.5 && overflowY <= 0.5) return;

    e.preventDefault();
    setIsDragging(true);
    dragOrigin.current = { mx: e.clientX, my: e.clientY, tx: translate.x, ty: translate.y };
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setTranslate(
      clampT(
        dragOrigin.current.tx + (e.clientX - dragOrigin.current.mx),
        dragOrigin.current.ty + (e.clientY - dragOrigin.current.my),
        scale
      )
    );
  };

  const onMouseUp = () => setIsDragging(false);
  const onMouseLeaveContainer = () => setIsDragging(false);

  // ── Button zoom (zoom toward centre) ──
  const zoomToward = useCallback(
    (direction: 1 | -1) => {
      const cont = containerRef.current;
      if (!cont) return;
      const cx = cont.clientWidth / 2;
      const cy = cont.clientHeight / 2;
      setScale((prev) => {
        const next = clamp(prev + direction * ZOOM_STEP, MIN_SCALE, MAX_SCALE);
        setTranslate((pt) =>
          clampT(cx - (cx - pt.x) * (next / prev), cy - (cy - pt.y) * (next / prev), next)
        );
        return next;
      });
    },
    [clampT]
  );

  const resetZoom = () => {
    const cont = containerRef.current;
    if (!cont) return;
    setScale(1);

    const cw = cont.clientWidth;
    const ch = cont.clientHeight;
    const iw = Math.max(cw, ch * MAP_ASPECT);
    const ih = Math.max(ch, cw / MAP_ASPECT);

    // Center it horizontally or vertically if it overflows at scale 1
    const overflowX = iw - cw;
    const overflowY = ih - ch;
    setTranslate({
      x: overflowX > 0 ? -overflowX / 2 : 0,
      y: overflowY > 0 ? -overflowY / 2 : 0,
    });
  };

  const focusOnBuilding = useCallback(
    (building: Building) => {
      const cont = containerRef.current;
      if (!cont) return;

      const targetScale = 2; // Zoom in 2x

      const cw = cont.clientWidth;
      const ch = cont.clientHeight;
      const iw = Math.max(cw, ch * MAP_ASPECT);
      const ih = Math.max(ch, cw / MAP_ASPECT);

      // Calculate building center in percentage
      const bx = building.x + building.w / 2;
      const by = building.y + building.h / 2;

      // Convert to pixels at the new scale using intrinsic inner dimensions
      const px = (bx / 100) * iw * targetScale;
      const py = (by / 100) * ih * targetScale;

      const cx = cw / 2;
      const cy = ch / 2;

      setScale(targetScale);
      setTranslate(clampT(cx - px, cy - py, targetScale));
    },
    [clampT]
  );

  // ── Compute bubble screen-space position from current zoom state ──
  const bubbleState: BubbleState | null = (() => {
    if (!activeBuilding || containerSize.w === 0 || containerSize.h === 0) return null;

    const { w: cw, h: ch } = containerSize;
    const iw = Math.max(cw, ch * MAP_ASPECT);
    const ih = Math.max(ch, cw / MAP_ASPECT);

    const buildingRightEdge =
      ((activeBuilding.x + activeBuilding.w) / 100) * iw * scale + translate.x;
    const buildingLeftEdge = (activeBuilding.x / 100) * iw * scale + translate.x;
    const screenCenterY =
      ((activeBuilding.y + activeBuilding.h / 2) / 100) * ih * scale + translate.y;
    const screenCenterX =
      ((activeBuilding.x + activeBuilding.w / 2) / 100) * iw * scale + translate.x;

    const bubbleWidth = 360;
    let showRight = screenCenterX < cw / 2;
    let leftPos = showRight ? buildingRightEdge + 16 : buildingLeftEdge - bubbleWidth - 16;

    if (showRight && leftPos + bubbleWidth > cw - 16) {
      showRight = false;
      leftPos = buildingLeftEdge - bubbleWidth - 16;
    } else if (!showRight && leftPos < 16) {
      showRight = true;
      leftPos = buildingRightEdge + 16;
    }
    leftPos = clamp(leftPos, 12, cw - bubbleWidth - 12);

    const halfHeight = 200;
    let clampedY = screenCenterY;
    if (clampedY - halfHeight < 8) clampedY = halfHeight + 8;
    if (clampedY + halfHeight > ch - 8) clampedY = ch - halfHeight - 8;

    return {
      showRight,
      style: {
        top: `${clampedY}px`,
        left: `${leftPos}px`,
        transform: 'translateY(-50%)',
        '--bubble-color': activeBuilding.color,
        '--tail-offset': `${screenCenterY - clampedY}px`,
      } as React.CSSProperties,
    };
  })();

  return {
    containerRef,
    containerSize,
    innerSize,
    scale,
    translate,
    isDragging,
    onMouseDown,
    onMouseMove,
    onMouseUp,
    onMouseLeaveContainer,
    zoomToward,
    resetZoom,
    focusOnBuilding,
    bubbleState,
  };
};
