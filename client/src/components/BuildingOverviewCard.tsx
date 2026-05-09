import { findCharacterSprite } from '../constants/characterSprites';
import type { OverviewMember } from '../services/buildingService';
import type { Building } from '../types';

interface BuildingOverviewCardProps {
  building: Building;
  members: OverviewMember[];
  /** Monotonic poll counter; the card derives its current page via modulo. */
  batchIndex: number;
  onClick: (building: Building) => void;
}

const PAGE_SIZE = 3;

export default function BuildingOverviewCard({
  building,
  members,
  batchIndex,
  onClick,
}: BuildingOverviewCardProps) {
  if (members.length === 0) return null;

  const totalPages = Math.max(1, Math.ceil(members.length / PAGE_SIZE));
  const page = batchIndex % totalPages;
  const slice = members.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  return (
    <div
      className="campus-overview-card"
      style={
        {
          left: `${building.x + building.w / 2}%`,
          top: `${building.y + building.h + 0.4}%`,
          '--bubble-color': building.color,
        } as React.CSSProperties
      }
      onClick={() => onClick(building)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onClick(building);
      }}
    >
      <div className="campus-overview-header">
        <span className="campus-overview-icon">{building.icon}</span>
        <span className="campus-overview-name">{building.name}</span>
      </div>
      <div className="campus-overview-slots">
        {slice.map((m) => {
          const sprite = findCharacterSprite(m.roomAvatarUrl);
          return (
            <div key={m.userId} className="campus-overview-slot">
              <img className="campus-overview-avatar" src={sprite.src} alt="" />
              <div className={`campus-overview-text campus-overview-text--${m.display.kind}`}>
                {m.display.text}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
