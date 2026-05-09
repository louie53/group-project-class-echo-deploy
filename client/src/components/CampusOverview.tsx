import { useCampusOverview } from '../hooks/useCampusOverview';
import type { Building } from '../types';

import BuildingOverviewCard from './BuildingOverviewCard';

interface CampusOverviewProps {
  buildings: Building[];
  /** Suppresses both rendering and polling — set when the BuildingBubble
   * selector is active (i.e. the user has expressed intent to enter a
   * classroom), so overview gets out of the way without competing UI. */
  hidden: boolean;
  onCardClick: (building: Building) => void;
}

/**
 * Renders one passive overview card next to every building that currently
 * has live presence inside it. Mounted as a sibling of the building
 * hot-zones inside the scaled inner map layer, so cards translate/scale
 * together with the campus art.
 */
export default function CampusOverview({ buildings, hidden, onCardClick }: CampusOverviewProps) {
  const { buildings: overviewBuildings, batchIndex } = useCampusOverview(!hidden);

  if (hidden) return null;

  const buildingMap = new Map(buildings.map((b) => [b._id, b]));

  return (
    <>
      {overviewBuildings.map((entry) => {
        const building = buildingMap.get(entry.buildingId);
        if (!building || entry.members.length === 0) return null;
        return (
          <BuildingOverviewCard
            key={entry.buildingId}
            building={building}
            members={entry.members}
            batchIndex={batchIndex}
            onClick={onCardClick}
          />
        );
      })}
    </>
  );
}
