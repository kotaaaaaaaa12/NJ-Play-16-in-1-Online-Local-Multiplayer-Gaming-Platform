import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, MapPin, AlertCircle, X, ShieldAlert, Settings, ExternalLink, Copy, Check } from 'lucide-react';
import { safeStorage } from "../../../services/storage";
import { useLanguage } from '../../../lib/i18n';

interface PermissionStatusState {
  notifications: PermissionState | 'unsupported';
  geolocation: PermissionState | 'unsupported';
}

export function PermissionChecker() {
  const { t } = useLanguage();
  const [permissions, setPermissions] = useState<PermissionStatusState>({
    notifications: 'prompt',
    geolocation: 'prompt',
  });
  const [showModal, setShowModal] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    return safeStorage.getItem('ludo_permissions_gate_dismissed') === 'true';
  });

  useEffect(() => {
    // Check if running inside an iframe
    const inIframe = typeof window !== 'undefined' && window.self !== window.top;
    setIsInIframe(inIframe);

    if (dismissed) return;

    // If inside an iframe, show the help modal immediately because push notification registration
    // is disabled inside sandbox iframes.
    if (inIframe) {
      const timer = setTimeout(() => {
        setShowModal(true);
      }, 1500);
      return () => clearTimeout(timer);
    }

    const checkPermissions = async () => {
      const status: PermissionStatusState = {
        notifications: 'prompt',
        geolocation: 'prompt',
      };

      // Check Notification Permission
      if ('Notification' in window) {
        if (Notification.permission === 'denied') {
          status.notifications = 'denied';
        } else if (Notification.permission === 'granted') {
          status.notifications = 'granted';
        } else {
          status.notifications = 'prompt';
        }
      } else {
        status.notifications = 'unsupported';
      }

      // Check Geolocation Permission using modern query API
      if (navigator.permissions && navigator.geolocation) {
        try {
          const geoPermission = await navigator.permissions.query({ name: 'geolocation' });
          status.geolocation = geoPermission.state;

          // Listen for change events
          geoPermission.onchange = () => {
            setPermissions((prev) => ({
              ...prev,
              geolocation: geoPermission.state,
            }));
          };
        } catch (e) {
          // Fallback if permission query is not fully supported for geolocation
          status.geolocation = 'prompt';
        }
      } else {
        status.geolocation = navigator.geolocation ? 'prompt' : 'unsupported';
      }

      setPermissions(status);

      // Show the guide modal if at least one critical permission is explicitly denied
      if (status.notifications === 'denied' || status.geolocation === 'denied') {
        // Stagger the modal open slightly for fluid entry experience
        const timer = setTimeout(() => {
          setShowModal(true);
        }, 1200);
        return () => clearTimeout(timer);
      }
    };

    checkPermissions();
  }, [dismissed]);

  const handleDismiss = () => {
    setShowModal(false);
    // Remember user dismissed it for this session/local preference
    safeStorage.setItem('ludo_permissions_gate_dismissed', 'true');
    setDismissed(true);
  };

  const handleCopyLink = () => {
    const directUrl = window.location.origin;
    navigator.clipboard.writeText(directUrl)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch((err) => {
        console.error('Failed to copy direct link:', err);
      });
  };

  const isNotificationsDenied = permissions.notifications === 'denied';
  const isGeolocationDenied = permissions.geolocation === 'denied';

  if (!showModal || dismissed) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 pointer-events-none">
        {/* Semi-transparent dark overlay */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleDismiss}
          className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm pointer-events-auto"
        />

        {/* Modal Panel */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ type: 'spring', duration: 0.45 }}
          className="relative w-full max-w-md bg-slate-900 border border-indigo-500/20 rounded-3xl p-6 shadow-2xl pointer-events-auto overflow-hidden"
        >
          {/* Subtle Ambient Decorative Gradients */}
          <div className="absolute top-0 right-0 w-44 h-44 bg-rose-500/5 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-44 h-44 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

          {/* Close Button */}
          <button
            onClick={handleDismiss}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-slate-800/40 border border-slate-700/30 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Header */}
          <div className="flex items-center gap-3 mb-5">
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-rose-400">
              <ShieldAlert className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h3 className="font-bold text-slate-150 tracking-tight text-base">
                {isInIframe ? t.perm_titleIframe : t.perm_titleBlocked}
              </h3>
              <p className="text-xs text-slate-400">
                {isInIframe ? t.perm_subtitleIframe : t.perm_subtitleBlocked}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {isInIframe ? (
              <>
                {/* Special Iframe Testing Mode Guide */}
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t.perm_iframeIntro1} <span className="text-rose-400 font-bold">{t.perm_iframeWrapper}</span>{t.perm_iframeIntro2} <span className="text-rose-400 font-bold">{t.perm_iframeBlock}</span>{t.perm_iframeIntro3}
                </p>

                <div className="p-4 bg-indigo-950/20 border border-indigo-500/20 rounded-2xl space-y-3">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-indigo-400 shrink-0" />
                    <span className="text-[11px] font-bold text-indigo-300 uppercase tracking-wide">{t.perm_iframeTestTitle}</span>
                  </div>
                  <ul className="list-disc list-inside text-[10px] text-slate-400 space-y-2 leading-relaxed">
                    <li>
                      {t.perm_iframeStep1Pre} <span className="text-indigo-200 font-semibold">{t.perm_directTabUrl}</span>{t.perm_iframeStep1Post}
                    </li>
                    <li>
                      {t.perm_iframeStep2}
                    </li>
                    <li>
                      {t.perm_iframeStep3Pre} <span className="text-emerald-400 font-bold">{t.perm_enable}</span>{t.perm_iframeStep3Post}
                    </li>
                    <li>
                      {t.perm_iframeStep4}
                    </li>
                  </ul>
                </div>

                {/* Open in new tab controls */}
                <div className="flex flex-col gap-2.5 pt-2">
                  <div className="flex items-center gap-2">
                    <input
                      readOnly
                      value={window.location.origin}
                      className="flex-1 px-3 py-2 bg-slate-950/60 text-slate-300 text-[11px] font-mono rounded-xl border border-slate-800 focus:outline-none"
                    />
                    <button
                      onClick={handleCopyLink}
                      className="px-3.5 py-2.5 bg-indigo-950 hover:bg-indigo-900 border border-indigo-850 text-indigo-400 rounded-xl flex items-center justify-center transition-all cursor-pointer"
                      title={t.perm_copyDirectUrl}
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <a
                    href={window.location.origin}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black uppercase tracking-widest text-center flex items-center justify-center gap-2 transition-all hover:scale-[1.01] cursor-pointer"
                  >
                    <span>{t.perm_openNewTab}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </>
            ) : (
              <>
                {/* Standard Permission Blocked Guide */}
                <p className="text-xs text-slate-350 leading-relaxed">
                  {t.perm_blockedIntro}
                </p>

                {/* Notification Permission Card */}
                {isNotificationsDenied && (
                  <div className="p-3.5 bg-slate-950/40 border border-indigo-500/15 rounded-2xl flex gap-3">
                    <div className="p-2 bg-indigo-950/60 text-indigo-400 rounded-xl border border-indigo-900/40 h-fit">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-200">{t.pushNotifications}</span>
                        <span className="text-[9px] font-black uppercase text-rose-400 bg-rose-950/20 px-2 py-0.5 rounded-full border border-rose-900/40">{t.perm_blocked}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 leading-normal mt-1">
                        {t.perm_pushDesc}
                      </p>
                    </div>
                  </div>
                )}

                {/* Geolocation Permission Card */}
                {isGeolocationDenied && (
                  <div className="p-3.5 bg-slate-950/40 border border-amber-500/15 rounded-2xl flex gap-3">
                    <div className="p-2 bg-amber-950/60 text-amber-400 rounded-xl border border-amber-900/40 h-fit">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-200">{t.perm_geolocationTitle}</span>
                        <span className="text-[9px] font-black uppercase text-rose-400 bg-rose-950/20 px-2 py-0.5 rounded-full border border-rose-900/40">{t.perm_blocked}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 leading-normal mt-1">
                        {t.perm_geoDesc}
                      </p>
                    </div>
                  </div>
                )}

                {/* Steps to unblock */}
                <div className="p-4 bg-indigo-950/15 border border-indigo-900/30 rounded-2xl">
                  <div className="flex items-start gap-2.5 mb-2.5">
                    <Settings className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
                    <span className="text-[11px] font-bold text-indigo-200 uppercase tracking-wide">{t.perm_restoreGuide}</span>
                  </div>
                  <ol className="list-decimal list-inside text-[10px] text-slate-400 space-y-2 leading-relaxed font-medium">
                    <li>
                      {t.perm_step1Pre} <span className="text-slate-100 font-bold bg-slate-800 px-1 py-0.5 rounded border border-slate-700">{t.perm_lockIcon}</span>{t.perm_step1Mid}<span className="text-slate-100 font-bold bg-slate-800 px-1 py-0.5 rounded border border-slate-700">{t.perm_settingsSlider}</span>{t.perm_step1Post}
                    </li>
                    <li>
                      {t.perm_step2Pre} <span className="text-indigo-300 font-semibold">{t.perm_notificationsWord}</span>{t.perm_step2Mid1}<span className="text-indigo-300 font-semibold">{t.perm_locationWord}</span>{t.perm_step2Mid2}<span className="text-emerald-400 font-bold">{t.perm_allow}</span>{t.perm_step2Post}
                    </li>
                    <li>
                      {t.perm_step3}
                    </li>
                  </ol>
                </div>
              </>
            )}
          </div>

          {/* Action Footer */}
          <div className="mt-6 flex justify-end gap-2">
            <button
              onClick={handleDismiss}
              className="w-full py-2.5 bg-indigo-950 hover:bg-indigo-900 text-indigo-300 border border-indigo-800/40 rounded-xl text-xs font-black uppercase tracking-widest transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              {isInIframe ? t.perm_dismissGuide : t.perm_understandClose}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

