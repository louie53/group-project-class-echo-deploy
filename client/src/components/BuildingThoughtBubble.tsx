import { useState } from 'react';

import { findCharacterSprite } from '../constants/characterSprites';
import { useBuildingThoughtCycle } from '../hooks/useBuildingThoughtCycle';
import type { OverviewMember } from '../services/buildingService';
import type { Building } from '../types';
import CountryFlag from './CountryFlag';

interface BuildingThoughtBubbleProps {
  building: Building;
  members: OverviewMember[];
  onClick: (building: Building) => void;
}

/**
 * One animated bubble per building. Shows a single occupant at a time —
 * avatar on the left, flag/name/major/room/thought on the right — and
 * cycles through the building's queue independently of every other
 * bubble on the campus.
 *
 * Empty members ⇒ renders nothing (no placeholder card).
 */
export default function BuildingThoughtBubble({
  building,
  members,
  onClick,
}: BuildingThoughtBubbleProps) {
  // 0–5s random offset per building so neighbouring bubbles don't blink
  // in lockstep. Wider window than the original 3s — matches the
  // SeatCharacterView staggering range and visibly improves the
  // "different rhythm per building" feel on first land. Lazy init so
  // Math.random() runs once per mount.
  const [startDelayMs] = useState(() => Math.random() * 5000);

  const { currentMember, typedText, isVisible } = useBuildingThoughtCycle({
    members,
    startDelayMs,
  });

  if (members.length === 0 || !currentMember) return null;

  const sprite = findCharacterSprite(currentMember.roomAvatarUrl);
  const hasFlag = !!currentMember.nationality && /^[A-Za-z]{2}$/.test(currentMember.nationality);
  const showNameLine = !!currentMember.name || hasFlag;
  // Caret only shows while typing is in progress; once the full text is
  // out, the bubble holds its 5–10s and the cursor would just be noise.
  const isTyping = typedText.length < currentMember.display.text.length;

  return (
    <div
      className="campus-thought-bubble"
      style={{
        left: `${building.x + building.w / 2}%`,
        top: `${building.y + building.h + 1.2}%`,
        opacity: isVisible ? 1 : 0,
      }}
      onClick={() => onClick(building)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onClick(building);
      }}
    >
      <div className="campus-thought-bubble-tail" />
      <div className="campus-thought-bubble-inner">
        <img src={sprite.src} alt="" className="campus-thought-bubble-avatar" draggable={false} />
        <div className="campus-thought-bubble-text">
          <div className="campus-thought-bubble-room">
            <span>{currentMember.classroomName}</span>
            <span className="campus-thought-bubble-occupancy">{members.length} in Bldg</span>
          </div>
          {showNameLine && (
            <div className="campus-thought-bubble-name-row">
              <CountryFlag cc={currentMember.nationality} className="campus-thought-bubble-flag" />
              {currentMember.name && (
                <span className="campus-thought-bubble-name">{currentMember.name}</span>
              )}
            </div>
          )}
          {currentMember.major && (
            <div className="campus-thought-bubble-major">{currentMember.major}</div>
          )}
          <div className="campus-thought-bubble-thought">
            &ldquo;{typedText}
            {isTyping && <span className="campus-thought-bubble-caret" />}
            &rdquo;
          </div>
        </div>
      </div>
    </div>
  );
}
