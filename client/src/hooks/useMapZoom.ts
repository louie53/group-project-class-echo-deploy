import { useCallback, useEffect, useRef, useState } from 'react';

import { clamp, MAX_SCALE, MIN_SCALE, ZOOM_STEP } from '../constants/mapConfig';
import type { Building } from '../types';

export interface BubbleState {
  showRight: boolean;
  style: React.CSSProperties;
}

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

  // ── Clamp translate so map always fills viewport ──
  const clampT = useCallback((tx: number, ty: number, s: number) => {
    const cont = containerRef.current;
    if (!cont) return { x: tx, y: ty };
    return {
      x: clamp(tx, -(cont.clientWidth * (s - 1)), 0),
      y: clamp(ty, -(cont.clientHeight * (s - 1)), 0),
    };
  }, []);

  // ── Wheel zoom (zoom at cursor) ──
  const handleWheel = useCallback(
    (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('.campus-bubble')) return;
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
    if (scale <= 1) return;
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
    setScale(1);
    setTranslate({ x: 0, y: 0 });
  };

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

  // ── Compute bubble screen-space position from current zoom state ──
  const bubbleState: BubbleState | null = (() => {
    if (!activeBuilding || containerSize.w === 0 || containerSize.h === 0) return null;
    
    const { w: cw, h: ch } = containerSize;

    const buildingRightEdge =
      ((activeBuilding.x + activeBuilding.w) / 100) * cw * scale + translate.x;
    const buildingLeftEdge = (activeBuilding.x / 100) * cw * scale + translate.x;
    const screenCenterY =
      ((activeBuilding.y + activeBuilding.h / 2) / 100) * ch * scale + translate.y;
    const screenCenterX =
      ((activeBuilding.x + activeBuilding.w / 2) / 100) * cw * scale + translate.x;

    const bubbleWidth = 560;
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

    const halfHeight = 220;
    let clampedY = screenCenterY;
    if (clampedY - halfHeight < 8) clampedY = halfHeight + 8;
    if (clampedY + halfHeight > ch - 8) clampedY = ch - halfHeight - 8;

    return {
      showRight,
      style: {
        left: leftPos,
        top: clampedY,
        transform: 'translateY(-50%)',
        '--bubble-color': activeBuilding.color,
        '--tail-offset': `${screenCenterY - clampedY}px`,
      } as React.CSSProperties,
    };
  })();

  return {
    containerRef,
    scale,
    translate,
    isDragging,
    onMouseDown,
    onMouseMove,
    onMouseUp,
    onMouseLeaveContainer,
    zoomToward,
    resetZoom,
    bubbleState,
  };
};
