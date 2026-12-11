import React, { useState, useEffect } from 'react';
import { 
  X, 
  UserPlus, 
  Check, 
  Sparkles, 
  Award, 
  Trophy, 
  Lock, 
  ShieldAlert, 
  Heart, 
  Calendar, 
  Compass, 
  Copy, 
  Settings, 
  User, 
  Upload, 
  Key, 
  Mail, 
  ShieldCheck, 
  Camera, 
  Globe,
  Flame,
  Swords,
  Layers,
  Coins,
  Shield,
  Zap,
  CheckCircle2,
  ExternalLink
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  getPlayerBadge, 
  getPlayerLevel, 
  addFriend, 
  getActivePlayerBadge, 
  updateUserSettings, 
  getUserProfile, 
  ALL_BADGES_LIST, 
  updateUserPassword,
  updateUsername,
  uploadAvatar,
  deleteAvatar
} from "../../../services/d1Client";
import { getLevelStyle, formatCoins } from "../../../utils/gameUtils";
import { playNotificationSound, playMenuClickSound } from "../../../services/audio";
import { COUNTRIES_LIST } from "../../../utils/countries";
import { BadgeSvg } from "../Core/BadgeSvg";
import { NjMoneyIcon } from "../Core/NjMoneyIcon";

interface ProfileModalProps {
  showProfileModal: boolean;
  setShowProfileModal: (val: boolean) => void;
  clickedProfile: any;
  userId?: string | null;
  currentUsername?: string;
  friends?: any[];
  onFriendAdded?: () => void;
  initialTab?: 'profile' | 'settings' | 'badges';
}

export function ProfileModal({
  showProfileModal,
  setShowProfileModal,
  clickedProfile,
  userId,
  currentUsername,
  friends = [],
  onFriendAdded,
  initialTab = 'profile',
}: ProfileModalProps) {
  const [activeTab, setActiveTab] = useState<'profile' | 'settings' | 'badges'>(
    initialTab === 'profile' || initialTab === 'settings' || initialTab === 'badges' ? initialTab : 'profile',
  );
  const [addState, setAddState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [loadedProfile, setLoadedProfile] = useState<any>(null);
  const [copiedUsername, setCopiedUsername] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  // Settings Editable State
  const [editUsername, setEditUsername] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState('');
  const [editBadgeKey, setEditBadgeKey] = useState('');
  const [editGender, setEditGender] = useState('');
  const [editCountryName, setEditCountryName] = useState('');
  const [editCountryFlag, setEditCountryFlag] = useState('');
  const [editBio, setEditBio] = useState('');
  
  // D1 v1: no email on accounts — the email-change flow was removed.

  // Password Change State (D1 v1: current password required, no email codes)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdSuccessMsg, setPwdSuccessMsg] = useState('');
  const [pwdErrorMsg, setPwdErrorMsg] = useState('');

  const [savingSettings, setSavingSettings] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [saveErrorMsg, setSaveErrorMsg] = useState('');

  useEffect(() => {
    // v1.2.8: a bad tab can never blank the modal again. The desktop header
    // once passed the click event as the tab (onClick={openEditProfile}),
    // so activeTab became the event object and no tab matched — the modal
    // opened with nothing selected. Clamp to a valid tab, and always open
    // Overview when the viewed profile is not yours (its Settings tab
    // doesn't exist).
    const valid = (t: string): t is 'profile' | 'settings' | 'badges' =>
      t === 'profile' || t === 'settings' || t === 'badges';
    const name = clickedProfile?.username || clickedProfile?.name || '';
    const meNow = !!currentUsername && name.toLowerCase() === currentUsername.toLowerCase();
    setActiveTab(valid(initialTab as string) && meNow ? (initialTab as 'profile' | 'settings' | 'badges') : 'profile');
  }, [initialTab, showProfileModal, clickedProfile, currentUsername]);

  useEffect(() => {
    if (clickedProfile) {
      setLoadedProfile(clickedProfile);
      setEditUsername(clickedProfile.username || clickedProfile.name || '');
      setEditAvatarUrl(clickedProfile.photoURL || '');
      setEditBadgeKey(clickedProfile.selectedBadgeKey || '');
      setEditGender(clickedProfile.gender || 'male');
      setEditCountryName(clickedProfile.countryName || '');
      setEditCountryFlag(clickedProfile.countryFlag || '');
      setEditBio(clickedProfile.bio || '');

      const targetUid = clickedProfile.uid || clickedProfile.id;
      if (targetUid && typeof targetUid === 'string' && !targetUid.startsWith('bot_') && targetUid.length > 5 && targetUid === userId) {
        getUserProfile(targetUid).then((full) => {
          if (full) {
            setLoadedProfile((prev: any) => ({
              ...prev,
              ...full,
              uid: targetUid,
              username: full.username || prev?.username || prev?.name || 'Player',
            }));
            setEditUsername(full.username || clickedProfile.username || '');
            setEditAvatarUrl(full.photoURL || clickedProfile.photoURL || '');
            setEditBadgeKey(full.selectedBadgeKey || '');
            setEditGender(full.gender || 'male');
            setEditCountryName(full.countryName || '');
            setEditCountryFlag(full.countryFlag || '');
            setEditBio(full.bio || '');
          }
        }).catch(err => console.warn("Could not fetch full profile:", err));
      }
    } else {
      setLoadedProfile(null);
    }
  }, [clickedProfile]);

  if (!showProfileModal || !clickedProfile) return null;

  const activeProfile = loadedProfile || clickedProfile;

  const gp = activeProfile.gamesPlayed || 0;
  const xp = activeProfile.exp || 0;
  const wins = activeProfile.wins || 0;
  const losses = activeProfile.losses || (gp > wins ? gp - wins : 0);
  const winRate = gp > 0 ? Math.round((wins / gp) * 100) : 0;
  const lvlInfo = getPlayerLevel(xp);
  const activeBadge = getActivePlayerBadge(gp, activeProfile.selectedBadgeKey || editBadgeKey);

  const profileUsername = activeProfile.username || activeProfile.name || 'Anonymous Player';
  const isMe = currentUsername && profileUsername.toLowerCase() === currentUsername.toLowerCase();
  const isAlreadyFriend = friends.some(
    (f) => f.username?.toLowerCase() === profileUsername.toLowerCase() || f.uid === activeProfile.uid
  );
  const isOffline = activeProfile.gender === 'couch';
  const isAdmin = false; // D1 v1: no admin-by-email; admin is server-side.

  const [avatarUploading, setAvatarUploading] = useState(false);

  // Cover-crop any image to a 256x256 WebP blob for the R2 avatar upload.
  const resizeImageToWebp = (file: File): Promise<Blob> => new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas is not supported in this browser.'));
        return;
      }
      const s = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Could not convert that image.'))),
        'image/webp',
        0.85,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read that image.'));
    };
    img.src = url;
  });

  const handleAvatarFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset so picking the same file twice still fires onChange.
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setSaveErrorMsg('Please choose an image file.');
      return;
    }
    setAvatarUploading(true);
    setSaveErrorMsg('');
    try {
      // v1.2.7: resize to a 256x256 WebP in the browser, then upload to R2.
      // The old code only stored a base64 data URL locally and the save
      // silently dropped it server-side — the avatar never persisted.
      const webp = await resizeImageToWebp(file);
      const url = await uploadAvatar(webp);
      setEditAvatarUrl(url);
      setLoadedProfile((prev: any) => ({ ...prev, photoURL: url }));
      window.dispatchEvent(new Event('nj-profile-updated'));
      playNotificationSound();
    } catch (err: any) {
      setSaveErrorMsg(err?.message || 'Failed to upload avatar.');
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarUploading(true);
    setSaveErrorMsg('');
    try {
      await deleteAvatar();
      setEditAvatarUrl('');
      setLoadedProfile((prev: any) => ({ ...prev, photoURL: '' }));
      window.dispatchEvent(new Event('nj-profile-updated'));
    } catch (err: any) {
      setSaveErrorMsg(err?.message || 'Failed to remove avatar.');
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleUpdatePasswordSubmit = async () => {
    // D1 v1: password change goes through POST /api/auth/password with the
    // current password — no email verification codes.
    if (!currentPassword) {
      setPwdErrorMsg("Please enter your current password.");
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      setPwdErrorMsg("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdErrorMsg("Passwords do not match.");
      return;
    }

    setSavingSettings(true);
    try {
      await updateUserPassword(currentPassword, newPassword);
      setPwdSuccessMsg("Password successfully updated!");
      setPwdErrorMsg('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPwdErrorMsg(err?.message || "Failed to update password.");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveGeneralSettings = async () => {
    const targetUid = userId || activeProfile.uid;
    if (!targetUid) return;

    setSavingSettings(true);
    setSaveSuccessMsg('');
    setSaveErrorMsg('');
    try {
      const newUsername = editUsername.trim();
      // v1.2.6: username is a real account rename now (PATCH
      // /api/users/me/username). Before this the field was silently
      // ignored server-side — the save "succeeded" but the name never
      // changed. Validate first so a taken/invalid name aborts the
      // whole save with a clear message instead of a half-applied one.
      if (newUsername && newUsername !== profileUsername) {
        if (!/^[a-z0-9_]{2,15}$/.test(newUsername)) {
          setSaveErrorMsg('Username must be 2-15 chars of lowercase letters, digits, or _.');
          return;
        }
        await updateUsername(targetUid, newUsername);
      }
      await updateUserSettings(targetUid, {
        selectedBadgeKey: editBadgeKey,
        gender: editGender,
        countryName: editCountryName,
        countryFlag: editCountryFlag,
        bio: editBio.trim()
      });

      setLoadedProfile((prev: any) => ({
        ...prev,
        username: newUsername || profileUsername,
        photoURL: editAvatarUrl,
        selectedBadgeKey: editBadgeKey,
        gender: editGender,
        countryName: editCountryName,
        countryFlag: editCountryFlag,
        bio: editBio.trim()
      }));

      playNotificationSound();
      setSaveSuccessMsg("Profile settings saved successfully!");
      window.dispatchEvent(new Event('nj-profile-updated'));
      if (onFriendAdded) onFriendAdded();
      setTimeout(() => setSaveSuccessMsg(''), 3000);
    } catch (err: any) {
      // Inline error instead of alert() — the old alert showed only a
      // bare status ("Request failed (501)") with no context.
      setSaveErrorMsg(err?.message || "Failed to save settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddFriendClick = async () => {
    if (!userId || !currentUsername) return;
    playMenuClickSound();
    setAddState('loading');
    try {
      const res = await addFriend(userId, currentUsername, profileUsername);
      if (res.success) {
        setAddState('success');
        playNotificationSound();
        if (onFriendAdded) onFriendAdded();
      } else {
        setAddState('error');
        setErrorMessage(res.error || 'Could not add friend');
      }
    } catch (err: any) {
      setAddState('error');
      setErrorMessage(err?.message || 'Error occurred');
    }
  };

  return (
    <div className="fixed inset-0 z-[50000] flex items-center justify-center p-2 sm:p-6 bg-slate-950/90 backdrop-blur-2xl overflow-y-auto">
      {/* Background click to dismiss */}
      <div 
        onClick={() => setShowProfileModal(false)}
        className="fixed inset-0 pointer-events-auto"
      />

      {/* FULL-PAGE IMMERSIVE PROFILE CARD */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 20 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="relative w-full max-w-5xl bg-slate-900/95 border border-indigo-500/30 rounded-[2.5rem] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)] overflow-hidden text-white font-sans z-10 max-h-[92vh] flex flex-col pointer-events-auto"
      >
        {/* TOP GLOW BANNER */}
        <div className="relative h-44 sm:h-52 bg-gradient-to-r from-indigo-900 via-purple-900 to-slate-950 p-6 flex items-start justify-between overflow-hidden shrink-0 border-b border-indigo-500/20">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.25),transparent_70%)] pointer-events-none" />
          <div className="absolute -bottom-10 right-10 text-9xl font-black text-white/5 select-none font-display uppercase tracking-widest pointer-events-none">
            {profileUsername}
          </div>

          {/* Close Button */}
          <button
            onClick={() => {
              playMenuClickSound();
              setShowProfileModal(false);
            }}
            className="p-2 rounded-2xl bg-slate-950/60 border border-slate-700/80 hover:border-slate-500 text-slate-300 hover:text-white transition-all cursor-pointer z-20 active:scale-90"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* HERO SECTION: AVATAR & QUICK STATS OVERLAY */}
        <div className="relative px-6 sm:px-10 -mt-16 sm:-mt-20 flex flex-col md:flex-row items-start md:items-end justify-between gap-4 shrink-0 pb-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-end gap-5">
            {/* AVATAR POD */}
            <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 p-1 shadow-2xl shadow-indigo-950/60 shrink-0">
              <div className="w-full h-full rounded-[22px] overflow-hidden bg-slate-950 flex items-center justify-center relative">
                {activeProfile.photoURL ? (
                  <img src={activeProfile.photoURL} alt={profileUsername} className="w-full h-full object-cover scale-[1.35]" referrerPolicy="no-referrer" />
                ) : (
                  <span className="text-4xl font-black text-white uppercase font-display">
                    {profileUsername.charAt(0)}
                  </span>
                )}
                {isMe && (
                  <label className="absolute inset-0 bg-black/40 hover:bg-black/60 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
                    <Camera className="w-6 h-6 text-white" />
                    <input type="file" accept="image/*" onChange={handleAvatarFileUpload} className="hidden" />
                  </label>
                )}
              </div>

              {/* LEVEL CREST BADGE */}
              <div 
                className="absolute -bottom-2 -right-2 min-w-[28px] h-7 px-2 bg-gradient-to-r from-amber-500 to-yellow-400 border-2 border-slate-950 rounded-full flex items-center justify-center text-xs font-black text-slate-950 shadow-lg font-mono z-10"
                title={`Level ${lvlInfo.level}`}
              >
                Lvl {lvlInfo.level}
              </div>
            </div>

            {/* PLAYER IDENTITY */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-wider font-display">
                  {profileUsername}
                </h2>
                {activeProfile.countryFlag && (
                  <span className="text-xl" title={activeProfile.countryName}>{activeProfile.countryFlag}</span>
                )}
                {isAdmin && (
                  <span className="bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <Shield className="w-3 h-3 text-rose-400" /> Admin
                  </span>
                )}
              </div>

              {/* Active Badge & Title */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-400">
                <span className="text-indigo-300 bg-indigo-950/60 border border-indigo-800 px-2.5 py-0.5 rounded-lg flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-amber-400" />
                  {activeBadge ? activeBadge.label : 'Arcade Champion'}
                </span>
                
                {activeProfile.uid && (
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(activeProfile.uid);
                      setCopiedUid(true);
                      setTimeout(() => setCopiedUid(false), 1500);
                    }}
                    className="hover:text-white transition flex items-center gap-1 font-mono text-[10px] bg-slate-950/80 px-2 py-0.5 rounded-lg border border-slate-850 cursor-pointer"
                    title="Copy UID"
                  >
                    <span>UID: {activeProfile.uid.slice(0, 10)}...</span>
                    {copiedUid ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT ACTION BUTTONS */}
          <div className="flex items-center gap-2">
            {!isMe && !isOffline && !isAlreadyFriend && userId && (
              <button
                onClick={handleAddFriendClick}
                disabled={addState === 'loading' || addState === 'success'}
                className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-110 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-lg transition active:scale-95 cursor-pointer flex items-center gap-2 disabled:opacity-50"
              >
                <UserPlus className="w-4 h-4" />
                {addState === 'loading' ? 'Sending...' : addState === 'success' ? 'Friend Added' : 'Add Friend'}
              </button>
            )}

            {isMe && (
              <div className="flex items-center gap-2 bg-slate-950 p-1 rounded-2xl border border-slate-800">
                <button
                  onClick={() => setActiveTab('profile')}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                    activeTab === 'profile' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Overview
                </button>
                <button
                  onClick={() => setActiveTab('badges')}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                    activeTab === 'badges' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Badges
                </button>
                <button
                  onClick={() => setActiveTab('settings')}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                    activeTab === 'settings' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Edit Profile
                </button>
              </div>
            )}
          </div>
        </div>

        {/* SCROLLABLE BODY CONTENT */}
        <div className="flex-1 overflow-y-auto px-6 sm:px-10 py-6 space-y-6 scrollbar-thin">
          
          {/* TAB 1: OVERVIEW & STATS */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              {/* BIO SNIPPET */}
              {activeProfile.bio && (
                <div className="bg-slate-950/60 border border-slate-800/80 p-4 rounded-2xl">
                  <p className="text-xs sm:text-sm text-slate-300 italic font-medium leading-relaxed">
                    "{activeProfile.bio}"
                  </p>
                </div>
              )}

              {/* STATS MATRIX */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                {/* Win Rate Radial Card */}
                <div className="bg-slate-950/70 border border-indigo-500/20 rounded-3xl p-5 flex flex-col items-center justify-center text-center shadow-inner">
                  <div className="text-3xl font-black text-indigo-400 font-mono tracking-tight">
                    {winRate}%
                  </div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mt-1">
                    Win Rate
                  </span>
                </div>

                {/* Total Battles */}
                <div className="bg-slate-950/70 border border-purple-500/20 rounded-3xl p-5 flex flex-col items-center justify-center text-center shadow-inner">
                  <div className="text-3xl font-black text-purple-300 font-mono tracking-tight">
                    {gp}
                  </div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mt-1">
                    Battles Played
                  </span>
                </div>

                {/* Victories */}
                <div className="bg-slate-950/70 border border-emerald-500/20 rounded-3xl p-5 flex flex-col items-center justify-center text-center shadow-inner">
                  <div className="text-3xl font-black text-emerald-400 font-mono tracking-tight">
                    {wins}
                  </div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mt-1">
                    Total Wins
                  </span>
                </div>

                {/* Defeats */}
                <div className="bg-slate-950/70 border border-rose-500/20 rounded-3xl p-5 flex flex-col items-center justify-center text-center shadow-inner">
                  <div className="text-3xl font-black text-rose-400 font-mono tracking-tight">
                    {losses}
                  </div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mt-1">
                    Total Losses
                  </span>
                </div>
              </div>

              {/* LEVEL PROGRESSION BAR */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-yellow-400" /> Level Progression
                  </span>
                  <span className="text-xs font-mono font-bold text-yellow-400">
                    {xp} / {lvlInfo.nextLevelExp || (lvlInfo.level * 1000)} EXP
                  </span>
                </div>

                <div className="w-full h-3 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                  <div 
                    className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-amber-400 rounded-full transition-all duration-1000"
                    style={{ width: `${Math.min(100, Math.max(5, (xp / (lvlInfo.nextLevelExp || (lvlInfo.level * 1000))) * 100))}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: BADGES & TROPHY HALL */}
          {activeTab === 'badges' && (() => {
            const unlockedBadges = ALL_BADGES_LIST.filter((b) => gp >= (b.gamesRequired || 0));
            return (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                    <Trophy className="w-4 h-4" /> Unlocked Badges ({unlockedBadges.length})
                  </h3>
                  <span className="text-[10px] font-mono text-slate-400">
                    {unlockedBadges.length} / {ALL_BADGES_LIST.length} Trophies Earned
                  </span>
                </div>

                {unlockedBadges.length === 0 ? (
                  <div className="p-8 bg-slate-950/60 border border-dashed border-slate-800 rounded-3xl text-center space-y-2">
                    <Trophy className="w-10 h-10 text-slate-600 mx-auto" />
                    <h4 className="text-sm font-black text-slate-400 uppercase">No Badges Unlocked Yet</h4>
                    <p className="text-xs text-slate-500">Play matches across NJ Play to earn and showcase exclusive profile badges!</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {unlockedBadges.map((badge) => {
                      const isEquipped = (activeProfile.selectedBadgeKey || editBadgeKey) === badge.key;
                      return (
                        <div 
                          key={badge.key}
                          onClick={() => {
                            if (isMe) {
                              setEditBadgeKey(badge.key);
                              handleSaveGeneralSettings();
                            }
                          }}
                          className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col items-center text-center gap-2 ${
                            isEquipped 
                              ? 'bg-amber-500/15 border-amber-400/60 shadow-[0_0_20px_rgba(245,158,11,0.2)]'
                              : 'bg-slate-950/60 border-slate-800 hover:border-amber-500/40'
                          }`}
                        >
                          <div className="w-12 h-12 flex items-center justify-center">
                            <BadgeSvg badgeKey={badge.key} className="w-10 h-10" />
                          </div>
                          <span className="text-xs font-black text-white">{badge.label}</span>
                          <span className="text-[10px] text-slate-400 font-medium">{badge.gamesRequired > 0 ? `${badge.gamesRequired} games to unlock` : 'Unlocked from the start'}</span>
                          {isEquipped && (
                            <span className="text-[9px] font-black uppercase text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded-full mt-1">
                              Equipped
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* TAB 3: EDIT SETTINGS (OWNER ONLY) */}
          {activeTab === 'settings' && isMe && (
            <div className="space-y-6 max-w-2xl">
              {saveSuccessMsg && (
                <div className="p-3 bg-emerald-950/60 border border-emerald-500/50 rounded-xl text-emerald-300 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>{saveSuccessMsg}</span>
                </div>
              )}
              {saveErrorMsg && (
                <div className="p-3 bg-rose-950/60 border border-rose-500/50 rounded-xl text-rose-300 text-xs font-bold flex items-center gap-2">
                  <span>{saveErrorMsg}</span>
                </div>
              )}

              {/* USERNAME & BIO */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-3xl p-6 space-y-4">
                <h4 className="text-xs font-black uppercase tracking-wider text-indigo-300">Identity Details</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Display Name</label>
                    <input 
                      type="text" 
                      value={editUsername} 
                      onChange={(e) => setEditUsername(e.target.value)} 
                      className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs font-bold text-white focus:outline-none focus:border-indigo-500" 
                    />
                    <p className="text-[10px] text-slate-500 mt-1">This is your account username — 2-15 chars, lowercase letters, digits or _.</p>
                  </div>

                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Country</label>
                    <select
                      value={editCountryName}
                      onChange={(e) => {
                        const found = COUNTRIES_LIST.find(c => c.name === e.target.value);
                        setEditCountryName(e.target.value);
                        if (found) setEditCountryFlag(found.flag);
                      }}
                      className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs font-bold text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="">Select Country</option>
                      {COUNTRIES_LIST.map((c) => (
                        <option key={c.name} value={c.name}>{c.flag} {c.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Bio / Status</label>
                  <textarea 
                    rows={2} 
                    value={editBio} 
                    onChange={(e) => setEditBio(e.target.value)} 
                    placeholder="Tell other players about your gaming style..."
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs font-medium text-white focus:outline-none focus:border-indigo-500" 
                  />
                </div>

                {/* Avatar (v1.2.7, R2): picking a file uploads immediately —
                    no Save press needed. Removing deletes it from R2. */}
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Avatar</label>
                  <div className="flex items-center gap-3">
                    {activeProfile.photoURL ? (
                      <img src={activeProfile.photoURL} alt="Avatar" className="w-12 h-12 rounded-xl object-cover border border-slate-700" />
                    ) : (
                      <span className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-lg font-black text-white uppercase">
                        {profileUsername.charAt(0)}
                      </span>
                    )}
                    <label className="px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-xs font-bold text-white cursor-pointer transition">
                      {avatarUploading ? 'Uploading...' : 'Change Avatar'}
                      <input type="file" accept="image/*" onChange={handleAvatarFileUpload} className="hidden" disabled={avatarUploading} />
                    </label>
                    {activeProfile.photoURL && (
                      <button
                        onClick={handleRemoveAvatar}
                        disabled={avatarUploading}
                        className="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 rounded-xl text-xs font-bold text-rose-300 cursor-pointer transition disabled:opacity-50"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">Any image works — it is resized to a square WebP before upload.</p>
                </div>

                <button
                  onClick={handleSaveGeneralSettings}
                  disabled={savingSettings}
                  className="px-6 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {savingSettings ? 'Saving...' : 'Save Profile Changes'}
                </button>
              </div>

              {/* SECURITY & PASSWORD */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-3xl p-6 space-y-4">
                <h4 className="text-xs font-black uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                  <Key className="w-4 h-4" /> Change Password
                </h4>
                {pwdSuccessMsg && <p className="text-xs text-emerald-400 font-bold">{pwdSuccessMsg}</p>}
                {pwdErrorMsg && <p className="text-xs text-rose-400 font-bold">{pwdErrorMsg}</p>}

                <div className="space-y-3">
                  <input
                    type="password"
                    placeholder="Current password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white"
                  />
                  <input
                    type="password"
                    placeholder="New password (min 8 characters)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white"
                  />
                  <input
                    type="password"
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white"
                  />
                  <button
                    onClick={handleUpdatePasswordSubmit}
                    disabled={savingSettings}
                    className="px-5 py-2.5 bg-emerald-600 text-white font-black text-xs uppercase rounded-xl shadow-lg cursor-pointer"
                  >
                    {savingSettings ? 'Updating...' : 'Set New Password'}
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </motion.div>
    </div>
  );
}

export default ProfileModal;
