/**
 * Seat ID list for classrooms. Must stay in sync with the SEATS_RAW
 * declaration in client/src/components/DynamicDisplay.tsx — currently
 * 4 rows of 17 seats each.
 */
const ROWS = 4;
const COLS = 17;

const buildSeatIds = (): string[] => {
  const ids: string[] = [];
  for (let row = 1; row <= ROWS; row++) {
    for (let col = 1; col <= COLS; col++) {
      ids.push(`seat-row${row}-${col.toString().padStart(2, '0')}`);
    }
  }
  return ids;
};

export const SEAT_IDS: string[] = buildSeatIds();

export const isValidSeatId = (id: string): boolean => SEAT_IDS.includes(id);
