// Display fields used to render a member's character. Resolved on demand from
// GET /users/by-ids — never stored on the FocusRoomMember itself, so a profile
// edit propagates to the room without needing the user to rejoin.
export interface RoomUserProfile {
  _id: string;
  name: string;
  avatar: string;
  /** ISO 3166-1 alpha-2 country code (e.g. "KR"); empty string = unset/hidden. */
  nationality: string;
  major: string;
  roomAvatarUrl: string;
}

export interface FocusRoomMemberStatus {
  goal: string;
  thoughts: string[];
}

export interface FocusRoomMember {
  userId: string;
  socketId: string;
  seatId: string;
  status: FocusRoomMemberStatus;
}

export interface UserProfileUpdatedPayload {
  userId: string;
}

export interface RoomStatePayload {
  classroomId: string;
  members: FocusRoomMember[];
}

export interface RoomMemberJoinedPayload {
  member: FocusRoomMember;
}

export interface RoomMemberLeftPayload {
  userId: string;
}

export interface RoomMemberSeatedPayload {
  userId: string;
  seatId: string;
}

export interface RoomMemberStatusPayload {
  userId: string;
  status: FocusRoomMemberStatus;
}

export interface RoomErrorPayload {
  code:
    | 'invalid_classroom'
    | 'classroom_full'
    | 'invalid_seat'
    | 'seat_taken'
    | 'not_in_room'
    | 'unknown_member';
  message: string;
}
