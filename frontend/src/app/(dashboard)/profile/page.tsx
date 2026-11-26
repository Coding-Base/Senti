'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  User as UserIcon,
  Mail,
  Shield,
  KeyRound,
  Camera,
  CheckCircle2,
  AlertCircle,
  Save,
  Building2,
  Calendar,
  ArrowLeft,
  Check,
} from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import { useCurrentUser } from '@/hooks/queries/useAuth';
import { useUpdateProfile, useChangePassword } from '@/hooks/mutations/useAuthMutations';
import { Panel, PanelHeader, Pill, buttonClass, cx } from '@/components/ui/kit';

const PRESET_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=240&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=240&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=240&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=240&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=240&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=240&auto=format&fit=crop&q=80',
];

const INPUT =
  'h-10 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--accent)]';
const LABEL = 'mb-1.5 block text-[13px] font-medium text-[var(--muted)]';

export default function UserProfilePage() {
  const { data: serverUser } = useCurrentUser();
  const { user: storeUser, activeWorkspace, workspaces, setUserAvatar } = useAuthStore();
  const user = serverUser || storeUser;
  const { addToast } = useToastStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const updateProfileMutation = useUpdateProfile();
  const changePasswordMutation = useChangePassword();

  // Profile Form State
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [profileSuccessMsg, setProfileSuccessMsg] = useState('');
  const [profileErrorMsg, setProfileErrorMsg] = useState('');

  // Password Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSuccessMsg, setPasswordSuccessMsg] = useState('');
  const [passwordErrorMsg, setPasswordErrorMsg] = useState('');

  // Current Avatar
  const [currentAvatar, setCurrentAvatar] = useState<string>(
    user?.avatar_url || PRESET_AVATARS[0]
  );

  useEffect(() => {
    if (user) {
      setFirstName(user.first_name || '');
      setLastName(user.last_name || '');
      setUsername(user.username || '');
      setEmail(user.email || '');
      if (user.avatar_url) {
        setCurrentAvatar(user.avatar_url);
      }
    }
  }, [user]);

  // Handle Avatar File Upload
  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      addToast('Image size exceeds 2MB limit. Please choose a smaller photo.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setCurrentAvatar(dataUrl);
      setUserAvatar(dataUrl);
      addToast('Profile picture updated successfully!', 'success');
    };
    reader.readAsDataURL(file);
  };

  // Handle Preset Avatar Selection
  const handleSelectPresetAvatar = (url: string) => {
    setCurrentAvatar(url);
    setUserAvatar(url);
    addToast('Profile avatar changed!', 'success');
  };

  // Handle Profile Update Submission
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSuccessMsg('');
    setProfileErrorMsg('');

    if (!username.trim()) {
      setProfileErrorMsg('Username cannot be empty.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setProfileErrorMsg('Please enter a valid email address.');
      return;
    }

    try {
      await updateProfileMutation.mutateAsync({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        username: username.trim(),
        email: email.trim(),
      });
      setProfileSuccessMsg('Profile details successfully updated.');
      addToast('Profile updated successfully!', 'success');
    } catch (err: any) {
      console.error('Failed to update profile:', err);
      const errMsg = err?.response?.data?.error || err?.message || 'Failed to update profile details.';
      setProfileErrorMsg(errMsg);
      addToast(errMsg, 'error');
    }
  };

  // Handle Password Change Submission
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordSuccessMsg('');
    setPasswordErrorMsg('');

    if (!currentPassword) {
      setPasswordErrorMsg('Please enter your current password.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setPasswordErrorMsg('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordErrorMsg('New password and confirmation do not match.');
      return;
    }

    try {
      await changePasswordMutation.mutateAsync({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setPasswordSuccessMsg('Your password has been changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      addToast('Password changed successfully!', 'success');
    } catch (err: any) {
      console.error('Failed to change password:', err);
      const errMsg = err?.response?.data?.error || err?.message || 'Failed to change password.';
      setPasswordErrorMsg(errMsg);
      addToast(errMsg, 'error');
    }
  };

  const displayName = [firstName, lastName].filter(Boolean).join(' ') || username || 'Blessing Osimi';
  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : 'July 2026';

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-16">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)] hover:text-[var(--text)] transition-colors mb-2"
          >
            <ArrowLeft size={13} />
            Back to Dashboard
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">
            Account & Profile Settings
          </h1>
          <p className="text-sm text-[var(--muted)] mt-1">
            Manage your personal identity, login security, and workspace preferences.
          </p>
        </div>

        <div>
          <Pill tone="pos" outline>
            <Shield size={12} />
            {user?.role || 'Admin'} Account
          </Pill>
        </div>
      </div>

      {/* Main Profile Overview Hero Card */}
      <Panel className="relative overflow-hidden p-6 sm:p-7">
        <div className="flex flex-col md:flex-row items-center md:items-start gap-6 relative z-10">
          {/* Avatar with Camera Overlay */}
          <div className="relative group shrink-0">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden ring-2 ring-[var(--line)] bg-[var(--surface-hover)] shadow-sm flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={currentAvatar}
                alt={displayName}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Hidden File Input */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleAvatarFileChange}
              accept="image/*"
              className="hidden"
            />

            {/* Upload Button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-1.5 -right-1.5 p-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] shadow-sm border border-[var(--surface)] transition-transform group-hover:scale-105 cursor-pointer flex items-center justify-center"
              title="Upload new picture"
            >
              <Camera size={14} />
            </button>
          </div>

          {/* User Bio Details */}
          <div className="flex-1 text-center md:text-left space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5">
              <h2 className="text-xl font-bold text-[var(--text)]">
                {displayName}
              </h2>
              <Pill tone="accent">
                @{username || 'user'}
              </Pill>
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-xs text-[var(--muted)]">
              <span className="flex items-center gap-1.5">
                <Mail size={14} className="text-[var(--accent)]" />
                {email}
              </span>
              <span className="flex items-center gap-1.5">
                <Building2 size={14} className="text-[var(--accent)]" />
                {activeWorkspace?.name || 'Default Workspace'} ({activeWorkspace?.type || 'AGENCY'})
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar size={14} className="text-[var(--accent)]" />
                Member since {memberSince}
              </span>
            </div>

            {/* Quick Avatar Presets Carousel */}
            <div className="pt-3 border-t border-[var(--line)]">
              <span className="text-[11px] font-semibold text-[var(--muted)] uppercase tracking-wider block mb-2">
                Or choose from presets
              </span>
              <div className="flex items-center gap-2 justify-center md:justify-start flex-wrap">
                {PRESET_AVATARS.map((url, idx) => {
                  const isSelected = currentAvatar === url;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectPresetAvatar(url)}
                      className={cx(
                        'relative w-8 h-8 rounded-lg overflow-hidden border transition-all cursor-pointer',
                        isSelected
                          ? 'border-[var(--accent)] ring-2 ring-[var(--accent-soft)] scale-105'
                          : 'border-[var(--line)] opacity-70 hover:opacity-100 hover:border-[var(--line-strong)]'
                      )}
                      title={`Preset ${idx + 1}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt={`Preset ${idx + 1}`} className="w-full h-full object-cover" />
                      {isSelected && (
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                          <Check size={12} className="text-white drop-shadow" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </Panel>

      {/* 2-Column Grid: Personal Details & Password Security */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* PANEL 1: Personal Profile Details Form */}
        <Panel className="flex flex-col justify-between">
          <div>
            <PanelHeader
              title="Personal Information"
              subtitle="Update your public display identity and contact email."
            />

            {profileSuccessMsg && (
              <div className="mb-4 p-3 bg-[var(--pos-soft)] text-[var(--pos)] rounded-xl flex items-center gap-2 text-xs font-medium">
                <CheckCircle2 size={16} className="shrink-0" />
                <span>{profileSuccessMsg}</span>
              </div>
            )}

            {profileErrorMsg && (
              <div className="mb-4 p-3 bg-[var(--neg-soft)] text-[var(--neg)] rounded-xl flex items-center gap-2 text-xs font-medium">
                <AlertCircle size={16} className="shrink-0" />
                <span>{profileErrorMsg}</span>
              </div>
            )}

            <form id="profile-form" onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL}>First Name</label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="e.g. Blessing"
                    className={INPUT}
                  />
                </div>

                <div>
                  <label className={LABEL}>Last Name</label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="e.g. Osimi"
                    className={INPUT}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL}>Username</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. blessingosimi"
                  className={INPUT}
                />
              </div>

              <div>
                <label className={LABEL}>Account Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. blessingosimi@gmail.com"
                  className={INPUT}
                />
              </div>

              <div className="pt-1">
                <span className="text-[12px] text-[var(--muted)] leading-relaxed block">
                  Note: Email is used to log in. Updating your email will apply to all subsequent login sessions.
                </span>
              </div>
            </form>
          </div>

          <div className="pt-5 mt-6 border-t border-[var(--line)] flex justify-end">
            <button
              type="submit"
              form="profile-form"
              disabled={updateProfileMutation.isPending}
              className={buttonClass({ variant: 'primary', size: 'md' })}
            >
              <Save size={14} />
              {updateProfileMutation.isPending ? 'Saving Changes...' : 'Save Profile Changes'}
            </button>
          </div>
        </Panel>

        {/* PANEL 2: Password & Login Security Form */}
        <Panel className="flex flex-col justify-between">
          <div>
            <PanelHeader
              title="Password & Security"
              subtitle="Ensure your account is protected with a strong password."
            />

            {passwordSuccessMsg && (
              <div className="mb-4 p-3 bg-[var(--pos-soft)] text-[var(--pos)] rounded-xl flex items-center gap-2 text-xs font-medium">
                <CheckCircle2 size={16} className="shrink-0" />
                <span>{passwordSuccessMsg}</span>
              </div>
            )}

            {passwordErrorMsg && (
              <div className="mb-4 p-3 bg-[var(--neg-soft)] text-[var(--neg)] rounded-xl flex items-center gap-2 text-xs font-medium">
                <AlertCircle size={16} className="shrink-0" />
                <span>{passwordErrorMsg}</span>
              </div>
            )}

            <form id="password-form" onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className={LABEL}>Current Password</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className={INPUT}
                />
              </div>

              <div>
                <label className={LABEL}>New Password</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className={INPUT}
                />
              </div>

              <div>
                <label className={LABEL}>Confirm New Password</label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className={INPUT}
                />
              </div>

              <div className="p-3 bg-[var(--surface-hover)] rounded-xl flex items-start gap-2.5 text-[12px] text-[var(--muted)]">
                <Shield size={14} className="text-[var(--accent)] shrink-0 mt-0.5" />
                <span>
                  Passwords must be at least 6 characters. Use an alphanumeric mix with symbols to ensure maximum defense.
                </span>
              </div>
            </form>
          </div>

          <div className="pt-5 mt-6 border-t border-[var(--line)] flex justify-end">
            <button
              type="submit"
              form="password-form"
              disabled={changePasswordMutation.isPending}
              className={buttonClass({ variant: 'primary', size: 'md' })}
            >
              <KeyRound size={14} />
              {changePasswordMutation.isPending ? 'Updating Password...' : 'Change Password'}
            </button>
          </div>
        </Panel>
      </div>

      {/* PANEL 3: Workspace Affiliation & Permissions */}
      <Panel>
        <div className="flex items-center justify-between pb-4 border-b border-[var(--line)] mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] flex items-center justify-center text-[var(--accent-text)]">
              <Building2 size={16} />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--text)]">
                Workspace Affiliation & Permissions
              </h3>
              <p className="text-xs text-[var(--muted)]">
                Overview of current active organization and platform credentials.
              </p>
            </div>
          </div>
          <Link
            href="/settings"
            className="text-xs font-medium text-[var(--accent-text)] hover:underline transition-colors"
          >
            Workspace Settings →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
          <div className="bg-[var(--surface-hover)] rounded-xl p-3.5">
            <span className="text-[11px] font-medium text-[var(--muted)] uppercase tracking-wider block mb-1">
              Active Workspace
            </span>
            <span className="text-sm font-semibold text-[var(--text)] truncate block">
              {activeWorkspace?.name || 'OGG SOLUTIONS'}
            </span>
            <span className="text-xs text-[var(--accent-text)] font-medium mt-1 inline-block">
              {activeWorkspace?.type || 'AGENCY'}
            </span>
          </div>

          <div className="bg-[var(--surface-hover)] rounded-xl p-3.5">
            <span className="text-[11px] font-medium text-[var(--muted)] uppercase tracking-wider block mb-1">
              Platform Role
            </span>
            <span className="text-sm font-semibold text-[var(--text)] block">
              {user?.role || 'ADMIN'}
            </span>
            <span className="text-xs text-[var(--pos)] font-medium mt-1 inline-block">
              Full Administrative Rights
            </span>
          </div>

          <div className="bg-[var(--surface-hover)] rounded-xl p-3.5">
            <span className="text-[11px] font-medium text-[var(--muted)] uppercase tracking-wider block mb-1">
              Accessible Workspaces
            </span>
            <span className="text-sm font-semibold text-[var(--text)] block">
              {workspaces.length} Workspace{workspaces.length === 1 ? '' : 's'}
            </span>
            <span className="text-xs text-[var(--muted)] mt-1 inline-block">
              Available to switch
            </span>
          </div>

          <div className="bg-[var(--surface-hover)] rounded-xl p-3.5">
            <span className="text-[11px] font-medium text-[var(--muted)] uppercase tracking-wider block mb-1">
              API & JWT Session
            </span>
            <span className="text-sm font-semibold text-[var(--pos)] flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[var(--pos)] animate-pulse" />
              Active Secure
            </span>
            <span className="text-xs text-[var(--muted)] mt-1 inline-block">
              Encrypted Bearer Token
            </span>
          </div>
        </div>
      </Panel>
    </div>
  );
}
