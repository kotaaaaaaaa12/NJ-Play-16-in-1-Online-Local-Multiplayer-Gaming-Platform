import React, { useState, useEffect, useRef } from 'react';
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
import { FlagIcon } from '../FlagIcon';
import { 
  getPlayerBadge, 
  getPlayerLevel, 
  addFriend, 
  getActivePlayerBadge, 
  badgeDisplayLabel,
  getRatingTier,
  ratingTierLabel,
  getSeasonInfo,
  SeasonInfo,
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
import { useLanguage, formatStr, gameName } from '../../../lib/i18n';
import { formatLastSeen } from '../../../lib/lastSeen';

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

// Pure crop math for the avatar editor (v1.2.9) — kept outside the
// component so the numbers can be checked without a browser. The preview
// box is a CROP_BOX square; the image is drawn cover-fit (base scale)
// times the zoom, centered, then shifted by the drag offset. The clamp
// guarantees the box always stays fully covered, which in turn guarantees
// the crop rect mapped back into natural pixels stays inside the image.
export const CROP_BOX = 280;
function coverScale(box: number, w: number, h: number): number {
  return Math.max(box / w, box / h);
}
function clampCropOffset(x: number, y: number, dispW: number, dispH: number, box: number) {
  const mx = Math.max(0, (dispW - box) / 2);
  const my = Math.max(0, (dispH - box) / 2);
  return { x: Math.min(mx, Math.max(-mx, x)), y: Math.min(my, Math.max(-my, y)) };
}
function cropRectNatural(imgW: number, imgH: number, dispW: number, dispH: number, ox: number, oy: number, box: number) {
  const scale = imgW / dispW; // == imgH / dispH
  const imgLeft = (box - dispW) / 2 + ox;
  const imgTop = (box - dispH) / 2 + oy;
  return { sx: (0 - imgLeft) * scale, sy: (0 - imgTop) * scale, s: box * scale };
}

// Safari can decode WebP but cannot encode it from a canvas —
// canvas.toBlob('image/webp') silently produces PNG bytes there, which the
// server used to reject ("avatar must be a WebP image"). Detect it once
// and fall back to JPEG encoding, which every browser supports.
let webpEncodeSupported: boolean | null = null;
function supportsWebpEncode(): boolean {
  if (webpEncodeSupported !== null) return webpEncodeSupported;
  try {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    webpEncodeSupported = c.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    webpEncodeSupported = false;
  }
  return webpEncodeSupported;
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
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'profile' | 'settings' | 'badges'>(
    initialTab === 'profile' || initialTab === 'settings' || initialTab === 'badges' ? initialTab : 'profile',
  );
  const [addState, setAddState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [loadedProfile, setLoadedProfile] = useState<any>(null);
  const [copiedUsername, setCopiedUsername] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  // Rating season: my last-season results (own profile only).
  const [seasonInfo, setSeasonInfo] = useState<SeasonInfo | null>(null);
  useEffect(() => {
    if (!showProfileModal) return;
    const name = clickedProfile?.username || clickedProfile?.name || '';
    if (!currentUsername || name.toLowerCase() !== currentUsername.toLowerCase()) return;
    let cancelled = false;
    getSeasonInfo()
      .then((info) => {
        if (!cancelled) setSeasonInfo(info);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [showProfileModal, clickedProfile, currentUsername]);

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

  // v1.2.9: only (re)pick the tab when the modal opens or a different
  // profile is shown. Saving the profile refreshes the profile object,
  // which used to re-run this effect and yank the user back to Overview
  // after every save. (v1.2.8: a bad tab can never blank the modal again —
  // the desktop header once passed the click event as the tab, so no tab
  // matched and the modal opened with nothing selected. Clamp to a valid
  // tab, and always open Overview when the viewed profile is not yours,
  // whose Settings tab doesn't exist.)
  const lastProfileUidRef = useRef<string | null>(null);
  useEffect(() => {
    if (!showProfileModal) {
      lastProfileUidRef.current = null;
      return;
    }
    const uid = clickedProfile?.uid || clickedProfile?.id || '';
    if (uid === lastProfileUidRef.current) return;
    lastProfileUidRef.current = uid;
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
      // Fetch the full public profile for any real account (not just
      // self) so fields the caller may not carry — last online,
      // country, bio — are accurate. Edit-form state is only seeded
      // for your own profile.
      if (targetUid && typeof targetUid === 'string' && !targetUid.startsWith('bot_') && targetUid.length > 5) {
        getUserProfile(targetUid).then((full) => {
          if (full) {
            setLoadedProfile((prev: any) => ({
              ...prev,
              ...full,
              uid: targetUid,
              username: full.username || prev?.username || prev?.name || t.profile_playerName,
            }));
            if (targetUid === userId) {
              setEditUsername(full.username || clickedProfile.username || '');
              setEditAvatarUrl(full.photoURL || clickedProfile.photoURL || '');
              setEditBadgeKey(full.selectedBadgeKey || '');
              setEditGender(full.gender || 'male');
              setEditCountryName(full.countryName || '');
              setEditCountryFlag(full.countryFlag || '');
              setEditBio(full.bio || '');
            }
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
  // Per-game Elo ratings (ranked only, each game starts at 0pt).
  // The representative number is the total summed across all games
  // (no tier on the total — tiers are per game); bots / couch
  // players have no rating.
  const ratings: Record<string, number> =
    (activeProfile.ratings && typeof activeProfile.ratings === 'object')
      ? activeProfile.ratings : {};
  const ratingEntries = Object.entries(ratings)
    .filter(([, v]) => typeof v === 'number')
    .sort((a, b) => b[1] - a[1]);
  const rating = ratingEntries.length > 0
    ? ratingEntries.reduce((sum, [, v]) => sum + v, 0)
    : (typeof activeProfile.rating === 'number' ? activeProfile.rating : 0);
  const showRating = activeProfile.gender !== 'couch'
    && !(typeof activeProfile.uid === 'string' && activeProfile.uid.startsWith('bot_'));

  const profileUsername = activeProfile.username || activeProfile.name || t.profile_anonymous;
  const isMe = currentUsername && profileUsername.toLowerCase() === currentUsername.toLowerCase();
  const isAlreadyFriend = friends.some(
    (f) => f.username?.toLowerCase() === profileUsername.toLowerCase() || f.uid === activeProfile.uid
  );
  const isOffline = activeProfile.gender === 'couch';
  const isAdmin = false; // D1 v1: no admin-by-email; admin is server-side.

  const [avatarUploading, setAvatarUploading] = useState(false);

  // --- Avatar crop editor (v1.2.9) ---
  // Pick any image (JPG/PNG/HEIC/...) → drag + zoom to choose which part
  // becomes the square icon → converted to a 256x256 WebP in the browser
  // and uploaded to R2. The server only ever receives WebP.
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [cropImgSize, setCropImgSize] = useState({ w: 0, h: 0 });
  const [cropZoom, setCropZoom] = useState(1);
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const [cropApplying, setCropApplying] = useState(false);
  const [cropError, setCropError] = useState('');
  const cropImgRef = useRef<HTMLImageElement | null>(null);
  const cropSrcRef = useRef<string | null>(null);
  const cropDragRef = useRef<{ px: number; py: number; ox: number; oy: number; dw: number; dh: number } | null>(null);
  const cropPreviewImgRef = useRef<HTMLImageElement | null>(null);
  // v1.2.11: the drag offset lives in a ref during a drag. Writing it
  // straight to the DOM (no setState per pointermove) is what makes the
  // drag smooth — re-rendering the whole modal on every move is what made
  // it stutter. The React state is only committed once, when the drag ends
  // (or the zoom changes), so the confirm math always reads the ref.
  const cropOffsetRef = useRef({ x: 0, y: 0 });

  const applyCropTransform = (offset: { x: number; y: number }) => {
    const main = cropImgRef.current;
    if (main) main.style.transform = `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`;
    const prev = cropPreviewImgRef.current;
    if (prev) {
      const k = 64 / CROP_BOX;
      prev.style.transform = `translate(calc(-50% + ${offset.x * k}px), calc(-50% + ${offset.y * k}px))`;
    }
  };

  // Displayed image size in the CROP_BOX square at the given zoom.
  const cropDisplaySize = (zoom: number = cropZoom) => {
    if (!cropImgSize.w || !cropImgSize.h) return { w: CROP_BOX, h: CROP_BOX };
    const base = coverScale(CROP_BOX, cropImgSize.w, cropImgSize.h);
    return { w: cropImgSize.w * base * zoom, h: cropImgSize.h * base * zoom };
  };

  const setCropZoomClamped = (z: number) => {
    const next = Math.min(3, Math.max(1, z));
    setCropZoom(next);
    const disp = cropDisplaySize(next);
    const clamped = clampCropOffset(cropOffsetRef.current.x, cropOffsetRef.current.y, disp.w, disp.h, CROP_BOX);
    cropOffsetRef.current = clamped;
    setCropOffset(clamped);
    applyCropTransform(clamped);
  };

  const closeCropEditor = () => {
    if (cropSrcRef.current) URL.revokeObjectURL(cropSrcRef.current);
    cropSrcRef.current = null;
    setCropSrc(null);
    setCropImgSize({ w: 0, h: 0 });
    cropOffsetRef.current = { x: 0, y: 0 };
    setCropOffset({ x: 0, y: 0 });
    setCropZoom(1);
    setCropError('');
  };

  const openCropEditor = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setSaveErrorMsg(t.profile_chooseImage);
      return;
    }
    closeCropEditor();
    setCropError('');
    setCropZoom(1);
    cropOffsetRef.current = { x: 0, y: 0 };
    setCropOffset({ x: 0, y: 0 });
    setCropImgSize({ w: 0, h: 0 });
    const url = URL.createObjectURL(file);
    cropSrcRef.current = url;
    setCropSrc(url);
  };

  // v1.2.12: window-level drag listeners. The old version used the box's
  // own onPointerMove/onPointerLeave, which iOS Safari can cut off
  // mid-gesture (pointerleave firing spuriously ends the drag, so the
  // image stops following the finger and jumps — the "カクカク" feel).
  // Moves now write straight to the DOM (no setState per move); the React
  // state is committed once, when the drag ends.
  const onCropPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cropSrc) return;
    const disp = cropDisplaySize();
    cropDragRef.current = {
      px: e.clientX, py: e.clientY,
      ox: cropOffsetRef.current.x, oy: cropOffsetRef.current.y,
      dw: disp.w, dh: disp.h,
    };
    const onMove = (ev: PointerEvent) => {
      const d = cropDragRef.current;
      if (!d) return;
      const next = clampCropOffset(d.ox + (ev.clientX - d.px), d.oy + (ev.clientY - d.py), d.dw, d.dh, CROP_BOX);
      cropOffsetRef.current = next;
      applyCropTransform(next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (cropDragRef.current) setCropOffset(cropOffsetRef.current);
      cropDragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleCropConfirm = async () => {
    const img = cropImgRef.current;
    if (!img || !cropImgSize.w || !cropImgSize.h) return;
    setCropApplying(true);
    setCropError('');
    try {
      const disp = cropDisplaySize();
      const rect = cropRectNatural(cropImgSize.w, cropImgSize.h, disp.w, disp.h, cropOffsetRef.current.x, cropOffsetRef.current.y, CROP_BOX);
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error(t.profile_canvasUnsupported);
      ctx.drawImage(img, rect.sx, rect.sy, rect.s, rect.s, 0, 0, 256, 256);
      // WebP where the browser can encode it, JPEG otherwise (Safari
      // cannot encode WebP — toBlob('image/webp') silently gives PNG).
      const mime = supportsWebpEncode() ? 'image/webp' : 'image/jpeg';
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(t.profile_convertFail))),
          mime,
          0.85,
        );
      });
      const url = await uploadAvatar(blob);
      setEditAvatarUrl(url);
      setLoadedProfile((prev: any) => ({ ...prev, photoURL: url }));
      window.dispatchEvent(new CustomEvent('nj-profile-updated', { detail: { photoURL: url } }));
      playNotificationSound();
      closeCropEditor();
    } catch (err: any) {
      setCropError(err?.message || t.profile_uploadFail);
    } finally {
      setCropApplying(false);
    }
  };

  const handleAvatarFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset so picking the same file twice still fires onChange.
    e.target.value = '';
    if (!file) return;
    setSaveErrorMsg('');
    openCropEditor(file);
  };

  const handleRemoveAvatar = async () => {
    setAvatarUploading(true);
    setSaveErrorMsg('');
    try {
      await deleteAvatar();
      setEditAvatarUrl('');
      setLoadedProfile((prev: any) => ({ ...prev, photoURL: '' }));
      window.dispatchEvent(new CustomEvent('nj-profile-updated', { detail: { photoURL: '' } }));
    } catch (err: any) {
      setSaveErrorMsg(err?.message || t.profile_removeFail);
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleUpdatePasswordSubmit = async () => {
    // D1 v1: password change goes through POST /api/auth/password with the
    // current password — no email verification codes.
    if (!currentPassword) {
      setPwdErrorMsg(t.profile_pwdEnterCurrent);
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      setPwdErrorMsg(t.profile_pwdMinLength);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdErrorMsg(t.profile_pwdMismatch);
      return;
    }

    setSavingSettings(true);
    try {
      await updateUserPassword(currentPassword, newPassword);
      setPwdSuccessMsg(t.profile_pwdSuccess);
      setPwdErrorMsg('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPwdErrorMsg(err?.message || t.profile_pwdFail);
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
          setSaveErrorMsg(t.profile_usernameInvalid);
          return;
        }
        await updateUsername(targetUid, newUsername);
      }
      const updated = await updateUserSettings(targetUid, {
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
      setSaveSuccessMsg(t.profile_saveSuccess);
      // v1.2.10: send the fresh profile with the event so the lobby header
      // updates without another /me round trip (a save is one request now,
      // not three). The friends list doesn't change on a profile edit, so
      // it is not reloaded here anymore.
      const detail: Record<string, unknown> = {
        username: newUsername || profileUsername,
        photoURL: editAvatarUrl,
        countryName: editCountryName,
        countryFlag: editCountryFlag,
        bio: editBio.trim(),
      };
      if (updated) {
        if (typeof updated.coins === 'number') detail.coins = updated.coins;
        if (typeof updated.exp === 'number') detail.exp = updated.exp;
        if (typeof updated.level === 'number') detail.level = updated.level;
      }
      window.dispatchEvent(new CustomEvent('nj-profile-updated', { detail }));
      setTimeout(() => setSaveSuccessMsg(''), 3000);
    } catch (err: any) {
      // Inline error instead of alert() — the old alert showed only a
      // bare status ("Request failed (501)") with no context.
      setSaveErrorMsg(err?.message || t.profile_saveFail);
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
        setErrorMessage(res.error || t.profile_addFriendFail);
      }
    } catch (err: any) {
      setAddState('error');
      setErrorMessage(err?.message || t.profile_errorOccurred);
    }
  };

  // v1.4.13: lobby-scope on the root div — same reason as Settings:
  // this modal is also opened from the game screen, whose root has no
  // lobby-scope, so it rendered dark slate there while frosted in the
  // lobby.
  return (
    <div className="lobby-scope fixed inset-0 z-[50000] flex items-center justify-center p-2 sm:p-6 bg-slate-950/90 backdrop-blur-2xl overflow-y-auto">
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
            title={t.common_close}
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
                className="absolute -bottom-2 -right-2 min-w-[28px] h-7 px-2 bg-gradient-to-r from-amber-500 to-yellow-400 border-2 border-slate-950 rounded-full flex items-center justify-center text-xs font-black text-black shadow-lg font-mono z-10"
                title={formatStr(t.levelup_level, { n: lvlInfo.level })}
              >
                {formatStr(t.profile_lvl, { n: lvlInfo.level })}
              </div>
            </div>

            {/* PLAYER IDENTITY */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-wider font-display">
                  {profileUsername}
                </h2>
                {activeProfile.countryFlag && (
                  <FlagIcon code={activeProfile.countryFlag} alt={activeProfile.countryName} className="w-6 h-5 object-cover rounded-[2px] inline-block" />
                )}
                {isAdmin && (
                  <span className="bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <Shield className="w-3 h-3 text-rose-400" /> {t.admin}
                  </span>
                )}
              </div>

              {/* Active Badge & Title */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-400">
                <span className="text-indigo-300 bg-indigo-950/60 border border-indigo-800 px-2.5 py-0.5 rounded-lg flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-amber-400" />
                  {activeBadge ? badgeDisplayLabel(activeBadge.label, t) : t.profile_defaultBadge}
                </span>
                {showRating && (
                  <span
                    className="border px-2.5 py-0.5 rounded-lg flex items-center gap-1.5 font-black text-amber-300 bg-amber-500/10 border-amber-500/40"
                    title={t.rating_total}
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>{t.rating_total}</span>
                    <span className="font-mono">{rating}</span>
                  </span>
                )}
                
                {activeProfile.uid && (
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(activeProfile.uid);
                      setCopiedUid(true);
                      setTimeout(() => setCopiedUid(false), 1500);
                    }}
                    className="hover:text-white transition flex items-center gap-1 font-mono text-[10px] bg-slate-950/80 px-2 py-0.5 rounded-lg border border-slate-850 cursor-pointer"
                    title={t.common_copyUid}
                  >
                    <span>UID: {activeProfile.uid.slice(0, 10)}...</span>
                    {copiedUid ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  </button>
                )}
              </div>

              {/* Last online (hidden for bots / couch players / unknown) */}
              {!isOffline && !(typeof activeProfile.uid === 'string' && activeProfile.uid.startsWith('bot_')) && (() => {
                const when = formatLastSeen(t, activeProfile.lastSeenAt ?? activeProfile.lastActive);
                if (!when) return null;
                const online = when === t.friend_online;
                return (
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                    <span className={`w-1.5 h-1.5 rounded-full ${online ? 'bg-emerald-500 animate-pulse' : 'bg-slate-500'}`} />
                    <span>{formatStr(t.profile_lastOnline, { when })}</span>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* RIGHT ACTION BUTTONS */}
          <div className="flex items-center gap-2">
            {!isMe && !isOffline && !isAlreadyFriend && userId && (
              <button
                onClick={handleAddFriendClick}
                disabled={addState === 'loading' || addState === 'success'}
                className="px-5 py-2.5 btn-accent font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-lg transition active:scale-95 cursor-pointer flex items-center gap-2 disabled:opacity-50"
              >
                <UserPlus className="w-4 h-4" />
                {addState === 'loading' ? t.profile_sending : addState === 'success' ? t.profile_friendAdded : t.profile_addFriend}
              </button>
            )}

            {isMe && (
              <div className="flex items-center gap-2 bg-slate-950 p-1 rounded-2xl border border-slate-800">
                <button
                  onClick={() => setActiveTab('profile')}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                    activeTab === 'profile' ? 'btn-accent shadow-md' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.profile_tabOverview}
                </button>
                <button
                  onClick={() => setActiveTab('badges')}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                    activeTab === 'badges' ? 'btn-accent shadow-md' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.profile_tabBadges}
                </button>
                <button
                  onClick={() => setActiveTab('settings')}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                    activeTab === 'settings' ? 'btn-accent shadow-md' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.profile_tabEdit}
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
              <div className={`grid grid-cols-2 ${showRating ? 'sm:grid-cols-5' : 'sm:grid-cols-4'} gap-3 sm:gap-4`}>
                {/* Elo Rating Card */}
                {showRating && (
                  <div className="bg-slate-950/70 border border-amber-500/20 rounded-3xl p-5 flex flex-col items-center justify-center text-center shadow-inner">
                    <div className="text-3xl font-black font-mono tracking-tight text-amber-300">
                      {rating}
                    </div>
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mt-1">
                      {t.rating_total}
                    </span>
                  </div>
                )}

                {/* Win Rate Radial Card */}
                <div className="bg-slate-950/70 border border-indigo-500/20 rounded-3xl p-5 flex flex-col items-center justify-center text-center shadow-inner">
                  <div className="text-3xl font-black text-indigo-400 font-mono tracking-tight">
                    {winRate}%
                  </div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mt-1">
                    {t.profile_winRate}
                  </span>
                </div>

                {/* Total Battles */}
                <div className="bg-slate-950/70 border border-purple-500/20 rounded-3xl p-5 flex flex-col items-center justify-center text-center shadow-inner">
                  <div className="text-3xl font-black text-purple-300 font-mono tracking-tight">
                    {gp}
                  </div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mt-1">
                    {t.profile_battles}
                  </span>
                </div>

                {/* Victories */}
                <div className="bg-slate-950/70 border border-emerald-500/20 rounded-3xl p-5 flex flex-col items-center justify-center text-center shadow-inner">
                  <div className="text-3xl font-black text-emerald-400 font-mono tracking-tight">
                    {wins}
                  </div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mt-1">
                    {t.profile_wins}
                  </span>
                </div>

                {/* Defeats */}
                <div className="bg-slate-950/70 border border-rose-500/20 rounded-3xl p-5 flex flex-col items-center justify-center text-center shadow-inner">
                  <div className="text-3xl font-black text-rose-400 font-mono tracking-tight">
                    {losses}
                  </div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mt-1">
                    {t.profile_losses}
                  </span>
                </div>
              </div>

              {/* PER-GAME RATINGS */}
              {showRating && (
                <div className="bg-slate-950/70 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-3">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-400" /> {t.rating_byGame}
                  </span>
                  {ratingEntries.length === 0 ? (
                    <p className="text-xs font-bold text-slate-400">{t.rating_noRanked}</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {ratingEntries.map(([gameType, value]) => {
                        const tier = getRatingTier(value);
                        return (
                          <div
                            key={gameType}
                            className="flex items-center gap-2 bg-slate-900/70 border border-slate-800 rounded-xl px-3 py-2 min-w-0"
                          >
                            <span className="text-xs font-bold text-slate-200 truncate flex-1 min-w-0">
                              {gameName(t, gameType)}
                            </span>
                            <span className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[9px] font-black shrink-0 ${tier.chipClass}`}>
                              {ratingTierLabel(tier, t)}
                            </span>
                            <span className="font-mono font-black text-slate-100 shrink-0">{value}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* LAST SEASON RESULTS (own profile only) */}
              {isMe && seasonInfo?.lastSeason && (
                <div className="bg-slate-950/70 border border-amber-500/25 rounded-3xl p-6 shadow-xl space-y-3">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    {formatStr(t.season_label, {
                      year: seasonInfo.lastSeason.season.slice(0, 4),
                      month: Number(seasonInfo.lastSeason.season.slice(5, 7)),
                    })}{' · '}{t.season_lastResults}
                    <span className="font-mono text-amber-300 normal-case">
                      +{seasonInfo.lastSeason.totalReward.toLocaleString('en-US')}
                    </span>
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {seasonInfo.lastSeason.results.map((r) => {
                      const tier = getRatingTier(r.peak);
                      return (
                        <div
                          key={r.gameType}
                          className="flex items-center gap-2 bg-slate-900/70 border border-slate-800 rounded-xl px-3 py-2 min-w-0"
                        >
                          <span className="text-xs font-bold text-slate-200 truncate flex-1 min-w-0">
                            {gameName(t, r.gameType)}
                          </span>
                          <span className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[9px] font-black shrink-0 ${tier.chipClass}`}>
                            {ratingTierLabel(tier, t)}
                          </span>
                          <span className="text-[11px] font-bold text-slate-400 shrink-0">
                            {formatStr(t.season_peak, { peak: r.peak })}
                          </span>
                          <span className="font-mono font-black text-amber-300 shrink-0">
                            +{r.reward.toLocaleString('en-US')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* LEVEL PROGRESSION BAR */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-yellow-400" /> {t.profile_levelProgress}
                  </span>
                  <span className="text-xs font-mono font-bold text-yellow-400">
                    {lvlInfo.currentExp} / {lvlInfo.nextLevelExp} EXP
                  </span>
                </div>

                <div className="w-full h-3 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                  <div 
                    className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-amber-400 rounded-full transition-all duration-1000"
                    style={{ width: `${Math.max(5, lvlInfo.percent)}%` }}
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
                    <Trophy className="w-4 h-4" /> {formatStr(t.profile_badgesTitle, { count: unlockedBadges.length })}
                  </h3>
                  <span className="text-[10px] font-mono text-slate-400">
                    {formatStr(t.profile_trophiesEarned, { earned: unlockedBadges.length, total: ALL_BADGES_LIST.length })}
                  </span>
                </div>

                {unlockedBadges.length === 0 ? (
                  <div className="p-8 bg-slate-950/60 border border-dashed border-slate-800 rounded-3xl text-center space-y-2">
                    <Trophy className="w-10 h-10 text-slate-600 mx-auto" />
                    <h4 className="text-sm font-black text-slate-400 uppercase">{t.profile_noBadgesTitle}</h4>
                    <p className="text-xs text-slate-500">{t.profile_noBadgesDesc}</p>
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
                          <span className="text-xs font-black text-white">{badgeDisplayLabel(badge.label, t)}</span>
                          <span className="text-[10px] text-slate-400 font-medium">{badge.gamesRequired > 0 ? formatStr(t.profile_gamesToUnlock, { n: badge.gamesRequired }) : t.profile_unlockedFromStart}</span>
                          {isEquipped && (
                            <span className="text-[9px] font-black uppercase text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded-full mt-1">
                              {t.common_equipped}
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
                <h4 className="text-xs font-black uppercase tracking-wider text-indigo-300">{t.profile_identityTitle}</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">{t.profile_displayName}</label>
                    <input 
                      type="text" 
                      value={editUsername} 
                      onChange={(e) => setEditUsername(e.target.value)} 
                      className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs font-bold text-white focus:outline-none focus:border-indigo-500" 
                    />
                    <p className="text-[10px] text-slate-500 mt-1">{t.profile_usernameHint}</p>
                  </div>

                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">{t.profile_country}</label>
                    <select
                      value={editCountryName}
                      onChange={(e) => {
                        const found = COUNTRIES_LIST.find(c => c.name === e.target.value);
                        setEditCountryName(e.target.value);
                        if (found) setEditCountryFlag(found.flag);
                      }}
                      className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs font-bold text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="">{t.profile_selectCountry}</option>
                      {COUNTRIES_LIST.map((c) => (
                        <option key={c.name} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">{t.profile_bioLabel}</label>
                  <textarea 
                    rows={2} 
                    value={editBio} 
                    onChange={(e) => setEditBio(e.target.value)} 
                    placeholder={t.profile_bioPlaceholder}
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs font-medium text-white focus:outline-none focus:border-indigo-500" 
                  />
                </div>

                {/* Avatar (v1.2.7, R2): picking a file uploads immediately —
                    no Save press needed. Removing deletes it from R2. */}
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">{t.profile_avatarLabel}</label>
                  <div className="flex items-center gap-3">
                    {activeProfile.photoURL ? (
                      <img src={activeProfile.photoURL} alt={t.profile_avatarAlt} className="w-12 h-12 rounded-xl object-cover border border-slate-700" />
                    ) : (
                      <span className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-lg font-black text-white uppercase">
                        {profileUsername.charAt(0)}
                      </span>
                    )}
                    <label className="px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-xs font-bold text-white cursor-pointer transition">
                      {avatarUploading ? t.profile_uploading : t.profile_changeAvatar}
                      <input type="file" accept="image/*" onChange={handleAvatarFileUpload} className="hidden" disabled={avatarUploading} />
                    </label>
                    {activeProfile.photoURL && (
                      <button
                        onClick={handleRemoveAvatar}
                        disabled={avatarUploading}
                        className="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 rounded-xl text-xs font-bold text-rose-300 cursor-pointer transition disabled:opacity-50"
                      >
                        {t.profile_remove}
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">{t.profile_avatarHint}</p>
                </div>

                <button
                  onClick={handleSaveGeneralSettings}
                  disabled={savingSettings}
                  className="px-6 py-2.5 btn-accent font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {savingSettings ? t.profile_saving : t.profile_saveChanges}
                </button>
              </div>

              {/* SECURITY & PASSWORD */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-3xl p-6 space-y-4">
                <h4 className="text-xs font-black uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                  <Key className="w-4 h-4" /> {t.profile_changePassword}
                </h4>
                {pwdSuccessMsg && <p className="text-xs text-emerald-400 font-bold">{pwdSuccessMsg}</p>}
                {pwdErrorMsg && <p className="text-xs text-rose-400 font-bold">{pwdErrorMsg}</p>}

                <div className="space-y-3">
                  <input
                    type="password"
                    placeholder={t.profile_currentPassword}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white"
                  />
                  <input
                    type="password"
                    placeholder={t.profile_newPassword}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white"
                  />
                  <input
                    type="password"
                    placeholder={t.profile_confirmPassword}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white"
                  />
                  <button
                    onClick={handleUpdatePasswordSubmit}
                    disabled={savingSettings}
                    className="px-5 py-2.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-black text-xs uppercase rounded-xl shadow-lg cursor-pointer"
                  >
                    {savingSettings ? t.profile_updating : t.profile_setPassword}
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Avatar crop editor (v1.2.9) — overlays the modal while open. */}
        {cropSrc && (
          <div className="absolute inset-0 z-20 bg-slate-950/95 backdrop-blur-sm flex flex-col items-center justify-center gap-4 p-6 overflow-y-auto">
            <h3 className="text-sm font-black uppercase tracking-wider text-white">{t.profile_cropTitle}</h3>
            <p className="text-[11px] text-slate-400 -mt-2 text-center">{t.profile_cropHint}</p>
            <div
              className="relative shrink-0 rounded-2xl overflow-hidden bg-slate-900 border-2 border-indigo-500/60 touch-none select-none cursor-grab active:cursor-grabbing"
              style={{ width: CROP_BOX, height: CROP_BOX }}
              onPointerDown={onCropPointerDown}
            >
              <img
                ref={cropImgRef}
                src={cropSrc}
                alt={t.profile_cropAlt}
                draggable={false}
                onLoad={(e) => {
                  const el = e.currentTarget;
                  setCropImgSize({ w: el.naturalWidth, h: el.naturalHeight });
                }}
                onError={() => setCropError(t.profile_cropReadError)}
                className="absolute max-w-none will-change-transform"
                style={{
                  left: '50%',
                  top: '50%',
                  width: cropDisplaySize().w,
                  height: cropDisplaySize().h,
                  transform: `translate(calc(-50% + ${cropOffset.x}px), calc(-50% + ${cropOffset.y}px))`,
                }}
              />
              <div className="pointer-events-none absolute inset-0 border-2 border-white/40 rounded-2xl" />
            </div>
            <div className="flex items-center gap-3 w-[280px]">
              <button
                onClick={() => setCropZoomClamped(cropZoom - 0.25)}
                className="w-8 h-8 shrink-0 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg text-white font-black cursor-pointer"
              >
                −
              </button>
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={cropZoom}
                onChange={(e) => setCropZoomClamped(parseFloat(e.target.value))}
                className="flex-1 accent-indigo-500"
                aria-label={t.profile_zoomAria}
              />
              <button
                onClick={() => setCropZoomClamped(cropZoom + 0.25)}
                className="w-8 h-8 shrink-0 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg text-white font-black cursor-pointer"
              >
                +
              </button>
            </div>
            {cropImgSize.w > 0 && (
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <div className="w-16 h-16 rounded-full overflow-hidden bg-slate-900 border border-slate-700 relative shrink-0">
                  <img
                    ref={cropPreviewImgRef}
                    src={cropSrc}
                    alt=""
                    draggable={false}
                    className="absolute max-w-none will-change-transform"
                    style={{
                      left: '50%',
                      top: '50%',
                      width: cropDisplaySize().w * (64 / CROP_BOX),
                      height: cropDisplaySize().h * (64 / CROP_BOX),
                      transform: `translate(calc(-50% + ${cropOffset.x * (64 / CROP_BOX)}px), calc(-50% + ${cropOffset.y * (64 / CROP_BOX)}px))`,
                    }}
                  />
                </div>
                <span>{t.profile_preview}</span>
              </div>
            )}
            {cropError && (
              <div className="p-3 bg-rose-950/60 border border-rose-500/50 rounded-xl text-rose-300 text-xs font-bold">
                {cropError}
              </div>
            )}
            <div className="flex items-center gap-3">
              <button
                onClick={closeCropEditor}
                disabled={cropApplying}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white font-black text-xs uppercase tracking-wider rounded-xl cursor-pointer disabled:opacity-50"
              >
                {t.cancel}
              </button>
              <button
                onClick={handleCropConfirm}
                disabled={cropApplying || !cropImgSize.w}
                className="px-6 py-2.5 btn-accent font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {cropApplying ? t.profile_saving : t.profile_useIcon}
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

export default ProfileModal;
