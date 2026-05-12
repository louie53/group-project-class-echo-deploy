import React, { useEffect, useMemo, useState } from 'react';
import Select, { type SingleValue } from 'react-select';
import countryList from 'react-select-country-list';
import ReactCountryFlag from 'react-country-flag';
import { toast } from 'sonner';
import './ProfileSetupPage.css';
import {
  CHARACTER_SPRITES,
  DEFAULT_CHARACTER_ID,
  resolveCharacterSpriteSrc,
} from '../constants/characterSprites';
import { useAuth } from '../hooks/useAuth';
import { fetchProfileDashboard } from '../services/profileService';
import type {
  ProfileAchievement,
  ProfileDashboard,
  ProfileDashboardStats,
  ProfileFocusVsRest,
  ProfileRecentSession,
  ProfileWeeklyStudyItem,
  User,
  UserProfile,
} from '../types';
import campusBanner from '../assets/icons/campus-banner.png';
import levelTomato from '../assets/icons/level_tomato.png';
import graduationCap from '../assets/icons/graduation-cap.png';
import academicShield from '../assets/icons/academic_shield.png';
import openBook from '../assets/icons/open_book.png';
import clockIcon from '../assets/icons/clock.png';
import coffee from '../assets/icons/coffee.png';
import flame from '../assets/icons/flame.png';
import clipboard from '../assets/icons/clipboard.png';
import pencil from '../assets/icons/pencil.png';
import lock from '../assets/icons/lock.png';
import eye from '../assets/icons/eye.png';
import calendar from '../assets/icons/calendar.png';
import barChart from '../assets/icons/bar_chart.png';
import nightMoon from '../assets/icons/night_moon.png';
import trophy from '../assets/icons/trophy.png';
import achievementBookworm from '../assets/icons/achievement-bookworm.png';
import achievementEarlyBird from '../assets/icons/achievement-early-bird.png';
import achievementDeepFocus from '../assets/icons/achievement-deep-focus.png';
import achievementConsistent from '../assets/icons/achievement-consistent-learner.png';

// Profile avatars are imported (with their resolver) via the shared
// `constants/profileAvatars` module — the picker shows the selectable
// subset, and `resolveProfileAvatar` translates a stored ID (or any
// legacy URL) into the current build's hashed asset URL for rendering.
// See that module's header comment for why DB storage moved to IDs.
import {
  type ProfileAvatar,
  resolveProfileAvatar,
  SELECTABLE_PROFILE_AVATARS,
} from '../constants/profileAvatars';

type VisibilityKey = 'nickname' | 'nationality' | 'major';

type CountryOption = {
  label: string;
  value: string;
};

type EditableProfile = {
  displayName: string;
  major: string;
  studyYear: string;
  countryCode: string;
};

const IMG = {
  campusBanner,
  apple: levelTomato,
  graduationCap,
  academicShield,
  openBook,
  clock: clockIcon,
  coffee,
  flame,
  clipboard,
  pencil,
  lock,
  eye,
  calendar,
  barChart,
  moon: nightMoon,
  trophy,

  achievementBookworm,
  achievementEarlyBird,
  achievementDeepFocus,
  achievementConsistent,
};

const DEFAULT_PROFILE: Required<EditableProfile> = {
  displayName: 'Mina Park',
  major: 'Literature',
  studyYear: '3rd Year',
  countryCode: 'KR',
};

// Display labels used by the empty-value toast on auto-save.
const FIELD_LABELS: Record<keyof EditableProfile, string> = {
  displayName: 'Nickname',
  countryCode: 'Nationality',
  major: 'Major',
  studyYear: 'Study Year',
};

const DEFAULT_PRIVACY = {
  nicknameVisible: true,
  nationalityVisible: true,
  majorVisible: true,
};

const toVisibilityState = (profile?: UserProfile): Record<VisibilityKey, boolean> => ({
  nickname: profile?.privacy?.nicknameVisible ?? DEFAULT_PRIVACY.nicknameVisible,
  nationality: profile?.privacy?.nationalityVisible ?? DEFAULT_PRIVACY.nationalityVisible,
  major: profile?.privacy?.majorVisible ?? DEFAULT_PRIVACY.majorVisible,
});

const toEditableProfile = (user: User | null): EditableProfile => ({
  displayName: user?.profile?.displayName ?? user?.name ?? DEFAULT_PROFILE.displayName,
  major: user?.profile?.major ?? DEFAULT_PROFILE.major,
  studyYear: user?.profile?.studyYear ?? DEFAULT_PROFILE.studyYear,
  countryCode: user?.profile?.countryCode ?? DEFAULT_PROFILE.countryCode,
});

export default function ProfileSetupPage() {
  const { user, updateProfileAvatar, updateProfile } = useAuth();
  const classroomAvatarOptions = CHARACTER_SPRITES.map((sprite) => sprite.id);
  const profileAvatarOptions = SELECTABLE_PROFILE_AVATARS;
  const [editableProfile, setEditableProfile] = useState<EditableProfile>(() =>
    toEditableProfile(user)
  );
  const [visibility, setVisibility] = useState<Record<VisibilityKey, boolean>>(() =>
    toVisibilityState(user?.profile)
  );
  const [selectedClassroomAvatar, setSelectedClassroomAvatar] = useState(
    () => user?.profile?.classroomAvatar ?? user?.roomAvatarUrl ?? DEFAULT_CHARACTER_ID
  );
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [showUsageAvatarPicker, setShowUsageAvatarPicker] = useState(false);
  const [editingField, setEditingField] = useState<keyof EditableProfile | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isUpdatingPrivacy, setIsUpdatingPrivacy] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<ProfileDashboard | null>(null);
  const [isDashboardLoading, setIsDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  // Pass the raw stored value through to the picker; ProfileHero
  // resolves it via resolveProfileAvatar for rendering and for matching
  // the highlight against the option list.
  const selectedProfileAvatar = user?.avatar ?? '';

  const countryOptions = useMemo(() => countryList().getData() as CountryOption[], []);
  const countryNameByCode = useMemo(
    () =>
      new Map(
        countryOptions.map((option) => {
          return [option.value, option.label];
        })
      ),
    [countryOptions]
  );

  useEffect(() => {
    let isCancelled = false;

    const loadDashboard = async () => {
      setIsDashboardLoading(true);
      setDashboardError(null);

      try {
        const nextDashboard = await fetchProfileDashboard();

        if (!isCancelled) {
          setDashboard(nextDashboard);
        }
      } catch {
        if (!isCancelled) {
          setDashboardError('Unable to load profile dashboard right now. Please try again.');
        }
      } finally {
        if (!isCancelled) {
          setIsDashboardLoading(false);
        }
      }
    };

    void loadDashboard();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    // Rehydrate local form/toggle state whenever auth user snapshot changes.
    // Preserve the field currently being edited so a parallel PATCH on a
    // sibling field doesn't wipe the user's in-progress typing.
    setEditableProfile((current) => {
      const fromUser = toEditableProfile(user);
      return editingField === null
        ? fromUser
        : { ...fromUser, [editingField]: current[editingField] };
    });
    setVisibility(toVisibilityState(user?.profile));
    setSelectedClassroomAvatar(
      user?.profile?.classroomAvatar ?? user?.roomAvatarUrl ?? DEFAULT_CHARACTER_ID
    );
    // editingField intentionally omitted: we only want to rehydrate when the
    // server snapshot changes, not on every edit-state transition.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const toggleVisibility = async (key: VisibilityKey) => {
    const nextVisibility = {
      ...visibility,
      [key]: !visibility[key],
    };
    setVisibility(nextVisibility);
    setIsUpdatingPrivacy(true);

    try {
      // Optimistic UI update; on failure we roll back to previous local state.
      await updateProfile({
        profile: {
          privacy: {
            nicknameVisible: nextVisibility.nickname,
            nationalityVisible: nextVisibility.nationality,
            majorVisible: nextVisibility.major,
          },
        },
      });
    } catch {
      setVisibility(visibility);
      setProfileError('Unable to update privacy right now. Please try again.');
    } finally {
      setIsUpdatingPrivacy(false);
    }
  };

  const saveProfile = async () => {
    setIsSavingProfile(true);

    try {
      // Save only editable profile fields; auth/provider fields stay server-managed.
      await updateProfile({
        profile: {
          displayName: editableProfile.displayName,
          major: editableProfile.major,
          studyYear: editableProfile.studyYear,
          countryCode: editableProfile.countryCode,
        },
      });
      setEditingField(null);
      toast.success('Profile updated');
    } catch {
      toast.error('Could not save profile');
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Auto-save a single field when its editor blurs. Keeps the existing
  // single-edit-at-a-time invariant (one editingField) while letting users
  // commit changes without clicking Save Changes.
  const handleFieldBlur = async (field: keyof EditableProfile) => {
    const localValue = editableProfile[field];
    const serverValue = toEditableProfile(user)[field];
    const trimmed = typeof localValue === 'string' ? localValue.trim() : localValue;

    // Empty -> reject and revert to server snapshot.
    if (trimmed === '') {
      setEditableProfile((current) => ({ ...current, [field]: serverValue }));
      setEditingField(null);
      toast.error(`${FIELD_LABELS[field]} cannot be empty`);
      return;
    }

    // Unchanged -> just leave edit mode (normalize whitespace silently).
    if (trimmed === serverValue) {
      if (trimmed !== localValue) {
        setEditableProfile((current) => ({ ...current, [field]: trimmed }));
      }
      setEditingField(null);
      return;
    }

    // Changed and valid -> PATCH only this field.
    setEditingField(null);
    if (trimmed !== localValue) {
      setEditableProfile((current) => ({ ...current, [field]: trimmed }));
    }
    try {
      await updateProfile({ profile: { [field]: trimmed } });
      toast.success('Profile updated');
    } catch {
      setEditableProfile((current) => ({ ...current, [field]: serverValue }));
      toast.error('Could not save profile');
    }
  };

  const handleClassroomAvatarSelect = async (avatar: string) => {
    setSelectedClassroomAvatar(avatar);

    try {
      // Classroom avatar is persisted in user.profile for cross-page consistency.
      await updateProfile({
        profile: { classroomAvatar: avatar },
      });
      setShowUsageAvatarPicker(false);
    } catch {
      setProfileError('Unable to save classroom avatar right now. Please try again.');
    }
  };

  const countryName =
    countryNameByCode.get(editableProfile.countryCode) ?? editableProfile.countryCode;

  return (
    <main className="profile-page">
      <section className="profile-shell">
        <ProfileHeader />

        <section className="campus-banner">
          <img src={IMG.campusBanner} alt="Campus banner placeholder" />
        </section>

        <section className="content-grid">
          <section className="line-one">
            <ProfileHero
              avatar={selectedProfileAvatar}
              displayName={editableProfile.displayName}
              studyYear={editableProfile.studyYear}
              major={editableProfile.major}
              countryCode={editableProfile.countryCode}
              countryName={countryName}
              showAvatarPicker={showAvatarPicker}
              avatarOptions={profileAvatarOptions}
              onAvatarClick={() => setShowAvatarPicker((current) => !current)}
              onAvatarSelect={async (avatar) => {
                await updateProfileAvatar(avatar);
                setShowAvatarPicker(false);
              }}
            />
            <EditProfileCard
              editableProfile={editableProfile}
              editingField={editingField}
              isSaving={isSavingProfile}
              countryOptions={countryOptions}
              onEditField={setEditingField}
              onFieldChange={(field, value) =>
                setEditableProfile((current) => ({ ...current, [field]: value }))
              }
              onFieldBlur={handleFieldBlur}
              onSaveChanges={saveProfile}
            />
            <PrivacyCard
              visibility={visibility}
              isUpdating={isUpdatingPrivacy}
              onToggleVisibility={toggleVisibility}
            />
            <AvatarUsageCard
              avatar={selectedClassroomAvatar}
              avatarOptions={classroomAvatarOptions}
              showAvatarPicker={showUsageAvatarPicker}
              onAvatarClick={() => setShowUsageAvatarPicker((current) => !current)}
              onAvatarSelect={handleClassroomAvatarSelect}
            />
          </section>

          <section className="line-two">
            {isDashboardLoading ? <DashboardLoadingCard /> : null}
            {dashboard ? (
              <>
                <StatsAndWeeklyCard stats={dashboard.stats} weeklyStudy={dashboard.weeklyStudy} />
                <FocusRestCard focusVsRest={dashboard.focusVsRest} />
                <RecentSessionsCard recentSessions={dashboard.recentSessions} />
              </>
            ) : null}
          </section>

          <section className="line-three">
            {dashboard ? <AchievementsCard achievements={dashboard.achievements} /> : null}
          </section>
        </section>

        {profileError ? (
          <p className="profile-status profile-status-error">{profileError}</p>
        ) : null}
        {dashboardError ? (
          <p className="profile-status profile-status-error">{dashboardError}</p>
        ) : null}

        <footer className="footer-message">
          Keep learning, keep growing. You are doing great!
        </footer>
      </section>
    </main>
  );
}

function ProfileHeader() {
  return (
    <header className="profile-header">
      <div className="header-crest">
        <img src={IMG.academicShield} alt="Profile crest placeholder" />
      </div>

      <div>
        <h1>Profile</h1>
        <p>Profile & Privacy Setup</p>
      </div>
    </header>
  );
}

function ProfileHero({
  avatar,
  displayName,
  studyYear,
  major,
  countryCode,
  countryName,
  showAvatarPicker,
  avatarOptions,
  onAvatarClick,
  onAvatarSelect,
}: {
  /** Raw stored avatar value — could be a new ID (`avatar_3`), a legacy
   *  path, an external URL, or empty. resolveProfileAvatar handles all
   *  shapes; the picker callback hands back IDs only. */
  avatar: string;
  displayName: string;
  studyYear: string;
  major: string;
  countryCode: string;
  countryName: string;
  showAvatarPicker: boolean;
  avatarOptions: ProfileAvatar[];
  onAvatarClick: () => void;
  onAvatarSelect: (avatarId: string) => void;
}) {
  // Resolved once per render — both the preview image and the picker's
  // is-selected check key off it, so legacy stored values still light up
  // the correct option in the grid.
  const selectedSrc = resolveProfileAvatar(avatar);
  return (
    <section className="profile-card-base profile-card">
      <div className="profile-avatar-panel">
        <button
          type="button"
          className="avatar-frame avatar-button"
          onClick={onAvatarClick}
          aria-label="Change profile avatar"
        >
          <img src={selectedSrc} alt="Selected profile avatar" />
        </button>
      </div>

      {showAvatarPicker ? (
        <div className="avatar-popup-overlay" onClick={onAvatarClick}>
          <div
            className="avatar-popup-window"
            role="dialog"
            aria-modal="true"
            aria-label="Choose profile avatar"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="avatar-popup-header">
              <strong>Select Profile Avatar</strong>
              <button
                type="button"
                className="avatar-popup-close"
                onClick={onAvatarClick}
                aria-label="Close"
              >
                x
              </button>
            </div>

            <div className="avatar-picker" role="listbox" aria-label="Choose profile avatar">
              {avatarOptions.map((option, index) => (
                <button
                  key={option.id}
                  type="button"
                  className={`avatar-option ${selectedSrc === option.src ? 'is-selected' : ''}`}
                  onClick={() => onAvatarSelect(option.id)}
                  aria-label={`Select avatar ${index + 1}`}
                >
                  <img src={option.src} alt="" />
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <div className="profile-info">
        <h2>{displayName}</h2>

        <InfoLine icon={<img src={IMG.graduationCap} alt="" />} text={studyYear} />
        <InfoLine icon={<img src={IMG.openBook} alt="" />} text={major} />
        <InfoLine
          icon={
            <ReactCountryFlag
              className="country-flag"
              countryCode={countryCode || DEFAULT_PROFILE.countryCode}
              svg
              aria-label={countryName}
            />
          }
          text={countryName}
        />
      </div>
    </section>
  );
}

function InfoLine({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="info-line">
      {icon}
      <span>{text}</span>
    </div>
  );
}

function EditProfileCard({
  editableProfile,
  editingField,
  isSaving,
  countryOptions,
  onEditField,
  onFieldChange,
  onFieldBlur,
  onSaveChanges,
}: {
  editableProfile: EditableProfile;
  editingField: keyof EditableProfile | null;
  isSaving: boolean;
  countryOptions: CountryOption[];
  onEditField: (field: keyof EditableProfile | null) => void;
  onFieldChange: (field: keyof EditableProfile, value: string) => void;
  onFieldBlur: (field: keyof EditableProfile) => Promise<void>;
  onSaveChanges: () => Promise<void>;
}) {
  const selectedCountry =
    countryOptions.find((option) => option.value === editableProfile.countryCode) ?? null;

  return (
    <section className="profile-card-base setup-card edit-profile-card">
      <CardTitle icon={IMG.pencil} title="Edit Profile Info" />

      <div className="edit-list">
        <EditableTextRow
          label="Nickname"
          value={editableProfile.displayName}
          isEditing={editingField === 'displayName'}
          onEditToggle={() => onEditField('displayName')}
          onFinishEdit={() => void onFieldBlur('displayName')}
          onChange={(next) => onFieldChange('displayName', next)}
        />
        <EditableCountryRow
          label="Nationality"
          value={selectedCountry}
          countryOptions={countryOptions}
          isEditing={editingField === 'countryCode'}
          onEditToggle={() => onEditField('countryCode')}
          onFinishEdit={() => void onFieldBlur('countryCode')}
          onChange={(nextOption) => onFieldChange('countryCode', nextOption?.value ?? '')}
        />
        <EditableTextRow
          label="Major / Field of Study"
          value={editableProfile.major}
          isEditing={editingField === 'major'}
          onEditToggle={() => onEditField('major')}
          onFinishEdit={() => void onFieldBlur('major')}
          onChange={(next) => onFieldChange('major', next)}
        />
        <EditableTextRow
          label="Study Year"
          value={editableProfile.studyYear}
          isEditing={editingField === 'studyYear'}
          onEditToggle={() => onEditField('studyYear')}
          onFinishEdit={() => void onFieldBlur('studyYear')}
          onChange={(next) => onFieldChange('studyYear', next)}
        />
      </div>

      <button
        type="button"
        className="blue-button"
        onClick={() => void onSaveChanges()}
        disabled={isSaving}
      >
        {isSaving ? 'Saving...' : 'Save Changes'}
      </button>
    </section>
  );
}

function EditableTextRow({
  label,
  value,
  isEditing,
  onEditToggle,
  onFinishEdit,
  onChange,
}: {
  label: string;
  value: string;
  isEditing: boolean;
  onEditToggle: () => void;
  onFinishEdit: () => void;
  onChange: (nextValue: string) => void;
}) {
  return (
    <div
      className={`editable-row ${isEditing ? 'is-editing' : ''}`}
      onClick={isEditing ? undefined : onEditToggle}
      title={isEditing ? '' : 'Click to edit'}
    >
      <span>{label}</span>
      {isEditing ? (
        <input
          className="editable-input"
          autoFocus
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onFinishEdit}
          onKeyDown={(event) => {
            // Enter commits via the same blur->save path; Escape would belong
            // to a future cancel flow but isn't wired up yet.
            if (event.key === 'Enter') {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
          aria-label={label}
        />
      ) : (
        <strong>{value}</strong>
      )}
    </div>
  );
}

function EditableCountryRow({
  label,
  value,
  countryOptions,
  isEditing,
  onEditToggle,
  onFinishEdit,
  onChange,
}: {
  label: string;
  value: CountryOption | null;
  countryOptions: CountryOption[];
  isEditing: boolean;
  onEditToggle: () => void;
  onFinishEdit: () => void;
  onChange: (nextValue: SingleValue<CountryOption>) => void;
}) {
  return (
    <div
      className={`editable-row ${isEditing ? 'is-editing' : ''}`}
      onClick={isEditing ? undefined : onEditToggle}
      title={isEditing ? '' : 'Click to edit'}
    >
      <span>{label}</span>
      {isEditing ? (
        // react-select-country-list provides ISO2 + display name pairs.
        <Select
          className="country-select"
          classNamePrefix="country-select"
          options={countryOptions}
          autoFocus
          value={value}
          onChange={onChange}
          onBlur={onFinishEdit}
          isSearchable
          menuPlacement="auto"
        />
      ) : (
        <strong className="flag-value">
          {value ? (
            <>
              <ReactCountryFlag
                className="country-flag"
                countryCode={value.value}
                svg
                aria-label={value.label}
              />
              {value.label}
            </>
          ) : (
            'Not set'
          )}
        </strong>
      )}
    </div>
  );
}

function PrivacyCard({
  visibility,
  isUpdating,
  onToggleVisibility,
}: {
  visibility: Record<VisibilityKey, boolean>;
  isUpdating: boolean;
  onToggleVisibility: (key: VisibilityKey) => Promise<void>;
}) {
  return (
    <section className="profile-card-base setup-card">
      <CardTitle icon={IMG.lock} title="Privacy Controls" />

      <div className="privacy-list">
        <ToggleRow
          label="Show Nickname"
          checked={visibility.nickname}
          disabled={isUpdating}
          onClick={() => void onToggleVisibility('nickname')}
        />
        <ToggleRow
          label="Show Nationality"
          checked={visibility.nationality}
          disabled={isUpdating}
          onClick={() => void onToggleVisibility('nationality')}
        />
        <ToggleRow
          label="Show Major"
          checked={visibility.major}
          disabled={isUpdating}
          onClick={() => void onToggleVisibility('major')}
        />
      </div>
    </section>
  );
}

function ToggleRow({
  label,
  checked,
  disabled,
  onClick,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <div className="toggle-row">
      <img src={IMG.eye} alt="" />
      <span>{label}</span>

      <button
        type="button"
        className={`pixel-toggle ${checked ? 'is-on' : ''}`}
        onClick={onClick}
        aria-pressed={checked}
        disabled={disabled}
      >
        <span />
      </button>
    </div>
  );
}

function AvatarUsageCard({
  avatar,
  avatarOptions,
  showAvatarPicker,
  onAvatarClick,
  onAvatarSelect,
}: {
  avatar: string;
  avatarOptions: string[];
  showAvatarPicker: boolean;
  onAvatarClick: () => void;
  onAvatarSelect: (avatar: string) => void;
}) {
  const selectedAvatarSrc =
    resolveCharacterSpriteSrc(avatar) ?? resolveCharacterSpriteSrc(DEFAULT_CHARACTER_ID);

  return (
    <section className="profile-card-base avatar-usage-card">
      <button type="button" className="avatar-usage-button" onClick={onAvatarClick}>
        <img className="standing-avatar" src={selectedAvatarSrc} alt="Selected avatar preview" />
      </button>

      {showAvatarPicker ? (
        <div className="avatar-popup-overlay" onClick={onAvatarClick}>
          <div
            className="avatar-popup-window"
            role="dialog"
            aria-modal="true"
            aria-label="Choose classroom avatar"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="avatar-popup-header">
              <strong>Select Avatar</strong>
              <button
                type="button"
                className="avatar-popup-close"
                onClick={onAvatarClick}
                aria-label="Close"
              >
                x
              </button>
            </div>

            <div
              className="usage-avatar-picker"
              role="listbox"
              aria-label="Choose classroom avatar"
            >
              {avatarOptions.map((option, index) => (
                <button
                  key={option}
                  type="button"
                  className={`avatar-option ${avatar === option ? 'is-selected' : ''}`}
                  onClick={() => onAvatarSelect(option)}
                  aria-label={`Select classroom avatar ${index + 1}`}
                >
                  <img src={resolveCharacterSpriteSrc(option)} alt="" />
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <div>
        <p>
          Your avatar represents you across <strong>classrooms</strong>.
        </p>
      </div>
    </section>
  );
}

function DashboardLoadingCard() {
  return (
    <section className="profile-card-base stats-weekly-card">
      <p>Loading dashboard...</p>
    </section>
  );
}

function StatsRow({ stats }: { stats: ProfileDashboardStats }) {
  return (
    <section className="stats-row">
      <StatCard
        icon={IMG.clock}
        title="Focus Hours"
        value={stats.focusHours}
        detail="Total Focus Time"
        tone="green"
      />
      <StatCard
        icon={IMG.coffee}
        title="Break Hours"
        value={stats.breakHours}
        detail="Total Break Time"
        tone="blue"
      />
      <StatCard
        icon={IMG.flame}
        title="Study Streak"
        value={stats.studyStreakDays}
        detail="Keep it up!"
        tone="orange"
      />
    </section>
  );
}

function StatsAndWeeklyCard({
  stats,
  weeklyStudy,
}: {
  stats: ProfileDashboardStats;
  weeklyStudy: ProfileWeeklyStudyItem[];
}) {
  return (
    <section className="profile-card-base stats-weekly-card">
      <StatsRow stats={stats} />
      <WeeklyStudyChart weeklyStudy={weeklyStudy} />
    </section>
  );
}

function StatCard({
  icon,
  title,
  value,
  detail,
  tone,
}: {
  icon: string;
  title: string;
  value: string;
  detail: string;
  tone: 'green' | 'blue' | 'orange';
}) {
  return (
    <article className="profile-card-base stat-card">
      <div>
        <img src={icon} alt="" />
        <span>{title}</span>
      </div>

      <strong className={`tone-${tone}`}>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

function WeeklyStudyChart({ weeklyStudy }: { weeklyStudy: ProfileWeeklyStudyItem[] }) {
  // The server emits focus/break in hours. We pick the display unit from the
  // week's peak value: anything > 3h stays in hours; below that we switch to
  // minutes so short sessions don't render as flat slivers near the axis.
  const dataMaxHours = weeklyStudy.reduce((acc, item) => Math.max(acc, item.focus, item.break), 0);
  const useMinutes = dataMaxHours <= 3;
  const unitLabel = useMinutes ? 'min' : 'h';
  const axisTitle = useMinutes ? 'Minutes' : 'Hours';
  const toDisplay = (hours: number) => (useMinutes ? hours * 60 : hours);
  const dataMax = toDisplay(dataMaxHours);

  // Y-axis ceiling adapts to the live data max so bars always use the
  // available vertical space. We keep 5 evenly-spaced tick labels by
  // snapping niceMax to a step*4 grid; the step set differs per unit so
  // minute ticks land on familiar boundaries (15, 30, 45, …) and hour
  // ticks remain whole numbers.
  const stepCandidates = useMinutes ? [5, 10, 15, 20, 30, 45] : [1, 2, 3, 4, 6, 8, 12, 24];
  const niceStep =
    stepCandidates.find((step) => step * 4 >= dataMax) ?? stepCandidates[stepCandidates.length - 1];
  const niceMax = dataMax <= 0 ? stepCandidates[0] * 4 : niceStep * 4;
  const ticks = [niceMax, (niceMax * 3) / 4, niceMax / 2, niceMax / 4, 0];
  const formatTick = (value: number) => (Number.isInteger(value) ? `${value}` : value.toFixed(1));
  const formatBarLabel = (hours: number) => {
    const value = toDisplay(hours);
    return Number.isInteger(value) ? `${value}` : value.toFixed(useMinutes ? 0 : 1);
  };
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  return (
    <section className="weekly-card">
      <SectionTitle title="Weekly Study Overview" />

      <div className="chart-layout">
        <div className="y-axis">
          <span>{axisTitle}</span>
          {ticks.map((tick, index) => (
            <b key={index}>{formatTick(tick)}</b>
          ))}
        </div>

        <div className="bar-chart">
          {weeklyStudy.map((item, index) => (
            <div
              className="bar-group"
              key={item.day}
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() =>
                setHoveredIndex((current) => (current === index ? null : current))
              }
            >
              <div className="bars">
                <span className="bar-label">{formatBarLabel(item.focus)}</span>

                {hoveredIndex === index ? (
                  <div className="bar-tooltip" role="tooltip">
                    <strong>{item.day}</strong>
                    <span>
                      <i className="legend-focus" />
                      Focus
                      <b>
                        {formatBarLabel(item.focus)} {unitLabel}
                      </b>
                    </span>
                    <span>
                      <i className="legend-break" />
                      Break
                      <b>
                        {formatBarLabel(item.break)} {unitLabel}
                      </b>
                    </span>
                  </div>
                ) : null}

                <span
                  className="focus-bar"
                  style={{ height: `${(toDisplay(item.focus) / niceMax) * 100}%` }}
                />
                <span
                  className="break-bar"
                  style={{ height: `${(toDisplay(item.break) / niceMax) * 100}%` }}
                />
              </div>

              <strong>{item.day}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="legend">
        <span>
          <i className="legend-focus" />
          Focus ({unitLabel})
        </span>

        <span>
          <i className="legend-break" />
          Break ({unitLabel})
        </span>
      </div>
    </section>
  );
}

function FocusRestCard({ focusVsRest }: { focusVsRest: ProfileFocusVsRest }) {
  return (
    <section className="profile-card-base focus-card">
      <SectionTitle title="Focus vs Rest" />

      <div className="focus-card-body">
        <div className="donut">
          <div>
            <strong>{focusVsRest.focusPercent}</strong>
            <span>Focus</span>
          </div>
        </div>

        <div className="focus-details">
          <p>
            <i className="legend-focus" />
            Focus Time
            <strong className="tone-green">{focusVsRest.focusTime}</strong>
          </p>

          <p>
            <i className="legend-break" />
            Rest Time
            <strong className="tone-blue">{focusVsRest.restTime}</strong>
          </p>

          <small>Total Time {focusVsRest.totalTime}</small>
        </div>
      </div>
    </section>
  );
}

function RecentSessionsCard({ recentSessions }: { recentSessions: ProfileRecentSession[] }) {
  return (
    <section className="profile-card-base recent-card recent-card-readonly">
      <div className="card-header-row">
        <CardTitle icon={IMG.calendar} title="Recent Sessions" />
      </div>

      <div className="session-list">
        {recentSessions.map((session) => (
          <article className="session-row" key={session.date}>
            <div className="date-box">
              {session.date.split(' ').map((part) => (
                <span key={part}>{part}</span>
              ))}
            </div>

            <span>
              <img src={IMG.clock} alt="" />
              Study <strong>{session.study}</strong>
            </span>

            <span>
              <img src={IMG.coffee} alt="" />
              Break <strong className="tone-blue">{session.breakTime}</strong>
            </span>
          </article>
        ))}
      </div>
    </section>
  );
}

function AchievementsCard({ achievements }: { achievements: ProfileAchievement[] }) {
  return (
    <section className="profile-card-base achievements-card">
      <div className="card-header-row">
        <CardTitle icon={IMG.trophy} title="Achievements" />
      </div>

      <div className="achievement-grid">
        {achievements.map((achievement) => (
          <article className="achievement-item" key={achievement.id}>
            <img src={achievement.image} alt="" />
            <strong>{achievement.title}</strong>
            <span>{achievement.subtitle}</span>
          </article>
        ))}
      </div>
    </section>
  );
}

function CardTitle({ icon, title }: { icon: string; title: string }) {
  return (
    <h3 className="card-title">
      <img src={icon} alt="" />
      {title}
    </h3>
  );
}

function SectionTitle({ title }: { title: string }) {
  return <h3 className="section-title">{title}</h3>;
}
