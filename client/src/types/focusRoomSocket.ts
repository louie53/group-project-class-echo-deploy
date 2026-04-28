export interface FocusRoomMemberProfile {
  name: string;
  avatar: string;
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
  profile: FocusRoomMemberProfile;
  status: FocusRoomMemberStatus;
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

export interface ConnectionReplacedPayload {
  reason: 'signed_in_elsewhere';
}
