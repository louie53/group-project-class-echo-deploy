import { useEffect } from 'react';
import { useParams } from 'react-router-dom';

import { useCurrentRoom } from '../hooks/useCurrentRoom';

/**
 * Acts as the route element for `/focus-room/:classroomId`. Renders nothing —
 * the actual UI is provided by the App-level FocusRoomHost. This binder
 * exists so that deep links (sharing a URL, hitting refresh, hitting back)
 * still update the global "active room" state. Bubble/Header navigation
 * already calls enterRoom directly with full classroom/building data; this
 * is the fallback for the URL-only path, and the merge logic in
 * CurrentRoomContext keeps the richer data intact when it exists.
 */
const RoomRouteBinder = () => {
  const { classroomId } = useParams<{ classroomId: string }>();
  const { enterRoom } = useCurrentRoom();

  useEffect(() => {
    if (classroomId) enterRoom(classroomId);
  }, [classroomId, enterRoom]);

  return null;
};

export default RoomRouteBinder;
