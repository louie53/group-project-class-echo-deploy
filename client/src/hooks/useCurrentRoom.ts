import { useContext } from 'react';

import { CurrentRoomContext } from '../context/current-room-context';

export const useCurrentRoom = () => {
  const context = useContext(CurrentRoomContext);

  if (!context) {
    throw new Error('useCurrentRoom must be used within a CurrentRoomProvider');
  }

  return context;
};
