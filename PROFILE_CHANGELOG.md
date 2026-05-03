# Profile Implementation Changelog

Date: 2026-05-01

## Summary
- Implemented full `/profile` persistence flow with backend patch endpoint.
- Added ISO2-based country selection and flag rendering.
- Replaced placeholder profile interactions with working handlers and save states.

## Backend Changes
- Added `profile` schema fields on user model:
  - `displayName`, `major`, `studyYear`, `countryCode`, `classroomAvatar`, `privacy`.
- Added `PATCH /api/auth/me` protected endpoint to update current user profile/avatar.
- Added payload normalization and validation:
  - trims optional strings.
  - validates `countryCode` as ISO2 and stores uppercase.
  - applies partial update behavior with field allowlisting.
- Updated server-side user types with `UserProfile` and `ProfilePrivacySettings`.

## Client Changes
- Added profile update API method in auth service:
  - `patchCurrentUser(payload)`.
- Extended auth context with:
  - `updateProfile(payload)`.
  - async `updateProfileAvatar(avatar)` that persists through backend.
- Updated `/profile` page to:
  - load values from `user.profile` with defaults.
  - support editable fields and save flow.
  - persist privacy toggles.
  - persist classroom avatar selection.
  - wire “View All/Open session” actions to existing route navigation.
  - show success/error status messages.

## Country/Flag Integration
- Added packages:
  - `react-select`
  - `react-select-country-list`
  - `react-country-flag`
  - `@types/react-select-country-list` (dev dependency)
- Implemented searchable country dropdown with ISO2 values.
- Rendered flags based on stored ISO2 country codes.

## Styling/UI
- Added styles for:
  - country flag rendering.
  - editable input/select controls.
  - disabled/saving button states.
  - profile status messages.

## Validation Performed
- `client`: `npm run lint` passed.
- `client`: `npm run build` passed.
- `server`: `npm run lint` passed.
- `server`: `npm run build` passed.

---

## Update: Mock Profile Dashboard API (2026-05-01)

### Summary
- Moved `/profile` dashboard display data from frontend hardcoded constants to a backend mock API.
- Kept existing profile edit/privacy/avatar persistence logic unchanged (`PATCH /api/auth/me` remains the source of truth for editable profile fields).

### Backend Changes
- Added new profile dashboard domain types:
  - `server/src/types/profile.ts`
  - exported via `server/src/types/index.ts`
- Added mock data provider:
  - `server/src/mocks/profileDashboard.ts` with dashboard placeholder data (stats, weekly study, focus/rest, sessions, achievements).
- Added controller:
  - `server/src/controllers/profileController.ts` with `getProfileDashboard`.
- Added route:
  - `server/src/routes/profileRoutes.ts`
  - `GET /api/profile/dashboard` (protected by `protect` middleware).
- Mounted route in server bootstrap:
  - `server/src/index.ts` -> `app.use('/api/profile', profileRoutes)`.

### Client Changes
- Added dashboard types:
  - `client/src/types/profile.ts`
  - exported via `client/src/types/index.ts`
- Added service method:
  - `client/src/services/profileService.ts`
  - `fetchProfileDashboard()` -> `GET /api/profile/dashboard`.
- Refactored profile page data loading:
  - `client/src/pages/ComsolSetupPage.tsx`
  - removed local hardcoded dashboard constants.
  - fetches dashboard data on mount and passes data via props into dashboard cards.
  - added dashboard loading and error states.
  - preserved editable profile info, privacy toggles, and avatar persistence behavior.

### Validation Performed (this update)
- `server`: `npm run build` passed.
- `client`: `npm run build` passed.
