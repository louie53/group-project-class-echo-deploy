import React from 'react';
import { Link } from 'react-router-dom';

import { CHARACTER_SPRITES, DEFAULT_CHARACTER_ID } from '../constants/characterSprites';
import { COUNTRIES } from '../constants/countries';
import { useAuth } from '../hooks/useAuth';
import { updateMyMockupProfile } from '../services/mockupProfileService';
import { PROFILE_AVATAR_PRESETS, type MockupProfileUpdatePayload } from '../types/mockupProfile';
import { flagFromCountryCode } from '../utils/flag';

interface PickableAvatar {
  value: string;
  displaySrc: string;
}

const AvatarPicker: React.FC<{
  label: string;
  options: PickableAvatar[];
  value: string;
  onChange: (value: string) => void;
  shape?: 'circle' | 'square';
  size?: number;
}> = ({ label, options, value, onChange, shape = 'circle', size = 56 }) => {
  const radius = shape === 'circle' ? '50%' : '12px';
  const frameStyle = shape === 'circle' ? { borderRadius: '50%' } : { borderRadius: '12px' };

  return (
    <div style={{ marginBottom: '20px' }}>
      <div style={{ fontWeight: 600, marginBottom: '8px', fontSize: '14px' }}>{label}</div>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {options.map((opt) => {
          const selected = opt.value === value;
          return (
            <button
              type="button"
              key={opt.value}
              onClick={() => onChange(opt.value)}
              style={{
                border: selected ? '2px solid #2563eb' : '2px solid transparent',
                ...frameStyle,
                padding: 0,
                background: 'transparent',
                cursor: 'pointer',
                outline: 'none',
              }}
              aria-label={`Pick avatar ${opt.value}`}
            >
              <img
                src={opt.displaySrc}
                alt=""
                style={{
                  width: size,
                  height: size,
                  borderRadius: radius,
                  objectFit: 'contain',
                  background: '#f3f4f6',
                  display: 'block',
                }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};

const MockupProfilePage: React.FC = () => {
  const { user, applyUser } = useAuth();

  const [name, setName] = React.useState('');
  const [nationality, setNationality] = React.useState('');
  const [major, setMajor] = React.useState('');
  const [avatar, setAvatar] = React.useState(PROFILE_AVATAR_PRESETS[0]);
  const [roomAvatarUrl, setRoomAvatarUrl] = React.useState(DEFAULT_CHARACTER_ID);
  const [error, setError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [justSaved, setJustSaved] = React.useState(false);

  React.useEffect(() => {
    if (!user) return;
    setName(user.name);
    setNationality(user.nationality ?? '');
    setMajor(user.major ?? '');
    setAvatar(user.avatar ?? PROFILE_AVATAR_PRESETS[0]);
    setRoomAvatarUrl(user.roomAvatarUrl ?? DEFAULT_CHARACTER_ID);
  }, [user]);

  if (!user) return null;

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setIsSaving(true);

    const payload: MockupProfileUpdatePayload = {
      name: name.trim(),
      avatar,
      nationality: nationality.trim(),
      major: major.trim(),
      roomAvatarUrl,
    };

    try {
      const updated = await updateMyMockupProfile(payload);
      applyUser(updated);
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 1500);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Failed to save profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetForm = () => {
    setName(user.name);
    setNationality(user.nationality ?? '');
    setMajor(user.major ?? '');
    setAvatar(user.avatar ?? PROFILE_AVATAR_PRESETS[0]);
    setRoomAvatarUrl(user.roomAvatarUrl ?? DEFAULT_CHARACTER_ID);
    setError(null);
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '8px 10px',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    fontSize: '14px',
    boxSizing: 'border-box',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '13px',
    fontWeight: 600,
    marginBottom: '6px',
    color: '#374151',
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#f5f5f5',
        padding: '32px 24px',
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          background: '#fff',
          padding: '32px',
          borderRadius: '12px',
          boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
          width: '100%',
          maxWidth: '560px',
        }}
      >
        <div style={{ marginBottom: '20px' }}>
          <h1 style={{ fontSize: '20px', margin: 0, marginBottom: '4px' }}>Mockup Profile</h1>
          <p style={{ color: '#666', fontSize: '13px', margin: 0 }}>
            Saved to the real database via <code>PATCH /api/mockup/profile</code>.
          </p>
          <p style={{ color: '#666', fontSize: '13px', margin: '6px 0 0' }}>
            Signed in as <strong>{user.name}</strong> ({user.email})
          </p>
        </div>

        <form onSubmit={handleSave}>
          <div style={{ marginBottom: '16px' }}>
            <label style={labelStyle} htmlFor="name">
              Display Name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={inputStyle}
              maxLength={50}
              required
            />
          </div>

          <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle} htmlFor="nationality">
                Nationality
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <select
                  id="nationality"
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  style={{ ...inputStyle, flex: 1 }}
                >
                  <option value="">— Not specified —</option>
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {flagFromCountryCode(c.code)} {c.name}
                    </option>
                  ))}
                </select>
                <span
                  style={{ fontSize: '24px', minWidth: '32px', textAlign: 'center' }}
                  aria-label="Selected flag preview"
                >
                  {flagFromCountryCode(nationality) || '—'}
                </span>
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle} htmlFor="major">
                Major
              </label>
              <input
                id="major"
                type="text"
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                placeholder="e.g. Computer Science"
                style={inputStyle}
                maxLength={100}
              />
            </div>
          </div>

          <AvatarPicker
            label="Avatar (used everywhere — header, dev login, etc.)"
            options={PROFILE_AVATAR_PRESETS.map((url) => ({ value: url, displaySrc: url }))}
            value={avatar}
            onChange={setAvatar}
            shape="circle"
          />

          <AvatarPicker
            label="Classroom Persona (focus room)"
            options={CHARACTER_SPRITES.map((s) => ({ value: s.id, displaySrc: s.src }))}
            value={roomAvatarUrl}
            onChange={setRoomAvatarUrl}
            shape="square"
            size={80}
          />

          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginTop: '20px' }}>
            <button
              type="submit"
              disabled={isSaving}
              style={{
                background: justSaved ? '#16a34a' : '#2563eb',
                color: '#fff',
                border: 'none',
                padding: '10px 18px',
                borderRadius: '6px',
                fontWeight: 600,
                cursor: isSaving ? 'wait' : 'pointer',
                opacity: isSaving ? 0.7 : 1,
              }}
            >
              {isSaving ? 'Saving...' : justSaved ? '✓ Saved' : 'Save'}
            </button>
            <button
              type="button"
              onClick={handleResetForm}
              disabled={isSaving}
              style={{
                background: '#f3f4f6',
                color: '#374151',
                border: '1px solid #d1d5db',
                padding: '10px 18px',
                borderRadius: '6px',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              Revert
            </button>
          </div>

          {error && <p style={{ color: '#c33', fontSize: '13px', marginTop: '12px' }}>{error}</p>}
        </form>

        <div
          style={{
            marginTop: '24px',
            paddingTop: '16px',
            borderTop: '1px solid #e5e7eb',
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '12px',
            color: '#9ca3af',
          }}
        >
          <Link to="/" style={{ color: '#6b7280' }}>
            ← Back to map
          </Link>
          <Link to="/dev-login" style={{ color: '#6b7280' }}>
            Switch user
          </Link>
        </div>
      </div>
    </div>
  );
};

export default MockupProfilePage;
