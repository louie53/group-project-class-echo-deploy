import { useCampusOverview } from '../hooks/useCampusOverview';
import type { Building } from '../types';

import BuildingThoughtBubble from './BuildingThoughtBubble';

interface CampusOverviewProps {
  buildings: Building[];
  /** Suppresses both rendering and polling — set when the BuildingBubble
   * selector is active (i.e. the user has expressed intent to enter a
   * classroom), so overview gets out of the way without competing UI. */
  hidden: boolean;
  onCardClick: (building: Building) => void;
}

/**
 * Renders one thought bubble next to every building that currently has
 * live presence inside it. Mounted as a sibling of the building hot-zones
 * inside the scaled inner map layer, so bubbles translate/scale together
 * with the campus art. Each bubble cycles through its own occupant queue
 * with independent timing.
 */
export default function CampusOverview({ buildings, hidden, onCardClick }: CampusOverviewProps) {
  const { buildings: overviewBuildings } = useCampusOverview(!hidden);

  if (hidden) return null;

  const buildingMap = new Map(buildings.map((b) => [b._id, b]));

  return (
    <>
      {overviewBuildings.map((entry) => {
        const building = buildingMap.get(entry.buildingId);
        if (!building || entry.members.length === 0) return null;
        return (
          <BuildingThoughtBubble
            key={entry.buildingId}
            building={building}
            members={entry.members}
            onClick={onCardClick}
          />
        );
      })}
    </>
  );
}
