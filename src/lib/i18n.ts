export type Language = 'en' | 'ar' | 'ph' | 'bn' | 'ja';

export interface Translations {
  play: string;
  stats: string;
  shop: string;
  friends: string;
  spin: string;
  settings: string;
  volume: string;
  music: string;
  gameSfx: string;
  reactions: string;
  touchUi: string;
  accept: string;
  reject: string;
  cancel: string;
  signIn: string;
  logOut: string;
  guestPlay: string;
  chooseColorAndPlay: string;
  chooseGame: string;
  hostOnline: string;
  joinRoom: string;
  hostCreateRoom: string;
  playNow: string;
  arenaSubtitle: string;
  joinKingdom: string;
  saveProgressDesc: string;
  doubleTokenBlock: string;
  requireKill: string;
  oneCoinOutside: string;
  rollAfterSix: string;
  languageLabel: string;
  inbox: string;
  newInvites: string;
  wallet: string;
  tasks: string;
  gifts: string;
  info: string;
  admin: string;
  menu: string;
  navigation: string;
  coins: string;
  inboxNotifications: string;
  pushNotifications: string;
  createRoom: string;
  joinRoomCode: string;
  playOffline: string;
  localVs: string;
}

export const translations: Record<Language, Translations> = {
  en: {
    play: "Play",
    stats: "Stats",
    shop: "Shop",
    friends: "Friends",
    spin: "Spin",
    settings: "Settings",
    volume: "Master Volume",
    music: "Music",
    gameSfx: "Game SFX",
    reactions: "Reactions",
    touchUi: "Touch UI",
    accept: "Accept",
    reject: "Reject",
    cancel: "Cancel",
    signIn: "Sign In",
    logOut: "Log Out",
    guestPlay: "Guest Play",
    chooseColorAndPlay: "Choose Color & Play",
    chooseGame: "Choose Game",
    hostOnline: "Host Online",
    joinRoom: "Join Room",
    hostCreateRoom: "Host / Create Room",
    playNow: "Play Now",
    arenaSubtitle: "Premium Multiplayer Arena",
    joinKingdom: "Join NJ Play Kingdom",
    saveProgressDesc: "Save your progress, connect with competitive friends, and claim exclusive colors.",
    doubleTokenBlock: "Double Token Safe Block",
    requireKill: "Require Kill to Enter Home",
    oneCoinOutside: "One Coin Outside Mode",
    rollAfterSix: "Roll after 6 inside board",
    languageLabel: "Language",
    inbox: "Inbox",
    newInvites: "Pending Game & Friend Invites",
    wallet: "Wallet",
    tasks: "Tasks",
    gifts: "Gifts",
    info: "Info",
    admin: "Admin",
    menu: "Menu",
    navigation: "Navigation",
    coins: "Coins",
    inboxNotifications: "Inbox Notifications",
    pushNotifications: "Push Notifications",
    createRoom: "Create Room",
    joinRoomCode: "Join Room",
    playOffline: "Play Offline",
    localVs: "Local VS"
  },
  ar: {
    play: "اللعب",
    stats: "الإحصائيات",
    shop: "المتجر",
    friends: "الأصدقاء",
    spin: "عجلة الحظ",
    settings: "الإعدادات",
    volume: "الصوت العام",
    music: "الموسيقى",
    gameSfx: "أصوات اللعبة",
    reactions: "التفاعلات",
    touchUi: "المؤثرات اللمسية",
    accept: "قبول",
    reject: "رفض",
    cancel: "إلغاء",
    signIn: "تسجيل الدخول",
    logOut: "تسجيل الخروج",
    guestPlay: "اللعب كضيف",
    chooseColorAndPlay: "اختر اللون والعب",
    chooseGame: "اختر اللعبة",
    hostOnline: "إنشاء غرفة",
    joinRoom: "انضمام لغرفة",
    hostCreateRoom: "استضافة / إنشاء غرفة",
    playNow: "العب الآن",
    arenaSubtitle: "ساحة ألعاب جماعية مميزة",
    joinKingdom: "انضم إلى مملكة NJ Play",
    saveProgressDesc: "احفظ تقدمك، وتواصل مع الأصدقاء المنافسين، واحصل على ألوان حصرية.",
    doubleTokenBlock: "مربع الأمان الثنائي للرموز",
    requireKill: "يتطلب قتل خصم لدخول المنزل",
    oneCoinOutside: "وضع عملة واحدة بالخارج",
    rollAfterSix: "رمي النرد مجدداً بعد الحصول على 6",
    languageLabel: "اللغة",
    inbox: "البريد الوارد",
    newInvites: "طلبات الأصدقاء ودعوات اللعب المعلقة",
    wallet: "المحفظة",
    tasks: "المهام",
    gifts: "الهدايا",
    info: "معلومات",
    admin: "الإدارة",
    menu: "القائمة",
    navigation: "التنقل",
    coins: "عملات",
    inboxNotifications: "إشعارات البريد الوارد",
    pushNotifications: "إشعارات الدفع",
    createRoom: "إنشاء غرفة",
    joinRoomCode: "الانضمام لغرفة",
    playOffline: "اللعب دون اتصال",
    localVs: "محلي"
  },
  ph: {
    play: "Maglaro",
    stats: "Mga Stats",
    shop: "Tindahan",
    friends: "Mga Kaibigan",
    spin: "Spin",
    settings: "Mga Setting",
    volume: "Lakas ng Tunog",
    music: "Musika",
    gameSfx: "SFX ng Laro",
    reactions: "Mga Reaksyon",
    touchUi: "Touch UI",
    accept: "Tanggapin",
    reject: "Tanggihan",
    cancel: "Kanselahin",
    signIn: "Mag-sign In",
    logOut: "Mag-log Out",
    guestPlay: "Laro bilang Bisita",
    chooseColorAndPlay: "Pumili ng Kulay at Maglaro",
    chooseGame: "Pumili ng Laro",
    hostOnline: "Mag-host Online",
    joinRoom: "Sumali sa Kwarto",
    hostCreateRoom: "Mag-host / Gumawa ng Kwarto",
    playNow: "Maglaro Na",
    arenaSubtitle: "Premium na Multiplayer Arena",
    joinKingdom: "Sumali sa NJ Play Kingdom",
    saveProgressDesc: "I-save ang iyong progreso, kumonekta sa mga kaibigan, at kumuha ng mga eksklusibong kulay.",
    doubleTokenBlock: "Dobleng Token Safe Block",
    requireKill: "Kailangan ng Kill para Makapasok sa Bahay",
    oneCoinOutside: "Isang Barya sa Labas Mode",
    rollAfterSix: "Mag-roll muli pagkatapos ng 6",
    languageLabel: "Wika",
    inbox: "Inbox",
    newInvites: "Mga Nakabinbing Imbitasyon",
    wallet: "Pitaka",
    tasks: "Mga Gawain",
    gifts: "Mga Regalo",
    info: "Impormasyon",
    admin: "Admin",
    menu: "Menu",
    navigation: "Nabigasyon",
    coins: "Coins",
    inboxNotifications: "Mga Notipikasyon sa Inbox",
    pushNotifications: "Push Notifications",
    createRoom: "Gumawa ng Kwarto",
    joinRoomCode: "Sumali sa Kwarto",
    playOffline: "Maglaro Offline",
    localVs: "Lokal VS"
  },
  bn: {
    play: "খেলুন",
    stats: "পরিসংখ্যান",
    shop: "দোকান",
    friends: "বন্ধুরা",
    spin: "স্পিন",
    settings: "সেটিংস",
    volume: "মাস্টার ভলিউম",
    music: "মিউজিক",
    gameSfx: "গেম সাউন্ড",
    reactions: "রিঅ্যাকশন",
    touchUi: "টাচ ইউআই",
    accept: "গ্রহণ করুন",
    reject: "প্রত্যাখ্যান",
    cancel: "বাতিল",
    signIn: "লগইন করুন",
    logOut: "লগআউট করুন",
    guestPlay: "গেস্ট প্লে",
    chooseColorAndPlay: "রঙ নির্বাচন করুন এবং খেলুন",
    chooseGame: "গেম নির্বাচন করুন",
    hostOnline: "অনলাইন হোস্ট করুন",
    joinRoom: "রুমে যোগ দিন",
    hostCreateRoom: "হোস্ট / রুম তৈরি করুন",
    playNow: "এখনই খেলুন",
    arenaSubtitle: "প্রিমিয়াম মাল্টিপ্লেয়ার এরিনা",
    joinKingdom: "NJ প্লে কিংডমে যোগ দিন",
    saveProgressDesc: "আপনার অগ্রগতি সংরক্ষণ করুন, বন্ধুদের সাথে সংযোগ করুন এবং বিশেষ রঙ সংগ্রহ করুন।",
    doubleTokenBlock: "ডাবল টোকেন নিরাপদ ব্লক",
    requireKill: "ঘরে প্রবেশের জন্য একটি কিল প্রয়োজন",
    oneCoinOutside: "একটি মুদ্রা বাইরে রাখার মোড",
    rollAfterSix: "বোর্ডে ৬ আসার পর আবার চালুন",
    languageLabel: "ভাষা",
    inbox: "ইনবক্স",
    newInvites: "অপেক্ষমান গেম ও বন্ধুত্বের আমন্ত্রণ",
    wallet: "ওয়ালেট",
    tasks: "কাজ",
    gifts: "উপহার",
    info: "তথ্য",
    admin: "অ্যাডমিন",
    menu: "মেনু",
    navigation: "নেভিগেশন",
    coins: "কয়েন",
    inboxNotifications: "ইনবক্স নোটিফিকেশন",
    pushNotifications: "পুশ নোটিফিকেশন",
    createRoom: "রুম তৈরি করুন",
    joinRoomCode: "রুমে যোগ দিন",
    playOffline: "অফলাইনে খেলুন",
    localVs: "লোকাল বনাম"
  },
  ja: {
    play: "プレイ",
    stats: "ステータス",
    shop: "ショップ",
    friends: "フレンド",
    spin: "スピン",
    settings: "設定",
    volume: "マスターボリューム",
    music: "音楽",
    gameSfx: "ゲーム効果音",
    reactions: "リアクション",
    touchUi: "タッチUI",
    accept: "承認",
    reject: "拒否",
    cancel: "キャンセル",
    signIn: "ログイン",
    logOut: "ログアウト",
    guestPlay: "ゲストプレイ",
    chooseColorAndPlay: "色を選んでプレイ",
    chooseGame: "ゲームを選ぶ",
    hostOnline: "オンラインでホスト",
    joinRoom: "ルームに参加",
    hostCreateRoom: "ホスト / ルーム作成",
    playNow: "今すぐプレイ",
    arenaSubtitle: "プレミアム・マルチプレイヤーアリーナ",
    joinKingdom: "NJ Play キングダムに参加",
    saveProgressDesc: "進行状況を保存して、ライバルのフレンドとつながり、限定カラーを手に入れよう。",
    doubleTokenBlock: "ダブルトークン・セーフブロック",
    requireKill: "ホームに入るにはキルが必要",
    oneCoinOutside: "ワンコイン・アウトサイドモード",
    rollAfterSix: "6が出たらもう一度振る",
    languageLabel: "言語",
    inbox: "受信箱",
    newInvites: "保留中のゲーム・フレンド招待",
    wallet: "ウォレット",
    tasks: "タスク",
    gifts: "ギフト",
    info: "情報",
    admin: "管理者",
    menu: "メニュー",
    navigation: "ナビゲーション",
    coins: "コイン",
    inboxNotifications: "受信箱の通知",
    pushNotifications: "プッシュ通知",
    createRoom: "ルーム作成",
    joinRoomCode: "ルームに参加",
    playOffline: "オフラインでプレイ",
    localVs: "ローカル対戦"
  }
};

export function getLanguage(): Language {
  if (typeof window !== 'undefined') {
    const lang = localStorage.getItem('nj_play_lang') as Language;
    if (lang && translations[lang]) {
      return lang;
    }
    // v1.2.17: no stored choice yet — default to Japanese for
    // Japanese browsers, so first-time players in Japan see 日本語
    // without opening Settings. Any stored choice always wins.
    if (typeof navigator !== 'undefined' && (navigator.language || '').toLowerCase().startsWith('ja')) {
      return 'ja';
    }
  }
  return 'en';
}

export function setLanguage(lang: Language): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('nj_play_lang', lang);
    window.dispatchEvent(new Event('languagechange'));
  }
}
