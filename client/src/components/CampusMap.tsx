import campusMapImg from '../assets/CampusMap.png';
import { MAX_SCALE, MIN_SCALE } from '../constants/mapConfig';
import { useCampusData } from '../hooks/useCampusData';
import { useMapZoom } from '../hooks/useMapZoom';
import BuildingBubble from './BuildingBubble';
import CampusOverview from './CampusOverview';
import GlobalSearchBar from './GlobalSearchBar';
import type { Building, ClassroomApi } from '../types';

export default function CampusMap() {
  const {
    buildings,
    activeBuilding,
    classroomsLoading,
    query,
    setQuery,
    filtered,
    show,
    scheduleHide,
    cancelHide,
  } = useCampusData();

  const {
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
  } = useMapZoom(activeBuilding);

  const handleOverviewCardClick = (building: Building) => {
    show(building);
    focusOnBuilding(building);
  };

  const handleSelectSearchResult = (classroom: ClassroomApi) => {
    if (!classroom.building) return;

    // Find building from our local list to ensure we have the MapOverlay coordinates
    const targetBuilding = buildings.find((b) => b._id === classroom.building?._id);
    if (targetBuilding) {
      show(targetBuilding);
      focusOnBuilding(targetBuilding); // Automatically pan and zoom to the building
      setQuery(classroom.name); // Auto-filter the bubble to this room
    }
  };

  return (
    <div className="campus-map-wrapper relative">
      <div
        ref={containerRef}
        className="campus-map-container"
        style={{
          cursor:
            scale > 1 || innerSize.w > containerSize.w
              ? isDragging
                ? 'grabbing'
                : 'grab'
              : 'default',
        }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseLeaveContainer}
      >
        {/* Global Search Bar (Fixed at top left) */}
        <div onMouseDown={(e) => e.stopPropagation()}>
          <GlobalSearchBar onSelectResult={handleSelectSearchResult} />
        </div>

        {/* ── Inner scalable layer ── */}
        <div
          className="campus-map-inner"
          style={{
            width: `${innerSize.w}px`,
            height: `${innerSize.h}px`,
            transform: `translate(${translate.x}px, ${translate.y}px) scale(${scale})`,
          }}
        >
          <img src={campusMapImg} alt="UoA Campus" className="campus-map-img" draggable={false} />

          {/* Building hot-zones */}
          {buildings.map((bldg) => (
            <button
              key={bldg._id}
              className={`campus-zone ${activeBuilding?._id === bldg._id ? 'campus-zone--active' : ''}`}
              style={
                {
                  left: `${bldg.x}%`,
                  top: `${bldg.y}%`,
                  width: `${bldg.w}%`,
                  height: `${bldg.h}%`,
                  '--zone-color': bldg.color,
                } as React.CSSProperties
              }
              onMouseEnter={() => {
                if (!isDragging) show(bldg);
              }}
              onMouseLeave={scheduleHide}
              aria-label={bldg.name}
            />
          ))}

          {/* Pin icons */}
          {buildings.map((bldg) => (
            <div
              key={`pin-${bldg._id}`}
              className={`campus-pin ${activeBuilding?._id === bldg._id ? 'campus-pin--active' : ''}`}
              style={
                {
                  left: `${bldg.x + bldg.w / 2}%`,
                  top: `${bldg.y}%`,
                  '--pin-color': bldg.color,
                } as React.CSSProperties
              }
            >
              <span className="campus-pin-icon">{bldg.icon}</span>
            </div>
          ))}

          {/* Idle Overview cards (rendered inside the scaled layer so they
              live in map-percent coordinates next to their buildings).
              Hidden whenever a BuildingBubble selector is active — that's
              the only signal that means "user wants to pick a classroom". */}
          <CampusOverview
            buildings={buildings}
            hidden={activeBuilding !== null}
            onCardClick={handleOverviewCardClick}
          />
        </div>

        {/* ── Hover bubble card ── */}
        {activeBuilding && bubbleState && (
          <BuildingBubble
            activeBuilding={activeBuilding}
            bubbleState={bubbleState}
            classroomsLoading={classroomsLoading}
            query={query}
            setQuery={setQuery}
            filtered={filtered}
            onMouseEnter={cancelHide}
            onMouseLeave={scheduleHide}
          />
        )}

        {/* ── Zoom controls ── */}
        <div className="campus-zoom-controls">
          <button
            className="campus-zoom-btn"
            onClick={() => zoomToward(1)}
            disabled={scale >= MAX_SCALE}
            aria-label="Zoom in"
            title="Zoom in"
          >
            ＋
          </button>
          <button
            className="campus-zoom-btn campus-zoom-pct"
            onClick={resetZoom}
            title="Reset zoom"
            aria-label="Reset zoom"
          >
            {Math.round(scale * 100)}%
          </button>
          <button
            className="campus-zoom-btn"
            onClick={() => zoomToward(-1)}
            disabled={scale <= MIN_SCALE}
            aria-label="Zoom out"
            title="Zoom out"
          >
            －
          </button>
        </div>

        {scale > 1 && <div className="campus-drag-hint">🖱️ Drag to pan</div>}
      </div>
    </div>
  );
}
