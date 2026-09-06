import { Howl, Howler } from 'howler';
// Web Audio API procedural sound system for Ludo King / Royale


// main sounds 

// @ts-ignore
import winnerMp3 from '../assets/gamesounds/winner.mp3';
// @ts-ignore
import fireworksMp3 from '../assets/gamesounds/fireworks.mp3';
// @ts-ignore
import turnMp3 from '../assets/gamesounds/playerturn.mp3';
// @ts-ignore
import drawMp3 from '../assets/gamesounds/draw.mp3';
// @ts-ignore
import lobbyMp3 from '../assets/gamesounds/lobby.mp3';
// @ts-ignore
import timingMp3 from '../assets/gamesounds/timesup.mp3';
// @ts-ignore
import touchMp3 from '../assets/gamesounds/touch.mp3';



//stickers sounds 


// @ts-ignore
import angryMp3 from '../assets/gamesounds/angry.mp3';
// @ts-ignore
import chickenMp3 from '../assets/gamesounds/chicken.mp3';
// @ts-ignore
import laughMp3 from '../assets/gamesounds/laugh.mp3';
// @ts-ignore
import shockMp3 from '../assets/gamesounds/shock.mp3';
// @ts-ignore
import splatMp3 from '../assets/gamesounds/splat.mp3';
// @ts-ignore
import honkMp3 from '../assets/gamesounds/honk.mp3';
// @ts-ignore
import coolMp3 from '../assets/gamesounds/cool.mp3';
// @ts-ignore
import cryMp3 from '../assets/gamesounds/cry.mp3';




// snakes & ladders sounds
// @ts-ignore
import snakeMp3 from '../assets/gamesounds/snake.mp3';
// @ts-ignore
import ladderMp3 from '../assets/gamesounds/ladder.mp3';

// ludo sounds 

// @ts-ignore
import coinMoveMp3 from '../assets/gamesounds/coin_move.mp3';

// @ts-ignore
import diceRollMp3 from '../assets/gamesounds/dice_roll.mp3';
// @ts-ignore
import homeMp3 from '../assets/gamesounds/home.mp3';

// @ts-ignore
import kickCoinMp3 from '../assets/gamesounds/kick_coin.mp3';

// @ts-ignore
import starMp3 from '../assets/gamesounds/star.mp3';




import { safeStorage } from './storage';

let globalVolume = 1.0;
let globalMuted = false;
let lobbyAudioEl: Howl | null = null;

let soundConfig = {
  music: true,
  game: true,
  sticker: true,
  ui: true
};

// Initialize from local storage to ensure settings persist
try {
  if (typeof window !== 'undefined') {
    const savedConfig = safeStorage.getItem('ludo_sound_config');
    if (savedConfig) {
      soundConfig = { ...soundConfig, ...JSON.parse(savedConfig) };
    }
    const savedVol = safeStorage.getItem('ludo_global_volume');
    if (savedVol !== null) {
      globalVolume = Math.max(0, Math.min(1, parseFloat(savedVol)));
    }
    const savedMuted = safeStorage.getItem('ludo_global_muted');
    if (savedMuted !== null) {
      globalMuted = savedMuted === 'true';
    }
  }
} catch (e) {}

export function getSoundConfig() {
  return soundConfig;
}

export function setSoundConfig(key: keyof typeof soundConfig, val: boolean) {
  soundConfig[key] = val;
  if (typeof window !== 'undefined') {
    try {
      safeStorage.setItem('ludo_sound_config', JSON.stringify(soundConfig));
    } catch (e) {}
  }
  if (key === 'music') {
    if (!val) {
      stopLobbyMusic();
    } else {
      updateLobbyMusicVolume();
      playLobbyMusic();
    }
  }
  updateAllAudioVolumes();
}

function updateAllAudioVolumes() {
  const vol = getFinalVolume();
  Howler.volume(vol);
}

// Ensure the initial Howler state matches the persisted preferences on module load
try {
  updateAllAudioVolumes();
} catch (e) {}

function shouldPlay(category: keyof typeof soundConfig) {
  const finalVolume = getFinalVolume();
  const allowed = !globalMuted && finalVolume > 0.01 && soundConfig[category];
  console.log('[Audio] shouldPlay called for category:', category, '| globalMuted:', globalMuted, '| finalVolume:', finalVolume, '| categoryConfig:', soundConfig[category], '| -> RESULT:', allowed);
  return allowed;
}

export function getVolume() {
  return globalVolume;
}

export function setVolume(vol) {
  globalVolume = Math.max(0, Math.min(1, vol));
  if (typeof window !== 'undefined') {
    try {
      safeStorage.setItem('ludo_global_volume', globalVolume.toString());
    } catch (e) {}
  }
  updateAllAudioVolumes();
}

export function isMuted() {
  return globalMuted;
}

export function setMuted(muted) {
  globalMuted = muted;
  if (typeof window !== 'undefined') {
    try {
      safeStorage.setItem('ludo_global_muted', globalMuted.toString());
    } catch (e) {}
  }
  updateAllAudioVolumes();
}

function getFinalVolume() {
  return globalMuted ? 0 : globalVolume;
}

export function resumeAudioContext() {
  if (Howler.ctx) {
    console.log('[Audio] resumeAudioContext - Howler.ctx.state before resume:', Howler.ctx.state);
    if (Howler.ctx.state === 'suspended') {
      Howler.ctx.resume()
        .then(() => console.log('[Audio] resumeAudioContext - Howler.ctx.state after successful resume:', Howler.ctx.state))
        .catch(e => console.warn('[Audio] resume error:', e));
    }
  } else {
    console.log('[Audio] resumeAudioContext - Howler.ctx is undefined');
  }
}


function unwrapSrc(src: any): string {
  const result = (() => {
    if (src && typeof src === 'object') {
      if (src.default) return src.default;
      if (typeof src.toString === 'function') return src.toString();
    }
    return src || '';
  })();
  console.log('[Audio] unwrapSrc input:', src, '| output:', result);
  return result;
}

const howls: Record<string, Howl> = {};

function getHowl(src: any, loop: boolean = false) {
  const cleanSrc = unwrapSrc(src);
  if (!howls[cleanSrc]) {
    const urlWithoutQuery = cleanSrc.split('?')[0].split('#')[0];
    const isWav = cleanSrc.includes('data:audio/wav') || urlWithoutQuery.endsWith('.wav');
    const isMp3 = cleanSrc.includes('data:audio/mp3') || cleanSrc.includes('data:audio/mpeg') || urlWithoutQuery.endsWith('.mp3');
    
    const format = isWav ? ['wav'] : (isMp3 ? ['mp3'] : undefined);
    
    console.log('[Audio] Creating new Howl instance for:', cleanSrc.slice(0, 80), '| format:', format, '| loop:', loop);
    const config: any = {
      src: [cleanSrc],
      loop: loop,
      preload: true,
      onload: () => {
        console.log('[Audio][onload] Successfully loaded/cached sound:', cleanSrc.slice(0, 80));
      },
      onloaderror: (id: any, error: any) => {
        console.warn('[Audio][onloaderror] Error loading/preloading sound:', cleanSrc.slice(0, 80), '| id:', id, '| error:', error);
      },
      onplay: (id: any) => {
        console.log('[Audio][onplay] Fired for:', cleanSrc.slice(0, 80), '| id:', id);
      },
      onplayerror: (id: any, error: any) => {
        console.warn('[Audio][onplayerror] Error playing sound:', cleanSrc.slice(0, 80), '| id:', id, '| error:', error);
        resumeAudioContext();
      }
    };

    if (format) {
      config.format = format;
    }

    howls[cleanSrc] = new Howl(config);
  } else {
    console.log('[Audio] Reusing existing Howl instance for:', cleanSrc.slice(0, 80), '| current state:', howls[cleanSrc].state());
  }
  return howls[cleanSrc];
}

export class RobustAudioPlayer {
  public src: string;
  public customVolumeMultiplier: number;
  public category: keyof typeof soundConfig;
  public loop: boolean;
  public howlId: number | null = null;
  public howlInst: Howl | null = null;

  constructor(src: any, customVolumeMultiplier: number = 1, category: keyof typeof soundConfig = 'ui', loop: boolean = false) {
    this.src = unwrapSrc(src);
    this.customVolumeMultiplier = customVolumeMultiplier;
    this.category = category;
    this.loop = loop;
  }

  get currentTime() {
    if (this.howlInst && this.howlId !== null) return this.howlInst.seek(this.howlId) as number;
    return 0;
  }

  set currentTime(val: number) {
    if (this.howlInst && this.howlId !== null) {
      this.howlInst.seek(val, this.howlId);
    }
  }

  play() {
    resumeAudioContext();
    const isAllowed = shouldPlay(this.category);
    console.log('[Audio] RobustAudioPlayer.play() called for:', this.src.slice(0, 80), '| category:', this.category, '| allowed:', isAllowed);
    if (!isAllowed) return this;
    const localVol = this.customVolumeMultiplier;
    
    this.howlInst = getHowl(this.src, this.loop);
    console.log('[Audio] RobustAudioPlayer.play() - Howl state before playing:', this.howlInst.state());
    this.howlId = this.howlInst.play();
    console.log('[Audio] RobustAudioPlayer.play() - Howl.play() returned ID:', this.howlId, 'for src:', this.src.slice(0, 80));
    this.howlInst.volume(localVol, this.howlId);

    return this;
  }

  pause() {
    if (this.howlInst && this.howlId !== null) {
      this.howlInst.pause(this.howlId);
    }
  }

  stop() {
    if (this.howlInst && this.howlId !== null) {
      this.howlInst.stop(this.howlId);
    }
  }
}

function playMp3(src: any, customVolumeMultiplier = 1, category: keyof typeof soundConfig = 'ui', loop = false) {
  const cleanSrc = unwrapSrc(src);
  if (!shouldPlay(category)) return null;
  const player = new RobustAudioPlayer(cleanSrc, customVolumeMultiplier, category, loop);
  player.play();
  return player;
}

export function playDiceRollSound() { playMp3(diceRollMp3, 1.0, 'game'); }
let activeMoveSoundPlayer: RobustAudioPlayer | null = null;
let activeLadderSoundPlayer: RobustAudioPlayer | null = null;
let activeSnakeSoundPlayer: RobustAudioPlayer | null = null;

export function stopMoveSound() {
  if (activeMoveSoundPlayer) {
    activeMoveSoundPlayer.stop();
    activeMoveSoundPlayer = null;
  }
}

export function stopLadderSound() {
  if (activeLadderSoundPlayer) {
    activeLadderSoundPlayer.stop();
    activeLadderSoundPlayer = null;
  }
}

export function stopSnakeSound() {
  if (activeSnakeSoundPlayer) {
    activeSnakeSoundPlayer.stop();
    activeSnakeSoundPlayer = null;
  }
}

export function stopAllSnakesSounds() {
  stopMoveSound();
  stopLadderSound();
  stopSnakeSound();
}

export function playMoveSound() {
  stopAllSnakesSounds();
  activeMoveSoundPlayer = playMp3(coinMoveMp3, 0.95, 'game');
  return activeMoveSoundPlayer;
}
export function playStepWalkingSound(stepsCount) {
  if (!shouldPlay('game') || stepsCount <= 0) return;
  for (let i = 0; i < stepsCount; i++) {
    setTimeout(() => { playMp3(coinMoveMp3, 0.7, 'game'); }, i * 200);
  }
}
export function playHomeSound() { playMp3(homeMp3, 1.0, 'game'); }
export function playCaptureSound() { playMp3(kickCoinMp3, 1.0, 'game'); }
export function playStartLaunchSound() { playMp3(starMp3, 0.9, 'game'); }
export function playFunnyLaughSound() { console.log('laughMp3 src:', laughMp3); playMp3(laughMp3, 1.0, 'sticker'); }
export function playFunnyAngrySound() { playMp3(angryMp3, 1.0, 'sticker'); }
export function playFunnyCryingSound() { playMp3(cryMp3, 1.0, 'sticker'); }
export function playFunnyShockedSound() { playMp3(shockMp3, 1.0, 'sticker'); }
export function playFunnyCoolSound() { playMp3(coolMp3, 1.0, 'sticker'); }
export function playFunnyHonkSound() { playMp3(honkMp3, 1.0, 'sticker'); }
export function playFunnySplatSound() { playMp3(splatMp3, 1.0, 'sticker'); }
export function playFunnyChickenSound() { playMp3(chickenMp3, 1.0, 'sticker'); }

export function playFunnySound(type) {
  console.log('[Audio] playFunnySound called with type:', type);
  if (!shouldPlay('sticker')) return;
  switch (type) {
    case 'laugh': playFunnyLaughSound(); break;
    case 'angry': playFunnyAngrySound(); break;
    case 'cry': playFunnyCryingSound(); break;
    case 'shock': playFunnyShockedSound(); break;
    case 'cool': playFunnyCoolSound(); break;
    case 'honk': playFunnyHonkSound(); break;
    case 'splat': playFunnySplatSound(); break;
    case 'chicken': playFunnyChickenSound(); break;
    default: break;
  }
}

export function playGameStartSound() { playMp3(winnerMp3, 0.8, 'ui'); }
export function playFireworksSound(loop = false) { return playMp3(fireworksMp3, 0.8, 'game', loop); }
export function playDrawSound() { return playMp3(drawMp3, 0.8, 'ui'); }
export function playMyTurnSound() { playMp3(turnMp3, 0.9, 'game'); }

export function playMessageChime() { playMp3(starMp3, 0.9, 'ui'); }
export function setSoundtrack(trackName) {}
export function playMenuClickSound() { playMp3(touchMp3, 0.85, 'ui'); }
export function playLobbyJoinSound() { playMp3(starMp3, 1.0, 'ui'); }
export function playLobbyLeaveSound() { playMp3(touchMp3, 0.7, 'ui'); }
export function playHeartbeatSound() { playMp3(timingMp3, 0.7, 'ui'); }

export function playLobbyMusic() {
  console.log('[Audio] playLobbyMusic called. globalMuted:', globalMuted, 'volume:', getFinalVolume());
  if (globalMuted || getFinalVolume() <= 0.01 || !shouldPlay('music')) {
    stopLobbyMusic();
    return;
  }
  if (!lobbyAudioEl) {
    const cleanLobbyMp3 = unwrapSrc(lobbyMp3);
    const urlWithoutQuery = cleanLobbyMp3.split('?')[0].split('#')[0];
    const isWav = cleanLobbyMp3.includes('data:audio/wav') || urlWithoutQuery.endsWith('.wav');
    const format = isWav ? ['wav'] : ['mp3'];

    lobbyAudioEl = new Howl({
      src: [cleanLobbyMp3],
      loop: true,
      html5: false,
      volume: 0.4,
      format: format
    });
  }
  if (!lobbyAudioEl.playing()) {
    lobbyAudioEl.play();
  }
}

export function stopLobbyMusic() {
  if (lobbyAudioEl) {
    lobbyAudioEl.stop();
  }
}

export function updateLobbyMusicVolume() {
  if (lobbyAudioEl) {
    // Volume is scaled globally by Howler.volume() but we can set local volume to 0.4
    lobbyAudioEl.volume(0.4);
  }
}

export function triggerClaimSound() { playMp3(starMp3, 1.0, 'ui'); }
export function playNotificationSound() { playMp3(touchMp3, 0.9, 'ui'); }
export function playWheelTickSound() { playMp3(touchMp3, 0.7, 'ui'); }
export function playLuckyWinFanfareSound() { playMp3(starMp3, 1.0, 'ui'); }
export function playLadderSound() {
  stopAllSnakesSounds();
  activeLadderSoundPlayer = playMp3(ladderMp3, 1.0, 'game');
  return activeLadderSoundPlayer;
}
export function playSnakeSound() {
  stopAllSnakesSounds();
  activeSnakeSoundPlayer = playMp3(snakeMp3, 1.0, 'game');
  return activeSnakeSoundPlayer;
}

export function playTimingSound() {
  if (!shouldPlay('ui')) return;
  const finalVol = getFinalVolume();
  if (finalVol <= 0.01) return;
  const howl = getHowl(timingMp3, false);
  const id = howl.play();
  howl.volume(finalVol, id);
}




// ==========================================
// GAME SPECIFIC SOUND SECTIONS
// ==========================================

// --- XOX / TICTACTOE ---
export function playXoxMoveSound() { playMp3(touchMp3, 1.0, 'game'); }

// --- CHESS MATCH ---
export function playChessMoveSound() { playMp3(touchMp3, 1.0, 'game'); }
export function playChessCaptureSound() { playMp3(kickCoinMp3, 1.0, 'game'); }
export function playChessCheckSound() { playMp3(shockMp3, 0.9, 'game'); }
export function playChessCheckmateSound() { playMp3(winnerMp3, 1.0, 'ui'); }

// --- CHECKERS GAME ---
export function playCheckersMoveSound() { playMp3(touchMp3, 1.0, 'game'); }

// --- OTHELLO / REVERSI ---
export function playReversiMoveSound() { playMp3(touchMp3, 1.0, 'game'); }

// --- DOTS AND BOXES ---
export function playDotsMoveSound() { playMp3(touchMp3, 1.0, 'game'); }

// --- GOMOKU (FIVE-IN-A-ROW) ---
export function playGomokuMoveSound() { playMp3(touchMp3, 1.0, 'game'); }

// --- MEMORY MATCH ---
export function playMemoryMoveSound() { playMp3(touchMp3, 1.0, 'game'); }

// --- CONNECT 4 ---
export function playConnect4MoveSound() { playMp3(touchMp3, 1.0, 'game'); }

// --- SNAKES & LADDERS ---
export function playSnakesMoveSound() { playMp3(touchMp3, 1.0, 'game'); }

// ==========================================
// AUTOMATIC BROWSER AUDIO CONTEXT UNLOCKER
// ==========================================
if (typeof window !== 'undefined') {
  const unlockAudio = () => {
    console.log('[Audio] User interaction detected. Force-unlocking audio engine...');
    
    // 1. Resume Howler Audio Context
    if (Howler && Howler.ctx) {
      if (Howler.ctx.state === 'suspended') {
        Howler.ctx.resume().then(() => {
          console.log('[Audio] Howler Web Audio Context resumed successfully');
        }).catch((err) => {
          console.warn('[Audio] Failed to resume Howler Web Audio Context:', err);
        });
      } else {
        console.log('[Audio] Howler context state is already:', Howler.ctx.state);
      }
    }

    // Play/resume lobby music if it was already initialized and allowed to play
    if (lobbyAudioEl && !lobbyAudioEl.playing() && shouldPlay('music')) {
      console.log('[Audio] User interaction detected. Forcing lobby music play.');
      lobbyAudioEl.play();
    }
    
    // 2. Play a standard Web Audio API Oscillator sound to satisfy iframe / browser permissions
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        const nativeCtx = new AudioContextClass();
        if (nativeCtx.state === 'suspended') {
          nativeCtx.resume();
        }
        const osc = nativeCtx.createOscillator();
        const gain = nativeCtx.createGain();
        osc.connect(gain);
        gain.connect(nativeCtx.destination);
        
        // Play an extremely quiet sub-millisecond synth tick
        gain.gain.setValueAtTime(0.0001, nativeCtx.currentTime);
        osc.frequency.setValueAtTime(100, nativeCtx.currentTime);
        osc.start(nativeCtx.currentTime);
        osc.stop(nativeCtx.currentTime + 0.05);
        console.log('[Audio] Native Web Audio Context synthesizer tick played');
      }
    } catch (e) {
      console.warn('[Audio] Native Web Audio synth trigger failed:', e);
    }

    // 3. Play a silent mp3 via Howler to trigger mobile safari / iframe layout gesture responses
    try {
      const silentMp3 = 'data:audio/mp3;base64,SUQzBAAAAAAAAFRYWFgAAAASAAADbWFqb3JfYnJhbmQAbXA0MgBUWFhYAAAAEgAAA21pbm9yX3ZlcnNpb24AMABUWFhYAAAAHAAAA2NvbXBhdGlibGVfYnJhbmRzAGlzb21tcDQyAFRTU0UAAAAPAAADTGF2ZDU4LjI5LjEwMAAAAAAAAAAAAAAA//uQZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAACAAACfH9/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f35+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+f//////////8AAAA5bWVkaWFpbmZvX2NsaXBfaW5mbwAcbXA0YV9zeW5jX2ZyYW1lX2NvdW50ADEAMTkzOQD/uUZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHBsdWdpbl9pbmZvAB1jbXA9bXA0bGF0bSxtdXg9bXA0bGF0bSxkZWM9AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/7kmRAAAAAAAAAbS83YAEAADg0h7uQAn8H//////////+BIAAAAd0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/uSZGAAAAAAAAsC6H4AEAAODSHu5ACf8gAAAAnbAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/7kmRkAAAAAAAAsDSH4AEAAODSHu5ACf8gAAAAnbAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/uSZGQAAAAAAAAsDSH4AEAAODSHu5ACf8gAAAAnbAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/';
      const unlockHowl = new Howl({
        src: [silentMp3],
        format: ['mp3'],
        volume: 0.01,
        onload: () => {
          unlockHowl.play();
          console.log('[Audio] Silent mp3 unlock sound triggered');
        },
        onloaderror: (id, err) => {
          console.warn('[Audio] Silent mp3 load failed:', err);
        }
      });
    } catch (e) {
      console.warn('[Audio] Failed to execute silent mp3 trigger:', e);
    }

    // Clean up event listeners after first user interaction
    window.removeEventListener('click', unlockAudio);
    window.removeEventListener('mousedown', unlockAudio);
    window.removeEventListener('pointerdown', unlockAudio);
    window.removeEventListener('touchstart', unlockAudio);
    window.removeEventListener('keydown', unlockAudio);
  };

  window.addEventListener('click', unlockAudio);
  window.addEventListener('mousedown', unlockAudio);
  window.addEventListener('pointerdown', unlockAudio);
  window.addEventListener('touchstart', unlockAudio);
  window.addEventListener('keydown', unlockAudio);
}

export function preloadAllSounds() {
  try {
    const soundsToPreload = [
      angryMp3, chickenMp3, laughMp3, shockMp3, splatMp3, honkMp3, coolMp3, cryMp3,
      winnerMp3, fireworksMp3, turnMp3, drawMp3, lobbyMp3, timingMp3, touchMp3
    ];
    soundsToPreload.forEach(src => {
      if (src) {
        try {
          getHowl(src);
        } catch (e) {
          console.warn("Preload sound failed for src:", src, e);
        }
      }
    });
  } catch (err) {
    console.warn("preloadAllSounds error:", err);
  }
}
