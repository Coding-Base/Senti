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
  Sparkles,
  ArrowLeft,
  Check
} from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import { api } from '@/lib/api';

const PRESET_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=240&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=240&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=240&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=240&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=240&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=240&auto=format&fit=crop&q=80'
];

export default function UserProfilePage() {
  const { user, activeWorkspace, workspaces, updateUserProfile, setUserAvatar } = useAuthStore();
  const { addToast } = useToastStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Profile Form State
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState('');
  const [profileErrorMsg, setProfileErrorMsg] = useState('');

  // Password Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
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
      setIsUpdatingProfile(true);
      await updateUserProfile({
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
    } finally {
      setIsUpdatingProfile(false);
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
      setIsChangingPassword(true);
      await api.post('/auth/change-password/', {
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
    } finally {
      setIsChangingPassword(false);
    }
  };

  const displayName = [firstName, lastName].filter(Boolean).join(' ') || username || 'Blessing Osimi';
  const memberSince = user?.created_at 
    ? new Date(user.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : 'July 2026';

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-6xl mx-auto transition-colors">
      
      {/* Top Header & Breadcrumbs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--muted)] mb-1.5">
            <Link href="/dashboard" className="hover:text-[var(--text)] transition-colors flex items-center gap-1">
              <ArrowLeft size={13} />
              Dashboard
            </Link>
            <span>/</span>
            <span className="text-[var(--text)]">User Profile</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text)] font-heading tracking-tight">
            Account & Profile Settings
          </h1>
          <p className="text-xs sm:text-sm text-[var(--muted)] mt-1">
            Manage your personal identity, login security, and workspace preferences.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/25 text-xs font-extrabold tracking-wide uppercase">
            <Shield size={12} />
            {user?.role || 'Admin'} Account
          </span>
        </div>
      </div>

      {/* Main Profile Overview Hero Card */}
      <div className="bg-[var(--surface)] border border-[var(--line)] rounded-3xl p-6 sm:p-8 relative overflow-hidden shadow-sm">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />
        
        <div className="flex flex-col md:flex-row items-center md:items-start gap-6 sm:gap-8 relative z-10">
          
          {/* Avatar with Camera Overlay */}
          <div className="relative group shrink-0">
            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl overflow-hidden ring-4 ring-[var(--line)] bg-slate-900 shadow-xl flex items-center justify-center">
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
              className="absolute -bottom-2 -right-2 p-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-[#070B12] shadow-lg border-2 border-[var(--surface)] transition-transform group-hover:scale-110 cursor-pointer flex items-center justify-center"
              title="Upload new picture"
            >
              <Camera size={16} />
            </button>
          </div>

          {/* User Bio / Header Details */}
          <div className="flex-1 text-center md:text-left space-y-3">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
              <h2 className="text-xl sm:text-2xl font-black text-[var(--text)] font-heading">
                {displayName}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30 text-[11px] font-mono font-bold">
                @{username || 'user'}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-xs text-[var(--muted)] font-medium">
              <span className="flex items-center gap-1.5">
                <Mail size={14} className="text-amber-500" />
                {email}
              </span>
              <span className="flex items-center gap-1.5">
                <Building2 size={14} className="text-amber-500" />
                {activeWorkspace?.name || 'Default Workspace'} ({activeWorkspace?.type || 'AGENCY'})
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar size={14} className="text-amber-500" />
                Member since {memberSince}
              </span>
            </div>

            {/* Quick Avatar Presets Carousel */}
            <div className="pt-3 border-t border-[var(--line)]">
              <span className="text-[11px] font-bold text-[var(--muted)] uppercase tracking-wider block mb-2">
                Or Choose from Executive Presets
              </span>
              <div className="flex items-center gap-2.5 justify-center md:justify-start flex-wrap">
                {PRESET_AVATARS.map((url, idx) => {
                  const isSelected = currentAvatar === url;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectPresetAvatar(url)}
                      className={`relative w-9 h-9 rounded-xl overflow-hidden ring-2 transition-all cursor-pointer ${
                        isSelected 
                          ? 'ring-amber-500 scale-105 shadow-md shadow-amber-500/20' 
                          : 'ring-transparent hover:ring-[var(--line)] opacity-70 hover:opacity-100'
                      }`}
                      title={`Preset ${idx + 1}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt={`Preset ${idx + 1}`} className="w-full h-full object-cover" />
                      {isSelected && (
                        <div className="absolute inset-0 bg-amber-500/30 flex items-center justify-center">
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
      </div>

      {/* 2-Column Grid: Personal Details & Password Security */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* PANEL 1: Personal Profile Details Form */}
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-3xl p-6 sm:p-7 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-5 pb-4 border-b border-[var(--line)]">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-500">
                <UserIcon size={16} />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[var(--text)] font-heading">
                  Personal Information
                </h3>
                <p className="text-xs text-[var(--muted)]">
                  Update your public display identity and contact email.
                </p>
              </div>
            </div>

            {profileSuccessMsg && (
              <div className="mb-5 p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center gap-2.5 text-xs text-emerald-500 font-semibold">
                <CheckCircle2 size={16} className="shrink-0" />
                <span>{profileSuccessMsg}</span>
              </div>
            )}

            {profileErrorMsg && (
              <div className="mb-5 p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center gap-2.5 text-xs text-rose-500 font-semibold">
                <AlertCircle size={16} className="shrink-0" />
                <span>{profileErrorMsg}</span>
              </div>
            )}

            <form id="profile-form" onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[var(--muted)] uppercase tracking-wider mb-1.5">
                    First Name
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="e.g. Blessing"
                    className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-xl px-4 py-2.5 text-xs font-semibold text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:border-amber-500 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--muted)] uppercase tracking-wider mb-1.5">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="e.g. Osimi"
                    className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-xl px-4 py-2.5 text-xs font-semibold text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:border-amber-500 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--muted)] uppercase tracking-wider mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. blessingosimi"
                  className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-xl px-4 py-2.5 text-xs font-semibold text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--muted)] uppercase tracking-wider mb-1.5">
                  Account Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. blessingosimi@gmail.com"
                  className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-xl px-4 py-2.5 text-xs font-semibold text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>

              <div className="pt-2">
                <span className="text-[11px] text-[var(--muted)] leading-relaxed block">
                  Note: Email is used to log in to your account. Updating your email will apply to all subsequent login sessions.
                </span>
              </div>
            </form>
          </div>

          <div className="pt-6 mt-6 border-t border-[var(--line)] flex justify-end">
            <button
              type="submit"
              form="profile-form"
              disabled={isUpdatingProfile}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#070B12] text-xs font-extrabold transition-all shadow-md shadow-amber-500/20 disabled:opacity-50 cursor-pointer"
            >
              <Save size={14} />
              {isUpdatingProfile ? 'Saving Changes...' : 'Save Profile Changes'}
            </button>
          </div>
        </div>

        {/* PANEL 2: Password & Login Security Form */}
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-3xl p-6 sm:p-7 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-5 pb-4 border-b border-[var(--line)]">
              <div className="w-8 h-8 rounded-lg bg-orange-500/10 border border-orange-500/25 flex items-center justify-center text-orange-500">
                <KeyRound size={16} />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[var(--text)] font-heading">
                  Password & Security
                </h3>
                <p className="text-xs text-[var(--muted)]">
                  Ensure your account is protected with a high-entropy password.
                </p>
              </div>
            </div>

            {passwordSuccessMsg && (
              <div className="mb-5 p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center gap-2.5 text-xs text-emerald-500 font-semibold">
                <CheckCircle2 size={16} className="shrink-0" />
                <span>{passwordSuccessMsg}</span>
              </div>
            )}

            {passwordErrorMsg && (
              <div className="mb-5 p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center gap-2.5 text-xs text-rose-500 font-semibold">
                <AlertCircle size={16} className="shrink-0" />
                <span>{passwordErrorMsg}</span>
              </div>
            )}

            <form id="password-form" onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[var(--muted)] uppercase tracking-wider mb-1.5">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-xl px-4 py-2.5 text-xs font-semibold text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--muted)] uppercase tracking-wider mb-1.5">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-xl px-4 py-2.5 text-xs font-semibold text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--muted)] uppercase tracking-wider mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-xl px-4 py-2.5 text-xs font-semibold text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>

              <div className="p-3 bg-[var(--bg)] border border-[var(--line)] rounded-xl flex items-start gap-2.5 text-[11px] text-[var(--muted)]">
                <Shield size={14} className="text-amber-500 shrink-0 mt-0.5" />
                <span>
                  Passwords must be at least 6 characters. Use an alphanumeric mix with symbols to ensure maximum defense against brute-force attacks.
                </span>
              </div>
            </form>
          </div>

          <div className="pt-6 mt-6 border-t border-[var(--line)] flex justify-end">
            <button
              type="submit"
              form="password-form"
              disabled={isChangingPassword}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-extrabold transition-all shadow-md shadow-orange-600/20 disabled:opacity-50 cursor-pointer"
            >
              <KeyRound size={14} />
              {isChangingPassword ? 'Updating Password...' : 'Change Password'}
            </button>
          </div>
        </div>

      </div>

      {/* PANEL 3: Workspace Affiliation & Connected Sessions */}
      <div className="bg-[var(--surface)] border border-[var(--line)] rounded-3xl p-6 sm:p-7 shadow-sm">
        <div className="flex items-center justify-between pb-4 border-b border-[var(--line)] mb-6">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-500">
              <Building2 size={16} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[var(--text)] font-heading">
                Workspace Affiliation & Permissions
              </h3>
              <p className="text-xs text-[var(--muted)]">
                Overview of current active organization and platform credentials.
              </p>
            </div>
          </div>
          <Link
            href="/settings"
            className="text-xs font-bold text-amber-500 hover:text-amber-400 transition-colors"
          >
            Workspace Settings →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-[var(--bg)] border border-[var(--line)] rounded-2xl p-4">
            <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider block mb-1">
              Active Workspace
            </span>
            <span className="text-sm font-extrabold text-[var(--text)] font-heading truncate block">
              {activeWorkspace?.name || 'OGG SOLUTIONS'}
            </span>
            <span className="text-[11px] text-amber-500 font-semibold mt-1 inline-block">
              {activeWorkspace?.type || 'AGENCY'}
            </span>
          </div>

          <div className="bg-[var(--bg)] border border-[var(--line)] rounded-2xl p-4">
            <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider block mb-1">
              Platform Role
            </span>
            <span className="text-sm font-extrabold text-[var(--text)] font-heading block">
              {user?.role || 'ADMIN'}
            </span>
            <span className="text-[11px] text-emerald-500 font-semibold mt-1 inline-block">
              Full Administrative Rights
            </span>
          </div>

          <div className="bg-[var(--bg)] border border-[var(--line)] rounded-2xl p-4">
            <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider block mb-1">
              Accessible Workspaces
            </span>
            <span className="text-sm font-extrabold text-[var(--text)] font-heading block">
              {workspaces.length} Workspace{workspaces.length === 1 ? '' : 's'}
            </span>
            <span className="text-[11px] text-[var(--muted)] font-medium mt-1 inline-block">
              Available to switch
            </span>
          </div>

          <div className="bg-[var(--bg)] border border-[var(--line)] rounded-2xl p-4">
            <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider block mb-1">
              API & JWT Session
            </span>
            <span className="text-sm font-extrabold text-emerald-500 font-mono flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Active Secure
            </span>
            <span className="text-[11px] text-[var(--muted)] font-medium mt-1 inline-block">
              Encrypted Bearer Token
            </span>
          </div>
        </div>
      </div>

    </div>
  );
}
