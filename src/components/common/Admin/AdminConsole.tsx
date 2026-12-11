import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  RefreshCw, 
  Trash2, 
  Search, 
  X, 
  UserCheck, 
  Key, 
  AlertCircle, 
  CheckCircle, 
  Settings, 
  Layers, 
  Trash, 
  Edit, 
  Check, 
  LogOut, 
  Gauge,
  Activity,
  Users,
  Trophy,
  Zap,
  Coins,
  Radio,
  Sliders,
  Eye,
  SlidersHorizontal,
  Flame,
  Globe
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  adminGetAllUsers, 
  adminUpdateUser, 
  adminDeleteUser, 
  adminForceLogoutUser, 
  AdminUserRecord, 
  adminGetAllRooms, 
  adminDeleteRoom, 
  adminGetGlobalSettings, 
  adminUpdateGlobalSettings, 
  adminForceLogoutAllUsers, 
  getSessionUser, 
  getPlayerLevel 
} from "../../../services/d1Client";
import { ProfileModal } from '../Modals/ProfileModal';
import { formatCoins } from '../../../utils/gameUtils';
import { NjMoneyIcon } from '../Core/NjMoneyIcon';
import { DICE_SKINS_LIST } from '../../../store/diceThemes';
import { COIN_SKINS_LIST } from '../../../store/coinThemes';
import { BOARD_SKINS_LIST } from '../../../store/boardThemes';
import { BORDER_SKINS_LIST } from '../../../store/borderThemes';
import { TEMPLATE_THEMES_LIST } from '../../../store/templateThemes';

// v1.2.6: skin price editor. Keys are `${type}_${skinKey}` — the same format
// the store reads from globalSettings.storePrices and the purchase endpoint
// honours. 'boarder' (not 'border') matches the server's STORE_PRICES keys.
const SKIN_PRICE_GROUPS: { label: string; type: string; items: { key: string; name: string; price: number }[] }[] = [
  { label: 'Dice Skins', type: 'dice', items: DICE_SKINS_LIST },
  { label: 'Coin Skins', type: 'coin', items: COIN_SKINS_LIST },
  { label: 'Board Skins', type: 'board', items: BOARD_SKINS_LIST },
  { label: 'Border Skins', type: 'boarder', items: BORDER_SKINS_LIST },
  { label: 'Themes', type: 'theme', items: TEMPLATE_THEMES_LIST as { key: string; name: string; price: number }[] },
];

export function AdminConsole() {
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'rooms' | 'settings'>('overview');
  const [adminUsersList, setAdminUsersList] = useState<AdminUserRecord[]>([]);
  const [adminUsersLoading, setAdminUsersLoading] = useState(false);
  
  const [roomsList, setRoomsList] = useState<any[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);

  const [globalSettings, setGlobalSettings] = useState<any>({ pageTheme: 'dark', startingCoins: 500 });
  const [settingsLoading, setSettingsLoading] = useState(false);

  const [adminSearchTerm, setAdminSearchTerm] = useState('');
  const [adminActionError, setAdminActionError] = useState<string | null>(null);
  const [adminActionSuccess, setAdminActionSuccess] = useState<string | null>(null);

  const [editingUserRecord, setEditingUserRecord] = useState<AdminUserRecord | null>(null);
  const [adminEditName, setAdminEditName] = useState('');
  const [adminEditCoins, setAdminEditCoins] = useState<number>(500);
  const [adminEditWins, setAdminEditWins] = useState<number>(0);
  const [adminEditLosses, setAdminEditLosses] = useState<number>(0);
  const [adminEditExp, setAdminEditExp] = useState<number>(0);
  const [adminEditIsAdmin, setAdminEditIsAdmin] = useState(false);
  const [currentUid, setCurrentUid] = useState<string | null>(null);
  const [adminUpdateLoading, setAdminUpdateLoading] = useState(false);
  const [deletingRooms, setDeletingRooms] = useState(false);
  const [roomsConfirmDelete, setRoomsConfirmDelete] = useState(false);

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [clickedProfile, setClickedProfile] = useState<any>(null);
  const [userToDelete, setUserToDelete] = useState<AdminUserRecord | null>(null);

  const showMessage = (msg: string, type: 'success' | 'error') => {
    if (type === 'success') {
      setAdminActionSuccess(msg);
      setAdminActionError(null);
    } else {
      setAdminActionError(msg);
      setAdminActionSuccess(null);
    }
    setTimeout(() => {
      setAdminActionSuccess(null);
      setAdminActionError(null);
    }, 4000);
  };

  const loadAdminUsers = async () => {
    setAdminUsersLoading(true);
    try {
      const records = await adminGetAllUsers();
      records.sort((a, b) => {
        const da = a.createdAt?.seconds || a.createdAt || 0;
        const db = b.createdAt?.seconds || b.createdAt || 0;
        return Number(db) - Number(da); 
      });
      setAdminUsersList(records);
    } catch (err) {
      showMessage("Failed to load player database.", 'error');
    } finally {
      setAdminUsersLoading(false);
    }
  };

  const loadRoomsList = async () => {
    setRoomsLoading(true);
    try {
      const records = await adminGetAllRooms();
      setRoomsList(records);
    } catch (err) {
      showMessage("Failed to load active rooms.", 'error');
    } finally {
      setRoomsLoading(false);
    }
  };

  const loadSettings = async () => {
    setSettingsLoading(true);
    try {
      const s = await adminGetGlobalSettings();
      setGlobalSettings(s || { pageTheme: 'dark', startingCoins: 500 });
    } catch (err) {
      showMessage("Failed to load configuration.", 'error');
    } finally {
      setSettingsLoading(false);
    }
  };

  useEffect(() => {
    loadAdminUsers();
    loadRoomsList();
    loadSettings();
    getSessionUser().then((me) => setCurrentUid(me?.uid ?? null)).catch(() => {});
  }, []);

  useEffect(() => {
    if (activeTab === 'users') loadAdminUsers();
    if (activeTab === 'rooms') loadRoomsList();
    if (activeTab === 'settings') loadSettings();
  }, [activeTab]);

  const handleAdminUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUserRecord) return;
    setAdminUpdateLoading(true);
    setAdminActionError(null);
    setAdminActionSuccess(null);
    try {
      // D1 v1: adminUpdateUser throws — admin user management is server-side only.
      await adminUpdateUser(editingUserRecord.uid, {
        username: adminEditName,
        coins: adminEditCoins,
        wins: adminEditWins,
        losses: adminEditLosses,
        exp: adminEditExp,
        is_admin: adminEditIsAdmin,
      });
      showMessage("Player record updated successfully.", 'success');
      setEditingUserRecord(null);
      loadAdminUsers();
    } catch (err) {
      showMessage("Failed to apply profile changes.", 'error');
    } finally {
      setAdminUpdateLoading(false);
    }
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;
    setAdminUsersLoading(true);
    try {
      await adminDeleteUser(userToDelete.uid);
      showMessage(`User ${userToDelete.username || 'Anonymous'} permanently removed.`, 'success');
      loadAdminUsers();
    } catch (err) {
      showMessage("Failed to delete user.", 'error');
    } finally {
      setUserToDelete(null);
      setAdminUsersLoading(false);
    }
  };

  const handleAdminForceLogout = async (uid: string, username: string) => {
    if (!confirm(`Force logout ${username}?`)) return;
    setAdminUsersLoading(true);
    try {
      await adminForceLogoutUser(uid);
      showMessage(`Logout signal dispatched to ${username}.`, 'success');
    } catch (err) {
      showMessage("Failed to force logout user.", 'error');
    } finally {
      setAdminUsersLoading(false);
    }
  };

  const handleAdminForceLogoutAll = async () => {
    if (!confirm(`FORCE LOGOUT ALL PLAYERS? Active sessions will be terminated.`)) return;
    setAdminUsersLoading(true);
    try {
      await adminForceLogoutAllUsers();
      showMessage(`Dispatched force logout signal to all registered players.`, 'success');
    } catch (err) {
      showMessage("Failed to force logout all players.", 'error');
    } finally {
      setAdminUsersLoading(false);
    }
  };

  const handleAdminDeleteSingleRoom = async (roomId: string) => {
    if (!confirm("Delete and close this game room?")) return;
    try {
      await adminDeleteRoom(roomId);
      showMessage("Room closed.", 'success');
      loadRoomsList();
    } catch(err) {
      showMessage("Error removing room.", 'error');
    }
  };

  const handleAdminDeleteAllRooms = async () => {
    if (!roomsConfirmDelete) {
      setRoomsConfirmDelete(true);
      setTimeout(() => setRoomsConfirmDelete(false), 3000);
      return;
    }
    setRoomsConfirmDelete(false);
    setDeletingRooms(true);
    try {
      const deletePromises = roomsList.map(room => adminDeleteRoom(room.roomId || room.id));
      await Promise.all(deletePromises);
      showMessage(`Purged ${deletePromises.length} active match room(s).`, 'success');
      loadRoomsList();
    } catch (err) {
      showMessage("Room deletion execution failed.", 'error');
    } finally {
      setDeletingRooms(false);
    }
  };

  const saveGlobalSettings = async () => {
    setSettingsLoading(true);
    try {
      await adminUpdateGlobalSettings(globalSettings);
      window.dispatchEvent(new Event('globalAdminSettingsChanged'));
      showMessage("Global arcade settings saved successfully.", 'success');
    } catch (err) {
      showMessage("Failed to update config.", 'error');
    } finally {
      setSettingsLoading(false);
    }
  };

  const filteredAdminUsers = adminUsersList.filter(user => {
    if (!(adminSearchTerm || '').trim()) return true;
    const term = adminSearchTerm.toLowerCase();
    return (
      (user.username && user.username.toLowerCase().includes(term)) ||
      (user.uid && user.uid.toLowerCase().includes(term))
    );
  });

  const totalCirculatingCoins = adminUsersList.reduce((sum, u) => sum + (u.coins || 0), 0);
  const totalMatchesPlayed = adminUsersList.reduce((sum, u) => sum + (u.gamesPlayed || 0), 0);
  const totalWinsLogged = adminUsersList.reduce((sum, u) => sum + (u.wins || 0), 0);

  return (
    <div className="w-full max-w-[1750px] mx-auto select-none font-sans text-slate-100 pb-12 animate-fade-in space-y-6">
      
      {/* LUXURY ADMIN HERO COMMAND BAR */}
      <div className="relative rounded-[2rem] p-6 sm:p-8 bg-gradient-to-r from-slate-950 via-indigo-950/80 to-purple-950/90 border border-indigo-500/30 shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 blur-3xl rounded-full pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-80 h-80 bg-purple-500/10 blur-3xl rounded-full pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-rose-600 via-purple-600 to-indigo-600 border-2 border-rose-400 p-0.5 flex items-center justify-center shadow-lg shadow-rose-950/50 shrink-0">
              <Shield className="w-7 h-7 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-rose-400 bg-rose-950/60 border border-rose-800/80 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <Radio className="w-2.5 h-2.5 text-rose-400 animate-pulse" /> LIVE CONSOLE
                </span>
                <span className="text-[10px] font-mono font-bold text-slate-400">v2.0 Local Arcade</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-wider font-display mt-0.5">
                Admin Command Center
              </h1>
            </div>
          </div>

          {/* Quick Real-Time Metric Pills */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-slate-900/90 border border-slate-800 px-4 py-2.5 rounded-2xl flex items-center gap-3 shadow-inner">
              <div className="w-3 h-3 rounded-full bg-emerald-500 animate-ping" />
              <div className="flex flex-col">
                <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">Server Health</span>
                <span className="text-xs font-black text-emerald-400 font-mono">100% ONLINE</span>
              </div>
            </div>

            <button
              onClick={() => {
                loadAdminUsers();
                loadRoomsList();
                loadSettings();
                showMessage("Database re-synchronized.", 'success');
              }}
              className="p-3 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 rounded-2xl transition-all cursor-pointer active:scale-95 flex items-center gap-2 text-xs font-black uppercase tracking-wider"
              title="Refresh all metrics"
            >
              <RefreshCw className={`w-4 h-4 ${(adminUsersLoading || roomsLoading) ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* STATS OVERVIEW CARDS */}
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-6 pt-6 border-t border-slate-800/80">
          <div className="bg-slate-900/80 border border-indigo-500/20 rounded-2xl p-4 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Registered Players</span>
              <span className="text-xl font-black text-white font-mono">{adminUsersList.length}</span>
            </div>
          </div>

          <div className="bg-slate-900/80 border border-emerald-500/20 rounded-2xl p-4 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Active Match Rooms</span>
              <span className="text-xl font-black text-emerald-400 font-mono">{roomsList.length}</span>
            </div>
          </div>

          <div className="bg-slate-900/80 border border-yellow-500/20 rounded-2xl p-4 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-yellow-500/10 border border-yellow-500/30 flex items-center justify-center text-yellow-400 shrink-0">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Coins in Play</span>
              <span className="text-xl font-black text-yellow-400 font-mono">{formatCoins(totalCirculatingCoins)}</span>
            </div>
          </div>

          <div className="bg-slate-900/80 border border-purple-500/20 rounded-2xl p-4 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Battles Won</span>
              <span className="text-xl font-black text-purple-300 font-mono">{totalWinsLogged}</span>
            </div>
          </div>
        </div>
      </div>

      {/* FEEDBACK NOTIFICATIONS */}
      <AnimatePresence>
        {adminActionError && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="p-4 bg-rose-950/60 border border-rose-500/50 rounded-2xl flex items-center gap-3 text-rose-300 text-xs font-black shadow-lg">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{adminActionError}</span>
          </motion.div>
        )}
        {adminActionSuccess && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="p-4 bg-emerald-950/60 border border-emerald-500/50 rounded-2xl flex items-center gap-3 text-emerald-300 text-xs font-black shadow-lg">
            <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{adminActionSuccess}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* LUXURY TAB SELECTOR */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
        {[
          { id: 'overview', label: 'Dashboard & Insights', icon: Activity },
          { id: 'users', label: `Player Database (${adminUsersList.length})`, icon: UserCheck },
          { id: 'rooms', label: `Live Tables (${roomsList.length})`, icon: Layers },
          { id: 'settings', label: 'Arcade Config', icon: SlidersHorizontal },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all duration-300 cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-[0_0_20px_rgba(99,102,241,0.4)] scale-105 border border-indigo-400/40'
                  : 'bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-amber-300' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* --- TAB CONTENT PANELS --- */}

      {/* 1. OVERVIEW & INSIGHTS */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Quick Actions Panel */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col gap-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-indigo-400 flex items-center gap-2">
              <Zap className="w-4 h-4" /> Global Actions
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Execute high-level maintenance commands affecting all live match tables and players.
            </p>
            <div className="space-y-3 mt-2">
              <button
                onClick={handleAdminForceLogoutAll}
                disabled={adminUsersLoading}
                className="w-full py-3 px-4 bg-amber-500/10 hover:bg-amber-500 hover:text-slate-950 border border-amber-500/30 text-amber-400 font-extrabold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-between cursor-pointer active:scale-95"
              >
                <span className="flex items-center gap-2"><LogOut className="w-4 h-4" /> Terminate All User Sessions</span>
                <span className="text-[10px] font-mono font-bold">ALL</span>
              </button>

              <button
                onClick={handleAdminDeleteAllRooms}
                disabled={deletingRooms}
                className={`w-full py-3 px-4 rounded-xl font-extrabold text-xs uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer active:scale-95 ${
                  roomsConfirmDelete
                    ? 'bg-rose-600 text-white animate-pulse shadow-lg'
                    : 'bg-rose-500/10 hover:bg-rose-600 hover:text-white border border-rose-500/30 text-rose-400'
                }`}
              >
                <span className="flex items-center gap-2"><Trash2 className="w-4 h-4" /> {roomsConfirmDelete ? 'CONFIRM PURGE ROOMS?' : 'Purge All Active Tables'}</span>
                <span className="text-[10px] font-mono font-bold">{roomsList.length}</span>
              </button>
            </div>
          </div>

          {/* Player Leaderboard Preview */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col gap-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
              <Flame className="w-4 h-4" /> Top Coins Champions
            </h3>
            <div className="space-y-2 mt-1">
              {[...adminUsersList]
                .sort((a, b) => (b.coins || 0) - (a.coins || 0))
                .slice(0, 4)
                .map((p, idx) => (
                  <div key={p.uid} className="flex items-center justify-between bg-slate-950/60 p-2.5 rounded-xl border border-slate-850">
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 text-center font-black text-xs text-indigo-400">#{idx + 1}</span>
                      <span className="text-xs font-extrabold text-white">{p.username || 'Player'}</span>
                    </div>
                    <div className="flex items-center gap-1 font-mono text-xs font-bold text-yellow-400">
                      <NjMoneyIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{formatCoins(p.coins || 0)}</span>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* System Quick Diagnostics */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col gap-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-emerald-400 flex items-center gap-2">
              <Radio className="w-4 h-4" /> Network & Engine
            </h3>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center bg-slate-950/60 p-3 rounded-xl border border-slate-850">
                <span className="text-slate-400 font-bold">Database Engine:</span>
                <span className="text-emerald-400 font-mono font-black">Cloudflare D1</span>
              </div>
              <div className="flex justify-between items-center bg-slate-950/60 p-3 rounded-xl border border-slate-850">
                <span className="text-slate-400 font-bold">Real-time Sync:</span>
                <span className="text-emerald-400 font-mono font-black">1.5s Polling</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. PLAYER DATABASE TAB */}
      {activeTab === 'users' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/60 p-4 rounded-2xl border border-slate-800">
            <div className="flex items-center gap-3">
              <div className="relative flex-grow min-w-[240px] max-w-md">
                <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by name, email or UID..."
                  value={adminSearchTerm}
                  onChange={(e) => setAdminSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-9 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs font-bold text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
                {adminSearchTerm && (
                  <button onClick={() => setAdminSearchTerm('')} className="absolute right-3 top-2.5 text-slate-400 hover:text-white">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-400">
                Showing <strong className="text-white">{filteredAdminUsers.length}</strong> of {adminUsersList.length} players
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950/40">
            {adminUsersLoading ? (
              <div className="text-center py-16 text-xs text-indigo-400 animate-pulse font-bold uppercase tracking-wider">
                Loading player profiles...
              </div>
            ) : filteredAdminUsers.length === 0 ? (
              <div className="text-center py-16 text-slate-500 text-xs font-bold uppercase tracking-wider">
                No players match your search filter.
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[600px] text-xs">
                <thead>
                  <tr className="bg-slate-900/90 border-b border-slate-800 text-[10px] font-black uppercase text-slate-400 tracking-widest">
                    <th className="p-4">Player Handle</th>
                    <th className="p-4">Role</th>
                    <th className="p-4">NJ Money</th>
                    <th className="p-4">Performance (W / L / Level)</th>
                    <th className="p-4 text-right">Quick Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredAdminUsers.map((user) => {
                    const isSuperUser = user.is_admin === true;
                    const userWins = user.wins ?? 0;
                    const userLosses = user.losses ?? Math.max(0, (user.gamesPlayed || 0) - userWins);
                    const userExp = user.exp ?? 0;
                    const userLvl = getPlayerLevel(userExp).level;

                    return (
                      <tr key={user.uid} className="hover:bg-slate-900/50 transition-colors">
                        <td className="p-4">
                          <button
                            onClick={() => {
                              setClickedProfile(user);
                              setShowProfileModal(true);
                            }}
                            className="font-black text-indigo-400 hover:text-indigo-300 uppercase tracking-wide text-sm flex items-center gap-1.5 cursor-pointer"
                          >
                            <span>{user.username || 'Player'}</span>
                            <Eye className="w-3.5 h-3.5 opacity-60 hover:opacity-100" />
                          </button>
                          <span className="text-[9px] text-slate-500 font-mono block mt-0.5">UID: {user.uid}</span>
                        </td>
                        <td className="p-4">
                          <span className={`inline-block ml-2 text-[8px] font-black tracking-widest uppercase px-2 py-0.5 rounded ${
                            isSuperUser ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {isSuperUser ? 'Admin' : 'Player'}
                          </span>
                        </td>
                        <td className="p-4 font-mono font-bold text-yellow-400">
                          <div className="flex items-center gap-1">
                            <NjMoneyIcon className="w-4 h-4 shrink-0" />
                            <span>{formatCoins(user.coins !== undefined ? user.coins : 500)}</span>
                          </div>
                        </td>
                        <td className="p-4 font-mono">
                          <div className="flex items-center gap-2">
                            <span className="text-emerald-400 font-bold">W: {userWins}</span>
                            <span className="text-rose-400 font-bold">L: {userLosses}</span>
                            <span className="text-amber-400 font-bold ml-1">Lvl {userLvl}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex gap-2 justify-end">
                            <button
                              onClick={() => handleAdminForceLogout(user.uid, user.username || 'Player')}
                              className="p-2 bg-amber-500/10 hover:bg-amber-500 hover:text-slate-950 border border-amber-500/30 text-amber-400 rounded-xl transition cursor-pointer"
                              title="Force Logout Player"
                            >
                              <LogOut className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                setEditingUserRecord(user);
                                setAdminEditName(user.username || '');
                                setAdminEditCoins(user.coins !== undefined ? user.coins : 500);
                                setAdminEditWins(user.wins !== undefined ? user.wins : 0);
                                setAdminEditLosses(user.losses !== undefined ? user.losses : 0);
                                setAdminEditExp(user.exp !== undefined ? user.exp : 0);
                                setAdminEditIsAdmin(user.is_admin === true);
                              }}
                              className="p-2 bg-indigo-500/10 hover:bg-indigo-600 hover:text-white border border-indigo-500/30 text-indigo-400 rounded-xl transition cursor-pointer"
                              title="Edit Player Details"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setUserToDelete(user)}
                              className="p-2 bg-rose-500/10 hover:bg-rose-600 hover:text-white border border-rose-500/30 text-rose-400 rounded-xl transition cursor-pointer"
                              title="Delete Player"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* 3. LIVE MATCH ROOMS TAB */}
      {activeTab === 'rooms' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between bg-slate-950/60 p-4 rounded-2xl border border-slate-800">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-300">
                Active Tables: <strong className="text-indigo-400 text-sm font-black">{roomsList.length}</strong>
              </span>
            </div>
            <button
              onClick={handleAdminDeleteAllRooms}
              disabled={deletingRooms || roomsList.length === 0}
              className="px-4 py-2 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer disabled:opacity-50 flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              <span>{roomsConfirmDelete ? 'CONFIRM PURGE?' : 'Purge All Rooms'}</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950/40">
            {roomsLoading ? (
              <div className="text-center py-16 text-xs text-indigo-400 animate-pulse font-bold uppercase tracking-wider">
                Scanning table network...
              </div>
            ) : roomsList.length === 0 ? (
              <div className="text-center py-16 text-slate-500 text-xs font-bold uppercase tracking-wider">
                No active rooms currently open.
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[500px] text-xs">
                <thead>
                  <tr className="bg-slate-900/90 border-b border-slate-800 text-[10px] font-black uppercase text-slate-400 tracking-widest">
                    <th className="p-4">Room & Invite Code</th>
                    <th className="p-4">Game Mode</th>
                    <th className="p-4">Status & Bet</th>
                    <th className="p-4">Players</th>
                    <th className="p-4 text-right">Close Table</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {roomsList.map(room => (
                    <tr key={room.id || room.roomId} className="hover:bg-slate-900/50 transition-colors">
                      <td className="p-4">
                        <span className="font-extrabold text-white uppercase text-sm block">{room.name || room.roomId}</span>
                        <span className="text-[10px] text-amber-400 font-mono font-bold">CODE: {room.inviteCode || room.roomId}</span>
                      </td>
                      <td className="p-4">
                        <span className="px-2.5 py-1 bg-indigo-950/60 border border-indigo-800 text-indigo-300 font-black text-[10px] uppercase rounded-lg">
                          {room.gameType || 'ludo'}
                        </span>
                      </td>
                      <td className="p-4">
                        <span className={`inline-block text-[9px] font-black tracking-widest uppercase px-2 py-0.5 rounded mr-2 ${
                          room.status === 'playing' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                        }`}>
                          {room.status}
                        </span>
                        <span className="font-mono text-yellow-400 font-bold inline-flex items-center gap-1">
                          <NjMoneyIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{room.entryFee ?? 0}</span>
                        </span>
                      </td>
                      <td className="p-4 font-bold text-slate-300">
                        {Object.values(room.players || {}).filter(Boolean).length} / 4
                      </td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => handleAdminDeleteSingleRoom(room.id || room.roomId)}
                          className="p-2 bg-rose-500/10 hover:bg-rose-600 hover:text-white border border-rose-500/30 text-rose-400 rounded-xl transition cursor-pointer"
                          title="Force Terminate Room"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* 4. ARCADE CONFIGURATION TAB */}
      {activeTab === 'settings' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-6 max-w-2xl">
          <h3 className="text-base font-black uppercase tracking-wider text-indigo-300 flex items-center gap-2 font-display">
            <Sliders className="w-5 h-5" /> Economy & Rules Settings
          </h3>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-extrabold uppercase text-slate-300 block mb-1">Starting Coins for New Players</label>
              <input
                type="number"
                min="0"
                value={globalSettings.startingCoins ?? 500}
                onChange={(e) => setGlobalSettings({ ...globalSettings, startingCoins: parseInt(e.target.value) || 0 })}
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-bold text-yellow-400 focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>

            <div>
              <label className="text-xs font-extrabold uppercase text-slate-300 block mb-1">Global Broadcast Notification</label>
              <input
                type="text"
                placeholder="Message displayed to all players..."
                value={globalSettings.broadcastMessage || ''}
                onChange={(e) => setGlobalSettings({ ...globalSettings, broadcastMessage: e.target.value })}
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-bold text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Skin Prices (v1.2.6): override any skin's price. Empty = use the
                default price. The store shows the override and the purchase
                endpoint charges it. Saved together with the settings above. */}
            <div>
              <label className="text-xs font-extrabold uppercase text-slate-300 block mb-1">Skin Prices</label>
              <p className="text-[11px] text-slate-500 mb-2">Override a skin&apos;s price in coins. Leave blank to use the default price.</p>
              <div className="space-y-4 max-h-[420px] overflow-y-auto pr-1">
                {SKIN_PRICE_GROUPS.map((group) => (
                  <div key={group.type}>
                    <div className="text-[11px] font-black uppercase tracking-wider text-indigo-300 mb-1">{group.label}</div>
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const k = `${group.type}_${item.key}`;
                        const override = globalSettings.storePrices?.[k];
                        return (
                          <div key={k} className="flex items-center gap-2 px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg">
                            <span className="flex-1 text-xs font-bold text-white truncate">{item.name}</span>
                            <span className="text-[11px] text-slate-500 whitespace-nowrap">default {formatCoins(item.price)}</span>
                            <input
                              type="number"
                              min="0"
                              placeholder={String(item.price)}
                              value={override ?? ''}
                              onChange={(e) => {
                                const next = { ...(globalSettings.storePrices ?? {}) };
                                const v = e.target.value;
                                if (v === '' || v === null) {
                                  delete next[k];
                                } else {
                                  next[k] = Math.max(0, parseInt(v) || 0);
                                }
                                setGlobalSettings({ ...globalSettings, storePrices: next });
                              }}
                              className="w-24 px-2 py-1 bg-slate-900 border border-slate-800 rounded-lg text-xs font-bold text-yellow-400 focus:outline-none focus:border-indigo-500 font-mono"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={saveGlobalSettings}
              disabled={settingsLoading}
              className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:brightness-110 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all cursor-pointer active:scale-95"
            >
              {settingsLoading ? 'Saving...' : 'Save Arcade Settings'}
            </button>
          </div>
        </div>
      )}


      {/* EDITING USER MODAL OVERLAY */}
      <AnimatePresence>
        {editingUserRecord && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="p-6 bg-slate-900 border border-indigo-500/40 rounded-3xl shadow-2xl w-full max-w-lg relative"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
                <h3 className="text-sm font-black uppercase text-indigo-400 tracking-wider flex items-center gap-2">
                  <UserCheck className="w-4 h-4" /> Editing: {editingUserRecord.username}
                </h3>
                <button onClick={() => setEditingUserRecord(null)} className="p-1 rounded-full hover:bg-slate-800 text-slate-400 transition cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAdminUpdateSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Username</label>
                    <input type="text" required value={adminEditName} onChange={(e) => setAdminEditName(e.target.value)} className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs font-semibold text-white focus:outline-none focus:border-indigo-500" />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-bold text-yellow-400 block mb-1">Coins Balance</label>
                    <input type="number" min="0" value={adminEditCoins} onChange={(e) => setAdminEditCoins(parseInt(e.target.value) || 0)} className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-yellow-400 font-mono font-bold" />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-bold text-emerald-400 block mb-1">Total Wins</label>
                    <input type="number" min="0" value={adminEditWins} onChange={(e) => setAdminEditWins(parseInt(e.target.value) || 0)} className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-emerald-400 font-mono font-bold" />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-bold text-rose-400 block mb-1">Total Losses</label>
                    <input type="number" min="0" value={adminEditLosses} onChange={(e) => setAdminEditLosses(parseInt(e.target.value) || 0)} className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-rose-400 font-mono font-bold" />
                  </div>
                  <div className="col-span-2">
                    <label className="text-[10px] uppercase font-bold text-amber-400 block mb-1">Total EXP (Lvl {getPlayerLevel(adminEditExp).level})</label>
                    <input type="number" min="0" value={adminEditExp} onChange={(e) => setAdminEditExp(parseInt(e.target.value) || 0)} className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-amber-400 font-mono font-bold" />
                  </div>
                  <label className="col-span-2 flex items-center gap-3 px-3 py-2.5 bg-rose-950/40 border border-rose-500/30 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={adminEditIsAdmin}
                      disabled={editingUserRecord.uid === currentUid}
                      onChange={(e) => setAdminEditIsAdmin(e.target.checked)}
                      className="w-4 h-4 accent-rose-500"
                    />
                    <span className="text-xs font-bold text-rose-300">
                      Admin privileges
                      {editingUserRecord.uid === currentUid ? ' (you cannot remove your own)' : ''}
                    </span>
                  </label>
                </div>

                <div className="flex gap-3 justify-end pt-3 border-t border-slate-800">
                  <button type="button" onClick={() => setEditingUserRecord(null)} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold uppercase transition">
                    Cancel
                  </button>
                  <button type="submit" disabled={adminUpdateLoading} className="px-5 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg">
                    {adminUpdateLoading ? 'Saving...' : 'Apply Changes'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DELETE CONFIRMATION MODAL */}
      <AnimatePresence>
        {userToDelete && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-slate-900 border border-rose-500/40 rounded-3xl p-6 shadow-2xl max-w-sm w-full text-center">
              <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
              <h3 className="text-lg font-black text-white uppercase mb-1">Delete User?</h3>
              <p className="text-xs text-slate-400 mb-6">
                Are you sure you want to permanently delete <strong className="text-white">{userToDelete.username || 'Player'}</strong>?
              </p>
              <div className="flex gap-3">
                <button onClick={() => setUserToDelete(null)} className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl text-xs uppercase">
                  Cancel
                </button>
                <button onClick={confirmDeleteUser} className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-xl text-xs uppercase shadow-lg">
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* PROFILE PREVIEW MODAL */}
      <ProfileModal
        showProfileModal={showProfileModal}
        setShowProfileModal={setShowProfileModal}
        clickedProfile={clickedProfile}
      />
    </div>
  );
}

export default AdminConsole;
