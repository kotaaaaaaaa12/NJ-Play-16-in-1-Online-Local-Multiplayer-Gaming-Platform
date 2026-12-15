import { useEffect, useState } from 'react';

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
  achievementsQuests: string;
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
  admin_active: string;
  admin_activeTablesLabel: string;
  admin_all: string;
  admin_anonymous: string;
  admin_applyChanges: string;
  admin_broadcast: string;
  admin_broadcastPlaceholder: string;
  admin_closed: string;
  admin_confirmDeleteRoom: string;
  admin_confirmForceLogout: string;
  admin_confirmForceLogoutAll: string;
  admin_confirmPurgeRooms: string;
  admin_confirmPurgeTables: string;
  admin_consoleTitle: string;
  admin_controlsTitle: string;
  admin_dbEngine: string;
  admin_defaultPlayer: string;
  admin_defaultPrice: string;
  admin_delete: string;
  admin_deleteUserConfirmPost: string;
  admin_deleteUserConfirmPre: string;
  admin_deleteUserTitle: string;
  admin_diceControllerInit: string;
  admin_editing: string;
  admin_errDeleteRoom: string;
  admin_errDeleteRooms: string;
  admin_errDeleteUser: string;
  admin_errForceLogout: string;
  admin_errForceLogoutAll: string;
  admin_errLoadRooms: string;
  admin_errLoadSettings: string;
  admin_errLoadUsers: string;
  admin_errSaveSettings: string;
  admin_errUpdateUser: string;
  admin_findNumberHelper: string;
  admin_forceDicePanel: string;
  admin_forcePauseAll: string;
  admin_gameHelpers: string;
  admin_globalActions: string;
  admin_globalActionsDesc: string;
  admin_globalGameState: string;
  admin_inactive: string;
  admin_labelCoins: string;
  admin_labelExp: string;
  admin_labelLosses: string;
  admin_labelUsername: string;
  admin_labelWins: string;
  admin_levelShort: string;
  admin_liveConsole: string;
  admin_loadingPlayers: string;
  admin_logoutAllDispatched: string;
  admin_logoutDispatched: string;
  admin_lossesShort: string;
  admin_memoryPeekInit: string;
  admin_memoryWatch: string;
  admin_networkEngine: string;
  admin_noHelpersForGame: string;
  admin_noPlayersMatch: string;
  admin_noRooms: string;
  admin_off: string;
  admin_on: string;
  admin_online: string;
  admin_opened: string;
  admin_pause: string;
  admin_pausePlayer: string;
  admin_privileges: string;
  admin_privilegesSelf: string;
  admin_purgeRooms: string;
  admin_purgeTables: string;
  admin_realtimeSync: string;
  admin_refresh: string;
  admin_refreshTitle: string;
  admin_resumeAll: string;
  admin_resynced: string;
  admin_roomClosed: string;
  admin_roomCode: string;
  admin_roomsPurged: string;
  admin_saveSettings: string;
  admin_saving: string;
  admin_scanningTables: string;
  admin_searchPlaceholder: string;
  admin_serverHealth: string;
  admin_settingsHeading: string;
  admin_settingsSaved: string;
  admin_showingPost: string;
  admin_showingPre: string;
  admin_skinBoard: string;
  admin_skinBorder: string;
  admin_skinChess: string;
  admin_skinChessBoard: string;
  admin_skinCoin: string;
  admin_skinDice: string;
  admin_skinPrices: string;
  admin_skinPricesDesc: string;
  admin_skinShogi: string;
  admin_skinShogiBoard: string;
  admin_skinThemes: string;
  admin_startingCoins: string;
  admin_statCoins: string;
  admin_statPlayers: string;
  admin_statRooms: string;
  admin_statWins: string;
  admin_tabOverview: string;
  admin_tabRooms: string;
  admin_tabSettings: string;
  admin_tabUsers: string;
  admin_terminateSessions: string;
  admin_thActions: string;
  admin_thCloseTable: string;
  admin_thGameMode: string;
  admin_thPerformance: string;
  admin_thPlayer: string;
  admin_thPlayers: string;
  admin_playerLeft: string;
  admin_roomStatusWaiting: string;
  admin_roomStatusPlaying: string;
  admin_roomStale: string;
  admin_roomUpdated: string;
  admin_thRole: string;
  admin_thRoomCode: string;
  admin_thStatusBet: string;
  admin_thisGame: string;
  admin_title: string;
  admin_titleDeletePlayer: string;
  admin_titleEditPlayer: string;
  admin_titleForceLogout: string;
  admin_titleForceTerminateRoom: string;
  admin_topCoins: string;
  admin_unpause: string;
  admin_userDeleted: string;
  admin_userUpdated: string;
  admin_versionTag: string;
  admin_winsShort: string;
  arcade_activePlayer: string;
  arcade_aiBot: string;
  arcade_aiBotName: string;
  arcade_back: string;
  arcade_botLevel: string;
  arcade_botOpponents: string;
  arcade_botThinking: string;
  arcade_clearStats: string;
  arcade_computerBot: string;
  arcade_currentTurn: string;
  arcade_diffEasy: string;
  arcade_diffHard: string;
  arcade_diffMedium: string;
  arcade_drawResult: string;
  arcade_draws: string;
  arcade_eventLogs: string;
  arcade_exitArena: string;
  arcade_goalTile: string;
  arcade_human: string;
  arcade_ladderStart: string;
  arcade_launch: string;
  arcade_launchArena: string;
  arcade_legendLadders: string;
  arcade_legendSnakes: string;
  arcade_logExact: string;
  arcade_logLadder: string;
  arcade_logMoved: string;
  arcade_logSnake: string;
  arcade_logStarted: string;
  arcade_logWelcome: string;
  arcade_nBots: string;
  arcade_newRace: string;
  arcade_noBots: string;
  arcade_numPlayers: string;
  arcade_oWins: string;
  arcade_oneBot: string;
  arcade_passPlay: string;
  arcade_playAgain: string;
  arcade_playerName: string;
  arcade_playerO: string;
  arcade_playerOf: string;
  arcade_playerXYou: string;
  arcade_playersBtn: string;
  arcade_resetBoard: string;
  arcade_rollDice: string;
  arcade_rolling: string;
  arcade_roundConcluded: string;
  arcade_selectMode: string;
  arcade_sessionScores: string;
  arcade_snakeStart: string;
  arcade_snakesDesc: string;
  arcade_snakesPlayers: string;
  arcade_snakesSetup: string;
  arcade_snakesSetupDesc: string;
  arcade_startRace: string;
  arcade_startTile: string;
  arcade_subtitleMenu: string;
  arcade_tilePosition: string;
  arcade_title: string;
  arcade_vsAi: string;
  arcade_winResult: string;
  arcade_winnerText: string;
  arcade_winnerTitle: string;
  arcade_xWins: string;
  arcade_xoxDesc: string;
  arcade_xoxPlayers: string;
  arcade_xoxSetup: string;
  arcade_xoxSetupDesc: string;
  auth_adminPassword: string;
  auth_confirmPassword: string;
  auth_createAccount: string;
  auth_loginDesc: string;
  auth_logoutDesc: string;
  auth_logoutTitle: string;
  auth_password: string;
  auth_signInRegister: string;
  auth_signUp: string;
  auth_title: string;
  auth_usernameHint: string;
  auth_usernameId: string;
  badge_champion: string;
  badge_cosmicEmperor: string;
  badge_elite: string;
  badge_equipped: string;
  badge_expert: string;
  badge_gamesRequired: string;
  badge_grandmaster: string;
  badge_joinedRookie: string;
  badge_knight: string;
  badge_legendary: string;
  badge_master: string;
  badge_pro: string;
  badge_progressGames: string;
  badge_requiresMatches: string;
  badge_rookie: string;
  badge_skilled: string;
  badge_supremeGod: string;
  badge_unlockDesc: string;
  badge_veteran: string;
  badge_warrior: string;
  badge_welcome: string;
  badge_welcomeDesc: string;
  board_bingoJoinToGetCard: string;
  board_bingoSpectating: string;
  chat_cat_endgame: string;
  chat_cat_friendly: string;
  chat_cat_hype: string;
  chat_cat_tactics: string;
  chat_closeChat: string;
  chat_empty: string;
  chat_msg_closeMatch: string;
  chat_msg_gg: string;
  chat_msg_goodLuck: string;
  chat_msg_haveFun: string;
  chat_msg_hello: string;
  chat_msg_hurryUp: string;
  chat_msg_letsGo: string;
  chat_msg_myBad: string;
  chat_msg_niceMove: string;
  chat_msg_proGamer: string;
  chat_msg_rematch: string;
  chat_msg_thanks: string;
  chat_msg_thinking: string;
  chat_msg_unbelievable: string;
  chat_msg_victoryMine: string;
  chat_msg_wellPlayed: string;
  chat_placeholder: string;
  chat_quickTitle: string;
  chat_roomTitle: string;
  chat_send: string;
  chat_you: string;
  colorBlue: string;
  colorGreen: string;
  colorRed: string;
  colorYellow: string;
  color_blue: string;
  color_green: string;
  color_red: string;
  color_yellow: string;
  common_adminPanel: string;
  common_anonymous: string;
  common_anotherPlayer: string;
  common_backToGames: string;
  common_close: string;
  common_closeModal: string;
  common_copyUid: string;
  common_country: string;
  common_current: string;
  common_delete: string;
  common_done: string;
  common_equipped: string;
  common_friend: string;
  common_goBack: string;
  common_leaderboard: string;
  common_level: string;
  common_levelShort: string;
  common_loadingInfo: string;
  common_loadingNjPlay: string;
  common_loadingRealm: string;
  common_loadingStore: string;
  common_locked: string;
  common_losses: string;
  common_matches: string;
  common_njPlayLogo: string;
  common_notifications: string;
  common_played: string;
  common_player: string;
  common_profile: string;
  common_progress: string;
  common_refresh: string;
  common_removing: string;
  common_rollNow: string;
  common_saving: string;
  common_unlocked: string;
  common_userLabel: string;
  common_wins: string;
  common_winsCount: string;
  common_you: string;
  common_youSuffix: string;
  confirm_deleteUser: string;
  confirm_forceLogout: string;
  confirm_forceLogoutAll: string;
  confirm_removeFriend: string;
  error_acceptFriend: string;
  error_adminPasswordRequired: string;
  error_adminRequired: string;
  error_adminUpdateFailed: string;
  error_alreadyClaimed: string;
  error_alreadyFriends: string;
  error_alreadyOwned: string;
  error_avatarFormat: string;
  error_avatarTooBig: string;
  error_cancelFriendFailed: string;
  error_cannotAddSelf: string;
  error_cannotGiftSelf: string;
  error_cannotPassReversi: string;
  error_cannotRejoin: string;
  error_botEntryFee: string;
  error_botRoomFull: string;
  error_botRoomIdRequired: string;
  error_challengeFailed: string;
  error_checkersNoPiece: string;
  error_checkersNotYours: string;
  error_chessFenInvalid: string;
  error_claimFailed: string;
  error_connect4Full: string;
  error_createRoomFailed: string;
  error_soloFailed: string;
  error_currentPasswordRequired: string;
  error_currentPasswordWrong: string;
  error_deleteRoomsPrefix: string;
  error_deleteUserFailed: string;
  error_diceAlreadyRolled: string;
  error_fetchPlayers: string;
  error_forceLogoutAllFailed: string;
  error_forceLogoutFailed: string;
  error_friendSelf: string;
  error_gameFinished: string;
  error_gameFinished2: string;
  error_gameStarted: string;
  error_giftFailed: string;
  error_goOccupied: string;
  error_gomokuOccupied: string;
  error_invalidPlayerId: string;
  error_illegalCheckers: string;
  error_illegalGoSuicide: string;
  error_illegalReversi: string;
  error_insufficientCoins: string;
  error_insufficientMoney: string;
  error_internal: string;
  error_invalidAdminPassword: string;
  error_invalidChessSquare: string;
  error_invalidCredentials: string;
  error_loginRequired: string;
  error_loginToChallenge: string;
  error_loginToSendFriend: string;
  error_newPasswordShort: string;
  error_newPasswordShortClient: string;
  error_notFound: string;
  error_notInProgress: string;
  error_notParticipant: string;
  error_notParticipant2: string;
  error_notYourTurn: string;
  error_onlyHostReset: string;
  error_onlyHostStart: string;
  error_passwordLength: string;
  error_passwordMismatch: string;
  error_passwordShort: string;
  error_passwordShortClient: string;
  error_pleaseRetry: string;
  error_profileSaveFailed: string;
  error_purchaseFailed: string;
  error_refreshFriendsFailed: string;
  error_removeFriendFailed: string;
  error_requestAlreadySent: string;
  error_requestFailed: string;
  error_reversiOccupied: string;
  error_roomFull: string;
  error_roomFull4: string;
  error_roomNotExist: string;
  error_roomNotFound: string;
  error_searchFailed: string;
  error_sendFriendFailed: string;
  error_serverPurchaseFailed: string;
  error_serverRoomFull: string;
  error_serverUsernameTaken: string;
  error_signInToAddFriends: string;
  error_sosFilled: string;
  error_spinCooldown: string;
  error_unauthorized: string;
  error_unknownSkin: string;
  error_updateProfile: string;
  error_userNotExist: string;
  error_userNotFound: string;
  error_usernameChars: string;
  error_usernameExists: string;
  error_usernameLength: string;
  error_usernameRequired: string;
  error_usernameRules: string;
  error_usernameRulesClient: string;
  error_usernameTaken: string;
  error_verifyInvite: string;
  error_verifyRoomFailed: string;
  error_versionConflict: string;
  error_versionMismatch: string;
  error_xoxTaken: string;
  friend_add: string;
  friend_cancelRequest: string;
  friend_challenge: string;
  friend_clickViewProfile: string;
  friend_commandCenter: string;
  friend_commandCenterDesc: string;
  friend_connected: string;
  friend_connectedFriends: string;
  friend_deletePrefix: string;
  friend_deleteSuffix: string;
  friend_deleteTitle: string;
  friend_emptyHint: string;
  friend_inBattle: string;
  friend_listEmpty: string;
  friend_manageList: string;
  friend_markFavorite: string;
  friend_offline: string;
  friend_online: string;
  friend_onlineCount: string;
  friend_removeFavorite: string;
  friend_removeFriend: string;
  friend_requestPending: string;
  friend_resendInvite: string;
  friend_searchPlaceholder: string;
  friend_sendRequest: string;
  friend_socialArena: string;
  friend_viewProfile: string;
  game_aGame: string;
  game_acceptDraw: string;
  game_acceptPlay: string;
  game_acceptSwap: string;
  game_activeLabel: string;
  game_addBot: string;
  game_addBotHint: string;
  game_adminDice: string;
  game_arenaRoster: string;
  game_arenaSuffix: string;
  game_autoFillBot: string;
  game_botBadge: string;
  game_busyMode: string;
  game_busyModeTitle: string;
  game_busyOn: string;
  game_champion: string;
  game_chatShort: string;
  game_checkmateTitle: string;
  game_chessBishop: string;
  game_chessBlackVictorious: string;
  game_chessCheck: string;
  game_chessCheckmate: string;
  game_chessDraw: string;
  game_chessKnight: string;
  game_chessPiece: string;
  game_chessPromotePawn: string;
  game_chessQueen: string;
  game_chessRook: string;
  game_chessStalemate: string;
  game_chessWhiteVictorious: string;
  game_claimCoins: string;
  game_close: string;
  game_codeCopied: string;
  game_colorBlue: string;
  game_colorGreen: string;
  game_colorRed: string;
  game_colorSwapTitle: string;
  game_colorYellow: string;
  game_connectionAlert: string;
  game_connectionLost: string;
  game_connectionLostBody: string;
  game_copyCode: string;
  game_copyCodeTitle: string;
  game_copyInviteCodeTitle: string;
  game_copyLink: string;
  game_copyLinkTitle: string;
  game_countryTitle: string;
  game_dataLabel: string;
  game_decline: string;
  game_descBingo: string;
  game_descBingoAlt: string;
  game_descCheckers: string;
  game_descCheckersAlt: string;
  game_descChess: string;
  game_descConnect4: string;
  game_descDots: string;
  game_descFind: string;
  game_descFindAlt: string;
  game_descGo: string;
  game_descGoAlt: string;
  game_descGomoku: string;
  game_descGomokuAlt: string;
  game_descLudo: string;
  game_descMemory: string;
  game_descMemoryAlt: string;
  game_descQuoridor: string;
  game_descReversi: string;
  game_descReversiAlt: string;
  game_descShogi: string;
  game_descSnakes: string;
  game_descSos: string;
  game_descSosAlt: string;
  game_descWord: string;
  game_descXox: string;
  game_descXoxAlt: string;
  game_dismissTitle: string;
  game_drawAccepted: string;
  game_drawAgreed: string;
  game_drawButton: string;
  game_drawDeclinedAction: string;
  game_drawNoWinner: string;
  game_drawOffered: string;
  game_drawOfferedAction: string;
  game_drawReasonDraw: string;
  game_drawReasonFiftyMove: string;
  game_drawReasonInsufficient: string;
  game_drawReasonJishogi: string;
  game_drawReasonSennichite: string;
  game_drawReasonMutual: string;
  game_drawReasonStalemate: string;
  game_drawReasonThreefold: string;
  game_drawRequest: string;
  game_drawTitle: string;
  game_drawWait: string;
  game_drawWaiting: string;
  game_emergencyHide: string;
  game_entryLabel: string;
  game_errorChangeGame: string;
  game_errorConnection: string;
  game_errorConnectionRetry: string;
  game_errorCreateRoom: string;
  game_errorKicked: string;
  game_errorRoomInactive: string;
  game_errorStartGame: string;
  game_filterAll: string;
  game_filterClassic: string;
  game_filterSpeed: string;
  game_filterStrategy: string;
  game_findNewTargetNumber: string;
  game_findNumber: string;
  game_friendlyMatch: string;
  game_hostBadge: string;
  game_howToPlay: string;
  game_inviteFriends: string;
  game_joinRematch: string;
  game_kickPlayerMsg: string;
  game_kickPlayerTitle: string;
  game_kickTitle: string;
  game_killsTitle: string;
  game_launchBattle: string;
  game_leaveLobby: string;
  game_leaveMatch: string;
  game_leaveRoomBody: string;
  game_leaveRoomTitle: string;
  game_leaveShort: string;
  game_linkCopied: string;
  game_loadingBoard: string;
  game_loadingGame: string;
  game_loadingLobbies: string;
  game_loadingSos: string;
  game_lobbySession: string;
  game_localMatchStarted: string;
  game_ludoManagedDesc: string;
  game_ludoMultiplayer: string;
  game_mainLobby: string;
  game_roomLobby: string;
  game_makeHostTitle: string;
  game_matchEntryFee: string;
  game_matchReset: string;
  game_memoryCardsWillHide: string;
  game_memoryMemorizeAll: string;
  game_movePawnTitle: string;
  game_needTwoPlayers: string;
  game_newTargetWord: string;
  game_noFriends: string;
  game_noLegalMoves: string;
  game_offlineBadge: string;
  game_offlineMode: string;
  game_openPod: string;
  game_pass: string;
  game_pauseTitle: string;
  game_pauseTurn: string;
  game_pausedByAdmin: string;
  game_pausedByAdminYou: string;
  game_pausedFrozen: string;
  game_pausedOn: string;
  game_pingTitle: string;
  game_placeLetter: string;
  game_playAgain: string;
  game_playerFallback: string;
  game_playerName: string;
  game_progressTitle: string;
  game_quickChatTitle: string;
  game_quoridorNoTrapping: string;
  game_readyToLaunch: string;
  game_reasonLabel: string;
  game_reconnectPaused: string;
  game_reconnecting: string;
  game_removeBotTitle: string;
  game_requestSwapTitle: string;
  game_resignationTitle: string;
  game_rolledA: string;
  game_rolledNoMoves: string;
  game_rolledThreeSixes: string;
  game_roomChatTitle: string;
  game_roomCodeLabel: string;
  game_roomLabel: string;
  game_rulesInfoTitle: string;
  game_rulesShort: string;
  game_runnerUp: string;
  game_searchPlaceholder: string;
  game_selectBoard: string;
  game_selectBoardDesc: string;
  game_selectGameSwitch: string;
  game_sendInvite: string;
  game_sendInviteHint: string;
  game_sendReactionTitle: string;
  game_sended: string;
  game_showResults: string;
  game_slotAvailable: string;
  game_snakesDesc: string;
  game_snakesFinish: string;
  game_snakesStart: string;
  game_someone: string;
  game_spectateBoard: string;
  game_stakedAmount: string;
  game_stakedTitle: string;
  game_stickerAdd: string;
  game_stickerCustom: string;
  game_stickerDelete: string;
  game_stickerEmpty: string;
  game_stickerEmptyOffline: string;
  game_gifSearch: string;
  game_gifSearchPlaceholder: string;
  game_gifSearchError: string;
  game_gifNoResults: string;
  game_gifNotConfigured: string;
  game_gifLoadingMore: string;
  game_gifLoadMoreError: string;
  game_stickerErrorDelete: string;
  game_stickerErrorLimit: string;
  game_stickerErrorLoad: string;
  game_stickerErrorSize: string;
  game_stickerErrorType: string;
  game_stickerErrorUpload: string;
  game_stickerLoading: string;
  game_stickerUploading: string;
  game_swapButton: string;
  game_swapRequestBody: string;
  game_swapWaiting: string;
  game_switchGame: string;
  game_thirdPlace: string;
  game_toastCoinsGift: string;
  game_toastFriendOnline: string;
  game_toastFriendReqSuffix: string;
  game_toastFriendRequest: string;
  game_toastGiftMid: string;
  game_toastGiftSuffix: string;
  game_toastInviteMid: string;
  game_toastInvitePost: string;
  game_toastInvitePre: string;
  game_totalPoolReward: string;
  game_totalPot: string;
  game_transferHostMsg: string;
  game_transferHostTitle: string;
  game_turnExpired: string;
  game_victoryPodium: string;
  game_viewProfile: string;
  game_waitingHostLaunch: string;
  game_waitingHostRematch: string;
  game_waitingReconnect: string;
  game_waitingSecondPlayer: string;
  game_wallHTitle: string;
  game_wallVTitle: string;
  game_winReasonEnteringKing: string;
  game_winReasonForfeit: string;
  game_winReasonNoLegalMoves: string;
  game_winReasonPerpetualCheck: string;
  game_winner1st: string;
  game_winner2nd: string;
  game_winner3rd: string;
  game_wordSpelling: string;
  game_yesConfirm: string;
  game_yesLeave: string;
  game_youBadge: string;
  game_youSuffix: string;
  game_yourControls: string;
  gameinfo_bingo_how1: string;
  gameinfo_bingo_how2: string;
  gameinfo_bingo_how3: string;
  gameinfo_bingo_overview: string;
  gameinfo_bingo_rule1: string;
  gameinfo_bingo_rule2: string;
  gameinfo_bingo_tip1: string;
  gameinfo_checkers_how1: string;
  gameinfo_checkers_how2: string;
  gameinfo_checkers_how3: string;
  gameinfo_checkers_overview: string;
  gameinfo_checkers_rule1: string;
  gameinfo_checkers_rule2: string;
  gameinfo_checkers_rule3: string;
  gameinfo_checkers_tip1: string;
  gameinfo_checkers_tip2: string;
  gameinfo_checkers_tip3: string;
  gameinfo_chess_how1: string;
  gameinfo_chess_how2: string;
  gameinfo_chess_how3: string;
  gameinfo_chess_overview: string;
  gameinfo_chess_rule1: string;
  gameinfo_chess_rule2: string;
  gameinfo_chess_tip1: string;
  gameinfo_chess_tip2: string;
  gameinfo_chess_tip3: string;
  gameinfo_connect4_how1: string;
  gameinfo_connect4_how2: string;
  gameinfo_connect4_how3: string;
  gameinfo_connect4_overview: string;
  gameinfo_connect4_rule1: string;
  gameinfo_connect4_rule2: string;
  gameinfo_connect4_tip1: string;
  gameinfo_connect4_tip2: string;
  gameinfo_connect4_tip3: string;
  gameinfo_dots_how1: string;
  gameinfo_dots_how2: string;
  gameinfo_dots_overview: string;
  gameinfo_dots_rule1: string;
  gameinfo_dots_rule2: string;
  gameinfo_dots_tip1: string;
  gameinfo_dots_tip2: string;
  gameinfo_fallbackHow: string;
  gameinfo_fallbackOverview: string;
  gameinfo_fallbackRule: string;
  gameinfo_fallbackTip: string;
  gameinfo_find_how1: string;
  gameinfo_find_how2: string;
  gameinfo_find_overview: string;
  gameinfo_find_rule1: string;
  gameinfo_find_tip1: string;
  gameinfo_go_how1: string;
  gameinfo_go_how2: string;
  gameinfo_go_how3: string;
  gameinfo_go_overview: string;
  gameinfo_go_rule1: string;
  gameinfo_go_rule2: string;
  gameinfo_go_rule3: string;
  gameinfo_go_tip1: string;
  gameinfo_go_tip2: string;
  gameinfo_go_tip3: string;
  gameinfo_gomoku_how1: string;
  gameinfo_gomoku_how2: string;
  gameinfo_gomoku_overview: string;
  gameinfo_gomoku_rule1: string;
  gameinfo_gomoku_tip1: string;
  gameinfo_gomoku_tip2: string;
  gameinfo_gotIt: string;
  gameinfo_howTo: string;
  gameinfo_instructions: string;
  gameinfo_ludo_how1: string;
  gameinfo_ludo_how2: string;
  gameinfo_ludo_how3: string;
  gameinfo_ludo_how4: string;
  gameinfo_ludo_how5: string;
  gameinfo_ludo_overview: string;
  gameinfo_ludo_rule1: string;
  gameinfo_ludo_rule2: string;
  gameinfo_ludo_rule3: string;
  gameinfo_ludo_tip1: string;
  gameinfo_ludo_tip2: string;
  gameinfo_ludo_tip3: string;
  gameinfo_memory_how1: string;
  gameinfo_memory_how2: string;
  gameinfo_memory_how3: string;
  gameinfo_memory_overview: string;
  gameinfo_memory_rule1: string;
  gameinfo_memory_rule2: string;
  gameinfo_memory_tip1: string;
  gameinfo_memory_tip2: string;
  gameinfo_overview: string;
  gameinfo_quoridor_how1: string;
  gameinfo_quoridor_how2: string;
  gameinfo_quoridor_how3: string;
  gameinfo_quoridor_overview: string;
  gameinfo_quoridor_rule1: string;
  gameinfo_quoridor_rule2: string;
  gameinfo_quoridor_rule3: string;
  gameinfo_quoridor_rule4: string;
  gameinfo_quoridor_tip1: string;
  gameinfo_quoridor_tip2: string;
  gameinfo_quoridor_tip3: string;
  gameinfo_reversi_how1: string;
  gameinfo_reversi_how2: string;
  gameinfo_reversi_how3: string;
  gameinfo_reversi_overview: string;
  gameinfo_reversi_rule1: string;
  gameinfo_reversi_rule2: string;
  gameinfo_reversi_rule3: string;
  gameinfo_reversi_tip1: string;
  gameinfo_reversi_tip2: string;
  gameinfo_reversi_tip3: string;
  gameinfo_rules: string;
  gameinfo_shogi_how1: string;
  gameinfo_shogi_how2: string;
  gameinfo_shogi_how3: string;
  gameinfo_shogi_overview: string;
  gameinfo_shogi_rule1: string;
  gameinfo_shogi_rule2: string;
  gameinfo_shogi_rule3: string;
  gameinfo_shogi_tip1: string;
  gameinfo_shogi_tip2: string;
  gameinfo_shogi_tip3: string;
  shogi_check: string;
  shogi_checkmate: string;
  shogi_gote: string;
  shogi_goteWins: string;
  shogi_handPieces: string;
  shogi_noPromote: string;
  shogi_promote: string;
  shogi_promotePrompt: string;
  shogi_sente: string;
  shogi_senteWins: string;
  shogi_stalemate: string;
  gameinfo_snakes_how1: string;
  gameinfo_snakes_how2: string;
  gameinfo_snakes_how3: string;
  gameinfo_snakes_how4: string;
  gameinfo_snakes_overview: string;
  gameinfo_snakes_rule1: string;
  gameinfo_snakes_rule2: string;
  gameinfo_snakes_rule3: string;
  gameinfo_snakes_tip1: string;
  gameinfo_snakes_tip2: string;
  gameinfo_snakes_tip3: string;
  gameinfo_sos_how1: string;
  gameinfo_sos_how2: string;
  gameinfo_sos_how3: string;
  gameinfo_sos_overview: string;
  gameinfo_sos_rule1: string;
  gameinfo_sos_rule2: string;
  gameinfo_sos_rule3: string;
  gameinfo_sos_tip1: string;
  gameinfo_sos_tip2: string;
  gameinfo_sos_tip3: string;
  gameinfo_tips: string;
  gameinfo_word_how1: string;
  gameinfo_word_how2: string;
  gameinfo_word_how3: string;
  gameinfo_word_overview: string;
  gameinfo_word_rule1: string;
  gameinfo_word_rule2: string;
  gameinfo_word_rule3: string;
  gameinfo_word_tip1: string;
  gameinfo_word_tip2: string;
  gameinfo_xox_how1: string;
  gameinfo_xox_how2: string;
  gameinfo_xox_how3: string;
  gameinfo_xox_how4: string;
  gameinfo_xox_overview: string;
  gameinfo_xox_rule1: string;
  gameinfo_xox_rule2: string;
  gameinfo_xox_rule3: string;
  gameinfo_xox_tip1: string;
  gameinfo_xox_tip2: string;
  gameinfo_xox_tip3: string;
  info_cfNote: string;
  info_cfStep1: string;
  info_cfStep2: string;
  info_cfStep3: string;
  info_cfStep4: string;
  info_cloudflareHeading: string;
  info_cloudflareIntro: string;
  info_customHeading: string;
  info_customIntroPost: string;
  info_customIntroPre: string;
  info_eco1Body: string;
  info_eco1Title: string;
  info_eco2Body: string;
  info_eco2Title: string;
  info_eco3Post: string;
  info_eco3Pre: string;
  info_eco3Title: string;
  info_economyHeading: string;
  info_eq1Body: string;
  info_eq1Title: string;
  info_eq2Body: string;
  info_eq2Title: string;
  info_eq3Post: string;
  info_eq3Pre: string;
  info_eq3Title: string;
  info_eq4Mid: string;
  info_eq4Post: string;
  info_eq4Pre: string;
  info_eq4Title: string;
  info_equipHeading: string;
  info_equipped: string;
  info_faq1A: string;
  info_faq1Q: string;
  info_faq2A: string;
  info_faq2Q: string;
  info_faq3A: string;
  info_faq3Q: string;
  info_faq4A: string;
  info_faq4Q: string;
  info_faqHeading: string;
  info_friendsTab: string;
  info_levelsHeading: string;
  info_lobbiesHeading: string;
  info_lobby1Body: string;
  info_lobby1Title: string;
  info_lobby2Body: string;
  info_lobby2Title: string;
  info_lobby3Body: string;
  info_lobby3Title: string;
  info_lvl1Body: string;
  info_lvl1Title: string;
  info_lvl2Post: string;
  info_lvl2Pre: string;
  info_lvl2Title: string;
  info_lvl3Post: string;
  info_lvl3Pre: string;
  info_lvl3Title: string;
  info_lvl4Post: string;
  info_lvl4Pre: string;
  info_lvl4Title: string;
  info_lvl5Body: string;
  info_lvl5Title: string;
  info_offlinePassPlay: string;
  info_onlineArena: string;
  info_pwaDesktop: string;
  info_pwaHeading: string;
  info_pwaIntro: string;
  info_pwaNote: string;
  info_rankChampion: string;
  info_rankCosmicEmperor: string;
  info_rankElite: string;
  info_rankExpert: string;
  info_rankGames: string;
  info_rankGamesPlayed: string;
  info_rankGrandmaster: string;
  info_rankKnight: string;
  info_rankLegendary: string;
  info_rankMaster: string;
  info_rankPro: string;
  info_rankRookie: string;
  info_rankSkilled: string;
  info_rankSupremeGod: string;
  info_rankVeteran: string;
  info_rankWarrior: string;
  info_rules1Post: string;
  info_rules1Pre: string;
  info_rules1Title: string;
  info_rules2Mid: string;
  info_rules2Post: string;
  info_rules2Pre: string;
  info_rules2SixPlural: string;
  info_rules2Title: string;
  info_rules3Body: string;
  info_rules3Title: string;
  info_rules4Body: string;
  info_rules4Title: string;
  info_rules5Body: string;
  info_rules5Title: string;
  info_rules6Body: string;
  info_rules6Title: string;
  info_rulesHeading: string;
  info_skinBoard: string;
  info_skinDice: string;
  info_skinTokens: string;
  info_skinsShop: string;
  info_soc1Body: string;
  info_soc1Title: string;
  info_soc2Mid1: string;
  info_soc2Mid2: string;
  info_soc2Post: string;
  info_soc2Pre: string;
  info_soc2Title: string;
  info_soc3Body: string;
  info_soc3Title: string;
  info_soc4Body: string;
  info_soc4Title: string;
  info_socialHeading: string;
  info_socialIntroPost: string;
  info_socialIntroPre: string;
  info_statusInMatch: string;
  info_statusOffline: string;
  info_statusOnline: string;
  info_strategiesHeading: string;
  info_strategy1Body: string;
  info_strategy1Title: string;
  info_strategy2Body: string;
  info_strategy2Title: string;
  info_strategy3Body: string;
  info_strategy3Title: string;
  info_subtitle: string;
  info_tabCustom: string;
  info_tabEconomy: string;
  info_tabPlatforms: string;
  info_tabRules: string;
  info_tabSocial: string;
  info_title: string;
  info_version: string;
  install_addBtn: string;
  install_addHome: string;
  install_fullscreen: string;
  install_installNow: string;
  install_installedDesc: string;
  install_installedTitle: string;
  install_instantLaunch: string;
  install_iosStep1a: string;
  install_iosStep1b: string;
  install_iosStep2a: string;
  install_iosStep2b: string;
  install_iosStep3a: string;
  install_iosStep3b: string;
  install_iosTitle: string;
  install_noBorders: string;
  install_prompt: string;
  install_shareBtn: string;
  install_title: string;
  install_zeroLatency: string;
  invite_descAfter: string;
  invite_descBefore: string;
  invite_goToGame: string;
  invite_selectColor: string;
  invite_title: string;
  levelup_autoClose: string;
  levelup_bonusLabel: string;
  levelup_claimClose: string;
  levelup_congrats: string;
  levelup_level: string;
  levelup_newLevel: string;
  levelup_previous: string;
  levelup_rewardsTitle: string;
  levelup_threshold: string;
  levelup_tierBronze: string;
  levelup_tierDiamond: string;
  levelup_tierGold: string;
  levelup_tierLegendary: string;
  levelup_tierSilver: string;
  levelup_tierSupreme: string;
  levelup_title: string;
  loading_step1: string;
  loading_step2: string;
  loading_step3: string;
  loading_step4: string;
  loading_step5: string;
  loading_step6: string;
  loading_systemLoading: string;
  lobbyProfile_bioLabel: string;
  lobbyProfile_bioPlaceholder: string;
  lobbyProfile_changePassword: string;
  lobbyProfile_currentPassword: string;
  lobbyProfile_usernameHint: string;
  lobby_badgesDesc: string;
  lobby_badgesRanks: string;
  lobby_expGrows: string;
  lobby_expPerLevel: string;
  lobby_first: string;
  lobby_friendsLeaderboard: string;
  lobby_friendsLeaderboardDesc: string;
  lobby_global: string;
  lobby_globalLeaderboard: string;
  lobby_globalLeaderboardDesc: string;
  lobby_heroBadge: string;
  lobby_heroDesc: string;
  lobby_heroTitle: string;
  lobby_hostMatch: string;
  lobby_joinCode: string;
  lobby_levelHeader: string;
  lobby_levels: string;
  lobby_loadingLeaderboard: string;
  lobby_loadingRealm: string;
  lobby_noPlayersFound: string;
  lobby_notRanked: string;
  lobby_openProfile: string;
  lobby_pickRandomGame: string;
  lobby_quickRandom: string;
  lobby_rank: string;
  lobby_ranks: string;
  lobby_second: string;
  lobby_signInUnlock: string;
  lobby_signInUnlockDesc: string;
  lobby_third: string;
  lobby_totalExpNeeded: string;
  lobby_unlockedRanks: string;
  lobby_viewProfile: string;
  lobby_winRate: string;
  lobby_wins: string;
  lobby_xpRating: string;
  lobby_sortWins: string;
  lobby_sortRating: string;
  rating_label: string;
  rating_rank: string;
  rating_bronze: string;
  rating_silver: string;
  rating_gold: string;
  rating_platinum: string;
  rating_diamond: string;
  rating_master: string;
  rating_byGame: string;
  rating_best: string;
  rating_total: string;
  rating_noRanked: string;
  game_ratingChange: string;
  matchMode_label: string;
  matchMode_casual: string;
  matchMode_ranked: string;
  matchMode_casualDesc: string;
  matchMode_rankedDesc: string;
  rating_yourCurrent: string;
  rating_unplayedInitial: string;
  quickMatch_title: string;
  quickMatch_desc: string;
  quickMatch_search: string;
  quickMatch_searching: string;
  quickMatch_players: string;
  quickMatch_elapsed: string;
  quickMatch_found: string;
  quickMatch_starting: string;
  quickMatch_casualFree: string;
  quickMatch_error: string;
  season_label: string;
  season_daysLeft: string;
  season_hint: string;
  season_rewardReady: string;
  season_claim: string;
  season_claimed: string;
  season_lastResults: string;
  season_peak: string;
  notif_acceptConnection: string;
  notif_acceptPlay: string;
  notif_accepted: string;
  notif_clearAll: string;
  notif_clearAllTitle: string;
  notif_delete: string;
  notif_empty: string;
  notif_friendRequest: string;
  notif_giftReceived: string;
  notif_giftSent: string;
  notif_giftThanks: string;
  notif_invitedBoard: string;
  notif_newCount: string;
  notif_received: string;
  notif_rejected: string;
  notif_statusHistory: string;
  perm_allow: string;
  perm_blocked: string;
  perm_blockedIntro: string;
  perm_copyDirectUrl: string;
  perm_directTabUrl: string;
  perm_dismissGuide: string;
  perm_enable: string;
  perm_geoDesc: string;
  perm_geolocationTitle: string;
  perm_iframeBlock: string;
  perm_iframeIntro1: string;
  perm_iframeIntro2: string;
  perm_iframeIntro3: string;
  perm_iframeStep1Post: string;
  perm_iframeStep1Pre: string;
  perm_iframeStep2: string;
  perm_iframeStep3Post: string;
  perm_iframeStep3Pre: string;
  perm_iframeStep4: string;
  perm_iframeTestTitle: string;
  perm_iframeWrapper: string;
  perm_locationWord: string;
  perm_lockIcon: string;
  perm_notificationsWord: string;
  perm_openNewTab: string;
  perm_pushDesc: string;
  perm_restoreGuide: string;
  perm_settingsSlider: string;
  perm_step1Mid: string;
  perm_step1Post: string;
  perm_step1Pre: string;
  perm_step2Mid1: string;
  perm_step2Mid2: string;
  perm_step2Post: string;
  perm_step2Pre: string;
  perm_step3: string;
  perm_subtitleBlocked: string;
  perm_subtitleIframe: string;
  perm_titleBlocked: string;
  perm_titleIframe: string;
  perm_understandClose: string;
  profile_aboutPlayer: string;
  profile_addFriend: string;
  profile_addFriendFail: string;
  profile_anonymous: string;
  profile_avatarAlt: string;
  profile_avatarHint: string;
  profile_avatarLabel: string;
  profile_avatarTip: string;
  profile_badgesTitle: string;
  profile_badgesUnlocked: string;
  profile_battles: string;
  profile_bio: string;
  profile_bioLabel: string;
  profile_bioPlaceholder: string;
  profile_canvasUnsupported: string;
  profile_changeAvatar: string;
  profile_changePassword: string;
  profile_chooseImage: string;
  profile_confirmPassword: string;
  profile_controlDesc: string;
  profile_controlTitle: string;
  profile_convertFail: string;
  profile_copyUserId: string;
  profile_copyUsername: string;
  profile_country: string;
  profile_cropAlt: string;
  profile_cropHint: string;
  profile_cropReadError: string;
  profile_cropTitle: string;
  profile_currentPassword: string;
  profile_currentPasswordHint: string;
  profile_defaultBadge: string;
  profile_displayName: string;
  profile_editHandleId: string;
  profile_errorOccurred: string;
  profile_female: string;
  profile_friendAdded: string;
  profile_gamesToUnlock: string;
  profile_identityTitle: string;
  profile_inGame: string;
  profile_lastOnline: string;
  profile_minutesAgo: string;
  profile_hoursAgo: string;
  profile_daysAgo: string;
  profile_joined: string;
  profile_levelProgress: string;
  profile_losses: string;
  profile_lvl: string;
  profile_male: string;
  profile_newPassword: string;
  profile_newPasswordHint: string;
  profile_newPasswordHint2: string;
  profile_noBadgesDesc: string;
  profile_noBadgesTitle: string;
  profile_noBio: string;
  profile_noLocation: string;
  profile_other: string;
  profile_pasteImageLink: string;
  profile_performance: string;
  profile_photoAvatar: string;
  profile_playerName: string;
  profile_preview: string;
  profile_pwdEnterCurrent: string;
  profile_pwdFail: string;
  profile_pwdMinLength: string;
  profile_pwdMismatch: string;
  profile_pwdSuccess: string;
  profile_recentlyJoined: string;
  profile_remove: string;
  profile_removeFail: string;
  profile_saveChanges: string;
  profile_saveFail: string;
  profile_saveSuccess: string;
  profile_saving: string;
  profile_selectAvatar: string;
  profile_selectBadge: string;
  profile_selectCountry: string;
  profile_selectGender: string;
  profile_selectLocation: string;
  profile_sending: string;
  profile_setPassword: string;
  profile_specialBadges: string;
  profile_tabBadges: string;
  profile_tabEdit: string;
  profile_tabOverview: string;
  profile_tapToEquip: string;
  profile_testLevelUp: string;
  profile_trophiesEarned: string;
  profile_unlockedFromStart: string;
  profile_updateProfile: string;
  profile_updating: string;
  profile_uploadFail: string;
  profile_uploading: string;
  profile_useIcon: string;
  profile_usernameHint: string;
  profile_usernameInvalid: string;
  profile_winRate: string;
  profile_wins: string;
  profile_zoomAria: string;
  quest_DailyQuickStart: string;
  quest_DailyQuickStartDesc: string;
  quest_DailyPlay3: string;
  quest_DailyPlay3Desc: string;
  quest_DailyWin2: string;
  quest_DailyWin2Desc: string;
  quest_DailyPlay5: string;
  quest_DailyPlay5Desc: string;
  quest_DailyMoves100: string;
  quest_DailyMoves100Desc: string;
  quest_DailyExplorer4: string;
  quest_DailyExplorer4Desc: string;
  quest_DailyPlay8: string;
  quest_DailyPlay8Desc: string;
  quest_DailyWin3: string;
  quest_DailyWin3Desc: string;
  quest_DailyMoves200: string;
  quest_DailyMoves200Desc: string;
  quest_DailyExplorer5: string;
  quest_DailyExplorer5Desc: string;
  quest_DailyWin5: string;
  quest_DailyWin5Desc: string;
  quest_DailyFriend2: string;
  quest_DailyFriend2Desc: string;
  quest_DailyFriend3: string;
  quest_DailyFriend3Desc: string;
  quest_DailyPlay12: string;
  quest_DailyPlay12Desc: string;
  quest_WeeklyPlay25: string;
  quest_WeeklyPlay25Desc: string;
  quest_WeeklyWin10: string;
  quest_WeeklyWin10Desc: string;
  quest_WeeklyPlay35: string;
  quest_WeeklyPlay35Desc: string;
  quest_WeeklyExplorer8: string;
  quest_WeeklyExplorer8Desc: string;
  quest_WeeklyMoves600: string;
  quest_WeeklyMoves600Desc: string;
  quest_WeeklyFriend6: string;
  quest_WeeklyFriend6Desc: string;
  quest_WeeklyWin15: string;
  quest_WeeklyWin15Desc: string;
  quest_WeeklyPlay45: string;
  quest_WeeklyPlay45Desc: string;
  quest_WeeklyExplorer10: string;
  quest_WeeklyExplorer10Desc: string;
  quest_WeeklyFriend10: string;
  quest_WeeklyFriend10Desc: string;
  quest_WeeklyMoves1000: string;
  quest_WeeklyMoves1000Desc: string;
  quest_WeeklyWin25: string;
  quest_WeeklyWin25Desc: string;
  quest_MonthlyPlay100: string;
  quest_MonthlyPlay100Desc: string;
  quest_MonthlyWin35: string;
  quest_MonthlyWin35Desc: string;
  quest_MonthlyPlay140: string;
  quest_MonthlyPlay140Desc: string;
  quest_MonthlyExplorer12: string;
  quest_MonthlyExplorer12Desc: string;
  quest_MonthlyMoves2500: string;
  quest_MonthlyMoves2500Desc: string;
  quest_MonthlyFriend20: string;
  quest_MonthlyFriend20Desc: string;
  quest_MonthlyWin50: string;
  quest_MonthlyWin50Desc: string;
  quest_MonthlyPlay180: string;
  quest_MonthlyPlay180Desc: string;
  quest_MonthlyFriend30: string;
  quest_MonthlyFriend30Desc: string;
  quest_MonthlyExplorer18: string;
  quest_MonthlyExplorer18Desc: string;
  quest_MonthlyMoves4000: string;
  quest_MonthlyMoves4000Desc: string;
  quest_MonthlyWin80: string;
  quest_MonthlyWin80Desc: string;
  quest_allCompleted: string;
  quest_beginnerJourney: string;
  quest_beginnerJourneyDesc: string;
  quest_claim: string;
  quest_claimAll: string;
  quest_claimable: string;
  quest_claimed: string;
  quest_collectionMaster: string;
  quest_collectionMasterDesc: string;
  quest_dailyHeading: string;
  quest_dailyResetNote: string;
  quest_gameExplorer: string;
  quest_gameExplorerLifetimeDesc: string;
  quest_gameMaster: string;
  quest_gameMasterDesc: string;
  quest_inProgress: string;
  quest_lifetimeHeading: string;
  quest_lifeMatchesName: string;
  quest_lifeMatchesDesc: string;
  quest_lifeWinsName: string;
  quest_lifeWinsDesc: string;
  quest_lifeGamesName: string;
  quest_lifeGamesDesc: string;
  quest_lifeFriendName: string;
  quest_lifeFriendDesc: string;
  quest_lifeCollectionName: string;
  quest_lifeCollectionDesc: string;
  quest_lifeStreakName: string;
  quest_lifeStreakDesc: string;
  quest_lifeMultiName: string;
  quest_lifeMultiDesc: string;
  quest_lifeLevelName: string;
  quest_lifeLevelDesc: string;
  quest_lifeCatMatches: string;
  quest_lifeCatWins: string;
  quest_lifeCatGames: string;
  quest_lifeCatFriend: string;
  quest_lifeCatCollection: string;
  quest_lifeCatStreak: string;
  quest_lifeCatMulti: string;
  quest_lifeCatLevel: string;
  quest_tierLabel: string;
  quest_tierMax: string;
  quest_monthlyHeading: string;
  quest_monthlyResetNote: string;
  quest_masterPlayer: string;
  quest_masterPlayerDesc: string;
  quest_multiGameChampion: string;
  quest_multiGameChampionDesc: string;
  quest_perfectStreak: string;
  quest_perfectStreakDesc: string;
  quest_socialLegend: string;
  quest_socialLegendDesc: string;
  quest_tab: string;
  quest_catDaily: string;
  quest_catWeekly: string;
  quest_catMonthly: string;
  quest_catLifetime: string;
  quest_claimAllEvery: string;
  quest_ultimateLegend: string;
  quest_ultimateLegendDesc: string;
  quest_veteranPlayer: string;
  quest_veteranPlayerDesc: string;
  quest_weeklyHeading: string;
  quest_weeklyResetNote: string;
  quota_alertPercent: string;
  quota_clearFlag: string;
  quota_confirmReset: string;
  quota_d1Deletes: string;
  quota_d1Reads: string;
  quota_d1Writes: string;
  quota_flagCleared: string;
  quota_healthCritical: string;
  quota_healthExhausted: string;
  quota_healthNormal: string;
  quota_healthWarning: string;
  quota_limitPerDay: string;
  quota_opsPerMin: string;
  quota_resetCounters: string;
  quota_resetCountersTitle: string;
  quota_resetSuccess: string;
  quota_roomPurges: string;
  quota_subtitle: string;
  quota_title: string;
  quota_warning80: string;
  reward_awesome: string;
  reward_desc: string;
  reward_njMoneyReward: string;
  reward_uniqueBadge: string;
  reward_unlocked: string;
  room_arenaSetup: string;
  room_betPlaceholder: string;
  room_booting: string;
  room_casinoChips: string;
  room_claimFaction: string;
  room_claimJoin: string;
  room_codeExample: string;
  room_codeLabel: string;
  room_confirmPlay: string;
  room_createTable: string;
  solo_playAlone: string;
  solo_vsBot: string;
  solo_freeExpOnly: string;
  solo_starting: string;
  difficulty_label: string;
  difficulty_easy: string;
  difficulty_normal: string;
  difficulty_hard: string;
  room_customBet: string;
  room_doubleToken: string;
  room_doubleTokenDesc: string;
  room_enterCode: string;
  room_enterCodeDesc: string;
  room_hostDifferent: string;
  room_hostPlayer: string;
  room_likeToJoin: string;
  room_go19: string;
  room_go9: string;
  room_goBoardSize: string;
  room_goRules: string;
  room_ludoRules: string;
  room_max: string;
  room_min: string;
  room_minMax: string;
  room_oneCoinDesc: string;
  room_onlineBadge: string;
  room_pickColor: string;
  room_playersRange: string;
  room_playingAs: string;
  room_prizePool: string;
  room_requireKillDesc: string;
  room_requireSix: string;
  room_requireSixDesc: string;
  room_rollSixDesc: string;
  room_select: string;
  room_selectColor: string;
  room_selectStake: string;
  room_selectedStake: string;
  room_setupTitle: string;
  room_snakesRules: string;
  room_stakesAtStake: string;
  room_stakesMid: string;
  room_stakesPrefix: string;
  room_stakesSuffix: string;
  room_step1: string;
  room_step2: string;
  room_tableName: string;
  room_taken: string;
  room_tierFree: string;
  room_tierHighRoller: string;
  room_tierProStake: string;
  room_tierStandard: string;
  room_turnTimer: string;
  room_verifying: string;
  settings_cacheDesc: string;
  settings_cacheTitle: string;
  settings_chooseLang: string;
  settings_cleared: string;
  settings_closeTitle: string;
  settings_flushCache: string;
  settings_fpsBadge: string;
  settings_gameDesc: string;
  settings_musicDesc: string;
  settings_muteTitle: string;
  settings_muted: string;
  settings_perfDesc: string;
  settings_perfTitle: string;
  settings_preferences: string;
  settings_tabAccount: string;
  settings_tabGameplay: string;
  settings_tabSound: string;
  settings_testSound: string;
  settings_uiDesc: string;
  settings_uidLabel: string;
  settings_unmuteTitle: string;
  shop_active: string;
  shop_balanceLabel: string;
  shop_catApp: string;
  shop_catBoard: string;
  shop_catBoarder: string;
  shop_catChess: string;
  shop_catChessBoard: string;
  shop_catDice: string;
  shop_catShogi: string;
  shop_catShogiBoard: string;
  shop_catTitleBoard: string;
  shop_catTitleBoarder: string;
  shop_catTitleChess: string;
  shop_catTitleChessBoard: string;
  shop_catTitleCoin: string;
  shop_catTitleDice: string;
  shop_catTitleShogi: string;
  shop_catTitleShogiBoard: string;
  shop_catTitleTheme: string;
  shop_catToken: string;
  shop_customColorAria: string;
  shop_customizeDesc: string;
  shop_customizeTitle: string;
  shop_directory: string;
  shop_equip: string;
  shop_hintBoard: string;
  shop_hintBoarder: string;
  shop_hintChess: string;
  shop_hintChessBoard: string;
  shop_hintCoin: string;
  shop_hintDice: string;
  shop_hintShogi: string;
  shop_hintShogiBoard: string;
  shop_hintTheme: string;
  shop_localOnly: string;
  shop_localOnlyNote: string;
  shop_resetAll: string;
  shop_shortBoard: string;
  shop_shortChess: string;
  shop_shortChessBoard: string;
  shop_shortDice: string;
  shop_shortFrame: string;
  shop_shortShogi: string;
  shop_shortShogiBoard: string;
  shop_shortTheme: string;
  shop_shortToken: string;
  shop_unlock: string;
  shop_wallpaperCustom: string;
  shop_wallpaperDesc: string;
  shop_wallpaperTitle: string;
  spin_cooldownAlert: string;
  spin_credited: string;
  spin_freeReward: string;
  spin_freeSpin: string;
  spin_nextIn: string;
  spin_sectorCoins: string;
  spin_sectorJackpot: string;
  spin_sectorMystery: string;
  spin_spinFree: string;
  spin_spinning: string;
  spin_subtitle: string;
  spin_title: string;
  spin_wonCoins: string;
  spin_youWon: string;
  loginBonus_title: string;
  loginBonus_days: string;
  loginBonus_day: string;
  loginBonus_hint: string;
  loginBonus_claimedToday: string;
  theme_desc_cyber: string;
  theme_desc_default: string;
  theme_desc_ebony: string;
  theme_desc_glass: string;
  theme_desc_light: string;
  theme_desc_liquidGlass: string;
  theme_desc_mahogany: string;
  theme_desc_oak: string;
  theme_desc_pine: string;
  theme_desc_royal: string;
  theme_desc_walnut: string;
  toast_adminUserUpdated: string;
  toast_alreadyFriends: string;
  toast_challengeSent: string;
  toast_forceLogoutAllSent: string;
  toast_forceLogoutSent: string;
  toast_friendConnected: string;
  toast_friendRemoved: string;
  toast_friendRequestCancelled: string;
  toast_friendRequestSent: string;
  toast_friendsUpdated: string;
  toast_passwordChanged: string;
  toast_profileUpdated: string;
  toast_roomsDeleted: string;
  toast_userDeleted: string;
  product_dice_classic: string;
  product_dice_golden: string;
  product_dice_laser: string;
  product_dice_cosmic: string;
  product_dice_crimson: string;
  product_dice_emerald: string;
  product_dice_sapphire: string;
  product_dice_amethyst: string;
  product_dice_lava: string;
  product_dice_void: string;
  product_dice_ghost: string;
  product_dice_iron: string;
  product_dice_toxic: string;
  product_dice_bone: string;
  product_coin_classic: string;
  product_coin_golden: string;
  product_coin_shield: string;
  product_coin_cosmic: string;
  product_coin_diamond: string;
  product_coin_dragon: string;
  product_board_classic: string;
  product_board_marble: string;
  product_board_cyberpunk: string;
  product_board_cosmic: string;
  product_board_diamond: string;
  product_board_crimson: string;
  product_board_emerald: string;
  product_border_classic: string;
  product_border_wooden_oak: string;
  product_border_wooden_walnut: string;
  product_border_wooden_mahogany: string;
  product_border_wooden_pine: string;
  product_border_wooden_ebony: string;
  product_theme_default: string;
  product_theme_light: string;
  product_theme_glass: string;
  product_theme_cyber: string;
  product_theme_royal: string;
  product_theme_wooden_oak: string;
  product_theme_wooden_walnut: string;
  product_theme_wooden_mahogany: string;
  product_theme_wooden_pine: string;
  product_theme_wooden_ebony: string;
  product_theme_liquid_glass: string;
  product_wallpaper_aurora: string;
  product_wallpaper_sunset: string;
  product_wallpaper_ocean: string;
  product_wallpaper_forest: string;
  product_wallpaper_candy: string;
  product_wallpaper_lavender: string;
  product_wallpaper_custom: string;
  product_chess_default: string;
  product_chess_merida: string;
  product_chess_alpha: string;
  product_chess_pirouetti: string;
  product_chess_chessnut: string;
  product_chess_chess7: string;
  product_chess_reillycraig: string;
  product_chess_companion: string;
  product_chess_riohacha: string;
  product_chess_kosal: string;
  product_chess_leipzig: string;
  product_chess_fantasy: string;
  product_chess_spatial: string;
  product_chess_celtic: string;
  product_chess_california: string;
  product_chess_caliente: string;
  product_chess_pixel: string;
  product_chess_firi: string;
  product_chess_rhosgfx: string;
  product_chess_maestro: string;
  product_chess_fresca: string;
  product_chess_cardinal: string;
  product_chess_gioco: string;
  product_chess_tatiana: string;
  product_chess_staunty: string;
  product_chess_cooke: string;
  product_chess_papercut: string;
  product_chess_minimal_warmth: string;
  product_chess_governor: string;
  product_chess_dubrovny: string;
  product_chess_shahi_ivory_brown: string;
  product_chess_icpieces: string;
  product_chess_mpchess: string;
  product_chess_kiwen_suwi: string;
  product_chess_totoy: string;
  product_chess_chessboart: string;
  product_chess_horsey: string;
  product_chess_anarcandy: string;
  product_chess_xkcd: string;
  product_chess_shapes: string;
  product_chess_letter: string;
  product_chess_disguised: string;
  product_chessboard_default: string;
  product_chessboard_blue_marble: string;
  product_chessboard_blue: string;
  product_chessboard_blue2: string;
  product_chessboard_blue3: string;
  product_chessboard_brown: string;
  product_chessboard_canvas2: string;
  product_chessboard_green_plastic: string;
  product_chessboard_green: string;
  product_chessboard_grey: string;
  product_chessboard_horsey: string;
  product_chessboard_ic: string;
  product_chessboard_leather: string;
  product_chessboard_maple: string;
  product_chessboard_maple2: string;
  product_chessboard_marble: string;
  product_chessboard_metal: string;
  product_chessboard_olive: string;
  product_chessboard_pink_pyramid: string;
  product_chessboard_purple_diag: string;
  product_chessboard_purple: string;
  product_chessboard_wood: string;
  product_chessboard_wood2: string;
  product_chessboard_wood3: string;
  product_chessboard_wood4: string;
  product_chessboard_chessboart: string;
  product_chessboard_newspaper: string;
  product_shogi_default: string;
  product_shogi_1kanji_3d: string;
  product_shogi_2kanji_3d: string;
  product_shogi_alfaerie: string;
  product_shogi_better_8_bit: string;
  product_shogi_characters: string;
  product_shogi_dewitt_1kanji: string;
  product_shogi_dewitt_2kanji: string;
  product_shogi_dewitt_czech: string;
  product_shogi_dobutsu: string;
  product_shogi_engraved_cz: string;
  product_shogi_engraved_cz_bnw: string;
  product_shogi_firi: string;
  product_shogi_glass: string;
  product_shogi_greenwade: string;
  product_shogi_hitomoji: string;
  product_shogi_international: string;
  product_shogi_intl_bnw: string;
  product_shogi_intl_colored_2d: string;
  product_shogi_intl_colored_3d: string;
  product_shogi_intl_monochrome_2d: string;
  product_shogi_intl_portella: string;
  product_shogi_intl_shadowed: string;
  product_shogi_intl_wooden_3d: string;
  product_shogi_joyful: string;
  product_shogi_kanji_brown: string;
  product_shogi_kanji_guide_shadowed: string;
  product_shogi_kanji_light: string;
  product_shogi_kanji_red_wood: string;
  product_shogi_logy_games: string;
  product_shogi_mnemonic: string;
  product_shogi_modernica: string;
  product_shogi_orangain: string;
  product_shogi_pixel: string;
  product_shogi_portella: string;
  product_shogi_portella_2kanji: string;
  product_shogi_ryoko_1kanji: string;
  product_shogi_shogi_bnw: string;
  product_shogi_shogi_cz: string;
  product_shogi_shogi_fcz: string;
  product_shogi_simple_kanji: string;
  product_shogi_vald_opt: string;
  product_shogi_valdivia: string;
  product_shogi_western: string;
  product_shogiboard_default: string;
  product_shogiboard_kaya1: string;
  product_shogiboard_kaya2: string;
  product_shogiboard_kinkaku: string;
  product_shogiboard_oak: string;
  product_shogiboard_painting1: string;
  product_shogiboard_painting2: string;
  product_shogiboard_space: string;
  product_shogiboard_wood: string;
  product_shogiboard_wood1: string;
  product_shogiboard_blue: string;
  product_shogiboard_gray: string;
  product_shogiboard_natural: string;
  product_shogiboard_orange: string;
  game_name_ludo: string;
  game_name_snakes: string;
  game_name_bingo: string;
  game_name_chess: string;
  game_name_checkers: string;
  game_name_quoridor: string;
  game_name_go: string;
  game_name_reversi: string;
  game_name_gomoku: string;
  game_name_connect4: string;
  game_name_xox: string;
  game_name_find: string;
  game_name_word: string;
  game_name_memory: string;
  game_name_dots: string;
  game_name_sos: string;
  game_name_shogi: string;
  game_name_mahjong: string;
  game_descMahjong: string;
  game_descMahjongAlt: string;
  gameinfo_mahjong_overview: string;
  gameinfo_mahjong_how1: string;
  gameinfo_mahjong_how2: string;
  gameinfo_mahjong_how3: string;
  gameinfo_mahjong_rule1: string;
  gameinfo_mahjong_rule2: string;
  gameinfo_mahjong_rule3: string;
  gameinfo_mahjong_tip1: string;
  gameinfo_mahjong_tip2: string;
  gameinfo_mahjong_tip3: string;
  mj_tsumo: string;
  mj_ron: string;
  mj_pon: string;
  mj_chi: string;
  mj_kan: string;
  mj_riichi: string;
  mj_pass: string;
  mj_kyuushu: string;
  mj_nextRound: string;
  mj_finalResult: string;
  mj_cancel: string;
  mj_east: string;
  mj_south: string;
  mj_west: string;
  mj_north: string;
  mj_round: string;
  mj_honba: string;
  mj_sticks: string;
  mj_dora: string;
  mj_ura: string;
  mj_wall: string;
  mj_points: string;
  mj_hanFu: string;
  mj_yakuman: string;
  mj_tenpai: string;
  mj_noten: string;
  mj_yourTurn: string;
  mj_riichiMode: string;
  mj_claimPrompt: string;
  mj_waitingOthers: string;
  mj_dealer: string;
  mj_needFour: string;
  mj_chooseMeld: string;
  mj_from: string;
  mj_yakuHints: string;
  mj_hintTiles: string;
  mj_yakuDistance: string;
  mj_hanOnly: string;
  mj_waits: string;
  mj_shanten: string;
  mj_yakuless: string;
  mj_furiten: string;
  mj_showHints: string;
  mj_hideHints: string;
  mj_ukeire: string;
  mj_ukeireTotal: string;
  mj_ukeireDiscard: string;
  mj_remaining: string;
  mj_neededTiles: string;
  mj_targetCombination: string;
  game_arcade_snakes_classic: string;
  game_arcade_xox_multi: string;
  game_arcade_xox_glow: string;
}

// v1.2.22: English is the complete source of truth. Every other language
// is partial — a missing key falls back to English at runtime via getT(),
// so a new key only ever needs en + ja to ship. ar/ph/bn keep their
// existing 47-key blocks; new keys fall back to English there until
// someone translates them.
export const translations: {
  en: Translations;
  ar: Partial<Translations>;
  ph: Partial<Translations>;
  bn: Partial<Translations>;
  ja: Partial<Translations>;
} = {
  en: {
    error_adminPasswordRequired: "admin registration requires the admin password",
    error_adminRequired: "admin required",
    error_alreadyClaimed: "already claimed",
    error_alreadyFriends: "already friends",
    error_alreadyOwned: "already owned",
    error_avatarFormat: "avatar must be a WebP, PNG or JPEG image",
    error_avatarTooBig: "avatar must be 200KB or less",
    error_cannotAddSelf: "cannot add yourself",
    error_cannotGiftSelf: "cannot gift yourself",
    error_cannotPassReversi: "Cannot pass while a legal Reversi move exists",
    error_cannotRejoin: "you cannot rejoin a game you have left",
    error_botEntryFee: "Cannot add a bot to a room with an entry fee.",
    error_botRoomFull: "Room is already full.",
    error_botRoomIdRequired: "Room ID is required.",
    error_checkersNoPiece: "Checkers: no piece on the from-square",
    error_checkersNotYours: "Checkers: that piece is not yours",
    error_chessFenInvalid: "Chess FEN is invalid",
    error_claimFailed: "claim failed, please retry",
    error_connect4Full: "Connect 4 column is full",
    error_currentPasswordWrong: "current password is incorrect",
    error_diceAlreadyRolled: "dice already rolled for this turn",
    error_gameFinished: "game has already finished",
    error_gameFinished2: "this game has already finished",
    error_giftFailed: "gift failed",
    error_goOccupied: "Go intersection is already occupied",
    error_gomokuOccupied: "Gomoku cell is already occupied",
    error_invalidPlayerId: "Couldn't verify your player account. Please try again.",
    error_illegalCheckers: "Illegal Checkers move",
    error_illegalGoSuicide: "Illegal Go move: suicide is not allowed",
    error_illegalReversi: "Illegal Reversi move: it flips no discs",
    error_insufficientCoins: "insufficient coins",
    error_internal: "internal error",
    error_invalidAdminPassword: "invalid admin password",
    error_invalidChessSquare: "Invalid chess square",
    error_invalidCredentials: "invalid username or password",
    error_loginRequired: "login required",
    error_newPasswordShort: "new password must be at least 8 characters",
    error_newPasswordShortClient: "New password must be at least 8 characters",
    error_notFound: "not found",
    error_notInProgress: "game is not in progress",
    error_notParticipant: "not a participant of this room",
    error_notParticipant2: "not a participant",
    error_notYourTurn: "not your turn",
    error_onlyHostReset: "only the host can reset the room",
    error_onlyHostStart: "only the host can start the game",
    error_passwordShort: "password must be at least 8 characters",
    error_passwordShortClient: "Password must be at least 8 characters",
    error_pleaseRetry: "please retry",
    error_profileSaveFailed: "profile save failed, please retry",
    error_requestAlreadySent: "request already sent",
    error_requestFailed: "request failed",
    error_reversiOccupied: "Reversi cell is already occupied",
    error_roomNotFound: "room not found",
    error_serverPurchaseFailed: "purchase failed, please retry",
    error_serverRoomFull: "room is full (4 players maximum)",
    error_serverUsernameTaken: "username already taken",
    error_sosFilled: "SOS cell is already filled",
    error_spinCooldown: "spin is on cooldown",
    error_unauthorized: "login required",
    error_unknownSkin: "unknown skin",
    error_userNotFound: "user not found",
    error_usernameRules: "username must be 2-15 chars of lowercase letters, digits, or _",
    error_usernameRulesClient: "Username must be 2-15 characters: lowercase letters, numbers and _ only",
    error_versionConflict: "version conflict, retry",
    error_versionMismatch: "version mismatch",
    error_xoxTaken: "XOX cell is already taken",
    play: "Play",
    stats: "Leaderboard",
    shop: "Shop",
    friends: "Friends",
    spin: "Spin",
    settings: "Settings",
    volume: "Master Volume",
    music: "Music",
    gameSfx: "Game SFX",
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
    arenaSubtitle: "Play Together Online",
    joinKingdom: "Join NJ Play",
    saveProgressDesc: "Save your progress, connect with friends, and unlock exclusive colors.",
    doubleTokenBlock: "Double Token Safe Block",
    requireKill: "Require Kill to Enter Home",
    oneCoinOutside: "One Coin Outside Mode",
    rollAfterSix: "Roll again after a 6",
    languageLabel: "Language",
    inbox: "Inbox",
    newInvites: "Pending Game & Friend Invites",
    wallet: "Wallet",
    tasks: "Tasks",
    achievementsQuests: "Achievements & Quests",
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
    localVs: "Local VS",
    admin_active: "ACTIVE",
    admin_activeTablesLabel: "Active Rooms:",
    admin_all: "All",
    admin_anonymous: "Anonymous",
    admin_applyChanges: "Apply Changes",
    admin_broadcast: "Broadcast Message",
    admin_broadcastPlaceholder: "Message displayed to all players...",
    admin_closed: "CLOSED",
    admin_confirmDeleteRoom: "Delete and close this game room?",
    admin_confirmForceLogout: "Force logout {name}?",
    admin_confirmForceLogoutAll: "Log out all players? Their sessions will end.",
    admin_confirmPurgeRooms: "Delete all rooms?",
    admin_confirmPurgeTables: "Delete all active rooms?",
    admin_consoleTitle: "NJ Play Admin",
    admin_controlsTitle: "Admin Tools",
    admin_dbEngine: "Database Engine:",
    admin_defaultPlayer: "Player",
    admin_defaultPrice: "default {price}",
    admin_delete: "Delete",
    admin_deleteUserConfirmPost: "?",
    admin_deleteUserConfirmPre: "Are you sure you want to permanently delete",
    admin_deleteUserTitle: "Delete User?",
    admin_diceControllerInit: "Dice control isn't available for this game.",
    admin_editing: "Editing: {name}",
    admin_errDeleteRoom: "Error removing room.",
    admin_errDeleteRooms: "Failed to delete rooms.",
    admin_errDeleteUser: "Failed to delete user.",
    admin_errForceLogout: "Failed to force logout user.",
    admin_errForceLogoutAll: "Failed to force logout all players.",
    admin_errLoadRooms: "Failed to load active rooms.",
    admin_errLoadSettings: "Failed to load settings.",
    admin_errLoadUsers: "Failed to load players.",
    admin_errSaveSettings: "Failed to save settings.",
    admin_errUpdateUser: "Failed to apply profile changes.",
    admin_findNumberHelper: "Find Number Board Helper",
    admin_forceDicePanel: "Force Dice Control Panel",
    admin_forcePauseAll: "Force Pause (All Players)",
    admin_gameHelpers: "Game Helpers",
    admin_globalActions: "Global Actions",
    admin_globalActionsDesc: "Maintenance actions that affect all rooms and players.",
    admin_globalGameState: "Global Game State",
    admin_inactive: "INACTIVE",
    admin_labelCoins: "Coins Balance",
    admin_labelExp: "Total EXP (Lvl {level})",
    admin_labelLosses: "Total Losses",
    admin_labelUsername: "Username",
    admin_labelWins: "Total Wins",
    admin_levelShort: "Lvl {level}",
    admin_liveConsole: "Live",
    admin_loadingPlayers: "Loading player profiles...",
    admin_logoutAllDispatched: "Logged out all players.",
    admin_logoutDispatched: "Logged out {name}.",
    admin_lossesShort: "L: {count}",
    admin_memoryPeekInit: "Memory peek isn't available for this game.",
    admin_memoryWatch: "Peek at Memory Cards",
    admin_networkEngine: "Network & Engine",
    admin_noHelpersForGame: "No custom helpers for {game}.",
    admin_noPlayersMatch: "No players match your search filter.",
    admin_noRooms: "No active rooms currently open.",
    admin_off: "OFF",
    admin_on: "ON",
    admin_online: "Online",
    admin_opened: "OPENED",
    admin_pause: "Pause",
    admin_pausePlayer: "Pause Specific Player",
    admin_privileges: "Admin privileges",
    admin_privilegesSelf: " (you cannot remove your own)",
    admin_purgeRooms: "Delete All Rooms",
    admin_purgeTables: "Delete All Active Rooms",
    admin_realtimeSync: "Real-time Sync:",
    admin_refresh: "Refresh",
    admin_refreshTitle: "Refresh all data",
    admin_resumeAll: "Resume All (Remove Force Pause)",
    admin_resynced: "Database re-synchronized.",
    admin_roomClosed: "Room closed.",
    admin_roomCode: "CODE: {code}",
    admin_roomsPurged: "Deleted {count} active room(s).",
    admin_saveSettings: "Save Settings",
    admin_saving: "Saving...",
    admin_scanningTables: "Loading rooms...",
    admin_searchPlaceholder: "Search by name, email or UID...",
    admin_serverHealth: "Server Health",
    admin_settingsHeading: "Economy & Rules Settings",
    admin_settingsSaved: "Settings saved.",
    admin_showingPost: "of {total} players",
    admin_showingPre: "Showing",
    admin_skinBoard: "Board Skins",
    admin_skinBorder: "Border Skins",
    admin_skinChess: "Chess Piece Sets",
    admin_skinChessBoard: "Chess Boards",
    admin_skinCoin: "Coin Skins",
    admin_skinDice: "Dice Skins",
    admin_skinPrices: "Skin Prices",
    admin_skinPricesDesc: "Override a skin's price in coins. Leave blank to use the default price.",
    admin_skinShogi: "Shogi Piece Sets",
    admin_skinShogiBoard: "Shogi Boards",
    admin_skinThemes: "Themes",
    admin_startingCoins: "Starting Coins for New Players",
    admin_statCoins: "Total Coins in Play",
    admin_statPlayers: "Registered Players",
    admin_statRooms: "Active Rooms",
    admin_statWins: "Total Wins",
    admin_tabOverview: "Dashboard & Insights",
    admin_tabRooms: "Active Rooms ({count})",
    admin_tabSettings: "Settings",
    admin_tabUsers: "Players ({count})",
    admin_terminateSessions: "End All User Sessions",
    admin_thActions: "Quick Actions",
    admin_thCloseTable: "Close Room",
    admin_thGameMode: "Game Mode",
    admin_thPerformance: "Performance (W / L / Level)",
    admin_thPlayer: "Player",
    admin_thPlayers: "Players",
    admin_playerLeft: "LEFT",
    admin_roomStatusWaiting: "Waiting",
    admin_roomStatusPlaying: "Playing",
    admin_roomStale: "STALE",
    admin_roomUpdated: "updated {time}",
    admin_thRole: "Role",
    admin_thRoomCode: "Room & Invite Code",
    admin_thStatusBet: "Status & Bet",
    admin_thisGame: "this game",
    admin_title: "Admin",
    admin_titleDeletePlayer: "Delete Player",
    admin_titleEditPlayer: "Edit Player Details",
    admin_titleForceLogout: "Force Logout Player",
    admin_titleForceTerminateRoom: "Force Terminate Room",
    admin_topCoins: "Top Coin Holders",
    admin_unpause: "Unpause",
    admin_userDeleted: "User {name} permanently removed.",
    admin_userUpdated: "Player updated.",
    admin_versionTag: "v2.0",
    admin_winsShort: "W: {count}",
    arcade_activePlayer: "Active Player",
    arcade_aiBot: "AI Bot",
    arcade_aiBotName: "AI Bot {n}",
    arcade_back: "Back to Arcade",
    arcade_botLevel: "Bot Difficulty",
    arcade_botOpponents: "Computer Opponents",
    arcade_botThinking: "Bot is thinking…",
    arcade_clearStats: "Clear Stats & Scores",
    arcade_computerBot: "Computer Bot",
    arcade_currentTurn: "Current Turn",
    arcade_diffEasy: "Easy",
    arcade_diffHard: "Hard",
    arcade_diffMedium: "Medium",
    arcade_drawResult: "Round ends in a Draw!",
    arcade_draws: "Draws",
    arcade_eventLogs: "Event Log",
    arcade_exitArena: "Exit Game",
    arcade_goalTile: "GOAL",
    arcade_human: "Player",
    arcade_ladderStart: "Ladder Start",
    arcade_launch: "Start Game",
    arcade_launchArena: "Start Game",
    arcade_legendLadders: "Ladders (Climb Up)",
    arcade_legendSnakes: "Snakes (Slide Down)",
    arcade_logExact: "{name} rolled a {roll} but needs exact roll to reach 100.",
    arcade_logLadder: "Climbed a ladder to tile {tile}!",
    arcade_logMoved: "{name} rolled a {roll} and moved to tile {tile}.",
    arcade_logSnake: "Ouch! Bitten by a snake! Slipped down to tile {tile}.",
    arcade_logStarted: "Game started! Good luck.",
    arcade_logWelcome: "Welcome! Roll the dice to start the race.",
    arcade_nBots: "{n} Bots",
    arcade_newRace: "Set Up a New Race",
    arcade_noBots: "No Bots",
    arcade_numPlayers: "Number of Players (2 to 4)",
    arcade_oWins: "O Wins",
    arcade_oneBot: "1 Bot",
    arcade_passPlay: "Pass & Play",
    arcade_playAgain: "Play Again",
    arcade_playerName: "Player {n}",
    arcade_playerO: "Player O",
    arcade_playerOf: "Player {cur} of {total}",
    arcade_playerXYou: "Player X (You)",
    arcade_playersBtn: "{n} Players",
    arcade_resetBoard: "Reset Board",
    arcade_rollDice: "Roll Dice",
    arcade_rolling: "Rolling…",
    arcade_roundConcluded: "Round Over",
    arcade_selectMode: "Select Game Mode",
    arcade_sessionScores: "Session Scores",
    arcade_snakeStart: "Snake Start",
    arcade_snakesDesc: "Roll the dice, climb ladders, and avoid snakes! Play locally with friends or against computer AI.",
    arcade_snakesPlayers: "2-4 Players",
    arcade_snakesSetup: "Setup Snakes & Ladders",
    arcade_snakesSetupDesc: "Choose how to play. You can play offline against AI bots, or pass-and-play with friends.",
    arcade_startRace: "Start Race",
    arcade_startTile: "START",
    arcade_subtitleMenu: "Select an interactive mini-game",
    arcade_tilePosition: "Tile Position:",
    arcade_title: "Games Arcade",
    arcade_vsAi: "VS Computer AI",
    arcade_winResult: "Player {symbol} wins the round!",
    arcade_winnerText: "{name} finished first!",
    arcade_winnerTitle: "We Have A Winner!",
    arcade_xWins: "X Wins",
    arcade_xoxDesc: "Challenge a friend in local pass & play, or play against the computer AI on Easy, Medium, or Hard.",
    arcade_xoxPlayers: "VS Bot or Player",
    arcade_xoxSetup: "Setup Tic-Tac-Toe",
    arcade_xoxSetupDesc: "Play Tic-Tac-Toe locally with a friend (Pass & Play) or against the computer.",
    auth_adminPassword: "Admin Password (ADMIN_PASSWORD secret)",
    auth_confirmPassword: "Confirm Password",
    auth_createAccount: "Create Account",
    auth_loginDesc: "Save your progress, connect with friends, and unlock exclusive items.",
    auth_logoutDesc: "Are you sure you want to log out? You'll need to sign in again to see your friends list.",
    auth_logoutTitle: "Log Out?",
    auth_password: "Password",
    auth_signInRegister: "Sign In / Register",
    auth_signUp: "Sign Up",
    auth_title: "NJ Play",
    auth_usernameHint: "2–15 characters: lowercase letters, numbers and _ only. No email needed.",
    auth_usernameId: "Username (ID)",
    badge_champion: "Champion",
    badge_cosmicEmperor: "Cosmic Emperor",
    badge_elite: "Elite",
    badge_equipped: "Equipped",
    badge_expert: "Expert",
    badge_gamesRequired: "{count} Games",
    badge_grandmaster: "Grandmaster",
    badge_joinedRookie: "Newcomer",
    badge_knight: "Knight",
    badge_legendary: "Legendary",
    badge_master: "Master",
    badge_pro: "Pro",
    badge_progressGames: "{played} / {required} Games",
    badge_requiresMatches: "Requires {count} matches",
    badge_rookie: "Rookie",
    badge_skilled: "Skilled",
    badge_supremeGod: "Supreme God",
    badge_unlockDesc: "Play a total of {count} completed games to unlock this rank.",
    badge_veteran: "Veteran",
    badge_warrior: "Warrior",
    badge_welcome: "Welcome Badge",
    badge_welcomeDesc: "Unlocked automatically when you start playing!",
    board_bingoJoinToGetCard: "Join the game to get a Bingo card.",
    board_bingoSpectating: "Spectating Bingo",
    chat_cat_endgame: "Endgame",
    chat_cat_friendly: "Friendly",
    chat_cat_hype: "Hype",
    chat_cat_tactics: "Tactics",
    chat_closeChat: "Close chat",
    chat_empty: "No messages yet. Say hello to the room!",
    chat_msg_closeMatch: "Close match!",
    chat_msg_gg: "Good game (GG)!",
    chat_msg_goodLuck: "Good luck!",
    chat_msg_haveFun: "Have fun!",
    chat_msg_hello: "Hello everyone!",
    chat_msg_hurryUp: "Hurry up!",
    chat_msg_letsGo: "Let's go!",
    chat_msg_myBad: "Oops, my bad!",
    chat_msg_niceMove: "Nice move!",
    chat_msg_proGamer: "Pro gamer!",
    chat_msg_rematch: "Rematch?",
    chat_msg_thanks: "Thanks!",
    chat_msg_thinking: "Thinking...",
    chat_msg_unbelievable: "Unbelievable!",
    chat_msg_victoryMine: "Victory is mine!",
    chat_msg_wellPlayed: "Well played!",
    chat_placeholder: "Message the room...",
    chat_quickTitle: "Quick Chat",
    chat_roomTitle: "Room Chat",
    chat_send: "Send",
    chat_you: "You",
    colorBlue: "Blue",
    colorGreen: "Green",
    colorRed: "Red",
    colorYellow: "Yellow",
    color_blue: "Blue",
    color_green: "Green",
    color_red: "Red",
    color_yellow: "Yellow",
    common_adminPanel: "Admin Panel",
    common_anonymous: "Anonymous",
    common_anotherPlayer: "Another player",
    common_backToGames: "Back to Games",
    common_close: "Close",
    common_closeModal: "Close modal",
    common_copyUid: "Copy UID",
    common_country: "Country",
    common_current: "Current",
    common_delete: "Delete",
    common_done: "Done",
    common_equipped: "Equipped",
    common_friend: "Friend",
    common_goBack: "Go Back",
    common_leaderboard: "Leaderboard",
    common_level: "Level {level}",
    common_levelShort: "Lv.{level}",
    common_loadingInfo: "Loading Info...",
    common_loadingNjPlay: "Loading NJ Play...",
    common_loadingRealm: "Loading...",
    common_loadingStore: "Loading Store...",
    common_locked: "LOCKED",
    common_losses: "Losses",
    common_matches: "Matches",
    common_njPlayLogo: "NJ Play Logo",
    common_notifications: "Notifications",
    common_played: "Played",
    common_player: "Player",
    common_profile: "Profile",
    common_progress: "Progress",
    common_refresh: "Refresh",
    common_removing: "Removing...",
    common_rollNow: "Roll Now",
    common_saving: "Saving...",
    common_unlocked: "UNLOCKED",
    common_userLabel: "User: {name}",
    common_wins: "Wins",
    common_winsCount: "{count} Wins",
    common_you: "You",
    common_youSuffix: "{name} (You)",
    confirm_deleteUser: "Are you absolutely sure you want to delete {name}? This will erase their game stats, friends relationships, and access.",
    confirm_forceLogout: "Are you sure you want to forcefully logout {name}?",
    confirm_forceLogoutAll: "Are you sure you want to log out all users?",
    confirm_removeFriend: "Are you sure you want to remove {name} from friends?",
    error_acceptFriend: "Failed to accept friend request.",
    error_adminUpdateFailed: "Failed to update user profile details.",
    error_cancelFriendFailed: "Failed to cancel friend request.",
    error_challengeFailed: "Failed to send challenge.",
    error_createRoomFailed: "Failed to create game room.",
    error_soloFailed: "Could not start a solo match. Please try again.",
    error_currentPasswordRequired: "Enter your current password to change it.",
    error_deleteRoomsPrefix: "Failed to delete game rooms: ",
    error_deleteUserFailed: "Failed to delete user profile.",
    error_fetchPlayers: "Couldn't load the player list. Check your permissions.",
    error_forceLogoutAllFailed: "Failed to force logout all users.",
    error_forceLogoutFailed: "Failed to force logout user.",
    error_friendSelf: "You cannot send a friend request to yourself.",
    error_gameStarted: "Game has already started.",
    error_insufficientMoney: "Insufficient NJ Money! You need {amount} NJ Money to buy this theme/skin. Earn NJ Money by playing matches!",
    error_loginToChallenge: "Please log in to challenge friends.",
    error_loginToSendFriend: "Please log in to send friend requests.",
    error_passwordLength: "New password must be at least 8 characters long.",
    error_passwordMismatch: "Passwords do not match.",
    error_purchaseFailed: "Purchase failed. Please try again.",
    error_refreshFriendsFailed: "Failed to refresh friends list.",
    error_removeFriendFailed: "Failed to remove friend.",
    error_roomFull: "This room is full ({max} players maximum).",
    error_roomFull4: "This room is full (4 players maximum).",
    error_roomNotExist: "Room does not exist.",
    error_searchFailed: "Error occurred during search.",
    error_sendFriendFailed: "Failed to send friend request.",
    error_signInToAddFriends: "Please sign in or register to add friends.",
    error_updateProfile: "Error updating profile.",
    error_userNotExist: "User with this username does not exist.",
    error_usernameChars: "Username must only contain lowercase letters, numbers, and underscores (no spaces/symbols). Example: player_01",
    error_usernameExists: "This username is already taken.",
    error_usernameLength: "Username must be between 2 and 15 characters.",
    error_usernameRequired: "Username is required for registration.",
    error_usernameTaken: "This username is already taken.",
    error_verifyInvite: "Couldn't verify the room from this invite.",
    error_verifyRoomFailed: "Failed to verify room details. Please try again.",
    friend_add: "Add",
    friend_cancelRequest: "Cancel Request",
    friend_challenge: "Challenge",
    friend_clickViewProfile: "Click to view profile card",
    friend_commandCenter: "Friends",
    friend_commandCenterDesc: "Search players, see who's online, and invite friends to play any of the {n} games.",
    friend_connected: "Already friends",
    friend_connectedFriends: "Friends ({count})",
    friend_deletePrefix: "Are you sure you want to remove ",
    friend_deleteSuffix: " from your friends list? This action is irreversible.",
    friend_deleteTitle: "Delete Friend?",
    friend_emptyHint: "Use the search bar above to find friends by username and add them as friends!",
    friend_inBattle: "In Battle",
    friend_listEmpty: "Your Friends List is Empty",
    friend_manageList: "Manage List",
    friend_markFavorite: "Mark favorite",
    friend_offline: "Offline",
    friend_online: "Online",
    friend_onlineCount: "{count} Online",
    friend_removeFavorite: "Remove favorite",
    friend_removeFriend: "Remove friend",
    friend_requestPending: "Friend Request Sent (Pending)",
    friend_resendInvite: "Resend Invite",
    friend_searchPlaceholder: "Search player username...",
    friend_sendRequest: "Send Friend Request",
    friend_socialArena: "Find friends",
    friend_viewProfile: "View player profile",
    game_aGame: "a game",
    game_acceptDraw: "Accept Draw",
    game_acceptPlay: "Accept & Play",
    game_acceptSwap: "Accept & Swap",
    game_activeLabel: "ACTIVE",
    game_addBot: "+ Add Bot",
    game_addBotHint: "Don't want to wait? Add smart AI bots to fill empty seats and start playing immediately!",
    game_adminDice: "Admin Dice",
    game_arenaRoster: "Players ({count}/4)",
    game_arenaSuffix: "Match",
    game_autoFillBot: "Auto-Fill AI Bot",
    game_botBadge: "BOT",
    game_busyMode: "Busy Mode",
    game_busyModeTitle: "Busy Mode: AI assistant automatically rolls and plays on your behalf.",
    game_busyOn: "Busy: ON",
    game_champion: "Champion",
    game_chatShort: "Chat",
    game_checkmateTitle: "CHECKMATE",
    game_chessBishop: "Bishop",
    game_chessBlackVictorious: "Black wins",
    game_chessCheck: "CHECK!",
    game_chessCheckmate: "CHECKMATE!",
    game_chessDraw: "DRAW",
    game_chessKnight: "Knight",
    game_chessPiece: "chess piece",
    game_chessPromotePawn: "Promote Pawn",
    game_chessQueen: "Queen",
    game_chessRook: "Rook",
    game_chessStalemate: "Stalemate",
    game_chessWhiteVictorious: "White wins",
    game_claimCoins: "Claim Coins!",
    game_close: "Close",
    game_codeCopied: "Code Copied!",
    game_colorBlue: "Blue",
    game_colorGreen: "Green",
    game_colorRed: "Red",
    game_colorSwapTitle: "Color Swap Request",
    game_colorYellow: "Yellow",
    game_connectionAlert: "Connection Problem",
    game_connectionLost: "Connection Lost",
    game_connectionLostBody: "Reconnecting… Please check your internet connection.",
    game_copyCode: "Copy Code",
    game_copyCodeTitle: "Copy 4-digit code",
    game_copyInviteCodeTitle: "Copy Invite Code",
    game_copyLink: "Copy Link",
    game_copyLinkTitle: "Copy Invite Link",
    game_countryTitle: "Country",
    game_dataLabel: "Data",
    game_decline: "Decline",
    game_descBingo: "Bingo grid match! Get 5 lines first.",
    game_descBingoAlt: "10x10 Bingo. Be the first to get 5 lines.",
    game_descCheckers: "Standard Checkers. Capture all opponent pieces.",
    game_descCheckersAlt: "Standard Checkers. Capture all opponent pieces or block their moves.",
    game_descChess: "Standard Chess. Win with strategy and tactics.",
    game_descConnect4: "Drop chips to connect four in a row.",
    game_descDots: "Connect dots to form boxes and score points.",
    game_descFind: "Race to find target numbers in a grid.",
    game_descFindAlt: "Race to find the target number in a 10x10 grid.",
    game_descGo: "Capture territory and stones in this ancient strategy game.",
    game_descGoAlt: "Capture territory and stones in this ancient game of strategy.",
    game_descGomoku: "Place stones to get 5 in a row.",
    game_descGomokuAlt: "Place stones to get exactly five in a row to win.",
    game_descLudo: "Roll the dice and race your tokens home safely.",
    game_descMemory: "Flip hidden cards and memorize positions to collect pairs.",
    game_descMemoryAlt: "Flip pairs of hidden cards to find all matching pairs.",
    game_descQuoridor: "Guide your pawn home while blocking rivals with walls.",
    game_descReversi: "Trap opponent pieces to flip them to your color.",
    game_descReversiAlt: "Trap your opponent's pieces to flip them to your color.",
    game_descShogi: "Japanese chess on a 9x9 board. Capture, drop, and promote to checkmate the King.",
    game_descSnakes: "Avoid slippery snakes and climb ladders.",
    game_descSos: "Place S or O to form SOS lines.",
    game_descSosAlt: "Place S or O to form SOS lines on a 10x10 board.",
    game_descWord: "Find all hidden words in the character grid.",
    game_descXox: "Classic Tic-Tac-Toe. Align 3 marks to win.",
    game_descXoxAlt: "Classic Tic-Tac-Toe. Align three marks to win.",
    game_dismissTitle: "Dismiss",
    game_drawAccepted: "Draw request accepted.",
    game_drawAgreed: "Draw agreed.",
    game_drawButton: "Draw",
    game_drawDeclinedAction: "{color} declined the draw request.",
    game_drawNoWinner: "Nobody won. It was a draw!",
    game_drawOffered: "Your opponent has offered a draw.",
    game_drawOfferedAction: "{color} offered a draw.",
    game_drawReasonDraw: "Draw",
    game_drawReasonFiftyMove: "50-Move Rule",
    game_drawReasonInsufficient: "Insufficient Material",
    game_drawReasonJishogi: "Jishogi (Impasse)",
    game_drawReasonSennichite: "Sennichite (Fourfold Repetition)",
    game_drawReasonMutual: "Mutual Agreement",
    game_drawReasonStalemate: "Stalemate",
    game_drawReasonThreefold: "Threefold Repetition",
    game_drawRequest: "Draw Request",
    game_drawTitle: "DRAW",
    game_drawWait: "Wait",
    game_drawWaiting: "Waiting for Opponent...",
    game_emergencyHide: "Emergency Hide",
    game_entryLabel: "ENTRY:",
    game_errorChangeGame: "Could not change lobby game type.",
    game_errorConnection: "Connection failure.",
    game_errorConnectionRetry: "Connection failed. Please retry.",
    game_errorCreateRoom: "Failed to create game room.",
    game_errorKicked: "You were kicked from the room.",
    game_errorRoomInactive: "This room is no longer available.",
    game_errorStartGame: "Could not start game.",
    game_filterAll: "All Games (18)",
    game_filterClassic: "Classic Boards (3)",
    game_filterSpeed: "Speed & Fun (5)",
    game_filterStrategy: "Strategy & Duo (8)",
    game_findNewTargetNumber: "NEW TARGET NUMBER",
    game_findNumber: "FIND THIS NUMBER",
    game_friendlyMatch: "Friendly Match (Local Play)",
    game_hostBadge: "Host",
    game_howToPlay: "How to play {game}",
    game_inviteFriends: "Invite Friends",
    game_joinRematch: "Join Rematch Lobby",
    game_kickPlayerMsg: "Are you sure you want to remove {name} from the room?",
    game_kickPlayerTitle: "Kick Player",
    game_kickTitle: "Kick {name}",
    game_killsTitle: "Captures",
    game_launchBattle: "Start Game ({count}/4 Players)",
    game_leaveLobby: "Leave Lobby",
    game_leaveMatch: "Leave Match",
    game_leaveRoomBody: "Are you sure you want to leave? If a match is in progress, leaving will disrupt the game for other players.",
    game_leaveRoomTitle: "Leave Room?",
    game_leaveShort: "Leave",
    game_linkCopied: "Link Copied!",
    game_loadingBoard: "Loading Game Board...",
    game_loadingGame: "Loading Game...",
    game_loadingLobbies: "Loading NJ Play Lobbies...",
    game_loadingSos: "Loading SOS Game...",
    game_lobbySession: "Swap colors in this lobby",
    game_localMatchStarted: "Local pass-and-play {game} match started!",
    game_ludoManagedDesc: "Play Ludo on the main board, with double-token blocks, safe cells, and a race home for up to 4 players.",
    game_ludoMultiplayer: "Ludo Multiplayer",
    game_mainLobby: "Main Lobby",
    game_roomLobby: "Room Lobby",
    game_makeHostTitle: "Make {name} the Host",
    game_matchEntryFee: "Match Entry Fee",
    game_matchReset: "Match reset. A new pass-and-play rematch has started.",
    game_memoryCardsWillHide: "Cards will hide when time finishes",
    game_memoryMemorizeAll: "Memorize All Items!",
    game_movePawnTitle: "Move Pawn",
    game_needTwoPlayers: "You need at least 2 players to start the game.",
    game_newTargetWord: "NEW TARGET WORD",
    game_noFriends: "No friends added yet. Add friends on the main lobbies screen to connect and invite them!",
    game_noLegalMoves: "No legal moves",
    game_offlineBadge: "OFFLINE",
    game_offlineMode: "Offline Mode",
    game_openPod: "Open",
    game_pass: "Pass",
    game_pauseTitle: "Pause Turn: Freezes your timer so you can step away without losing your turn.",
    game_pauseTurn: "Pause Turn",
    game_pausedByAdmin: "Game Paused by Admin",
    game_pausedByAdminYou: "Paused by an admin",
    game_pausedFrozen: "All moves and timers are frozen until resumed by the admin.",
    game_pausedOn: "Paused: ON",
    game_pingTitle: "Ping: {ms}ms",
    game_placeLetter: "Place Letter",
    game_playAgain: "Play Again",
    game_playerFallback: "Player",
    game_playerName: "Player {n}",
    game_progressTitle: "Progress",
    game_quickChatTitle: "Quick Chat",
    game_quoridorNoTrapping: "No Trapping! A wall cannot completely block any player's path to their goal.",
    game_readyToLaunch: "Ready to Start",
    game_reasonLabel: "Reason",
    game_reconnectPaused: "Match is paused. Opponent has 60 seconds to rejoin before forfeiting.",
    game_reconnecting: "Attempting to reconnect...",
    game_removeBotTitle: "Remove Bot",
    game_requestSwapTitle: "Request color exchange with {name}",
    game_resignationTitle: "RESIGNATION",
    game_rolledA: "{color} rolled a {val}!",
    game_rolledNoMoves: "{color} rolled a {val} (no possible moves). Turn passed to {next}.",
    game_rolledThreeSixes: "{color} rolled three 6s in a row! Turn passed to {next}.",
    game_roomChatTitle: "Room Chat",
    game_roomCodeLabel: "Room Code:",
    game_roomLabel: "Room:",
    game_rulesInfoTitle: "Game Rules & Info",
    game_rulesShort: "Rules (i)",
    game_runnerUp: "Runner-Up",
    game_searchPlaceholder: "Search any game...",
    game_selectBoard: "Select Game Board",
    game_selectBoardDesc: "Choose a game category and select a board to set up in your room.",
    game_selectGameSwitch: "Select Game to Switch",
    game_sendInvite: "Send Invite",
    game_sendInviteHint: "• Pressing \"Send Invite\" triggers an instantaneous game notification directly on your friend's UI!",
    game_sendReactionTitle: "Send reaction",
    game_sended: "Sent",
    game_showResults: "Show Results",
    game_slotAvailable: "{color} Slot Available",
    game_snakesDesc: "Snakes & Ladders: avoid the snakes and climb the ladders to reach square 100 first.",
    game_snakesFinish: "FINISH",
    game_snakesStart: "START",
    game_someone: "Someone",
    game_spectateBoard: "Spectate Board",
    game_stakedAmount: "ENTRY FEE",
    game_stakedTitle: "{name} paid {fee} NJ to enter",
    game_stickerAdd: "Add sticker",
    game_stickerCustom: "My stickers",
    game_stickerDelete: "Delete sticker",
    game_stickerEmpty: "No stickers yet. Add a GIF, PNG or WebP with the + button.",
    game_stickerEmptyOffline: "Add your stickers in an online game.",
    game_gifSearch: "GIF search",
    game_gifSearchPlaceholder: "Search GIFs",
    game_gifSearchError: "GIF search failed.",
    game_gifNoResults: "No GIFs found.",
    game_gifNotConfigured: "GIF search is not set up yet.",
    game_gifLoadingMore: "Loading more...",
    game_gifLoadMoreError: "Could not load more. Tap to retry.",
    game_stickerErrorDelete: "Could not delete the sticker.",
    game_stickerErrorLimit: "You can have up to 20 stickers.",
    game_stickerErrorLoad: "Could not load your stickers.",
    game_stickerErrorSize: "Image must be 2MB or smaller.",
    game_stickerErrorType: "Only GIF, PNG or WebP images can be used.",
    game_stickerErrorUpload: "Upload failed.",
    game_stickerLoading: "Loading...",
    game_stickerUploading: "Uploading...",
    game_swapButton: "Swap",
    game_swapRequestBody: " (playing as {fromColor}) requests to swap colors with you (you are playing as {toColor}). Do you accept?",
    game_swapWaiting: "Waiting for {name} to accept your color swap request...",
    game_switchGame: "Switch Game",
    game_thirdPlace: "3rd Place",
    game_toastCoinsGift: "Coins Gift",
    game_toastFriendOnline: "Friend Online",
    game_toastFriendReqSuffix: " sent you a friend request!",
    game_toastFriendRequest: "Friend Request",
    game_toastGiftMid: " sent you a gift of ",
    game_toastGiftSuffix: " NJ Money!",
    game_toastInviteMid: " is online and inviting you to play ",
    game_toastInvitePost: "!",
    game_toastInvitePre: "Your friend ",
    game_totalPoolReward: "Total Pool Reward",
    game_totalPot: "TOTAL POT:",
    game_transferHostMsg: "Are you sure you want to transfer host privileges to {name}?",
    game_transferHostTitle: "Transfer Host",
    game_turnExpired: "{color}'s turn expired. Passed to {next}.",
    game_victoryPodium: "VICTORY PODIUM",
    game_viewProfile: "View profile",
    game_waitingHostLaunch: "Waiting for the host to start the game...",
    game_waitingHostRematch: "Waiting for host to initiate rematch...",
    game_waitingReconnect: "Waiting for opponent to reconnect ({sec}s)",
    game_waitingSecondPlayer: "Waiting for 2nd Player",
    game_wallHTitle: "Horizontal Wall ({count} left)",
    game_wallVTitle: "Vertical Wall ({count} left)",
    game_winReasonEnteringKing: "Entering King (Jishogi)",
    game_winReasonForfeit: "Opponent Forfeit",
    game_winReasonNoLegalMoves: "No Legal Moves",
    game_winReasonPerpetualCheck: "Perpetual Check",
    game_winner1st: "1st Place",
    game_winner2nd: "2nd Place",
    game_winner3rd: "3rd Place",
    game_wordSpelling: "Spelling:",
    game_yesConfirm: "Yes, Confirm",
    game_yesLeave: "Yes, Leave",
    game_youBadge: "YOU",
    game_youSuffix: "(You)",
    game_yourControls: "Your Controls ({color})",
    gameinfo_bingo_how1: "Each player is given a grid card with random numbers.",
    gameinfo_bingo_how2: "Numbers are drawn randomly one by one.",
    gameinfo_bingo_how3: "Mark off the drawn numbers on your card.",
    gameinfo_bingo_overview: "The classic game of numbers and lines. Complete rows, columns, or diagonals on your card to call BINGO!",
    gameinfo_bingo_rule1: "Line Completion: Form lines horizontally, vertically, or diagonally.",
    gameinfo_bingo_rule2: "Winning: Be the first to claim lines or full card to win.",
    gameinfo_bingo_tip1: "Keep alert to mark numbers as soon as they are called.",
    gameinfo_checkers_how1: "Played on an 8x8 grid. Players use White or Black pieces on the dark squares.",
    gameinfo_checkers_how2: "Pieces can only move diagonally onto empty dark squares.",
    gameinfo_checkers_how3: "Normal pieces can only move forward diagonally. When a piece reaches the opposite end of the board, it becomes a King!",
    gameinfo_checkers_overview: "The classic game of diagonal leaps. Leap over opponent pieces to capture them, promote your checkers to Kings, and clear the board.",
    gameinfo_checkers_rule1: "Winning: Capture all opponent pieces, or block the opponent so they have no valid moves left on their turn.",
    gameinfo_checkers_rule2: "Capturing: Jump over an adjacent opponent's piece diagonally into an empty cell immediately behind it to capture and remove it.",
    gameinfo_checkers_rule3: "King Promotion: Kings can move diagonally both forward and backward.",
    gameinfo_checkers_tip1: "Keep your back row intact for as long as possible to prevent opponent promotions.",
    gameinfo_checkers_tip2: "Center control is important, but do not leave your checkers isolated near the edges where they can be cornered.",
    gameinfo_checkers_tip3: "Sacrifice pieces when needed to set up dual capture jumps or block critical opponent lines.",
    gameinfo_chess_how1: "Played on an 8x8 grid. Players select either White or Black colors.",
    gameinfo_chess_how2: "White always moves first, followed by Black.",
    gameinfo_chess_how3: "Each piece has unique move patterns: Pawns move forward, Knights jump in L-shapes, Bishops slide diagonally, Rooks slide straight, Queens slide in any direction, and Kings move 1 step.",
    gameinfo_chess_overview: "The classic game of strategy. Coordinate your pieces, trap the enemy King, and protect your own.",
    gameinfo_chess_rule1: "Winning: Checkmate the opponent's King to win the game.",
    gameinfo_chess_rule2: "Capturing: Move your piece to a square occupied by an opponent's piece to capture it and remove it from the board.",
    gameinfo_chess_tip1: "Control the center four squares early in the game to command the board flow.",
    gameinfo_chess_tip2: "Develop your Knights and Bishops early before launching major attacks with your Queen.",
    gameinfo_chess_tip3: "Always protect your King by keeping pawns in front of it and castling early if possible.",
    gameinfo_connect4_how1: "Played on a vertical grid with 7 columns and 6 rows.",
    gameinfo_connect4_how2: "Take turns choosing a column to drop your colored disc into.",
    gameinfo_connect4_how3: "The disc falls to the lowest available unoccupied cell in that column.",
    gameinfo_connect4_overview: "A vertical grid game. Drop discs to line up four in a row before your opponent does.",
    gameinfo_connect4_rule1: "Winning: Align four of your colored discs in a continuous straight line—either horizontally, vertically, or diagonally.",
    gameinfo_connect4_rule2: "Draw: If the board is completely filled with discs and no line of four is formed, the match is a draw.",
    gameinfo_connect4_tip1: "Focus on the middle column—it provides the most connection pathways.",
    gameinfo_connect4_tip2: "Always scan the board to block your opponent's groups of three before they drop the final fourth disc.",
    gameinfo_connect4_tip3: "Look for double threats: creating two win-paths simultaneously so the opponent can only block one.",
    gameinfo_dots_how1: "The board consists of a grid of dots.",
    gameinfo_dots_how2: "On your turn, draw a single horizontal or vertical line between two adjacent unjoined dots.",
    gameinfo_dots_overview: "Connect dots to form boxes. Claim as many boxes as you can!",
    gameinfo_dots_rule1: "Completing a Box: If your line completes a 1x1 square box, you claim that box, earn 1 point, and take another turn right away.",
    gameinfo_dots_rule2: "Winning: The game ends when no more lines can be placed. The player who has claimed the most boxes wins.",
    gameinfo_dots_tip1: "Avoid completing the third side of any box early in the game, as your opponent will immediately claim it.",
    gameinfo_dots_tip2: "Try to create 'chains' of boxes that you can claim all at once when your opponent is forced to open one.",
    gameinfo_fallbackHow: "Take turns making your moves according to the board rules.",
    gameinfo_fallbackOverview: "Classic strategic turn-based game.",
    gameinfo_fallbackRule: "Play strategically to outsmart your opponents!",
    gameinfo_fallbackTip: "Observe your opponents' pieces and plan your moves ahead.",
    gameinfo_find_how1: "Navigate the map to locate targets or find pathways.",
    gameinfo_find_how2: "Be fast to avoid obstacles and find the shortest path.",
    gameinfo_find_overview: "A fast-paced puzzle race to find the correct path or hidden treasures.",
    gameinfo_find_rule1: "Reach the destination first to win.",
    gameinfo_find_tip1: "Observe the map structure before rushing into moves.",
    gameinfo_go_how1: "Played on a 9x9 grid board.",
    gameinfo_go_how2: "Black moves first, followed by White. Take turns placing a single stone on empty line intersections.",
    gameinfo_go_how3: "If a player has no moves or wants to finish, they can press the Pass button.",
    gameinfo_go_overview: "Go is an ancient 9x9 board game of strategy. Players take turns placing stones, aiming to surround more empty territory than their opponent.",
    gameinfo_go_rule1: "Stones are placed on line intersections (not inside squares).",
    gameinfo_go_rule2: "Stones or groups must have 'liberties' (adjacent empty intersections) to stay on the board. A stone/group with 0 liberties is captured and removed.",
    gameinfo_go_rule3: "Suicide Rule: You cannot place a stone on an intersection that has 0 liberties, unless that move captures opponent stones to create liberties.",
    gameinfo_go_tip1: "Prioritize capturing corners and edges first; they require fewer stones to secure territory.",
    gameinfo_go_tip2: "Keep your stones connected so they share liberties and are harder to capture.",
    gameinfo_go_tip3: "Don't rush to save single stones. Focus on overall board influence and group connections.",
    gameinfo_gomoku_how1: "Played on a grid. Players alternate placing stones/markers of their color.",
    gameinfo_gomoku_how2: "Each player aims to align their markers on empty intersection points.",
    gameinfo_gomoku_overview: "An elegant abstract strategy game where players alternate turns placing stones to create a continuous line of five.",
    gameinfo_gomoku_rule1: "Winning: The first player to align exactly five of their stones in a continuous horizontal, vertical, or diagonal line wins the game.",
    gameinfo_gomoku_tip1: "Always look for open-ended lines of three or four to force defensive blocks.",
    gameinfo_gomoku_tip2: "Create double threats where you have two separate lines of three, making it impossible for the opponent to block both.",
    gameinfo_gotIt: "Got It • Let's Play!",
    gameinfo_howTo: "How to Play & Rules",
    gameinfo_instructions: "Gameplay Instructions",
    gameinfo_ludo_how1: "Each player has 4 tokens colored red, green, yellow, or blue.",
    gameinfo_ludo_how2: "Players take turns in clockwise order. Roll the die to determine movement.",
    gameinfo_ludo_how3: "A token can only enter active play when you roll a 6 (or a 1 if configured in rules).",
    gameinfo_ludo_how4: "Roll a 6 to earn an extra roll! However, rolling three consecutive 6s voids your turn.",
    gameinfo_ludo_how5: "Navigate all 4 of your tokens around the board and up your colored home path to the center base to win.",
    gameinfo_ludo_overview: "Ludo is a strategy board game for 2 to 4 players, in which players race their four tokens from start to finish according to rolls of a single die.",
    gameinfo_ludo_rule1: "Capture: Land on an opponent's token to capture it and send it back to their base yard. Capturing also awards you an extra roll!",
    gameinfo_ludo_rule2: "Safe Zones: Star-marked cells and colored starting columns are safe zones. Tokens on safe zones cannot be captured.",
    gameinfo_ludo_rule3: "Double Block: If configured, having two of your tokens on the same spot forms a blockade that opponents cannot land on or bypass.",
    gameinfo_ludo_tip1: "Keep tokens on safe zones when an opponent is lurking closely behind.",
    gameinfo_ludo_tip2: "Spread your tokens to maximize tactical blocking opportunities.",
    gameinfo_ludo_tip3: "Prioritize capturing opponent tokens to delay their progress and earn an extra roll.",
    gameinfo_memory_how1: "All cards are laid face down.",
    gameinfo_memory_how2: "On your turn, flip two cards face up.",
    gameinfo_memory_how3: "If the cards match, you keep the pair and earn points, and you get to go again.",
    gameinfo_memory_overview: "Test your focus and memory! Flip cards to find matching pairs under the tiles.",
    gameinfo_memory_rule1: "No Match: If the two flipped cards do not match, they are flipped back face down after a brief pause and your turn ends.",
    gameinfo_memory_rule2: "Winning: The player with the most matched pairs once all cards have been paired wins the game.",
    gameinfo_memory_tip1: "Pay close attention even during your opponents' turns to memorize the positions of flipped cards.",
    gameinfo_memory_tip2: "Keep a mental map of card locations to complete matches faster when you flip their partner.",
    gameinfo_overview: "Overview",
    gameinfo_quoridor_how1: "Each player's pawn starts on their own home edge.",
    gameinfo_quoridor_how2: "On your turn, you can either: move your pawn one tile orthogonally, OR place a wall.",
    gameinfo_quoridor_how3: "Wall placement: drag/click between tiles to place a horizontal or vertical block.",
    gameinfo_quoridor_overview: "A tense maze-building board game. Guide your pawn to the opposite side of the board, placing wooden walls to block your opponents' path.",
    gameinfo_quoridor_rule1: "Pawns can move 1 step orthogonally. You can jump over adjacent pawns.",
    gameinfo_quoridor_rule2: "Walls block movement. You cannot pass through them.",
    gameinfo_quoridor_rule3: "No Trap Rule: You cannot place a wall that completely blocks a pawn from reaching its goal; there must always be at least one open path.",
    gameinfo_quoridor_rule4: "Each player has a maximum of 5 walls per match. Use them wisely!",
    gameinfo_quoridor_tip1: "Place walls to delay opponents, but keep a reserve of walls for late-game defensive blocks.",
    gameinfo_quoridor_tip2: "Try to force your opponent into long, winding detours to gain turn advantages.",
    gameinfo_quoridor_tip3: "Pay close attention to your own open path to prevent getting boxed in.",
    gameinfo_reversi_how1: "Played on an 8x8 grid. Players are assigned White or Black disks.",
    gameinfo_reversi_how2: "Take turns placing a disk of your color on the board.",
    gameinfo_reversi_how3: "To make a valid move, you must trap one or more of your opponent's disks between your newly placed disk and another disk of your color along a horizontal, vertical, or diagonal line.",
    gameinfo_reversi_overview: "The strategic game of trapping and flipping opponent disks. Flip your opponent's disks by trapping them between your own to take over the board.",
    gameinfo_reversi_rule1: "Flipping: All of the opponent's trapped disks are flipped to your color.",
    gameinfo_reversi_rule2: "No Moves: If a player has no valid trapping moves, their turn is skipped.",
    gameinfo_reversi_rule3: "Winning: The game ends when the board is full or neither player can make a move. The player with the most disks of their color wins.",
    gameinfo_reversi_tip1: "Corners are incredibly powerful! Once you take a corner, it can never be flipped.",
    gameinfo_reversi_tip2: "Avoid taking squares adjacent to corners early in the game, as they can give your opponent easy access to the corners.",
    gameinfo_reversi_tip3: "Keep your early game moves compact to limit your opponent's options.",
    gameinfo_rules: "Key Game Rules",
    gameinfo_shogi_how1: "Played on a 9x9 board. One player is sente (Black) and moves first; the other is gote (White).",
    gameinfo_shogi_how2: "On your turn, move one of your pieces following its movement pattern, or drop a captured piece onto any empty square as your own.",
    gameinfo_shogi_how3: "Pieces that move into, out of, or within the enemy camp (the far three ranks) may promote and gain stronger moves — a promoted pawn becomes a gold general.",
    gameinfo_shogi_overview: "Japan's classic game of generals. Move your pieces across a 9x9 board, capture enemy pieces to reuse them as your own, and checkmate the enemy King.",
    gameinfo_shogi_rule1: "Winning: Checkmate the opponent's King — trap it so it has no legal escape — to win the game.",
    gameinfo_shogi_rule2: "Drops: Captured pieces switch sides and can be dropped onto any empty square, but a pawn cannot be dropped on a file that already has one of your unpromoted pawns, and a pawn drop cannot give immediate checkmate.",
    gameinfo_shogi_rule3: "Promotion: Most pieces may promote when they move into, out of, or within the enemy camp, gaining the moves of a gold general or stronger.",
    gameinfo_shogi_tip1: "Use dropped pieces to defend weak points — a dropped gold or silver near your King is a strong shield.",
    gameinfo_shogi_tip2: "Build a castle of gold and silver generals around your King before launching your attack.",
    gameinfo_shogi_tip3: "Trade pieces when you are ahead, but remember every captured piece comes back as a drop for your opponent.",
    shogi_check: "CHECK!",
    shogi_checkmate: "Checkmate",
    shogi_gote: "White",
    shogi_goteWins: "White wins",
    shogi_handPieces: "Captured Pieces",
    shogi_noPromote: "Don't promote",
    shogi_promote: "Promote",
    shogi_promotePrompt: "Promote?",
    shogi_sente: "Black",
    shogi_senteWins: "Black wins",
    shogi_stalemate: "Stalemate",
    gameinfo_snakes_how1: "All player coins start outside the board near their profile.",
    gameinfo_snakes_how2: "Take turns rolling the single die. You must roll a 6 to enter your coin into square 1 of the board.",
    gameinfo_snakes_how3: "Once inside, roll and move your coin forward the rolled number of squares following the grid path.",
    gameinfo_snakes_how4: "The first player to reach square 100 EXACTLY wins the match.",
    gameinfo_snakes_overview: "An ancient Indian classic board game where players race to the 100th square. It is a pure race of speed, climbing ladders to advance rapidly and avoiding slippery snakes that slide you backward.",
    gameinfo_snakes_rule1: "Ladders: Land on the base of a ladder to automatically climb up to its top square.",
    gameinfo_snakes_rule2: "Snakes: Land on the head of a snake to be swallowed, sliding down to the tip of its tail.",
    gameinfo_snakes_rule3: "No 6-Roll Streak (Optional): If the 'Roll after 6' setting is turned off, rolling a 6 will move your coin 6 steps but will NOT grant another roll. Turn passes immediately!",
    gameinfo_snakes_tip1: "Hope for high rolls near the start to secure safety early on.",
    gameinfo_snakes_tip2: "Beware of squares 99, 95, and 88, which host dangerous snakes that drag you far back.",
    gameinfo_snakes_tip3: "Patience is key — landing exactly on 100 requires precise matching rolls.",
    gameinfo_sos_how1: "Select either the S or O letter using the action buttons near the timer.",
    gameinfo_sos_how2: "Click on an empty cell on the 10x10 board to place your chosen letter.",
    gameinfo_sos_how3: "The board automatically highlights your completed SOS lines in your player color.",
    gameinfo_sos_overview: "SOS is a classic tactical connection game. Players take turns placing 'S' or 'O' letters to form continuous SOS sequences on a 10x10 board.",
    gameinfo_sos_rule1: "Objective: The player who creates the most 'SOS' lines (horizontal, vertical, or diagonal) is the winner!",
    gameinfo_sos_rule2: "Bonus Turn: Forming an 'SOS' line awards you 1 point and grants you an immediate bonus turn.",
    gameinfo_sos_rule3: "Game End: The game ends when the board is completely full of letters. The player with the highest score wins.",
    gameinfo_sos_tip1: "Be careful not to place a letter that lets your opponent immediately complete an SOS line on their next turn.",
    gameinfo_sos_tip2: "Try to spot potential dual completions where placing one letter completes multiple SOS lines at once.",
    gameinfo_sos_tip3: "Look ahead at empty spaces and force your opponent into unfavorable placements.",
    gameinfo_tips: "Winning Tips & Tricks",
    gameinfo_word_how1: "A 10x10 letter grid is generated along with a secret word list.",
    gameinfo_word_how2: "Click/touch and drag to highlight letters that spell words in the list.",
    gameinfo_word_how3: "The board automatically highlights your solved words in your player color!",
    gameinfo_word_overview: "A competitive grid search game. Find hidden words within a 10x10 matrix of letters to claim points and win.",
    gameinfo_word_rule1: "Only words from the active word list can be claimed.",
    gameinfo_word_rule2: "Each letter found yields 10 points. Longer words give larger score gains.",
    gameinfo_word_rule3: "The game ends when all words in the list are found. The player with the highest score wins.",
    gameinfo_word_tip1: "Scan the grid methodically for rare letters like Z, X, Q, or W to quickly isolate word coordinates.",
    gameinfo_word_tip2: "Move fast — other players are looking at the same board in real-time!",
    gameinfo_xox_how1: "Played on a classic 3x3 grid by exactly 2 players.",
    gameinfo_xox_how2: "Player 1 is always assigned the 'X' symbol and moves first.",
    gameinfo_xox_how3: "Player 2 is always assigned the 'O' symbol and moves second.",
    gameinfo_xox_how4: "Take turns placing your symbol in empty grid squares.",
    gameinfo_xox_overview: "A fast-paced 3x3 grid game. Tactical, and requires planning to outsmart your opponent.",
    gameinfo_xox_rule1: "Winning: Place three of your symbols in a continuous horizontal, vertical, or diagonal line to win.",
    gameinfo_xox_rule2: "Draw: If all 9 grid cells are filled and neither player has formed a line of three, the match ends in a draw.",
    gameinfo_xox_rule3: "Rematch: Press 'Play Again' to instantly swap turns and start a new round.",
    gameinfo_xox_tip1: "Starting in the center square is highly advantageous, giving you the most potential pathways.",
    gameinfo_xox_tip2: "Always block your opponent's line of two immediately to prevent them from securing a win.",
    gameinfo_xox_tip3: "Try to set up 'forks'—situations where you have two separate pathways to form three-in-a-row.",
    info_cfNote: "All accounts, coins, skins, and {n} multiplayer arcade games run on Cloudflare Workers + D1.",
    info_cfStep1: "# 1. Install Node.js dependencies",
    info_cfStep2: "# 2. Run local development server",
    info_cfStep3: "# 3. Access in any browser",
    info_cfStep4: "# 4. Build for standalone production",
    info_cloudflareHeading: "Cloudflare Hosting",
    info_cloudflareIntro: "NJ Play runs on Cloudflare Workers with a D1 database:",
    info_customHeading: "Skins Shop",
    info_customIntroPost: " in the header and browse three categories:",
    info_customIntroPre: "Personalize your matches by acquiring beautiful themes from the shop! Simply click",
    info_eco1Body: "Gold coins are the premium currency used to purchase board skins, dice patterns, and custom tokens in the Skins Shop.",
    info_eco1Title: "Customizing Items:",
    info_eco2Body: "Join public tables with entry fees. The winner takes the whole coin pot — no lobby fees! A tie for first splits the pot evenly.",
    info_eco2Title: "Earning in Lobbies:",
    info_eco3Post: "to their wallet.",
    info_eco3Pre: "Open any registered friend's profile from the Lobbies interface to send them a gift! Presets let you instantly transfer",
    info_eco3Title: "NJ Money Gifts:",
    info_economyHeading: "Gold Coins & Rewards",
    info_eq1Body: "Purchased items will immediately trigger a choice to equip them.",
    info_eq1Title: "Auto-Equip on Buy:",
    info_eq2Body: "Open your own profile statistics page by clicking your avatar in the upper right. Scroll down to your Inventory panel to see your unlocked collection!",
    info_eq2Title: "Profile Inventory:",
    info_eq3Post: " indicator will activate.",
    info_eq3Pre: "Just click any unlocked skin card in your inventory. A green checkmark",
    info_eq3Title: "Equipping items:",
    info_eq4Mid: " matches and ",
    info_eq4Post: " games!",
    info_eq4Pre: "Equipped skins are applied universally, meaning your custom board theme, dice animations, and token icons will show up in both",
    info_eq4Title: "Universal Application:",
    info_equipHeading: "Equipping Your Cosmetics",
    info_equipped: "Equipped",
    info_faq1A: "A: Yes! Our local server preserves the room state in real-time. Simply refresh your page, make sure you are logged into the same account, and you will see an \"Active Game Detected\" or simply enter the same room code to resume play!",
    info_faq1Q: "Q: I lost connection mid-game! Can I reconnect?",
    info_faq2A: "A: Absolutely. When playing in a Public or Private room, your board skin, custom-colored tiles, special dice designs, and unique token icons are broadcasted real-time to all spectators and opponents.",
    info_faq2Q: "Q: Do other players see my equipped skins?",
    info_faq3A: "A: Click your profile icon in the top header. You can change your nickname, select from dozens of retro/cyber avatars, or purchase higher-tier titles with gold coins to custom craft your identity!",
    info_faq3Q: "Q: How can I change my profile avatar?",
    info_faq4A: "A: Yes. The dice roll uses standard cryptographically secure pseudo-random number generation (PRNG) directly through JavaScript's local math libraries combined with server seed calculations to ensure 100% fair roll probability.",
    info_faq4Q: "Q: Is the dice roll truly fair?",
    info_faqHeading: "Frequently Asked Questions",
    info_friendsTab: "Friends Tab",
    info_levelsHeading: "Levels & Ranks",
    info_lobbiesHeading: "Lobbies & Game Modes",
    info_lobby1Body: "Host a room with customizable player counts (2, 3, or 4 players) and toggle between stakes to allow anyone in the global lobby list to join your table.",
    info_lobby1Title: "Public Live Rooms",
    info_lobby2Body: "Toggle on the private match option to lock your room. Share your unique auto-generated Room Code with friends via instant messengers. Only players entering the correct code can join!",
    info_lobby2Title: "Private Code Matchmaking",
    info_lobby3Body: "No internet? Select the Offline Pass-and-Play mode to play on a single screen. Set individual usernames, colors, and pass the device around!",
    info_lobby3Title: "Offline Local Party Mode",
    info_lvl1Body: "Earn experience points (XP) dynamically as you play matches.",
    info_lvl1Title: "XP Accumulation:",
    info_lvl2Post: "per victory.",
    info_lvl2Pre: "Winning a match earns you",
    info_lvl2Title: "Winning Bonus:",
    info_lvl3Post: "for completing the game.",
    info_lvl3Pre: "Even if you lose, you still get",
    info_lvl3Title: "Participation Reward:",
    info_lvl4Post: ". Every time you level up, you unlock items in the skin shop.",
    info_lvl4Pre: "Each level requires",
    info_lvl4Title: "Level Up Boundary:",
    info_lvl5Body: "Ranks represent your cumulative experience:",
    info_lvl5Title: "Ranks by Matches Played:",
    info_offlinePassPlay: "Offline Pass & Play",
    info_onlineArena: "Online Play",
    info_pwaDesktop: "Click install icon in the address bar",
    info_pwaHeading: "Mobile Web App / PWA",
    info_pwaIntro: "NJ Play is fully responsive and installable as a Progressive Web App (PWA) on iOS, Android, and Desktop:",
    info_pwaNote: "Enjoy full-screen multiplayer games with touch gestures, responsive board views, and instant real-time synchronization.",
    info_rankChampion: "CHAMPION",
    info_rankCosmicEmperor: "COSMIC EMPEROR",
    info_rankElite: "ELITE",
    info_rankExpert: "EXPERT",
    info_rankGames: "{count} Games",
    info_rankGamesPlayed: "0 Games Played",
    info_rankGrandmaster: "GRANDMASTER",
    info_rankKnight: "KNIGHT",
    info_rankLegendary: "LEGENDARY",
    info_rankMaster: "MASTER",
    info_rankPro: "PRO",
    info_rankRookie: "ROOKIE",
    info_rankSkilled: "SKILLED",
    info_rankSupremeGod: "SUPREME GOD",
    info_rankVeteran: "VETERAN",
    info_rankWarrior: "WARRIOR",
    info_rules1Post: "to deploy a token from the start yard to the active board path.",
    info_rules1Pre: "Roll a",
    info_rules1Title: "Releasing Tokens:",
    info_rules2Mid: "gives you a free extra turn. Beware: Rolling three consecutive",
    info_rules2Post: "triggers a penalty, wasting your entire turn!",
    info_rules2Pre: "A roll of",
    info_rules2SixPlural: "6s",
    info_rules2Title: "Consecutive Rolls:",
    info_rules3Body: "Land directly on an opponent's token to capture it, instantly sending it back to their start yard. Capturing grants you an immediate bonus roll!",
    info_rules3Title: "Capturing:",
    info_rules4Body: "Board spaces marked with stars (including the starting spaces of each player) are secure sanctuaries. Tokens on star spaces cannot be captured.",
    info_rules4Title: "Safe Zones:",
    info_rules5Body: "If you position two of your own tokens on the same space, they form a solid barrier. Opposing tokens cannot leap over or land on this blockade unless they roll an exact path or also possess a block.",
    info_rules5Title: "Blockade Tactics:",
    info_rules6Body: "Guide all four of your tokens through the full color track, up the home pathway, and into the center home zone to win the crown.",
    info_rules6Title: "Victory Path:",
    info_rulesHeading: "Core Rules & Gameplay",
    info_skinBoard: "Board Skins",
    info_skinDice: "Dice Skins",
    info_skinTokens: "Token Shapes",
    info_skinsShop: "Skins Shop",
    info_soc1Body: "Use the friend search box to find users instantly by their username or email. Send a request with one click.",
    info_soc1Title: "Search & Invite:",
    info_soc2Mid1: ", ",
    info_soc2Mid2: ", or ",
    info_soc2Post: ".",
    info_soc2Pre: "See instantly if your friends are",
    info_soc2Title: "Friend Status:",
    info_soc3Body: "Click any friend's name to view their complete gaming stats card (Win/Loss ratio, total coins, active badges, current levels).",
    info_soc3Title: "Player Profiles:",
    info_soc4Body: "Send free gold coins daily from your surplus to support your friends' custom store purchases.",
    info_soc4Title: "Sending Gifts:",
    info_socialHeading: "Friends",
    info_socialIntroPost: " to build an interactive community:",
    info_socialIntroPre: "Connect with players around the globe. Logged-in players can access the",
    info_statusInMatch: "In-Match",
    info_statusOffline: "Offline",
    info_statusOnline: "Online (Idle)",
    info_strategiesHeading: "Pro Strategies",
    info_strategy1Body: "Leave a token parked on a safe star zone near the opponent's path entrance. It acts as an unavoidable hazard that forces opponents to play defensively.",
    info_strategy1Title: "The Safe Zone Anchor",
    info_strategy2Body: "Instead of rushing one token all the way home, move multiple tokens out to maintain a solid board presence. This lets you seize opportunities or construct blockades easily.",
    info_strategy2Title: "Balanced Distribution",
    info_strategy3Body: "Build blockades right before your home path entrance to prevent fast-running opponent tokens from sliding past you or sneaking in.",
    info_strategy3Title: "Blockade Choking",
    info_subtitle: "Learn the rules, mechanics, progression system, and how to export native clients.",
    info_tabCustom: "Skins & Customization",
    info_tabEconomy: "Economy & Levels",
    info_tabPlatforms: "Desktop & APK Guide",
    info_tabRules: "Game Rules & Strategy",
    info_tabSocial: "Friends & Social",
    info_title: "Ludo Guide",
    info_version: "Version 2.4 (Stable Release)",
    install_addBtn: "Add",
    install_addHome: "Add to Home Screen",
    install_fullscreen: "Fullscreen Mode",
    install_installNow: "Install NJ Play Now",
    install_installedDesc: "You can now open NJ Play directly from your home screen.",
    install_installedTitle: "App is Installed!",
    install_instantLaunch: "Instant Launch",
    install_iosStep1a: "Tap the",
    install_iosStep1b: "button in Safari's menu.",
    install_iosStep2a: "Scroll down and select",
    install_iosStep2b: ".",
    install_iosStep3a: "Tap",
    install_iosStep3b: "in the top right corner.",
    install_iosTitle: "How to Install on iPhone / iPad (Safari):",
    install_noBorders: "No browser borders",
    install_prompt: "Click below to add NJ Play directly to your device desktop or mobile app launcher:",
    install_shareBtn: "Share",
    install_title: "Install NJ Play App",
    install_zeroLatency: "Smooth play",
    invite_descAfter: ". How would you like to join?",
    invite_descBefore: "You are invited to join local lobby ",
    invite_goToGame: "Go to Game",
    invite_selectColor: "Select Color",
    invite_title: "Invitation Options",
    levelup_autoClose: "Auto closing in",
    levelup_bonusLabel: "Bonus NJ Money",
    levelup_claimClose: "Claim & Close",
    levelup_congrats: "Congratulations! You reached",
    levelup_level: "Level {n}",
    levelup_newLevel: "New Level",
    levelup_previous: "Previous",
    levelup_rewardsTitle: "Threshold Level Rewards",
    levelup_threshold: "Threshold Reached",
    levelup_tierBronze: "Bronze Adventurer",
    levelup_tierDiamond: "Diamond Strategist",
    levelup_tierGold: "Gold Challenger",
    levelup_tierLegendary: "Legendary Grandmaster",
    levelup_tierSilver: "Silver Competitor",
    levelup_tierSupreme: "Supreme Champion",
    levelup_title: "LEVEL UP!",
    loading_step1: "Connecting...",
    loading_step2: "Syncing your profile...",
    loading_step3: "Loading boards and skins...",
    loading_step4: "Checking your session...",
    loading_step5: "Starting the game...",
    loading_step6: "Almost Ready...",
    loading_systemLoading: "Loading",
    lobbyProfile_bioLabel: "Tell about yourself (Bio)",
    lobbyProfile_bioPlaceholder: "Write something about yourself...",
    lobbyProfile_changePassword: "Change / Set Account Password",
    lobbyProfile_currentPassword: "Current Password",
    lobbyProfile_usernameHint: "Only lowercase letters, numbers, and underscores (e.g. naufal_01, 12naufal_).",
    lobby_badgesDesc: "Play matches to unlock badges and level up!",
    lobby_badgesRanks: "Badges & Ranks",
    lobby_expGrows: "EXP requirement grows progressively with each level",
    lobby_expPerLevel: "EXP Needed Per Level",
    lobby_first: "1st",
    lobby_friendsLeaderboard: "Friends Leaderboard",
    lobby_friendsLeaderboardDesc: "See how you rank among your friends.",
    lobby_global: "Global",
    lobby_globalLeaderboard: "Global Leaderboard",
    lobby_globalLeaderboardDesc: "See how you stack up against the best players worldwide.",
    lobby_heroBadge: "{n} Multiplayer Games",
    lobby_heroDesc: "Create your own tables, play friends online, or play together on one device.",
    lobby_heroTitle: "Play Games",
    lobby_hostMatch: "Host Match",
    lobby_joinCode: "Join Code",
    lobby_levelHeader: "Level",
    lobby_levels: "Levels",
    lobby_loadingLeaderboard: "Loading Leaderboard...",
    lobby_loadingRealm: "Loading Lobby...",
    lobby_noPlayersFound: "No players found in this list.",
    lobby_notRanked: "Not Ranked",
    lobby_openProfile: "Open Profile",
    lobby_pickRandomGame: "Pick a random game",
    lobby_quickRandom: "Random",
    lobby_rank: "Rank",
    lobby_ranks: "Ranks",
    lobby_second: "2nd",
    lobby_signInUnlock: "Sign In to Unlock Full Access",
    lobby_signInUnlockDesc: "Save coins, level up, equip 3D skins, complete missions, and challenge friends across all {n} games.",
    lobby_third: "3rd",
    lobby_totalExpNeeded: "Total EXP Needed",
    lobby_unlockedRanks: "Unlocked Ranks",
    lobby_viewProfile: "View Profile",
    lobby_winRate: "Win Rate",
    lobby_wins: "Wins",
    lobby_xpRating: "XP",
    lobby_sortWins: "Wins",
    lobby_sortRating: "Rating",
    rating_label: "Rating",
    rating_rank: "Rank",
    rating_bronze: "Bronze",
    rating_silver: "Silver",
    rating_gold: "Gold",
    rating_platinum: "Platinum",
    rating_diamond: "Diamond",
    rating_master: "Master",
    rating_byGame: "Ratings by game",
    rating_best: "Best rating",
    rating_total: "Total rating",
    rating_noRanked: "No ranked matches yet — every game starts at 0pt.",
    game_ratingChange: "Rating change",
    matchMode_label: "Match type",
    matchMode_casual: "Casual",
    matchMode_ranked: "Ranked",
    matchMode_casualDesc: "Entry fee allowed. Rating does not change.",
    matchMode_rankedDesc: "Rating changes. No entry fee, no bots.",
    rating_yourCurrent: "Your current rating",
    rating_unplayedInitial: "not played yet — starts at 0pt",
    quickMatch_title: "Quick Match",
    quickMatch_desc: "Pick a game and match type, and we will find opponents automatically.",
    quickMatch_search: "Find match",
    quickMatch_searching: "Searching for opponents…",
    quickMatch_players: "{count}/{needed} players",
    quickMatch_elapsed: "Waiting {seconds}s",
    quickMatch_found: "Match found!",
    quickMatch_starting: "Starting the game…",
    quickMatch_casualFree: "Casual quick match is free. For stakes, create a room.",
    quickMatch_error: "Quick match failed. Please try again.",
    season_label: "{year}/{month} Season",
    season_daysLeft: "Resets in {days} days",
    season_hint: "Ratings reset at month end. Rewards are based on the peak rank reached in each game.",
    season_rewardReady: "Last season's reward: {coins} coins ready to claim",
    season_claim: "Claim",
    season_claimed: "Claimed {coins} coins of season rewards",
    season_lastResults: "Last season results",
    season_peak: "Peak {peak}",
    notif_acceptConnection: "Accept Friend Request",
    notif_acceptPlay: "Accept & Play",
    notif_accepted: "Accepted",
    notif_clearAll: "Clear All",
    notif_clearAllTitle: "Clear all notifications",
    notif_delete: "Delete notification",
    notif_empty: "No notifications or invitations yet.",
    notif_friendRequest: " sent you a friend request.",
    notif_giftReceived: "Gift Received",
    notif_giftSent: " sent you a gift of ",
    notif_giftThanks: "Awesome, Thanks!",
    notif_invitedBoard: " invited you to an NJ Play board:",
    notif_newCount: "{count} New",
    notif_received: "Received",
    notif_rejected: "Rejected",
    notif_statusHistory: "Status History",
    perm_allow: "Allow",
    perm_blocked: "Blocked",
    perm_blockedIntro: "Some browser permissions are blocked. Here's what they do:",
    perm_copyDirectUrl: "Copy Direct URL",
    perm_directTabUrl: "Direct Tab URL",
    perm_dismissGuide: "Dismiss Guide",
    perm_enable: "ENABLE",
    perm_geoDesc: "Helps find games near you for smoother play.",
    perm_geolocationTitle: "Location",
    perm_iframeBlock: "block push notification setup",
    perm_iframeIntro1: "You are currently previewing NJ Play inside an",
    perm_iframeIntro2: ". Browsers",
    perm_iframeIntro3: " inside iframes for privacy and security.",
    perm_iframeStep1Post: " on Chrome/Firefox.",
    perm_iframeStep1Pre: "Open this game using the",
    perm_iframeStep2: "Login with different accounts on Chrome (desktop) and Firefox (mobile).",
    perm_iframeStep3Post: " on both devices to grant push permission.",
    perm_iframeStep3Pre: "In the top header Settings panel, click",
    perm_iframeStep4: "Invite each other from your active room, and you'll receive real-time push messages!",
    perm_iframeTestTitle: "To Test Mobile Push notifications:",
    perm_iframeWrapper: "iframe wrapper",
    perm_locationWord: "Location",
    perm_lockIcon: "Lock Icon",
    perm_notificationsWord: "Notifications",
    perm_openNewTab: "Open Game in New Tab",
    perm_pushDesc: "Allows you to receive game invites and host notifications even when your tab is closed or you are on another website.",
    perm_restoreGuide: "Fix Your Settings",
    perm_settingsSlider: "Settings Slider",
    perm_step1Mid: " or ",
    perm_step1Post: " on the left side of your browser's URL address bar.",
    perm_step1Pre: "Click the",
    perm_step2Mid1: " and ",
    perm_step2Mid2: " permissions to ",
    perm_step2Post: ".",
    perm_step2Pre: "Toggle",
    perm_step3: "Refresh the page to apply browser permissions and start enjoying full features!",
    perm_subtitleBlocked: "Enable features for a better gameplay experience",
    perm_subtitleIframe: "Push Notifications constraint",
    perm_titleBlocked: "Permissions Blocked",
    perm_titleIframe: "Opened in a Preview",
    perm_understandClose: "Got It",
    profile_aboutPlayer: "About Player",
    profile_addFriend: "Add Friend",
    profile_addFriendFail: "Could not add friend",
    profile_anonymous: "Anonymous Player",
    profile_avatarAlt: "Avatar",
    profile_avatarHint: "Any image works — JPG, PNG, anything. Pick one to crop it and save it as your icon.",
    profile_avatarLabel: "Avatar",
    profile_avatarTip: "Tip: Paste any web image URL, or choose an illustration avatar from the grid below:",
    profile_badgesTitle: "Unlocked Badges ({count})",
    profile_badgesUnlocked: "{unlocked} / {total} Unlocked",
    profile_battles: "Matches Played",
    profile_bio: "Bio",
    profile_bioLabel: "Bio / Status",
    profile_bioPlaceholder: "Tell other players about your gaming style...",
    profile_canvasUnsupported: "Canvas is not supported in this browser.",
    profile_changeAvatar: "Change Avatar",
    profile_changePassword: "Change Password",
    profile_chooseImage: "Please choose an image file.",
    profile_confirmPassword: "Confirm new password",
    profile_controlDesc: "View your stats and equip your badges",
    profile_controlTitle: "Player Profile",
    profile_convertFail: "Could not convert that image.",
    profile_copyUserId: "Copy User ID to clipboard",
    profile_copyUsername: "Copy Username",
    profile_country: "Country",
    profile_cropAlt: "Crop preview",
    profile_cropHint: "Drag to move · slider to zoom · any image works (JPG, PNG, …).",
    profile_cropReadError: "Could not read that image. Try a JPG or PNG.",
    profile_cropTitle: "Choose your icon",
    profile_currentPassword: "Current password",
    profile_currentPasswordHint: "Required to change your password",
    profile_defaultBadge: "Arcade Champion",
    profile_displayName: "Display Name",
    profile_editHandleId: "Edit Handle ID",
    profile_errorOccurred: "Error occurred",
    profile_female: "Female",
    profile_friendAdded: "Friend Added",
    profile_gamesToUnlock: "{n} games to unlock",
    profile_identityTitle: "Profile Info",
    profile_inGame: "In Game",
    profile_lastOnline: "Last online: {when}",
    profile_minutesAgo: "{n}m ago",
    profile_hoursAgo: "{n}h ago",
    profile_daysAgo: "{n}d ago",
    profile_joined: "Joined:",
    profile_levelProgress: "Level Progression",
    profile_losses: "Total Losses",
    profile_lvl: "Lvl {n}",
    profile_male: "Male",
    profile_newPassword: "New password (min 8 characters)",
    profile_newPasswordHint: "Leave blank to keep current password",
    profile_newPasswordHint2: "Enter a new password here to update your account password.",
    profile_noBadgesDesc: "Play matches to earn badges for your profile!",
    profile_noBadgesTitle: "No Badges Unlocked Yet",
    profile_noBio: "No custom bio written yet.",
    profile_noLocation: "No Location Selected",
    profile_other: "Other",
    profile_pasteImageLink: "Paste custom image link (https://...)",
    profile_performance: "Stats",
    profile_photoAvatar: "Profile Photo / Avatar",
    profile_playerName: "Player",
    profile_preview: "Preview",
    profile_pwdEnterCurrent: "Please enter your current password.",
    profile_pwdFail: "Failed to update password.",
    profile_pwdMinLength: "Password must be at least 8 characters.",
    profile_pwdMismatch: "Passwords do not match.",
    profile_pwdSuccess: "Password successfully updated!",
    profile_recentlyJoined: "Recently Joined",
    profile_remove: "Remove",
    profile_removeFail: "Failed to remove avatar.",
    profile_saveChanges: "Save Profile Changes",
    profile_saveFail: "Failed to save settings.",
    profile_saveSuccess: "Profile settings saved successfully!",
    profile_saving: "Saving...",
    profile_selectAvatar: "Select Preloaded Avatar",
    profile_selectBadge: "Select Public Badge",
    profile_selectCountry: "Select Country",
    profile_selectGender: "Select Gender",
    profile_selectLocation: "Select Your Location (Country)",
    profile_sending: "Sending...",
    profile_setPassword: "Set New Password",
    profile_specialBadges: "Special Badges",
    profile_tabBadges: "Badges",
    profile_tabEdit: "Edit Profile",
    profile_tabOverview: "Overview",
    profile_tapToEquip: "Tap to equip",
    profile_testLevelUp: "Test Level Up",
    profile_trophiesEarned: "{earned} / {total} Trophies Earned",
    profile_unlockedFromStart: "Unlocked from the start",
    profile_updateProfile: "Update Profile",
    profile_updating: "Updating...",
    profile_uploadFail: "Failed to upload avatar.",
    profile_uploading: "Uploading...",
    profile_useIcon: "Use this icon",
    profile_usernameHint: "This is your account username — 2-15 chars, lowercase letters, digits or _.",
    profile_usernameInvalid: "Username must be 2-15 chars of lowercase letters, digits, or _.",
    profile_winRate: "Win Rate",
    profile_wins: "Total Wins",
    profile_zoomAria: "Zoom",
    quest_DailyQuickStart: "Quick Start",
    quest_DailyQuickStartDesc: "Log in today.",
    quest_DailyPlay3: "Play 3 Matches",
    quest_DailyPlay3Desc: "Play 3 matches today.",
    quest_DailyWin2: "Win 2 Matches",
    quest_DailyWin2Desc: "Win 2 matches today.",
    quest_DailyPlay5: "Play 5 Matches",
    quest_DailyPlay5Desc: "Play 5 matches today.",
    quest_DailyMoves100: "Make 100 Moves",
    quest_DailyMoves100Desc: "Make 100 moves today.",
    quest_DailyExplorer4: "Explore 4 Games",
    quest_DailyExplorer4Desc: "Play 4 different games today.",
    quest_DailyPlay8: "Play 8 Matches",
    quest_DailyPlay8Desc: "Play 8 matches today.",
    quest_DailyWin3: "Win 3 Matches",
    quest_DailyWin3Desc: "Win 3 matches today.",
    quest_DailyMoves200: "Make 200 Moves",
    quest_DailyMoves200Desc: "Make 200 moves today.",
    quest_DailyExplorer5: "Explore 5 Games",
    quest_DailyExplorer5Desc: "Play 5 different games today.",
    quest_DailyWin5: "Win 5 Matches",
    quest_DailyWin5Desc: "Win 5 matches today.",
    quest_DailyFriend2: "2 Matches with Friends",
    quest_DailyFriend2Desc: "Play 2 matches with friends today.",
    quest_DailyFriend3: "3 Matches with Friends",
    quest_DailyFriend3Desc: "Play 3 matches with friends today.",
    quest_DailyPlay12: "12-Match Marathon",
    quest_DailyPlay12Desc: "Play 12 matches today.",
    quest_WeeklyPlay25: "Weekly 25 Matches",
    quest_WeeklyPlay25Desc: "Play 25 matches this week.",
    quest_WeeklyWin10: "Weekly 10 Wins",
    quest_WeeklyWin10Desc: "Win 10 matches this week.",
    quest_WeeklyPlay35: "Weekly 35 Matches",
    quest_WeeklyPlay35Desc: "Play 35 matches this week.",
    quest_WeeklyExplorer8: "Weekly Explore 8 Games",
    quest_WeeklyExplorer8Desc: "Play 8 different games this week.",
    quest_WeeklyMoves600: "Weekly 600 Moves",
    quest_WeeklyMoves600Desc: "Make 600 moves this week.",
    quest_WeeklyFriend6: "6 Matches with Friends",
    quest_WeeklyFriend6Desc: "Play 6 matches with friends this week.",
    quest_WeeklyWin15: "Weekly 15 Wins",
    quest_WeeklyWin15Desc: "Win 15 matches this week.",
    quest_WeeklyPlay45: "Weekly 45 Matches",
    quest_WeeklyPlay45Desc: "Play 45 matches this week.",
    quest_WeeklyExplorer10: "Weekly Explore 10 Games",
    quest_WeeklyExplorer10Desc: "Play 10 different games this week.",
    quest_WeeklyFriend10: "10 Matches with Friends",
    quest_WeeklyFriend10Desc: "Play 10 matches with friends this week.",
    quest_WeeklyMoves1000: "Weekly 1,000 Moves",
    quest_WeeklyMoves1000Desc: "Make 1,000 moves this week.",
    quest_WeeklyWin25: "Weekly 25 Wins",
    quest_WeeklyWin25Desc: "Win 25 matches this week.",
    quest_MonthlyPlay100: "Monthly 100 Matches",
    quest_MonthlyPlay100Desc: "Play 100 matches this month.",
    quest_MonthlyWin35: "Monthly 35 Wins",
    quest_MonthlyWin35Desc: "Win 35 matches this month.",
    quest_MonthlyPlay140: "Monthly 140 Matches",
    quest_MonthlyPlay140Desc: "Play 140 matches this month.",
    quest_MonthlyExplorer12: "Monthly Explore 12 Games",
    quest_MonthlyExplorer12Desc: "Play 12 different games this month.",
    quest_MonthlyMoves2500: "Monthly 2,500 Moves",
    quest_MonthlyMoves2500Desc: "Make 2,500 moves this month.",
    quest_MonthlyFriend20: "20 Matches with Friends",
    quest_MonthlyFriend20Desc: "Play 20 matches with friends this month.",
    quest_MonthlyWin50: "Monthly 50 Wins",
    quest_MonthlyWin50Desc: "Win 50 matches this month.",
    quest_MonthlyPlay180: "Monthly 180 Matches",
    quest_MonthlyPlay180Desc: "Play 180 matches this month.",
    quest_MonthlyFriend30: "30 Matches with Friends",
    quest_MonthlyFriend30Desc: "Play 30 matches with friends this month.",
    quest_MonthlyExplorer18: "Explore All 18 Games",
    quest_MonthlyExplorer18Desc: "Play 18 different games this month.",
    quest_MonthlyMoves4000: "Monthly 4,000 Moves",
    quest_MonthlyMoves4000Desc: "Make 4,000 moves this month.",
    quest_MonthlyWin80: "Monthly 80 Wins",
    quest_MonthlyWin80Desc: "Win 80 matches this month.",
    quest_allCompleted: "All Completed ({count} tasks)",
    quest_beginnerJourney: "Beginner Journey",
    quest_beginnerJourneyDesc: "Play 10 matches.",
    quest_claim: "Claim",
    quest_claimAll: "Claim All",
    quest_claimable: "Ready to Claim",
    quest_claimed: "Claimed",
    quest_collectionMaster: "Collection Master",
    quest_collectionMasterDesc: "Own 20 skins or custom items.",
    quest_dailyHeading: "Daily Quests",
    quest_dailyResetNote: "Resets every day at 00:00 JST",
    quest_gameExplorer: "Game Explorer",
    quest_gameExplorerLifetimeDesc: "Play 5 different games.",
    quest_gameMaster: "Game Master",
    quest_gameMasterDesc: "Win 500 matches in total.",
    quest_inProgress: "In Progress",
    quest_lifetimeHeading: "Lifetime Achievements",
    quest_lifeMatchesName: "{count} Matches in Total",
    quest_lifeMatchesDesc: "Play {count} matches in total.",
    quest_lifeWinsName: "{count} Wins in Total",
    quest_lifeWinsDesc: "Win {count} matches in total.",
    quest_lifeGamesName: "Explore {count} Games",
    quest_lifeGamesDesc: "Play {count} different games.",
    quest_lifeFriendName: "{count} Matches with Friends",
    quest_lifeFriendDesc: "Play {count} matches with friends in total.",
    quest_lifeCollectionName: "Collection of {count}",
    quest_lifeCollectionDesc: "Own {count} skins or custom items.",
    quest_lifeStreakName: "{count}-Win Streak",
    quest_lifeStreakDesc: "Win {count} matches in a row.",
    quest_lifeMultiName: "10 Wins in {count} Games",
    quest_lifeMultiDesc: "Win 10 matches in {count} different games.",
    quest_lifeLevelName: "Reach Level {count}",
    quest_lifeLevelDesc: "Reach player level {count}.",
    quest_lifeCatMatches: "Total Matches",
    quest_lifeCatWins: "Total Wins",
    quest_lifeCatGames: "Game Variety",
    quest_lifeCatFriend: "Friend Matches",
    quest_lifeCatCollection: "Collection",
    quest_lifeCatStreak: "Win Streak",
    quest_lifeCatMulti: "Games with 10 Wins",
    quest_lifeCatLevel: "Player Level",
    quest_tierLabel: "Tier {current}/{total}",
    quest_tierMax: "MAX",
    quest_monthlyHeading: "Monthly Quests",
    quest_monthlyResetNote: "Resets on the 1st at 00:00 JST",
    quest_masterPlayer: "Master Player",
    quest_masterPlayerDesc: "Win 100 matches in total.",
    quest_multiGameChampion: "Multi Game Champion",
    quest_multiGameChampionDesc: "Win 10 matches in 5 different games.",
    quest_perfectStreak: "Perfect Streak",
    quest_perfectStreakDesc: "Win 10 matches in a row.",
    quest_socialLegend: "Social Legend",
    quest_socialLegendDesc: "Play 500 matches with friends.",
    quest_tab: "Quests",
    quest_catDaily: "Daily",
    quest_catWeekly: "Weekly",
    quest_catMonthly: "Monthly",
    quest_catLifetime: "Achievements",
    quest_claimAllEvery: "Claim All (Every Category)",
    quest_ultimateLegend: "Ultimate Legend",
    quest_ultimateLegendDesc: "Complete 5,000 matches.",
    quest_veteranPlayer: "Veteran Player",
    quest_veteranPlayerDesc: "Complete 1,000 matches.",
    quest_weeklyHeading: "Weekly Quests",
    quest_weeklyResetNote: "Resets every Monday at 00:00 JST",
    quota_alertPercent: "{percent}% (ALERT)",
    quota_clearFlag: "Clear Quota Flag",
    quota_confirmReset: "Reset local daily quota tracking statistics?",
    quota_d1Deletes: "D1 Deletes",
    quota_d1Reads: "D1 Reads",
    quota_d1Writes: "D1 Writes",
    quota_flagCleared: "Quota status flag cleared.",
    quota_healthCritical: "80%+ LIMIT ALERT",
    quota_healthExhausted: "QUOTA EXHAUSTED",
    quota_healthNormal: "NORMAL",
    quota_healthWarning: "MODERATE CONSUMPTION",
    quota_limitPerDay: "Limit: {limit} / day",
    quota_opsPerMin: "{count} ops / min",
    quota_resetCounters: "Reset Counters",
    quota_resetCountersTitle: "Reset daily counter",
    quota_resetSuccess: "Daily tracking metrics reset successfully.",
    quota_roomPurges: "Room purges & resets",
    quota_subtitle: "Local operation tracking for D1 database operations.",
    quota_title: "Real-Time Quota Monitor",
    quota_warning80: "80%+ Warning",
    reward_awesome: "Claim",
    reward_desc: "You got a new badge and gold coins! Keep playing to unlock all badges!",
    reward_njMoneyReward: "NJ Money Reward",
    reward_uniqueBadge: "Unique Badge",
    reward_unlocked: "Reward claimed!",
    room_arenaSetup: "{game} Setup",
    room_betPlaceholder: "Enter entry fee (min 500)",
    room_booting: "Creating your room...",
    room_casinoChips: "Chip Presets",
    room_claimFaction: "Choose your color to join. Taken colors are locked.",
    room_claimJoin: "Choose a Color & Join",
    room_codeExample: "EX: LUDO99",
    room_codeLabel: "6-digit Room Code",
    room_confirmPlay: "Confirm & Play",
    room_createTable: "Create a Table & Choose a Color",
    solo_playAlone: "Play Solo",
    solo_vsBot: "Play vs Bot",
    solo_freeExpOnly: "Free entry · EXP rewards only",
    solo_starting: "Setting up your bot match…",
    difficulty_label: "Bot strength",
    difficulty_easy: "Weak",
    difficulty_normal: "Normal",
    difficulty_hard: "Hard",
    room_customBet: "Custom Entry Fee",
    room_doubleToken: "Double Token Blockade",
    room_doubleTokenDesc: "2 matching tokens shield against capture",
    room_enterCode: "Enter Room Code",
    room_enterCodeDesc: "Enter a friend's 6-digit room code to join their game.",
    room_hostDifferent: "To host a table with a different entry fee, cancel this and create your own.",
    room_hostPlayer: "Host Player",
    room_likeToJoin: "Would you like to join?",
    room_go19: "19×19",
    room_go9: "9×9",
    room_goBoardSize: "Board Size",
    room_goRules: "Go Rules",
    room_ludoRules: "Ludo Custom Rules",
    room_max: "Max",
    room_min: "Min",
    room_minMax: "Min: {min} · Max: {max} NJ",
    room_oneCoinDesc: "Start with 1 token already on the board",
    room_onlineBadge: "NJ Play Online",
    room_pickColor: "Pick your color to create the lobby.",
    room_playersRange: "2-4 Players",
    room_playingAs: "Playing as",
    room_prizePool: "Estimated Prize Pool",
    room_requireKillDesc: "You must capture at least one opponent token to enter home",
    room_requireSix: "Require 6 to Open",
    room_requireSixDesc: "Only a 6 brings a token out (off: 1 or 6)",
    room_rollSixDesc: "Allow extra turn when rolling a 6 while on the board",
    room_select: "SELECT",
    room_selectColor: "Choose Your Color",
    room_selectStake: "Select Entry Fee",
    room_selectedStake: "Selected: {amount} NJ",
    room_setupTitle: "Lobby Setup",
    room_snakesRules: "Snakes & Ladders Rules",
    room_stakesAtStake: "Entry Fee",
    room_stakesMid: " created this room with ",
    room_stakesPrefix: "Player ",
    room_stakesSuffix: " NJ Money.",
    room_step1: "Step 1 of 2",
    room_step2: "Step 2 of 2",
    room_tableName: "{name}'s Table",
    room_taken: "TAKEN",
    room_tierFree: "FREE",
    room_tierHighRoller: "High Stakes",
    room_tierProStake: "Pro Stake",
    room_tierStandard: "Standard",
    room_turnTimer: "20s Turn",
    room_verifying: "Verifying Room...",
    settings_cacheDesc: "Clear temporary tab cache",
    settings_cacheTitle: "Session Cache",
    settings_chooseLang: "Choose Language",
    settings_cleared: "Cleared!",
    settings_closeTitle: "Close Settings",
    settings_flushCache: "Flush Cache",
    settings_fpsBadge: "60 FPS Enabled",
    settings_gameDesc: "Rolls, moves & captures",
    settings_musicDesc: "Background tunes",
    settings_muteTitle: "Mute",
    settings_muted: "MUTED",
    settings_perfDesc: "NJ Play runs smooth animations at 60 FPS.",
    settings_perfTitle: "Performance & Animation Speed",
    settings_preferences: "PREFERENCES",
    settings_tabAccount: "Account & Device",
    settings_tabGameplay: "Gameplay",
    settings_tabSound: "Sound FX & Music",
    settings_testSound: "Test Sound FX",
    settings_uiDesc: "Buttons & tab clicks",
    settings_uidLabel: "Account UID",
    settings_unmuteTitle: "Unmute",
    shop_active: "ACTIVE",
    shop_balanceLabel: "Your NJ Money Balance",
    shop_catApp: "App Themes",
    shop_catBoard: "Board Themes",
    shop_catBoarder: "Border Themes",
    shop_catChess: "Chess Piece Sets",
    shop_catChessBoard: "Chess Boards",
    shop_catDice: "Dice Themes",
    shop_catShogi: "Shogi Piece Sets",
    shop_catShogiBoard: "Shogi Boards",
    shop_catTitleBoard: "Board Themes",
    shop_catTitleBoarder: "Border Themes",
    shop_catTitleChess: "Chess Piece Presets",
    shop_catTitleChessBoard: "Chess Board Presets",
    shop_catTitleCoin: "Token Themes",
    shop_catTitleDice: "Dice Themes",
    shop_catTitleShogi: "Shogi Piece Presets",
    shop_catTitleShogiBoard: "Shogi Board Presets",
    shop_catTitleTheme: "App Themes",
    shop_catToken: "Token Themes",
    shop_customColorAria: "Pick a custom wallpaper colour",
    shop_customizeDesc: "Unlock and equip dice themes, tokens, and board layouts to make your matches your own.",
    shop_customizeTitle: "Customize Your Themes",
    shop_directory: "Categories",
    shop_equip: "Equip",
    shop_hintBoard: "Customize the board visual aesthetics",
    shop_hintBoarder: "Wooden borders and golden frames",
    shop_hintChess: "Collectible chess piece art — equip a set to change every piece on your board",
    shop_hintChessBoard: "Board art from lichess — equip one to change your chess board",
    shop_hintCoin: "Equip exclusive tokens to show off in your games",
    shop_hintDice: "Unlock 3D dice animations",
    shop_hintShogi: "Collectible shogi piece art — equip a set to change every piece on your board",
    shop_hintShogiBoard: "Board art from lishogi — equip one to change your shogi board",
    shop_hintTheme: "Equip gorgeous overlays that restyle the entire app",
    shop_localOnly: "Local-Only View",
    shop_localOnlyNote: "Board and border themes are only visible to you.",
    shop_resetAll: "Reset All to Default",
    shop_shortBoard: "Board",
    shop_shortChess: "Chess",
    shop_shortChessBoard: "Chess Board",
    shop_shortDice: "Dice",
    shop_shortFrame: "Frame",
    shop_shortShogi: "Shogi",
    shop_shortShogiBoard: "Shogi Board",
    shop_shortTheme: "Theme",
    shop_shortToken: "Token",
    shop_unlock: "Unlock",
    shop_wallpaperCustom: "Custom",
    shop_wallpaperDesc: "The panels are glass — pick the colour behind them. Applies instantly, Liquid Glass only.",
    shop_wallpaperTitle: "Liquid Glass Wallpaper",
    spin_cooldownAlert: "You've already spun today. Come back tomorrow!",
    spin_credited: "Coins have been added to your balance.",
    spin_freeReward: "FREE DAILY REWARD",
    spin_freeSpin: "Free Spin",
    spin_nextIn: "Next Free Spin In:",
    spin_sectorCoins: "NJ Coins",
    spin_sectorJackpot: "JACKPOT!",
    spin_sectorMystery: "Mystery Box",
    spin_spinFree: "SPIN FOR FREE!",
    spin_spinning: "Spinning Wheel...",
    spin_subtitle: "Spin once every 24 hours to win free NJ Coins & Jackpots!",
    spin_title: "LUCKY SPIN WHEEL",
    spin_wonCoins: "{coins} NJ Coins",
    spin_youWon: "YOU WON!",
    loginBonus_title: "Login Bonus",
    loginBonus_days: "{days} days in a row",
    loginBonus_day: "Day {day}",
    loginBonus_hint: "Log in every day to earn coins! Resets at midnight (JST).",
    loginBonus_claimedToday: "Claimed +{coins}",
    theme_desc_cyber: "Dark gaming interface illuminated with electric cyan lighting. Changes the entire application overlay.",
    theme_desc_default: "The new frosted-glass look: soft mint backdrop, translucent white panels and a teal accent.",
    theme_desc_ebony: "Mystical charcoal-black polished ebony wood theme with dark borders and custom serif fonts. Changes the entire application overlay.",
    theme_desc_glass: "Saturated frosted teal — the reference look turned up. Changes the entire application overlay.",
    theme_desc_light: "Bright minimal interface with excellent readability. Changes the entire application overlay.",
    theme_desc_liquidGlass: "Apple's iOS 26 Liquid Glass: ultra-translucent panels floating over a vivid wallpaper, with specular highlights and a rippling glow. Changes the entire application overlay.",
    theme_desc_mahogany: "Regal reddish-brown mahogany wood theme with gold borders and custom serif fonts. Changes the entire application overlay.",
    theme_desc_oak: "Warm honey-gold oak timber theme with golden brass borders and custom serif fonts. Changes the entire application overlay.",
    theme_desc_pine: "Cozy honey-amber forest pine timber theme with soft wooden borders and custom serif fonts. Changes the entire application overlay.",
    theme_desc_royal: "Luxury black interface decorated with gold accents. Changes the entire application overlay.",
    theme_desc_walnut: "Rich deep chocolate walnut timber theme with premium copper borders and custom serif fonts. Changes the entire application overlay.",
    toast_adminUserUpdated: "Updated {name} successfully!",
    toast_alreadyFriends: "You are already friends with {name}!",
    toast_challengeSent: "Challenge sent to {name}!",
    toast_forceLogoutAllSent: "Signed out all users.",
    toast_forceLogoutSent: "Signed {name} out.",
    toast_friendConnected: "You are now friends with {name}!",
    toast_friendRemoved: "{name} has been removed from your friends.",
    toast_friendRequestCancelled: "Friend request to {name} has been cancelled.",
    toast_friendRequestSent: "Friend request sent to {name}!",
    toast_friendsUpdated: "Friends list updated!",
    toast_passwordChanged: "Password changed.",
    toast_profileUpdated: "Profile successfully updated!",
    toast_roomsDeleted: "Deleted all rooms.",
    toast_userDeleted: "Deleted user {name} successfully.",
    product_dice_classic: "Classic Wood",
    product_dice_golden: "Imperial Gold",
    product_dice_laser: "Cyber Neon",
    product_dice_cosmic: "Galactic Nebula",
    product_dice_crimson: "Dragon Fire Ruby",
    product_dice_emerald: "Matrix Emerald",
    product_dice_sapphire: "Deep Ice Sapphire",
    product_dice_amethyst: "Royal Amethyst",
    product_dice_lava: "Infernal Magma",
    product_dice_void: "Dark Void Obsidian",
    product_dice_ghost: "Spectral Phantom",
    product_dice_iron: "Blacksmith Forged Iron",
    product_dice_toxic: "Bio-Toxic Sludge",
    product_dice_bone: "Ancient Rune Bone",
    product_coin_classic: "Standard Gloss",
    product_coin_golden: "Solid Oro Gold",
    product_coin_shield: "Holo Power Shield",
    product_coin_cosmic: "Galactic Nebula Core",
    product_coin_diamond: "Flawless Diamond",
    product_coin_dragon: "Dragon Soul Orb",
    product_board_classic: "Default Cyber Canvas",
    product_board_marble: "Royal Roman Marble",
    product_board_cyberpunk: "Neon Tokyo Grid",
    product_board_cosmic: "Astral Deep Space",
    product_board_diamond: "Diamond Platinum Elite",
    product_board_crimson: "Crimson Dragon Arena",
    product_board_emerald: "Enchanted Emerald Forest",
    product_border_classic: "Classic Border Frame",
    product_border_wooden_oak: "Classic Oak Wood",
    product_border_wooden_walnut: "Dark Walnut Wood",
    product_border_wooden_mahogany: "Royal Mahogany",
    product_border_wooden_pine: "Rustic Pine Wood",
    product_border_wooden_ebony: "Ebony Timber",
    product_theme_default: "Frosted Teal Theme",
    product_theme_light: "Clean Light Theme",
    product_theme_glass: "Glass UI Theme",
    product_theme_cyber: "Cyber Neon Theme",
    product_theme_royal: "Royal Gold Theme",
    product_theme_wooden_oak: "Classic Oak Wood Theme",
    product_theme_wooden_walnut: "Dark Walnut Wood Theme",
    product_theme_wooden_mahogany: "Royal Mahogany Theme",
    product_theme_wooden_pine: "Rustic Pine Wood Theme",
    product_theme_wooden_ebony: "Ebony Timber Theme",
    product_theme_liquid_glass: "Liquid Glass Theme",
    product_wallpaper_aurora: "Aurora",
    product_wallpaper_sunset: "Sunset",
    product_wallpaper_ocean: "Ocean",
    product_wallpaper_forest: "Forest",
    product_wallpaper_candy: "Candy",
    product_wallpaper_lavender: "Lavender",
    product_wallpaper_custom: "Custom",
    product_chess_default: "Cburnett",
    product_chess_merida: "Merida",
    product_chess_alpha: "Alpha",
    product_chess_pirouetti: "Pirouetti",
    product_chess_chessnut: "Chessnut",
    product_chess_chess7: "Chess7",
    product_chess_reillycraig: "Reillycraig",
    product_chess_companion: "Companion",
    product_chess_riohacha: "Riohacha",
    product_chess_kosal: "Kosal",
    product_chess_leipzig: "Leipzig",
    product_chess_fantasy: "Fantasy",
    product_chess_spatial: "Spatial",
    product_chess_celtic: "Celtic",
    product_chess_california: "California",
    product_chess_caliente: "Caliente",
    product_chess_pixel: "Pixel",
    product_chess_firi: "Firi",
    product_chess_rhosgfx: "Rhosgfx",
    product_chess_maestro: "Maestro",
    product_chess_fresca: "Fresca",
    product_chess_cardinal: "Cardinal",
    product_chess_gioco: "Gioco",
    product_chess_tatiana: "Tatiana",
    product_chess_staunty: "Staunty",
    product_chess_cooke: "Cooke",
    product_chess_papercut: "Papercut",
    product_chess_minimal_warmth: "Minimal Warmth",
    product_chess_governor: "Governor",
    product_chess_dubrovny: "Dubrovny",
    product_chess_shahi_ivory_brown: "Shahi Ivory Brown",
    product_chess_icpieces: "Icpieces",
    product_chess_mpchess: "Mpchess",
    product_chess_kiwen_suwi: "Kiwen Suwi",
    product_chess_totoy: "Totoy",
    product_chess_chessboart: "Chessboart",
    product_chess_horsey: "Horsey",
    product_chess_anarcandy: "Anarcandy",
    product_chess_xkcd: "Xkcd",
    product_chess_shapes: "Shapes",
    product_chess_letter: "Letter",
    product_chess_disguised: "Disguised",
    product_chessboard_default: "Classic Green",
    product_chessboard_blue_marble: "Blue Marble",
    product_chessboard_blue: "Blue",
    product_chessboard_blue2: "Blue 2",
    product_chessboard_blue3: "Blue 3",
    product_chessboard_brown: "Brown",
    product_chessboard_canvas2: "Canvas",
    product_chessboard_green_plastic: "Green Plastic",
    product_chessboard_green: "Green",
    product_chessboard_grey: "Grey",
    product_chessboard_horsey: "Horsey",
    product_chessboard_ic: "IC",
    product_chessboard_leather: "Leather",
    product_chessboard_maple: "Maple",
    product_chessboard_maple2: "Maple 2",
    product_chessboard_marble: "Marble",
    product_chessboard_metal: "Metal",
    product_chessboard_olive: "Olive",
    product_chessboard_pink_pyramid: "Pink",
    product_chessboard_purple_diag: "Purple Diagonal",
    product_chessboard_purple: "Purple",
    product_chessboard_wood: "Wood",
    product_chessboard_wood2: "Wood 2",
    product_chessboard_wood3: "Wood 3",
    product_chessboard_wood4: "Wood 4",
    product_chessboard_chessboart: "Chessboart",
    product_chessboard_newspaper: "Newspaper",
    product_shogi_default: "Classic Wood",
    product_shogi_1kanji_3d: "Kanji 3D",
    product_shogi_2kanji_3d: "2-Kanji 3D",
    product_shogi_alfaerie: "Alfaerie",
    product_shogi_better_8_bit: "8bit Pixel Alt",
    product_shogi_characters: "Characters",
    product_shogi_dewitt_1kanji: "DeWitt 1-kanji",
    product_shogi_dewitt_2kanji: "DeWitt 2-kanji",
    product_shogi_dewitt_czech: "DeWitt Czech",
    product_shogi_dobutsu: "Dobutsu",
    product_shogi_engraved_cz: "Engraved Shogi.cz",
    product_shogi_engraved_cz_bnw: "Engraved Shogi.cz - black and white",
    product_shogi_firi: "Firi",
    product_shogi_glass: "Glass",
    product_shogi_greenwade: "Greenwade",
    product_shogi_hitomoji: "Hitomoji",
    product_shogi_international: "International Variant",
    product_shogi_intl_bnw: "International - black and white",
    product_shogi_intl_colored_2d: "International Colored 2D",
    product_shogi_intl_colored_3d: "International Colored 3D",
    product_shogi_intl_monochrome_2d: "International Monochrome 2D",
    product_shogi_intl_portella: "International Portella",
    product_shogi_intl_shadowed: "International Shadowed",
    product_shogi_intl_wooden_3d: "International Wooden 3D",
    product_shogi_joyful: "Joyful",
    product_shogi_kanji_brown: "Kanji Brown",
    product_shogi_kanji_guide_shadowed: "Kanji Guide Shadowed",
    product_shogi_kanji_light: "Kanji Light",
    product_shogi_kanji_red_wood: "Kanji Red Wood",
    product_shogi_logy_games: "Logy Games",
    product_shogi_mnemonic: "Mnemonic",
    product_shogi_modernica: "Modernica",
    product_shogi_orangain: "orangain",
    product_shogi_pixel: "Pixel 8bit",
    product_shogi_portella: "Portella",
    product_shogi_portella_2kanji: "Portella 2-Kanji",
    product_shogi_ryoko_1kanji: "Ryoko 1-Kanji",
    product_shogi_shogi_bnw: "Shogi - black and white",
    product_shogi_shogi_cz: "Shogi.cz",
    product_shogi_shogi_fcz: "Czech",
    product_shogi_simple_kanji: "Simple Kanji",
    product_shogi_vald_opt: "Valdivia 2",
    product_shogi_valdivia: "Valdivia",
    product_shogi_western: "Western",
    product_shogiboard_default: "Classic Wood",
    product_shogiboard_kaya1: "Kaya Wood",
    product_shogiboard_kaya2: "Kaya Wood 2",
    product_shogiboard_kinkaku: "Kinkaku-ji",
    product_shogiboard_oak: "Oak",
    product_shogiboard_painting1: "Painting 1",
    product_shogiboard_painting2: "Painting 2",
    product_shogiboard_space: "Space",
    product_shogiboard_wood: "Wood",
    product_shogiboard_wood1: "Wood Alternative",
    product_shogiboard_blue: "Blue",
    product_shogiboard_gray: "Gray",
    product_shogiboard_natural: "Natural",
    product_shogiboard_orange: "Orange",
    game_name_ludo: "Ludo",
    game_name_snakes: "Snakes & Ladders",
    game_name_bingo: "Bingo",
    game_name_chess: "Chess",
    game_name_checkers: "Checkers",
    game_name_quoridor: "Quoridor",
    game_name_go: "Go",
    game_name_reversi: "Reversi",
    game_name_gomoku: "Gomoku",
    game_name_connect4: "Connect 4",
    game_name_xox: "Tic-Tac-Toe",
    game_name_find: "Find Number",
    game_name_word: "Word Finder",
    game_name_memory: "Memory Match",
    game_name_dots: "Dots & Boxes",
    game_name_sos: "SOS",
    game_name_shogi: "Shogi",
    game_name_mahjong: "Mahjong",
    game_descMahjong: "Riichi mahjong hanchan for 4 players. Build a hand, declare riichi, and win big.",
    game_descMahjongAlt: "4-player riichi mahjong, full hanchan.",
    gameinfo_mahjong_overview: "Japanese riichi mahjong, played as a hanchan (East + South rounds) with 4 players. Everyone starts at 25,000 points; finish on top after South 4.",
    gameinfo_mahjong_how1: "Draw a tile, then discard one. Complete 4 sets and a pair with at least one yaku to win.",
    gameinfo_mahjong_how2: "Call pon/chi/kan on discards to speed up your hand, or stay concealed and declare riichi when tenpai.",
    gameinfo_mahjong_how3: "Win by tsumo (self-draw) or ron (on a discard). Dora and ura-dora add bonus han.",
    gameinfo_mahjong_rule1: "Red fives (aka-dora), open tanyao and atozuke are allowed. Double ron and triple ron are possible.",
    gameinfo_mahjong_rule2: "You have 15 seconds to answer a call prompt; no answer counts as a pass. Discards time out into tsumogiri after 20 seconds.",
    gameinfo_mahjong_rule3: "Busting below 0 ends the hanchan. Uma and oka apply to the final ranking.",
    gameinfo_mahjong_tip1: "Riichi is strong: it adds a han, ura-dora chance and ippatsu. Declare it when your wait is good.",
    gameinfo_mahjong_tip2: "Watch the rivers: discarding into someone's wait deals in. Fold with safe tiles when they riichi.",
    gameinfo_mahjong_tip3: "Value honors (dragons, round/seat wind) make an easy yaku even with an open hand.",
    mj_tsumo: "Tsumo",
    mj_ron: "Ron",
    mj_pon: "Pon",
    mj_chi: "Chi",
    mj_kan: "Kan",
    mj_riichi: "Riichi",
    mj_pass: "Pass",
    mj_kyuushu: "Kyuushu",
    mj_nextRound: "Next Round",
    mj_finalResult: "Final Result",
    mj_cancel: "Cancel",
    mj_east: "East",
    mj_south: "South",
    mj_west: "West",
    mj_north: "North",
    mj_round: "{wind} {kyoku}",
    mj_honba: "{n} honba",
    mj_sticks: "Sticks {n}",
    mj_dora: "Dora",
    mj_ura: "Ura",
    mj_wall: "Wall {n}",
    mj_points: "{n} pts",
    mj_hanFu: "{han} han {fu} fu",
    mj_yakuman: "Yakuman",
    mj_tenpai: "Tenpai",
    mj_noten: "Noten",
    mj_yourTurn: "Your turn — discard a tile",
    mj_riichiMode: "Choose a tile to declare riichi",
    mj_claimPrompt: "Call?",
    mj_waitingOthers: "Waiting for other players…",
    mj_dealer: "Dealer",
    mj_needFour: "Mahjong needs 4 players to start (fill empty seats with bots).",
    mj_chooseMeld: "Choose a meld",
    mj_from: "from {name}",
    mj_yakuHints: "Yaku hints",
    mj_hintTiles: "Show the tiles for this yaku",
    mj_yakuDistance: "{n} away",
    mj_hanOnly: "{n} han",
    mj_waits: "Waits",
    mj_shanten: "{n}-shanten",
    mj_yakuless: "No yaku",
    mj_furiten: "Furiten",
    mj_showHints: "Show yaku hints",
    mj_hideHints: "Hide yaku hints",
    mj_ukeire: "Ukeire",
    mj_ukeireTotal: "{n} tiles",
    mj_ukeireDiscard: "Discard",
    mj_remaining: "{n} left",
    mj_neededTiles: "Needed ({n} to go)",
    mj_targetCombination: "Target combination",
    game_arcade_snakes_classic: "Snakes & Ladders Classic",
    game_arcade_xox_multi: "XOX / Tic-Tac-Toe Multi",
    game_arcade_xox_glow: "Tic-Tac-Toe Glow",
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
    error_adminPasswordRequired: "管理者登録には管理者パスワードが必要です",
    error_adminRequired: "管理者権限が必要です",
    error_alreadyClaimed: "すでに受け取り済みです",
    error_alreadyFriends: "すでにフレンドです",
    error_alreadyOwned: "すでに所持しています",
    error_avatarFormat: "アイコンはWebP・PNG・JPEG画像にしてください",
    error_avatarTooBig: "アイコンは200KB以下にしてください",
    error_cannotAddSelf: "自分自身は追加できません",
    error_cannotGiftSelf: "自分自身には贈れません",
    error_cannotPassReversi: "打てる手があるときはパスできません",
    error_cannotRejoin: "一度抜けたゲームには再参加できません",
    error_botEntryFee: "参加費のあるルームにはBotを追加できません。",
    error_botRoomFull: "ルームが満員です。",
    error_botRoomIdRequired: "ルームIDが必要です。",
    error_checkersNoPiece: "移動元に駒がありません",
    error_checkersNotYours: "その駒はあなたのものではありません",
    error_chessFenInvalid: "チェスの局面データが無効です",
    error_claimFailed: "受け取りに失敗しました。もう一度お試しください",
    error_connect4Full: "その列はいっぱいです",
    error_currentPasswordWrong: "現在のパスワードが違います",
    error_diceAlreadyRolled: "このターンはすでにサイコロを振っています",
    error_gameFinished: "ゲームはすでに終了しています",
    error_gameFinished2: "ゲームはすでに終了しています",
    error_giftFailed: "ギフトに失敗しました",
    error_goOccupied: "その交点にはすでに石があります",
    error_gomokuOccupied: "そのマスにはすでに石があります",
    error_invalidPlayerId: "プレイヤーアカウントを確認できませんでした。もう一度お試しください。",
    error_illegalCheckers: "そのチェッカーの手は打てません",
    error_illegalGoSuicide: "自殺手は打てません",
    error_illegalReversi: "その手では石をひっくり返せません",
    error_insufficientCoins: "コインが足りません",
    error_internal: "内部エラーが発生しました",
    error_invalidAdminPassword: "管理者パスワードが違います",
    error_invalidChessSquare: "無効なマスです",
    error_invalidCredentials: "ユーザー名またはパスワードが違います",
    error_loginRequired: "ログインが必要です",
    error_newPasswordShort: "新しいパスワードは8文字以上にしてください",
    error_newPasswordShortClient: "新しいパスワードは8文字以上にしてください",
    error_notFound: "見つかりませんでした",
    error_notInProgress: "ゲームは進行中ではありません",
    error_notParticipant: "このルームの参加者ではありません",
    error_notParticipant2: "このルームの参加者ではありません",
    error_notYourTurn: "あなたのターンではありません",
    error_onlyHostReset: "ホストのみルームをリセットできます",
    error_onlyHostStart: "ホストのみゲームを開始できます",
    error_passwordShort: "パスワードは8文字以上にしてください",
    error_passwordShortClient: "パスワードは8文字以上にしてください",
    error_pleaseRetry: "もう一度お試しください",
    error_profileSaveFailed: "保存に失敗しました。もう一度お試しください",
    error_requestAlreadySent: "すでに申請済みです",
    error_requestFailed: "リクエストに失敗しました",
    error_reversiOccupied: "そのマスにはすでに石があります",
    error_roomNotFound: "ルームが見つかりません",
    error_serverPurchaseFailed: "購入に失敗しました。もう一度お試しください",
    error_serverRoomFull: "ルームが満員です（最大4人）",
    error_serverUsernameTaken: "そのユーザー名はすでに使われています",
    error_sosFilled: "そのマスはすでに埋まっています",
    error_spinCooldown: "スピンはクールダウン中です",
    error_unauthorized: "ログインが必要です",
    error_unknownSkin: "不明なスキンです",
    error_userNotFound: "ユーザーが見つかりません",
    error_usernameRules: "ユーザー名は2〜15文字の小文字英字・数字・_のみです",
    error_usernameRulesClient: "ユーザー名は2〜15文字の小文字英字・数字・_のみです",
    error_versionConflict: "競合しました。もう一度お試しください",
    error_versionMismatch: "バージョンが一致しません。もう一度お試しください",
    error_xoxTaken: "そのマスはすでに埋まっています",
    play: "プレイ",
    stats: "ランキング",
    shop: "ショップ",
    friends: "フレンド",
    spin: "スピン",
    settings: "設定",
    volume: "マスターボリューム",
    music: "音楽",
    gameSfx: "ゲーム効果音",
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
    arenaSubtitle: "みんなでオンライン対戦",
    joinKingdom: "NJ Playに参加",
    saveProgressDesc: "進行状況を保存して、フレンドとつながり、限定カラーを手に入れよう。",
    doubleTokenBlock: "ダブルトークン・セーフブロック",
    requireKill: "ホームに入るにはキルが必要",
    oneCoinOutside: "ワンコイン・アウトサイドモード",
    rollAfterSix: "6が出たらもう一度振る",
    languageLabel: "言語",
    inbox: "受信箱",
    newInvites: "保留中のゲーム・フレンド招待",
    wallet: "ウォレット",
    tasks: "タスク",
    achievementsQuests: "実績・クエスト",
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
    localVs: "ローカル対戦",
    admin_active: "有効",
    admin_activeTablesLabel: "対戦中のルーム：",
    admin_all: "全員",
    admin_anonymous: "匿名",
    admin_applyChanges: "変更を適用",
    admin_broadcast: "全体へのお知らせ",
    admin_broadcastPlaceholder: "全プレイヤーに表示するメッセージ…",
    admin_closed: "閉じている",
    admin_confirmDeleteRoom: "このゲームルームを削除して閉じますか？",
    admin_confirmForceLogout: "「{name}」を強制ログアウトしますか？",
    admin_confirmForceLogoutAll: "全プレイヤーをログアウトしますか？ログイン中のセッションはすべて終了します。",
    admin_confirmPurgeRooms: "削除を確定しますか？",
    admin_confirmPurgeTables: "対戦中のルームをすべて削除しますか？",
    admin_consoleTitle: "NJ Play 管理画面",
    admin_controlsTitle: "管理ツール",
    admin_dbEngine: "データベースエンジン：",
    admin_defaultPlayer: "プレイヤー",
    admin_defaultPrice: "デフォルト {price}",
    admin_delete: "削除",
    admin_deleteUserConfirmPost: "」を完全に削除してもよろしいですか？",
    admin_deleteUserConfirmPre: "「",
    admin_deleteUserTitle: "ユーザーを削除しますか？",
    admin_diceControllerInit: "このゲームではサイコロ操作は使えません。",
    admin_editing: "編集中：{name}",
    admin_errDeleteRoom: "ルームの削除中にエラーが発生しました。",
    admin_errDeleteRooms: "ルームの削除に失敗しました。",
    admin_errDeleteUser: "ユーザーの削除に失敗しました。",
    admin_errForceLogout: "ユーザーの強制ログアウトに失敗しました。",
    admin_errForceLogoutAll: "全プレイヤーの強制ログアウトに失敗しました。",
    admin_errLoadRooms: "アクティブなルームの読み込みに失敗しました。",
    admin_errLoadSettings: "設定の読み込みに失敗しました。",
    admin_errLoadUsers: "プレイヤー情報の読み込みに失敗しました。",
    admin_errSaveSettings: "設定の更新に失敗しました。",
    admin_errUpdateUser: "プロフィールの変更を適用できませんでした。",
    admin_findNumberHelper: "数字さがしボードヘルパー",
    admin_forceDicePanel: "サイコロ強制操作パネル",
    admin_forcePauseAll: "強制停止（全プレイヤー）",
    admin_gameHelpers: "ゲームヘルパー",
    admin_globalActions: "全体への操作",
    admin_globalActionsDesc: "すべてのルームとプレイヤーに影響するメンテナンス操作です。",
    admin_globalGameState: "全体のゲーム状態",
    admin_inactive: "無効",
    admin_labelCoins: "コイン残高",
    admin_labelExp: "総EXP（Lv {level}）",
    admin_labelLosses: "総敗北数",
    admin_labelUsername: "ユーザー名",
    admin_labelWins: "総勝利数",
    admin_levelShort: "Lv {level}",
    admin_liveConsole: "ライブ",
    admin_loadingPlayers: "プレイヤープロフィールを読み込み中…",
    admin_logoutAllDispatched: "全プレイヤーをログアウトしました。",
    admin_logoutDispatched: "「{name}」をログアウトしました。",
    admin_lossesShort: "敗: {count}",
    admin_memoryPeekInit: "このゲームではメモリーののぞき見は使えません。",
    admin_memoryWatch: "メモリーのカードをのぞく",
    admin_networkEngine: "ネットワークとエンジン",
    admin_noHelpersForGame: "{game}用のカスタムヘルパーはありません。",
    admin_noPlayersMatch: "検索条件に合うプレイヤーはいません。",
    admin_noRooms: "現在開いているアクティブなルームはありません。",
    admin_off: "オフ",
    admin_on: "オン",
    admin_online: "オンライン",
    admin_opened: "開いている",
    admin_pause: "停止",
    admin_pausePlayer: "プレイヤーを指定して停止",
    admin_privileges: "管理者権限",
    admin_privilegesSelf: "（自分の権限は外せません）",
    admin_purgeRooms: "すべてのルームを削除",
    admin_purgeTables: "すべての対戦中のルームを削除",
    admin_realtimeSync: "リアルタイム同期：",
    admin_refresh: "更新",
    admin_refreshTitle: "すべてのデータを更新",
    admin_resumeAll: "全員再開（強制停止を解除）",
    admin_resynced: "データベースを再同期しました。",
    admin_roomClosed: "ルームを閉じました。",
    admin_roomCode: "コード: {code}",
    admin_roomsPurged: "アクティブな対戦ルームを{count}件削除しました。",
    admin_saveSettings: "設定を保存",
    admin_saving: "保存中…",
    admin_scanningTables: "ルームを読み込み中…",
    admin_searchPlaceholder: "名前、メール、UIDで検索…",
    admin_serverHealth: "サーバーの状態",
    admin_settingsHeading: "経済とルールの設定",
    admin_settingsSaved: "設定を保存しました。",
    admin_showingPost: "人中{total}人を表示",
    admin_showingPre: "",
    admin_skinBoard: "ボードスキン",
    admin_skinBorder: "ボーダースキン",
    admin_skinChess: "チェスの駒セット",
    admin_skinChessBoard: "チェス盤",
    admin_skinCoin: "コインスキン",
    admin_skinDice: "サイコロスキン",
    admin_skinPrices: "スキン価格",
    admin_skinPricesDesc: "スキンの価格をコインで上書きします。空欄の場合はデフォルト価格を使います。",
    admin_skinShogi: "将棋の駒セット",
    admin_skinShogiBoard: "将棋盤",
    admin_skinThemes: "テーマ",
    admin_startingCoins: "新規プレイヤーの初期コイン",
    admin_statCoins: "流通中の総コイン",
    admin_statPlayers: "登録プレイヤー",
    admin_statRooms: "対戦中のルーム",
    admin_statWins: "総勝利数",
    admin_tabOverview: "ダッシュボードと分析",
    admin_tabRooms: "対戦中のルーム（{count}）",
    admin_tabSettings: "設定",
    admin_tabUsers: "プレイヤー（{count}）",
    admin_terminateSessions: "すべてのユーザーセッションを終了",
    admin_thActions: "クイックアクション",
    admin_thCloseTable: "ルームを閉じる",
    admin_thGameMode: "ゲームモード",
    admin_thPerformance: "成績（勝 / 敗 / レベル）",
    admin_thPlayer: "プレイヤー名",
    admin_thPlayers: "プレイヤー",
    admin_playerLeft: "離脱",
    admin_roomStatusWaiting: "待機中",
    admin_roomStatusPlaying: "対戦中",
    admin_roomStale: "放置",
    admin_roomUpdated: "最終更新 {time}",
    admin_thRole: "役割",
    admin_thRoomCode: "ルームと招待コード",
    admin_thStatusBet: "ステータスと賭け金",
    admin_thisGame: "このゲーム",
    admin_title: "管理画面",
    admin_titleDeletePlayer: "プレイヤーを削除",
    admin_titleEditPlayer: "プレイヤー情報を編集",
    admin_titleForceLogout: "プレイヤーを強制ログアウト",
    admin_titleForceTerminateRoom: "ルームを強制終了",
    admin_topCoins: "コイン所持数上位",
    admin_unpause: "再開",
    admin_userDeleted: "ユーザー「{name}」を完全に削除しました。",
    admin_userUpdated: "プレイヤー情報を更新しました。",
    admin_versionTag: "v2.0",
    admin_winsShort: "勝: {count}",
    arcade_activePlayer: "手番のプレイヤー",
    arcade_aiBot: "AIボット",
    arcade_aiBotName: "AIボット{n}",
    arcade_back: "アーケードに戻る",
    arcade_botLevel: "ボットの難易度",
    arcade_botOpponents: "コンピューター対戦相手",
    arcade_botThinking: "ボットが考え中…",
    arcade_clearStats: "スコアをリセット",
    arcade_computerBot: "コンピューターボット",
    arcade_currentTurn: "現在のターン",
    arcade_diffEasy: "イージー",
    arcade_diffHard: "ハード",
    arcade_diffMedium: "ミディアム",
    arcade_drawResult: "このラウンドは引き分け！",
    arcade_draws: "引き分け",
    arcade_eventLogs: "イベントログ",
    arcade_exitArena: "ゲームを出る",
    arcade_goalTile: "ゴール",
    arcade_human: "プレイヤー",
    arcade_ladderStart: "はしごの始点",
    arcade_launch: "ゲームスタート",
    arcade_launchArena: "ゲームスタート",
    arcade_legendLadders: "はしご（のぼる）",
    arcade_legendSnakes: "ヘビ（すべり落ちる）",
    arcade_logExact: "{name}は{roll}を出しましたが、100に到達するにはぴったりの目が必要です。",
    arcade_logLadder: "はしごをのぼってタイル{tile}へ！",
    arcade_logMoved: "{name}は{roll}を出してタイル{tile}に進みました。",
    arcade_logSnake: "うわっ！ヘビにかまれた！タイル{tile}まで滑り落ちた。",
    arcade_logStarted: "ゲームスタート！がんばって！",
    arcade_logWelcome: "ようこそ！サイコロを振ってレースを始めよう。",
    arcade_nBots: "ボット{n}体",
    arcade_newRace: "新しいレースを設定",
    arcade_noBots: "ボットなし",
    arcade_numPlayers: "プレイ人数（2〜4人）",
    arcade_oWins: "Oの勝利",
    arcade_oneBot: "ボット1体",
    arcade_passPlay: "パス＆プレイ",
    arcade_playAgain: "もう一度プレイ",
    arcade_playerName: "プレイヤー{n}",
    arcade_playerO: "プレイヤーO",
    arcade_playerOf: "{cur}人目（全{total}人）",
    arcade_playerXYou: "プレイヤーX（あなた）",
    arcade_playersBtn: "{n}人",
    arcade_resetBoard: "ボードをリセット",
    arcade_rollDice: "サイコロを振る",
    arcade_rolling: "振っています…",
    arcade_roundConcluded: "ラウンド終了",
    arcade_selectMode: "ゲームモードを選ぶ",
    arcade_sessionScores: "このセッションのスコア",
    arcade_snakeStart: "ヘビの始点",
    arcade_snakesDesc: "サイコロを振って、はしごをのぼって、ヘビをよけよう！友だちとローカルで遊ぶか、コンピューターAIと対戦。",
    arcade_snakesPlayers: "2〜4人",
    arcade_snakesSetup: "すごろくのセットアップ",
    arcade_snakesSetupDesc: "遊び方を選んでスタート。AIボットとオフラインで遊ぶことも、友だちとパス＆プレイで遊ぶこともできます。",
    arcade_startRace: "レーススタート",
    arcade_startTile: "スタート",
    arcade_subtitleMenu: "ミニゲームを選ぼう",
    arcade_tilePosition: "タイル位置：",
    arcade_title: "ゲームアーケード",
    arcade_vsAi: "コンピューターAIと対戦",
    arcade_winResult: "プレイヤー{symbol}がこのラウンドに勝利！",
    arcade_winnerText: "{name}が1位でゴール！",
    arcade_winnerTitle: "勝者が決まった！",
    arcade_xWins: "Xの勝利",
    arcade_xoxDesc: "友だちとローカルでパス＆プレイするか、イージー・ミディアム・ハードから選べるコンピューターAIと対戦しよう。",
    arcade_xoxPlayers: "Botまたはプレイヤーと対戦",
    arcade_xoxSetup: "三目並べのセットアップ",
    arcade_xoxSetupDesc: "友だちとローカルでパス＆プレイするか、コンピューターと対戦しよう。",
    auth_adminPassword: "管理者パスワード（ADMIN_PASSWORD シークレット）",
    auth_confirmPassword: "パスワードを確認",
    auth_createAccount: "アカウント作成",
    auth_loginDesc: "進行状況を保存して、フレンドとつながり、限定アイテムを手に入れよう。",
    auth_logoutDesc: "アカウントからログアウトしますか？フレンドリストにアクセスするには、再度ログインが必要です。",
    auth_logoutTitle: "ログアウトしますか？",
    auth_password: "パスワード",
    auth_signInRegister: "ログイン / 新規登録",
    auth_signUp: "新規登録",
    auth_title: "NJ Play",
    auth_usernameHint: "2〜15文字：小文字・数字・_のみ。メールアドレスは不要です。",
    auth_usernameId: "ユーザー名（ID）",
    badge_champion: "チャンピオン",
    badge_cosmicEmperor: "コズミック・エンペラー",
    badge_elite: "エリート",
    badge_equipped: "装備中",
    badge_expert: "エキスパート",
    badge_gamesRequired: "{count}ゲーム",
    badge_grandmaster: "グランドマスター",
    badge_joinedRookie: "新人",
    badge_knight: "ナイト",
    badge_legendary: "レジェンダリー",
    badge_master: "マスター",
    badge_pro: "プロ",
    badge_progressGames: "{played} / {required} ゲーム",
    badge_requiresMatches: "{count}対戦が必要",
    badge_rookie: "ルーキー",
    badge_skilled: "スキルド",
    badge_supremeGod: "スプリーム・ゴッド",
    badge_unlockDesc: "合計{count}ゲームをプレイしてこのランクをアンロックしよう。",
    badge_veteran: "ベテラン",
    badge_warrior: "ウォリアー",
    badge_welcome: "ウェルカムバッジ",
    badge_welcomeDesc: "ゲームを始めたら自動でアンロック！",
    board_bingoJoinToGetCard: "ゲームに参加してビンゴカードを手に入れよう。",
    board_bingoSpectating: "観戦中：ビンゴ",
    chat_cat_endgame: "終盤",
    chat_cat_friendly: "フレンドリー",
    chat_cat_hype: "盛り上げ",
    chat_cat_tactics: "戦術",
    chat_closeChat: "チャットを閉じる",
    chat_empty: "まだメッセージがありません。ルームのみんなにあいさつしよう！",
    chat_msg_closeMatch: "接戦だった！",
    chat_msg_gg: "GG！いい試合だった！",
    chat_msg_goodLuck: "がんばって！",
    chat_msg_haveFun: "楽しもう！",
    chat_msg_hello: "みんな、こんにちは！",
    chat_msg_hurryUp: "早くして！",
    chat_msg_letsGo: "行くぞ！",
    chat_msg_myBad: "おっと、ごめん！",
    chat_msg_niceMove: "ナイスムーブ！",
    chat_msg_proGamer: "プロ級！",
    chat_msg_rematch: "もう一回やる？",
    chat_msg_thanks: "ありがとう！",
    chat_msg_thinking: "考え中…",
    chat_msg_unbelievable: "信じられない！",
    chat_msg_victoryMine: "勝利は私のもの！",
    chat_msg_wellPlayed: "いいプレイ！",
    chat_placeholder: "ルームにメッセージを送る…",
    chat_quickTitle: "クイックチャット",
    chat_roomTitle: "ルームチャット",
    chat_send: "送信",
    chat_you: "あなた",
    colorBlue: "青",
    colorGreen: "緑",
    colorRed: "赤",
    colorYellow: "黄",
    color_blue: "青",
    color_green: "緑",
    color_red: "赤",
    color_yellow: "黄",
    common_adminPanel: "管理パネル",
    common_anonymous: "匿名",
    common_anotherPlayer: "他のプレイヤー",
    common_backToGames: "ゲーム一覧に戻る",
    common_close: "閉じる",
    common_closeModal: "モーダルを閉じる",
    common_copyUid: "UIDをコピー",
    common_country: "国",
    common_current: "現在",
    common_delete: "削除",
    common_done: "完了",
    common_equipped: "装備中",
    common_friend: "フレンド",
    common_goBack: "戻る",
    common_leaderboard: "ランキング",
    common_level: "レベル{level}",
    common_levelShort: "Lv.{level}",
    common_loadingInfo: "情報を読み込み中…",
    common_loadingNjPlay: "NJ Playを読み込み中…",
    common_loadingRealm: "読み込み中…",
    common_loadingStore: "ストアを読み込み中…",
    common_locked: "ロック中",
    common_losses: "敗北数",
    common_matches: "対戦数",
    common_njPlayLogo: "NJ Play ロゴ",
    common_notifications: "通知",
    common_played: "対戦数",
    common_player: "プレイヤー",
    common_profile: "プロフィール",
    common_progress: "進捗",
    common_refresh: "更新",
    common_removing: "削除中…",
    common_rollNow: "今すぐ振る",
    common_saving: "保存中…",
    common_unlocked: "アンロック済み",
    common_userLabel: "ユーザー：{name}",
    common_wins: "勝利数",
    common_winsCount: "{count}勝",
    common_you: "あなた",
    common_youSuffix: "{name}（あなた）",
    confirm_deleteUser: "本当に{name}を削除しますか？ゲーム成績、フレンド関係、アクセスがすべて消去されます。",
    confirm_forceLogout: "本当に{name}を強制ログアウトさせますか？",
    confirm_forceLogoutAll: "本当に全ユーザーを強制ログアウトさせますか？",
    confirm_removeFriend: "本当に{name}をフレンドから削除しますか？",
    error_acceptFriend: "フレンド申請の承認に失敗しました。",
    error_adminUpdateFailed: "ユーザープロフィール情報の更新に失敗しました。",
    error_cancelFriendFailed: "フレンド申請のキャンセルに失敗しました。",
    error_challengeFailed: "挑戦の送信に失敗しました。",
    error_createRoomFailed: "ゲームルームの作成に失敗しました。",
    error_soloFailed: "ソロ対戦を開始できませんでした。もう一度お試しください。",
    error_currentPasswordRequired: "変更するには現在のパスワードを入力してください。",
    error_deleteRoomsPrefix: "ゲームルームの削除に失敗しました：",
    error_deleteUserFailed: "ユーザープロフィールの削除に失敗しました。",
    error_fetchPlayers: "プレイヤー一覧の読み込みに失敗しました。権限を確認してください。",
    error_forceLogoutAllFailed: "全ユーザーの強制ログアウトに失敗しました。",
    error_forceLogoutFailed: "ユーザーの強制ログアウトに失敗しました。",
    error_friendSelf: "自分自身にフレンド申請は送れません。",
    error_gameStarted: "ゲームはすでに開始されています。",
    error_insufficientMoney: "NJマネーが不足しています！このテーマ/スキンを買うには{amount} NJマネーが必要です。対戦してNJマネーを稼ごう！",
    error_loginToChallenge: "フレンドに挑戦するにはログインしてください。",
    error_loginToSendFriend: "フレンド申請を送るにはログインしてください。",
    error_passwordLength: "新しいパスワードは8文字以上にしてください。",
    error_passwordMismatch: "パスワードが一致しません。",
    error_purchaseFailed: "購入に失敗しました。もう一度お試しください。",
    error_refreshFriendsFailed: "フレンドリストの更新に失敗しました。",
    error_removeFriendFailed: "フレンドの削除に失敗しました。",
    error_roomFull: "このルームは満員です（最大{max}人）。",
    error_roomFull4: "このルームは満員です（最大4人）。",
    error_roomNotExist: "ルームが存在しません。",
    error_searchFailed: "検索中にエラーが発生しました。",
    error_sendFriendFailed: "フレンド申請の送信に失敗しました。",
    error_signInToAddFriends: "フレンドを追加するにはログインまたは登録してください。",
    error_updateProfile: "プロフィールの更新中にエラーが発生しました。",
    error_userNotExist: "このユーザー名のユーザーは存在しません。",
    error_usernameChars: "ユーザー名は小文字・数字・アンダースコアのみです（スペースや記号は不可）。例：player_01",
    error_usernameExists: "このユーザー名はすでに使われています。",
    error_usernameLength: "ユーザー名は2〜15文字にしてください。",
    error_usernameRequired: "登録にはユーザー名が必要です。",
    error_usernameTaken: "このユーザー名はすでに使われています。",
    error_verifyInvite: "招待のルーム情報を確認できませんでした。",
    error_verifyRoomFailed: "ルーム情報の確認に失敗しました。もう一度お試しください。",
    friend_add: "追加",
    friend_cancelRequest: "申請をキャンセル",
    friend_challenge: "挑戦",
    friend_clickViewProfile: "クリックしてプロフィールカードを見る",
    friend_commandCenter: "フレンド",
    friend_commandCenterDesc: "プレイヤーを検索して、オンライン中のフレンドを見つけて、{n}のゲームに招待しよう。",
    friend_connected: "フレンドです",
    friend_connectedFriends: "フレンド（{count}）",
    friend_deletePrefix: "本当に ",
    friend_deleteSuffix: " をフレンドから削除しますか？この操作は取り消せません。",
    friend_deleteTitle: "フレンドを削除しますか？",
    friend_emptyHint: "上の検索バーでユーザー名からフレンドを見つけて、フレンドに追加しよう！",
    friend_inBattle: "対戦中",
    friend_listEmpty: "フレンドリストは空です",
    friend_manageList: "リストを管理",
    friend_markFavorite: "お気に入りに追加",
    friend_offline: "オフライン",
    friend_online: "オンライン",
    friend_onlineCount: "{count}人がオンライン",
    friend_removeFavorite: "お気に入りから外す",
    friend_removeFriend: "フレンドを削除",
    friend_requestPending: "フレンド申請送信済み（保留中）",
    friend_resendInvite: "招待を再送",
    friend_searchPlaceholder: "プレイヤーのユーザー名を検索…",
    friend_sendRequest: "フレンド申請を送る",
    friend_socialArena: "フレンドを探す",
    friend_viewProfile: "プレイヤーのプロフィールを見る",
    game_aGame: "ゲーム",
    game_acceptDraw: "引き分けを受け入れる",
    game_acceptPlay: "承認してプレイ",
    game_acceptSwap: "承認して交換",
    game_activeLabel: "対戦中",
    game_addBot: "＋ ボット追加",
    game_addBotHint: "待ちたくない？賢いAIボットを追加して空席を埋め、すぐにプレイを始めよう！",
    game_adminDice: "管理者ダイス",
    game_arenaRoster: "参加者（{count}/4人）",
    game_arenaSuffix: "対戦",
    game_autoFillBot: "AIボット自動補充",
    game_botBadge: "ボット",
    game_busyMode: "ビジーモード",
    game_busyModeTitle: "ビジーモード：AIアシスタントが代わりにサイコロを振ってプレイします。",
    game_busyOn: "ビジー：ON",
    game_champion: "チャンピオン",
    game_chatShort: "チャット",
    game_checkmateTitle: "チェックメイト",
    game_chessBishop: "ビショップ",
    game_chessBlackVictorious: "黒の勝利",
    game_chessCheck: "チェック！",
    game_chessCheckmate: "チェックメイト！",
    game_chessDraw: "引き分け",
    game_chessKnight: "ナイト",
    game_chessPiece: "チェスの駒",
    game_chessPromotePawn: "ポーンを昇格",
    game_chessQueen: "クイーン",
    game_chessRook: "ルーク",
    game_chessStalemate: "ステイルメイト",
    game_chessWhiteVictorious: "白の勝利",
    game_claimCoins: "コインを受け取る！",
    game_close: "閉じる",
    game_codeCopied: "コードをコピーしました！",
    game_colorBlue: "青",
    game_colorGreen: "緑",
    game_colorRed: "赤",
    game_colorSwapTitle: "色交換リクエスト",
    game_colorYellow: "黄",
    game_connectionAlert: "接続エラー",
    game_connectionLost: "接続が切れました",
    game_connectionLostBody: "再接続中です。インターネット接続を確認してください",
    game_copyCode: "コードをコピー",
    game_copyCodeTitle: "4桁コードをコピー",
    game_copyInviteCodeTitle: "招待コードをコピー",
    game_copyLink: "リンクをコピー",
    game_copyLinkTitle: "招待リンクをコピー",
    game_countryTitle: "国",
    game_dataLabel: "データ",
    game_decline: "辞退する",
    game_descBingo: "ビンゴグリッドで勝負！先に5ライン揃えたら勝ち。",
    game_descBingoAlt: "10×10ビンゴ。先に5ライン揃えたら勝ち。",
    game_descCheckers: "スタンダードなチェッカー。相手のコマをすべて取ろう。",
    game_descCheckersAlt: "スタンダードなチェッカー。相手のコマをすべて取るか、動きをブロックしよう。",
    game_descChess: "スタンダードなチェス。戦略と戦術で勝とう。",
    game_descConnect4: "チップを落として4つ並べよう。",
    game_descDots: "ドットをつないでボックスを作り、ポイントを稼ごう。",
    game_descFind: "グリッドの中からターゲットの数字をいち早く見つけよう。",
    game_descFindAlt: "10×10グリッドの中からターゲットの数字をいち早く見つけよう。",
    game_descGo: "この古代の戦略ゲームで、領地と石を奪い合おう。",
    game_descGoAlt: "この古代の戦略ゲームで、領地と石を奪い合おう。",
    game_descGomoku: "石を置いて5つ並べよう。",
    game_descGomokuAlt: "石を置いてちょうど5つ並べたら勝ち。",
    game_descLudo: "サイコロを振って、トークンを無事にホームまで進めよう。",
    game_descMemory: "隠れたカードをめくって位置を覚え、ペアを集めよう。",
    game_descMemoryAlt: "隠れたカードのペアをめくって、すべての組み合わせを見つけよう。",
    game_descQuoridor: "壁でライバルをブロックしながら、自分のポーンをホームへ導こう。",
    game_descReversi: "相手のコマを挟んで自分の色にひっくり返そう。",
    game_descReversiAlt: "相手のコマを挟んで自分の色にひっくり返そう。",
    game_descShogi: "9×9の盤で戦う日本のチェス。駒を取って打って、成って、玉を詰ませよう。",
    game_descSnakes: "すべりやすいヘビを避けて、はしごを登ろう。",
    game_descSos: "SかOを置いてSOSラインを作ろう。",
    game_descSosAlt: "10×10ボードにSかOを置いてSOSラインを作ろう。",
    game_descWord: "文字グリッドに隠れた単語をすべて見つけよう。",
    game_descXox: "クラシックな三目並べ。3つ並べたら勝ち。",
    game_descXoxAlt: "クラシックな三目並べ。3つ並べたら勝ち。",
    game_dismissTitle: "閉じる",
    game_drawAccepted: "引き分けリクエストが承認されました。",
    game_drawAgreed: "引き分けが成立しました。",
    game_drawButton: "引き分け",
    game_drawDeclinedAction: "{color}が引き分けリクエストを拒否しました。",
    game_drawNoWinner: "誰も勝てませんでした。引き分けです！",
    game_drawOffered: "相手から引き分けの申し出がありました。",
    game_drawOfferedAction: "{color}が引き分けを申し出ました。",
    game_drawReasonDraw: "引き分け",
    game_drawReasonFiftyMove: "50手ルール",
    game_drawReasonInsufficient: "駒不足",
    game_drawReasonJishogi: "持将棋",
    game_drawReasonSennichite: "千日手",
    game_drawReasonMutual: "相互合意",
    game_drawReasonStalemate: "ステイルメイト",
    game_drawReasonThreefold: "同一局面3回",
    game_drawRequest: "引き分けリクエスト",
    game_drawTitle: "引き分け",
    game_drawWait: "待機中",
    game_drawWaiting: "相手を待っています…",
    game_emergencyHide: "緊急非表示",
    game_entryLabel: "参加費：",
    game_errorChangeGame: "ロビーのゲーム種別を変更できませんでした。",
    game_errorConnection: "接続に失敗しました。",
    game_errorConnectionRetry: "接続に失敗しました。もう一度お試しください。",
    game_errorCreateRoom: "ゲームルームの作成に失敗しました。",
    game_errorKicked: "ルームからキックされました。",
    game_errorRoomInactive: "このルームはもう利用できません。",
    game_errorStartGame: "ゲームを開始できませんでした。",
    game_filterAll: "すべてのゲーム（18）",
    game_filterClassic: "クラシックボード（3）",
    game_filterSpeed: "スピード＆ファン（5）",
    game_filterStrategy: "戦略＆デュオ（8）",
    game_findNewTargetNumber: "新しいターゲットナンバー",
    game_findNumber: "この数字を探して",
    game_friendlyMatch: "フレンドリーマッチ（ローカルプレイ）",
    game_hostBadge: "ホスト",
    game_howToPlay: "{game}の遊び方",
    game_inviteFriends: "フレンドを招待",
    game_joinRematch: "再戦ロビーに参加",
    game_kickPlayerMsg: "{name}さんをルームから退出させますか？",
    game_kickPlayerTitle: "プレイヤーをキック",
    game_kickTitle: "{name}さんをキック",
    game_killsTitle: "取った数",
    game_launchBattle: "ゲームを開始（{count}/4人）",
    game_leaveLobby: "ロビーを退出",
    game_leaveMatch: "対戦を退出",
    game_leaveRoomBody: "本当に退出しますか？対戦中の場合、他のプレイヤーのゲームに影響します。",
    game_leaveRoomTitle: "ルームを退出しますか？",
    game_leaveShort: "退出",
    game_linkCopied: "リンクをコピーしました！",
    game_loadingBoard: "ゲームボードを読み込み中…",
    game_loadingGame: "ゲームを読み込み中…",
    game_loadingLobbies: "NJ Play ロビーを読み込み中…",
    game_loadingSos: "SOSゲームを読み込み中…",
    game_lobbySession: "このロビーで色を交換",
    game_localMatchStarted: "ローカル対戦（{game}）の試合が始まりました！",
    game_ludoManagedDesc: "Ludoはメインのボード画面で遊べます。2つのコマでのブロックやセーフマスがあり、4人までホームを目指すレースです。",
    game_ludoMultiplayer: "Ludo マルチプレイヤー",
    game_mainLobby: "メインロビー",
    game_roomLobby: "ルームロビー",
    game_makeHostTitle: "{name}さんをホストにする",
    game_matchEntryFee: "参加費",
    game_matchReset: "試合をリセットしました！ローカル対戦の再戦が始まりました。",
    game_memoryCardsWillHide: "時間が終わるとカードが隠れます",
    game_memoryMemorizeAll: "すべてのアイテムを覚えよう！",
    game_movePawnTitle: "ポーンを動かす",
    game_needTwoPlayers: "※ ゲームを始めるには2人以上の参加が必要です。",
    game_newTargetWord: "新しいターゲットワード",
    game_noFriends: "フレンドがまだいません。メインロビー画面でフレンドを追加して、つながって招待しましょう！",
    game_noLegalMoves: "合法手がありません",
    game_offlineBadge: "オフライン",
    game_offlineMode: "オフラインモード",
    game_openPod: "空き",
    game_pass: "パス",
    game_pauseTitle: "一時停止：タイマーを止めて、手番を失わずに離席できます。",
    game_pauseTurn: "手番を一時停止",
    game_pausedByAdmin: "管理者によってゲームが一時停止されました",
    game_pausedByAdminYou: "管理者によって一時停止されています",
    game_pausedFrozen: "管理者が再開するまで、すべての手番とタイマーが停止します。",
    game_pausedOn: "一時停止：ON",
    game_pingTitle: "Ping: {ms}ms",
    game_placeLetter: "文字を置く",
    game_playAgain: "もう一度プレイ",
    game_playerFallback: "プレイヤー",
    game_playerName: "プレイヤー{n}",
    game_progressTitle: "進行状況",
    game_quickChatTitle: "クイックチャット",
    game_quoridorNoTrapping: "トラップ禁止！壁で誰のゴールへの道も完全にふさいではいけません。",
    game_readyToLaunch: "開始可能",
    game_reasonLabel: "理由",
    game_reconnectPaused: "対戦は一時停止中です。相手は不戦敗になるまで60秒以内に復帰する必要があります。",
    game_reconnecting: "再接続を試みています…",
    game_removeBotTitle: "ボットを削除",
    game_requestSwapTitle: "{name}さんに色交換をリクエスト",
    game_resignationTitle: "投了",
    game_rolledA: "{color}が{val}を出した！",
    game_rolledNoMoves: "{color}は{val}を出しました（動かせるコマがありません）。{next}の番になりました。",
    game_rolledThreeSixes: "{color}は6を3回連続で出した！{next}の番になりました。",
    game_roomChatTitle: "ルームチャット",
    game_roomCodeLabel: "ルームコード：",
    game_roomLabel: "ルーム：",
    game_rulesInfoTitle: "ゲームルールと情報",
    game_rulesShort: "ルール (i)",
    game_runnerUp: "2位",
    game_searchPlaceholder: "ゲームを検索…",
    game_selectBoard: "ゲームボードを選ぶ",
    game_selectBoardDesc: "ゲームカテゴリーを選んで、ルームに設置するボードを選択してください。",
    game_selectGameSwitch: "切り替えるゲームを選択",
    game_sendInvite: "招待を送る",
    game_sendInviteHint: "• 「招待を送る」を押すと、フレンドの画面にゲーム通知がすぐに届きます！",
    game_sendReactionTitle: "リアクションを送る",
    game_sended: "送信済み",
    game_showResults: "結果を見る",
    game_slotAvailable: "{color}の空きスロット",
    game_snakesDesc: "Snakes & Ladders：ヘビを避けてはしごを登り、先に100マス目を目指そう！",
    game_snakesFinish: "ゴール",
    game_snakesStart: "スタート",
    game_someone: "誰か",
    game_spectateBoard: "ボードを観戦",
    game_stakedAmount: "参加費",
    game_stakedTitle: "{name}さんは参加費として{fee} NJを払っています",
    game_stickerAdd: "ステッカーを追加",
    game_stickerCustom: "マイステッカー",
    game_stickerDelete: "ステッカーを削除",
    game_stickerEmpty: "まだマイステッカーがありません。＋からGIF・PNG・WebPを追加できます。",
    game_stickerEmptyOffline: "マイステッカーはオンライン対戦で追加できます。",
    game_gifSearch: "GIF検索",
    game_gifSearchPlaceholder: "GIFを検索",
    game_gifSearchError: "GIF検索に失敗しました。",
    game_gifNoResults: "GIFが見つかりませんでした。",
    game_gifNotConfigured: "GIF検索はまだ設定されていません。",
    game_gifLoadingMore: "追加で読み込み中…",
    game_gifLoadMoreError: "追加の読み込みに失敗しました。タップで再試行。",
    game_stickerErrorDelete: "削除に失敗しました。",
    game_stickerErrorLimit: "ステッカーは20枚までです。",
    game_stickerErrorLoad: "マイステッカーを読み込めませんでした。",
    game_stickerErrorSize: "画像は2MB以下にしてください。",
    game_stickerErrorType: "GIF・PNG・WebP画像だけ使えます。",
    game_stickerErrorUpload: "アップロードに失敗しました。",
    game_stickerLoading: "読み込み中…",
    game_stickerUploading: "アップロード中…",
    game_swapButton: "交換",
    game_swapRequestBody: "さん（{fromColor}でプレイ中）があなた（{toColor}でプレイ中）と色の交換を希望しています。承認しますか？",
    game_swapWaiting: "{name}さんが色交換リクエストを承認するのを待っています…",
    game_switchGame: "ゲーム切替",
    game_thirdPlace: "3位",
    game_toastCoinsGift: "コインプレゼント",
    game_toastFriendOnline: "フレンドがオンライン",
    game_toastFriendReqSuffix: "さんからフレンドリクエストが届きました！",
    game_toastFriendRequest: "フレンドリクエスト",
    game_toastGiftMid: "さんからギフトが届きました：",
    game_toastGiftSuffix: " NJマネー！",
    game_toastInviteMid: "さんがオンラインで、あなたを",
    game_toastInvitePost: "に招待しています！",
    game_toastInvitePre: "フレンドの",
    game_totalPoolReward: "賞金プール合計",
    game_totalPot: "賞金総額：",
    game_transferHostMsg: "{name}さんにホスト権限を譲渡しますか？",
    game_transferHostTitle: "ホストを譲渡",
    game_turnExpired: "{color}の手番が時間切れになりました。{next}の番になりました。",
    game_victoryPodium: "優勝表彰台",
    game_viewProfile: "プロフィールを見る",
    game_waitingHostLaunch: "ホストがゲームを開始するのを待っています…",
    game_waitingHostRematch: "ホストが再戦を開始するのを待っています…",
    game_waitingReconnect: "相手の再接続を待っています（残り{sec}秒）",
    game_waitingSecondPlayer: "2人目のプレイヤーを待っています",
    game_wallHTitle: "横の壁（残り{count}）",
    game_wallVTitle: "縦の壁（残り{count}）",
    game_winReasonEnteringKing: "入玉（持将棋）",
    game_winReasonForfeit: "相手の不戦敗",
    game_winReasonNoLegalMoves: "合法手なし",
    game_winReasonPerpetualCheck: "連続王手の千日手",
    game_winner1st: "1位",
    game_winner2nd: "2位",
    game_winner3rd: "3位",
    game_wordSpelling: "スペリング：",
    game_yesConfirm: "はい、確認する",
    game_yesLeave: "はい、退出する",
    game_youBadge: "あなた",
    game_youSuffix: "（あなた）",
    game_yourControls: "あなたの操作（{color}）",
    gameinfo_bingo_how1: "各プレイヤーはランダムな数字のグリッドカードをもらいます。",
    gameinfo_bingo_how2: "数字が1つずつランダムに引かれていきます。",
    gameinfo_bingo_how3: "引かれた数字を自分のカードでマークします。",
    gameinfo_bingo_overview: "数字とラインの定番ゲーム。自分のカードで縦・横・斜めのラインをそろえてビンゴを叫ぼう！",
    gameinfo_bingo_rule1: "ライン完成：縦・横・斜めのラインを作ります。",
    gameinfo_bingo_rule2: "勝利：ラインやフルカードを一番先にそろえたプレイヤーが勝ちです。",
    gameinfo_bingo_tip1: "呼ばれた数字はすぐにマークできるように、気を抜かないでいよう。",
    gameinfo_checkers_how1: "8×8の盤で遊びます。白か黒の駒を暗いマスに置きます。",
    gameinfo_checkers_how2: "駒は空いている暗いマスに斜めにしか動けません。",
    gameinfo_checkers_how3: "通常の駒は斜め前にしか動けません。盤の反対側の端に到達するとキングになります！",
    gameinfo_checkers_overview: "斜めに跳んで取る定番ゲーム。相手の駒を跳んで取り、キングに昇格させて、盤を制覇しよう。",
    gameinfo_checkers_rule1: "勝利：相手の駒をすべて取るか、相手が自分のターンに動ける駒がなくなるようにブロックしたら勝ちです。",
    gameinfo_checkers_rule2: "取る：隣の相手の駒を斜めに跳び越えて、そのすぐ後ろの空きマスに着地すると、その駒を取って取り除けます。",
    gameinfo_checkers_rule3: "キング昇格：キングは斜め前後どちらにも動けます。",
    gameinfo_checkers_tip1: "相手の昇格を防ぐため、自分の後ろの列はできるだけ長く保とう。",
    gameinfo_checkers_tip2: "中央の制圧は大事ですが、端で孤立した駒は囲まれやすいので注意しよう。",
    gameinfo_checkers_tip3: "2回連続ジャンプや相手の重要なラインをブロックするために、駒を犠牲にすることも考えよう。",
    gameinfo_chess_how1: "8×8の盤で遊びます。白か黒のどちらかを選びます。",
    gameinfo_chess_how2: "白が必ず先手で、そのあと黒が動きます。",
    gameinfo_chess_how3: "駒ごとに動きが違います：ポーンは前に進み、ナイトはL字に跳び、ビショップは斜めに、ルークはまっすぐに、クイーンは全方向に動き、キングは1マスだけ動けます。",
    gameinfo_chess_overview: "王様の戦略ゲーム。自分の駒を連携させて、自分の王を守りながら相手の王を追い詰めよう。",
    gameinfo_chess_rule1: "勝利：相手のキングをチェックメイトしたら勝ちです。",
    gameinfo_chess_rule2: "キャプチャ：自分の駒を相手の駒があるマスに動かすと、その駒を取って盤から取り除けます。",
    gameinfo_chess_tip1: "序盤は中央の4マスを制して、盤の流れをつかもう。",
    gameinfo_chess_tip2: "クイーンで大きな攻撃をする前に、ナイトとビショップを早めに展開しよう。",
    gameinfo_chess_tip3: "ポーンでキングの前を守り、早めにキャスリングしてキングを守ろう。",
    gameinfo_connect4_how1: "7列×6行の縦型グリッドで遊びます。",
    gameinfo_connect4_how2: "順番に列を選んで、自分の色のディスクを落とします。",
    gameinfo_connect4_how3: "ディスクはその列の一番下の空きマスまで落ちます。",
    gameinfo_connect4_overview: "人気の縦型つなげゲーム。ディスクを落として、先に4つ並べよう。",
    gameinfo_connect4_rule1: "勝利：自分の色のディスクを縦・横・斜めのいずれかで4つ一直線に並べたら勝ちです。",
    gameinfo_connect4_rule2: "引き分け：ボードがすべて埋まっても4つ並んだプレイヤーがいなければ、引き分けです。",
    gameinfo_connect4_tip1: "中央の列に注目しよう。つながるラインが一番多く作れます。",
    gameinfo_connect4_tip2: "相手が3つ並べたら、4つ目を置かれる前に必ずブロックしよう。",
    gameinfo_connect4_tip3: "ダブルスレットを狙おう：2つの勝利ラインを同時に作れば、相手は片方しかブロックできません。",
    gameinfo_dots_how1: "ボードは点のグリッドでできています。",
    gameinfo_dots_how2: "自分のターンに、隣り合う2つの点の間に横か縦の線を1本引きます。",
    gameinfo_dots_overview: "点をつないで四角を作ろう。できるだけたくさんの四角を取ろう！",
    gameinfo_dots_rule1: "四角の完成：線を引いて1×1の四角が完成したら、その四角を取って1ポイントを獲得し、すぐに続けてターンを行います。",
    gameinfo_dots_rule2: "勝利：もう線が引けなくなったらゲーム終了。一番多くの四角を取ったプレイヤーが勝ちです。",
    gameinfo_dots_tip1: "序盤は四角の3辺目を完成させないようにしよう。相手にすぐ取られてしまいます。",
    gameinfo_dots_tip2: "相手が開けざるを得ない四角の「連鎖」を作って、一度にたくさん取れるように狙おう。",
    gameinfo_fallbackHow: "ボードのルールにそって交互に手を進めよう。",
    gameinfo_fallbackOverview: "定番のターン制ストラテジーゲーム。",
    gameinfo_fallbackRule: "相手を出し抜く戦略でプレイしよう！",
    gameinfo_fallbackTip: "相手の駒をよく見て、先を読んで手を考えよう。",
    gameinfo_find_how1: "マップを進んでターゲットを見つけたり、道を探したりします。",
    gameinfo_find_how2: "障害物を避けて、最短ルートをすばやく見つけよう。",
    gameinfo_find_overview: "正しい道や隠れた宝物を見つける、スピード勝負のパズルレースです。",
    gameinfo_find_rule1: "一番先に目的地に着いたプレイヤーが勝ちです。",
    gameinfo_find_tip1: "急いで動く前に、マップの構造をよく見ておこう。",
    gameinfo_go_how1: "9×9のグリッドの盤で遊びます。",
    gameinfo_go_how2: "黒が先手で、次に白。空いている交点に石を1つずつ交互に置きます。",
    gameinfo_go_how3: "手がない場合や終わらせたい場合は、パスボタンを押せます。",
    gameinfo_go_overview: "囲碁は古代の9×9の盤の戦略ゲームです。交互に石を置いて、相手より多くの空き地を囲むことを目指します。",
    gameinfo_go_rule1: "石は交点（マスの中ではなく）に置きます。",
    gameinfo_go_rule2: "石や石のグループは「呼吸点」（隣の空き交点）がないと盤に残れません。呼吸点が0になった石やグループは取られて盤から取り除かれます。",
    gameinfo_go_rule3: "自殺手ルール：呼吸点が0になる交点には石を置けません。ただし、その手で相手の石を取って呼吸点を作れる場合は置けます。",
    gameinfo_go_tip1: "まず角と辺の確保を優先しよう。少ない石で陣地にできます。",
    gameinfo_go_tip2: "石同士をつなげておくと呼吸点を共有でき、取られにくくなります。",
    gameinfo_go_tip3: "1つの石を助けることにこだわらず、盤全体の影響力やグループのつながりを考えよう。",
    gameinfo_gomoku_how1: "グリッド上で遊びます。交互に自分の色の石やマーカーを置きます。",
    gameinfo_gomoku_how2: "各プレイヤーは、空いている交点に自分のマーカーを並べることを目指します。",
    gameinfo_gomoku_overview: "交互に石を置いて5つ並べる、シンプルで奥深い戦略ゲームです。",
    gameinfo_gomoku_rule1: "勝利：自分の石を縦・横・斜めのいずれかで5つ一直線に並べたプレイヤーが勝ちです。",
    gameinfo_gomoku_tip1: "両端が空いている3つや4つのラインを狙って、相手にブロックを強いよう。",
    gameinfo_gomoku_tip2: "3つのラインを2つ作るダブルスレットを狙えば、相手は両方をブロックできません。",
    gameinfo_gotIt: "わかった！プレイしよう！",
    gameinfo_howTo: "遊び方とルール",
    gameinfo_instructions: "遊び方",
    gameinfo_ludo_how1: "各プレイヤーは赤・緑・黄・青の4つのコマを持ちます。",
    gameinfo_ludo_how2: "時計回りに順番にプレイします。サイコロを振って進むマスを決めます。",
    gameinfo_ludo_how3: "6（ルール設定によっては1）が出たときだけ、コマを場に出せます。",
    gameinfo_ludo_how4: "6が出るともう一度振れます！ただし3回連続で6が出るとそのターンは無効になります。",
    gameinfo_ludo_how5: "4つのコマすべてをボードの周りを回って、自分の色のホームルートを通って中央のゴールまで進めたら勝ちです。",
    gameinfo_ludo_overview: "2〜4人で遊ぶストラテジーボードゲーム。サイコロの目にそって4つのコマをスタートからゴールまで進めるレースゲームです。",
    gameinfo_ludo_rule1: "キャプチャ：相手のコマのマスに止まると、そのコマを相手のスタート地点まで戻せます。キャプチャすると追加でもう一度振れます！",
    gameinfo_ludo_rule2: "セーフゾーン：星マークのマスと色付きのスタート列はセーフゾーンです。セーフゾーンのコマはキャプチャされません。",
    gameinfo_ludo_rule3: "ダブルブロック：設定がオンの場合、自分のコマ2つが同じマスにあるとブロックができ、相手はそのマスに止まることも通り抜けることもできません。",
    gameinfo_ludo_tip1: "相手がすぐ後ろにいるときは、コマをセーフゾーンに置いておこう。",
    gameinfo_ludo_tip2: "コマを広げて置くと、ブロックのチャンスが増えます。",
    gameinfo_ludo_tip3: "相手のコマを取って進行を遅らせ、追加でもう一度振れるのを狙おう。",
    gameinfo_memory_how1: "すべてのカードは裏向きに並べられています。",
    gameinfo_memory_how2: "自分のターンにカードを2枚めくります。",
    gameinfo_memory_how3: "カードがそろえば、そのペアを取ってポイントを獲得し、もう一度めくれます。",
    gameinfo_memory_overview: "集中力と記憶力を試そう！カードをめくって、タイルの下に隠れたペアを見つけよう。",
    gameinfo_memory_rule1: "そろわなかった場合：2枚のカードがそろわなければ、少し待ってから裏向きに戻され、ターンが終わります。",
    gameinfo_memory_rule2: "勝利：すべてのカードのペアがそろった時点で、ペアを一番多く取ったプレイヤーが勝ちです。",
    gameinfo_memory_tip1: "相手のターンのときも、めくられたカードの位置を覚えておこう。",
    gameinfo_memory_tip2: "カードの位置を頭の中で地図にして、ペアの片割れをめくったときにすぐそろえられるようにしよう。",
    gameinfo_overview: "概要",
    gameinfo_quoridor_how1: "各プレイヤーのコマは自分の側の端からスタートします。",
    gameinfo_quoridor_how2: "自分のターンでは、コマを1マス直交方向に動かすか、壁を置くかのどちらかができます。",
    gameinfo_quoridor_how3: "壁の設置：タイルの間をドラッグやクリックして、横か縦のブロックを置きます。",
    gameinfo_quoridor_overview: "緊迫感のある迷路作りボードゲーム。自分のコマを盤の反対側まで進めながら、木の壁を置いて相手の道をふさごう。",
    gameinfo_quoridor_rule1: "コマは1マス直交方向に動けます。隣のコマは跳び越えられます。",
    gameinfo_quoridor_rule2: "壁は移動をふさぎます。壁を通り抜けることはできません。",
    gameinfo_quoridor_rule3: "完全封鎖禁止ルール：コマがゴールにたどり着けなくなる壁を置くことはできません。必ず最低1つの道が開いていなければなりません。",
    gameinfo_quoridor_rule4: "各プレイヤーは1試合で最大5枚まで壁を使えます。大事に使おう！",
    gameinfo_quoridor_tip1: "相手を遅らせるために壁を使いつつ、終盤の守り用に壁を残しておこう。",
    gameinfo_quoridor_tip2: "相手を長く曲がりくねった迂回ルートに追い込んで、ターンの差をつけよう。",
    gameinfo_quoridor_tip3: "自分の道が開いているかよく確認して、閉じ込められないようにしよう。",
    gameinfo_reversi_how1: "8×8の盤で遊びます。白か黒のディスクを担当します。",
    gameinfo_reversi_how2: "順番に自分の色のディスクを盤に置きます。",
    gameinfo_reversi_how3: "有効な手にするには、新しく置いたディスクと自分の色の別のディスクの間に、相手のディスクを縦・横・斜めのいずれかで挟まなければなりません。",
    gameinfo_reversi_overview: "相手のディスクを挟んでひっくり返す戦略ゲーム。相手のディスクを自分のディスクで挟んで、盤を自分の色で染めよう。",
    gameinfo_reversi_rule1: "ひっくり返し：挟まれた相手のディスクはすべて自分の色になります。",
    gameinfo_reversi_rule2: "手がない場合：有効な手がないプレイヤーはターンをスキップします。",
    gameinfo_reversi_rule3: "勝利：盤がすべて埋まるか、どちらも手がなくなったらゲーム終了。自分の色のディスクが多いプレイヤーが勝ちです。",
    gameinfo_reversi_tip1: "角はとても強力です！角を取れば、もうひっくり返されることはありません。",
    gameinfo_reversi_tip2: "序盤は角の隣のマスを取らないようにしよう。相手に角を取られやすくなります。",
    gameinfo_reversi_tip3: "序盤は手をコンパクトにまとめて、相手の選択肢をしぼろう。",
    gameinfo_rules: "主なルール",
    gameinfo_shogi_how1: "9×9の盤で遊びます。先手（黒）と後手（白）に分かれて、先手から指します。",
    gameinfo_shogi_how2: "自分の番では、駒を1つ動かすか、取った駒を空きマスに打って自分の駒として使えます。",
    gameinfo_shogi_how3: "敵陣（奥の3段）に入る・出る・中で動く駒は成ることができ、より強い動きになります。歩が成るとと金になります。",
    gameinfo_shogi_overview: "日本の将棋。9×9の盤で駒を動かし、取った駒を味方として打ち直して、相手の玉を詰ませよう。",
    gameinfo_shogi_rule1: "勝利：相手の玉を詰ませる（逃げ場をなくす）と勝ちです。",
    gameinfo_shogi_rule2: "持ち駒：取った駒は自分の持ち駒になり、空きマスに打てます。ただし二歩（同じ筋に自分の歩を2つ打つこと）と、歩を打っての即詰みは反則です。",
    gameinfo_shogi_rule3: "成り：ほとんどの駒は敵陣に入る・出る・中で動くときに成ることができ、金将の動きなどを得ます。",
    gameinfo_shogi_tip1: "取った駒を守りに打とう。玉の近くに金・銀を打てば、強い盾になります。",
    gameinfo_shogi_tip2: "攻める前に、金・銀で玉を囲う「囲い」を作って玉を守ろう。",
    gameinfo_shogi_tip3: "駒得したら駒交換を進めよう。ただし取られた駒は相手の持ち駒として戻ってくるのを忘れずに。",
    shogi_check: "王手！",
    shogi_checkmate: "詰み",
    shogi_gote: "後手",
    shogi_goteWins: "後手の勝ち",
    shogi_handPieces: "持ち駒",
    shogi_noPromote: "不成",
    shogi_promote: "成る",
    shogi_promotePrompt: "成りますか？",
    shogi_sente: "先手",
    shogi_senteWins: "先手の勝ち",
    shogi_stalemate: "手詰まり",
    gameinfo_snakes_how1: "すべてのプレイヤーのコインは、自分のプロフィールの近くのボードの外からスタートします。",
    gameinfo_snakes_how2: "順番にサイコロを1つ振ります。6が出ないとコインをボードの1マス目に入れられません。",
    gameinfo_snakes_how3: "ボードに入ったら、出た目の数だけグリッドにそってコインを進めます。",
    gameinfo_snakes_how4: "100マス目にぴったり止まったプレイヤーが勝ちです。",
    gameinfo_snakes_overview: "古代インド発祥の定番ボードゲーム。100マス目を目指すスピードレースです。はしごをのぼって一気に進み、ヘビにすべり落ちないように気をつけよう。",
    gameinfo_snakes_rule1: "はしご：はしごの下のマスに止まると、自動的にはしごの上のマスまで一気にのぼれます。",
    gameinfo_snakes_rule2: "ヘビ：ヘビの頭のマスに止まると、飲み込まれてしっぽの先まで滑り落ちます。",
    gameinfo_snakes_rule3: "6連続ロールなし（オプション）：「6が出たらもう一度振る」設定がオフの場合、6が出ても6マス進むだけで、もう一度振ることはできません。すぐにターンが回ります！",
    gameinfo_snakes_tip1: "序盤は大きな目を狙って、早めに安全を確保しよう。",
    gameinfo_snakes_tip2: "99・95・88マスには要注意。遠くまで引き戻される危険なヘビがいます。",
    gameinfo_snakes_tip3: "焦らず待つのがコツ——100にぴったり止まるには、ぴったりの目が必要です。",
    gameinfo_sos_how1: "タイマーの近くのアクションボタンで、SかOのどちらかの文字を選びます。",
    gameinfo_sos_how2: "10×10ボードの空きマスをクリックして、選んだ文字を置きます。",
    gameinfo_sos_how3: "完成したSOSラインは自動的に自分のプレイヤーカラーでハイライトされます。",
    gameinfo_sos_overview: "SOSは定番のタクティカルなつなげゲームです。10×10のボードで「S」や「O」の文字を置いて、連続したSOSの並びを作ります。",
    gameinfo_sos_rule1: "目的：縦・横・斜めで「SOS」のラインを一番多く作ったプレイヤーが勝ちです！",
    gameinfo_sos_rule2: "ボーナスターン：「SOS」のラインを作ると1ポイントを獲得し、すぐに続けてターンを行えます。",
    gameinfo_sos_rule3: "ゲーム終了：ボードが文字でいっぱいになったらゲーム終了。一番ポイントが高いプレイヤーが勝ちです。",
    gameinfo_sos_tip1: "自分の文字を置いたせいで、相手が次のターンですぐSOSを完成させられないように気をつけよう。",
    gameinfo_sos_tip2: "1つの文字を置いて複数のSOSラインを同時に完成させる「二重完成」を狙おう。",
    gameinfo_sos_tip3: "空きマスを先読みして、相手を不利な置き方に追い込もう。",
    gameinfo_tips: "勝利のコツ",
    gameinfo_word_how1: "10×10の文字グリッドと、隠された単語リストが作られます。",
    gameinfo_word_how2: "クリックやタッチでドラッグして、リストにある単語になる文字をハイライトします。",
    gameinfo_word_how3: "解けた単語は自動的に自分のプレイヤーカラーでハイライトされます！",
    gameinfo_word_overview: "10×10の文字マトリックスから隠れた単語を見つけてポイントを稼ぐ、対戦型ワードサーチゲームです。",
    gameinfo_word_rule1: "有効な単語リストにある単語だけが取れます。",
    gameinfo_word_rule2: "見つけた文字1つにつき10ポイント。長い単語ほどたくさんポイントがもらえます。",
    gameinfo_word_rule3: "リストの単語がすべて見つかったらゲーム終了。一番ポイントが高いプレイヤーが勝者です。",
    gameinfo_word_tip1: "Z・X・Q・Wのような珍しい文字から探すと、単語の位置をすばやく特定できます。",
    gameinfo_word_tip2: "急ごう——他のプレイヤーも同じボードをリアルタイムで見ています！",
    gameinfo_xox_how1: "2人で遊ぶ3×3グリッドのゲームです。",
    gameinfo_xox_how2: "プレイヤー1は「X」で、必ず先手です。",
    gameinfo_xox_how3: "プレイヤー2は「O」で、必ず後手です。",
    gameinfo_xox_how4: "空いているマスに交互に自分のマークを置きます。",
    gameinfo_xox_overview: "3×3のマスそろえゲーム。テンポが速く、駆け引きが大事。相手を出し抜く戦略が必要です。",
    gameinfo_xox_rule1: "勝利：自分のマークを縦・横・斜めのいずれかで3つ並べたら勝ちです。",
    gameinfo_xox_rule2: "引き分け：9マスすべてが埋まっても3つ並んだプレイヤーがいなければ、引き分けです。",
    gameinfo_xox_rule3: "リマッチ：「もう一度プレイ」を押すと、先手・後手を入れ替えてすぐに新しいラウンドが始まります。",
    gameinfo_xox_tip1: "中央のマスから始めると有利です。並べられるラインが一番多くなります。",
    gameinfo_xox_tip2: "相手が2つ並べたら、すぐにブロックして勝利を防ごう。",
    gameinfo_xox_tip3: "「フォーク」を狙おう——2つのラインで同時に3つ並ぶ形を作れば、相手は両方を防げません。",
    info_cfNote: "すべてのアカウント、コイン、スキン、そして{n}のマルチプレイヤーアーケードゲームは、Cloudflare Workers + D1で動いています。",
    info_cfStep1: "# 1. Node.jsの依存関係をインストール",
    info_cfStep2: "# 2. ローカル開発サーバーを起動",
    info_cfStep3: "# 3. 任意のブラウザでアクセス",
    info_cfStep4: "# 4. スタンドアロン本番用にビルド",
    info_cloudflareHeading: "Cloudflareホスティング",
    info_cloudflareIntro: "NJ PlayはCloudflare WorkersとD1データベースで動いています：",
    info_customHeading: "スキンショップ",
    info_customIntroPost: "をクリックして、3つのカテゴリーをチェック：",
    info_customIntroPre: "ショップで素敵なテーマを手に入れて、試合を自分らしく彩ろう！ヘッダーの",
    info_eco1Body: "ゴールドコインはプレミアム通貨で、スキンショップでボードスキン、サイコロの柄、カスタムトークンを買うのに使います。",
    info_eco1Title: "アイテムのカスタマイズ：",
    info_eco2Body: "参加費のある公開テーブルに参加しよう。勝者がポット総額を総取り（手数料なし）！同率1位のときは人数で山分けだよ。",
    info_eco2Title: "ロビーで稼ぐ：",
    info_eco3Post: "を相手のウォレットにすぐ送れます。",
    info_eco3Pre: "ロビー画面から登録済みのフレンドのプロフィールを開いて、ギフトを送ろう！プリセットを使えば、",
    info_eco3Title: "NJマネーのギフト：",
    info_economyHeading: "ゴールドコインと報酬",
    info_eq1Body: "購入したアイテムは、すぐに装備するかどうか選べます。",
    info_eq1Title: "購入時に自動装備：",
    info_eq2Body: "右上のアバターをクリックして自分のプロフィール統計ページを開き、下にスクロールしてインベントリパネルでアンロック済みのコレクションを確認しよう！",
    info_eq2Title: "プロフィールのインベントリ：",
    info_eq3Post: "の表示が有効になります。",
    info_eq3Pre: "インベントリでアンロック済みのスキンカードをクリックするだけ。緑のチェックマーク",
    info_eq3Title: "アイテムの装備：",
    info_eq4Mid: "の試合でも、",
    info_eq4Post: "のゲームでも表示されます！",
    info_eq4Pre: "装備したスキンはどこでも適用されます。カスタムボードテーマ、サイコロのアニメーション、トークンアイコンは、",
    info_eq4Title: "どこでも適用：",
    info_equipHeading: "コスメティックの装備方法",
    info_equipped: "装備中",
    info_faq1A: "A: はい！ローカルサーバーがルームの状態をリアルタイムで保持しています。ページを更新して、同じアカウントでログインしていることを確認すれば、「Active Game Detected」と表示されるか、同じルームコードを入力するだけでプレイを再開できます！",
    info_faq1Q: "Q: 試合中に接続が切れた！再接続できる？",
    info_faq2A: "A: もちろんです。公開ルームでもプライベートルームでも、ボードスキン、カスタムカラーのタイル、特別なサイコロのデザイン、ユニークなトークンアイコンが、すべての観戦者と対戦相手にリアルタイムで表示されます。",
    info_faq2Q: "Q: 他のプレイヤーにも装備中のスキンは見える？",
    info_faq3A: "A: 上部ヘッダーのプロフィールアイコンをクリックしてください。ニックネームの変更、数十種類のレトロ／サイバーアバターからの選択、ゴールドコインでの上位タイトルの購入など、自分だけのアイデンティティを作れます！",
    info_faq3Q: "Q: プロフィールのアバターはどうやって変えるの？",
    info_faq4A: "A: はい。サイコロは、JavaScriptのローカル数学ライブラリによる標準的な暗号学的に安全な疑似乱数生成（PRNG）と、サーバーのシード計算を組み合わせており、100%公平な出目の確率を保証しています。",
    info_faq4Q: "Q: サイコロの目は本当に公平？",
    info_faqHeading: "よくある質問",
    info_friendsTab: "フレンドタブ",
    info_levelsHeading: "レベルとランク",
    info_lobbiesHeading: "ロビーとゲームモード",
    info_lobby1Body: "プレイヤー数（2人、3人、4人）をカスタマイズしてルームをホストし、賭け金を切り替えれば、グローバルロビーリストの誰でもテーブルに参加できます。",
    info_lobby1Title: "公開ライブルーム",
    info_lobby2Body: "プライベートマッチのオプションをオンにしてルームをロックしよう。自動生成された固有のルームコードをメッセージアプリでフレンドに共有すれば、正しいコードを入力したプレイヤーだけが参加できます！",
    info_lobby2Title: "プライベートコードマッチング",
    info_lobby3Body: "ネットがなくても大丈夫。オフラインのパスアンドプレイモードを選べば、1つの画面でプレイできます。ユーザー名と色をそれぞれ設定して、デバイスを回して遊ぼう！",
    info_lobby3Title: "オフライン・ローカルパーティーモード",
    info_lvl1Body: "試合をプレイするたびに経験値（XP）がたまります。",
    info_lvl1Title: "XPの蓄積：",
    info_lvl2Post: "もらえます（1勝あたり）。",
    info_lvl2Pre: "勝つと",
    info_lvl2Title: "勝利ボーナス：",
    info_lvl3Post: "もらえます。",
    info_lvl3Pre: "負けてしまっても、試合を最後までプレイすれば",
    info_lvl3Title: "参加報酬：",
    info_lvl4Post: "が必要です。レベルアップするたびに、レベル限定のスキンストアアイテムを獲得できます。",
    info_lvl4Pre: "1レベル上がるには",
    info_lvl4Title: "レベルアップの条件：",
    info_lvl5Body: "ランクはこれまでの累計経験を表します：",
    info_lvl5Title: "試合数によるランク：",
    info_offlinePassPlay: "オフライン・パスアンドプレイ",
    info_onlineArena: "オンライン",
    info_pwaDesktop: "アドレスバーのインストールアイコンをクリック",
    info_pwaHeading: "モバイルWebアプリ / PWA",
    info_pwaIntro: "NJ Playは完全レスポンシブで、iOS、Android、デスクトップにプログレッシブWebアプリ（PWA）としてインストールできます：",
    info_pwaNote: "タッチジェスチャー、レスポンシブなボード表示、瞬時のリアルタイム同期で、フルスクリーンのマルチプレイヤーゲームを楽しめます。",
    info_rankChampion: "チャンピオン",
    info_rankCosmicEmperor: "コズミック・エンペラー",
    info_rankElite: "エリート",
    info_rankExpert: "エキスパート",
    info_rankGames: "{count}試合",
    info_rankGamesPlayed: "0試合",
    info_rankGrandmaster: "グランドマスター",
    info_rankKnight: "ナイト",
    info_rankLegendary: "レジェンダリー",
    info_rankMaster: "マスター",
    info_rankPro: "プロ",
    info_rankRookie: "ルーキー",
    info_rankSkilled: "スキルド",
    info_rankSupremeGod: "スプリーム・ゴッド",
    info_rankVeteran: "ベテラン",
    info_rankWarrior: "ウォリアー",
    info_rules1Post: "を出すと、スタートヤードからボード上のアクティブなパスにコマを出せます。",
    info_rules1Pre: "サイコロで",
    info_rules1Title: "コマの出し方：",
    info_rules2Mid: "が出ると、もう1回無料で振れます。注意：3回連続で",
    info_rules2Post: "を出すとペナルティとなり、そのターンは丸ごと無駄になってしまいます！",
    info_rules2Pre: "",
    info_rules2SixPlural: "6",
    info_rules2Title: "連続ロール：",
    info_rules3Body: "相手のコマの上にぴったり止まるとキャプチャでき、相手のコマはスタートヤードに即送り返されます。キャプチャすると、すぐにボーナスでもう1回振れます！",
    info_rules3Title: "キャプチャ：",
    info_rules4Body: "星マークのマス（各プレイヤーのスタートマスを含む）は安全な聖域です。星マスのコマはキャプチャされません。",
    info_rules4Title: "セーフゾーン：",
    info_rules5Body: "自分のコマを2つ同じマスに置くと、固いバリアができます。相手のコマはこのブロックを飛び越えたり止まったりできません（ぴったりの出目で進む場合や、相手もブロックを持っている場合を除く）。",
    info_rules5Title: "ブロック戦術：",
    info_rules6Body: "4つのコマすべてをカラートラック一周させ、ホームへの道を進んで中央のホームゾーンに入れれば、王冠を手にできます。",
    info_rules6Title: "勝利への道：",
    info_rulesHeading: "基本ルールとゲームプレイ",
    info_skinBoard: "ボードスキン",
    info_skinDice: "サイコロスキン",
    info_skinTokens: "トークンの形",
    info_skinsShop: "スキンショップ",
    info_soc1Body: "フレンド検索ボックスで、ユーザー名やメールアドレスからユーザーをすぐ見つけられます。ワンクリックでリクエストを送れます。",
    info_soc1Title: "検索と招待：",
    info_soc2Mid1: "か、",
    info_soc2Mid2: "か、",
    info_soc2Post: "かが一目でわかります。",
    info_soc2Pre: "フレンドが",
    info_soc2Title: "フレンドのステータス：",
    info_soc3Body: "フレンドの名前をクリックすると、ゲームのステータスカード全体（勝敗比、総コイン、アクティブなバッジ、現在のレベル）が見られます。",
    info_soc3Title: "プロフィールを直接見る：",
    info_soc4Body: "余ったゴールドコインを毎日無料で送って、フレンドのカスタムストアでの買い物を応援しよう。",
    info_soc4Title: "ギフトを送る：",
    info_socialHeading: "フレンド",
    info_socialIntroPost: "から、交流できるコミュニティを作れます：",
    info_socialIntroPre: "世界中のプレイヤーとつながろう。ログイン済みのプレイヤーは",
    info_statusInMatch: "対戦中",
    info_statusOffline: "オフライン",
    info_statusOnline: "オンライン（待機中）",
    info_strategiesHeading: "プロの戦略",
    info_strategy1Body: "相手の進路の入口近くの安全な星ゾーンにコマを置いたままにしておこう。避けられない障害物となり、相手は守りのプレイを強いられます。",
    info_strategy1Title: "セーフゾーンのアンカー",
    info_strategy2Body: "1つのコマを一気にホームへ進めるのではなく、複数のコマを出してボード上の存在感を保とう。チャンスをつかんだり、ブロックを作ったりしやすくなります。",
    info_strategy2Title: "バランスの取れた配置",
    info_strategy3Body: "ホームへの道の入口の直前にブロックを作れば、速く進む相手のコマがすり抜けたり忍び込んだりするのを防げます。",
    info_strategy3Title: "ブロックでせき止める",
    info_subtitle: "ルールや仕組み、成長システム、ネイティブクライアントの書き出し方法を学ぼう。",
    info_tabCustom: "スキンとカスタマイズ",
    info_tabEconomy: "経済とレベル",
    info_tabPlatforms: "デスクトップ＆APKガイド",
    info_tabRules: "ゲームルールと戦略",
    info_tabSocial: "フレンドと交流",
    info_title: "ルドーガイド",
    info_version: "バージョン2.4（安定版）",
    install_addBtn: "追加",
    install_addHome: "ホーム画面に追加",
    install_fullscreen: "フルスクリーンモード",
    install_installNow: "今すぐNJ Playをインストール",
    install_installedDesc: "ホーム画面から直接NJ Playを開けます。",
    install_installedTitle: "アプリをインストール済み！",
    install_instantLaunch: "すぐ起動",
    install_iosStep1a: "Safariのメニューで",
    install_iosStep1b: "ボタンをタップします。",
    install_iosStep2a: "下にスクロールして",
    install_iosStep2b: "を選択します。",
    install_iosStep3a: "右上の",
    install_iosStep3b: "をタップします。",
    install_iosTitle: "iPhone / iPad（Safari）でのインストール方法：",
    install_noBorders: "ブラウザの枠なしで",
    install_prompt: "下のボタンをタップして、NJ Playをデバイスのホーム画面やアプリランチャーに追加しよう：",
    install_shareBtn: "共有",
    install_title: "NJ Playアプリをインストール",
    install_zeroLatency: "快適にプレイ",
    invite_descAfter: " に招待されました。どうやって参加しますか？",
    invite_descBefore: "ローカルロビー ",
    invite_goToGame: "ゲームへ進む",
    invite_selectColor: "色を選択",
    invite_title: "招待オプション",
    levelup_autoClose: "自動で閉じます",
    levelup_bonusLabel: "ボーナスNJマネー",
    levelup_claimClose: "受け取って閉じる",
    levelup_congrats: "おめでとう！到達したよ",
    levelup_level: "レベル{n}",
    levelup_newLevel: "新しいレベル",
    levelup_previous: "前",
    levelup_rewardsTitle: "レベル到達報酬",
    levelup_threshold: "到達！",
    levelup_tierBronze: "ブロンズ・アドベンチャラー",
    levelup_tierDiamond: "ダイヤモンド・ストラテジスト",
    levelup_tierGold: "ゴールド・チャレンジャー",
    levelup_tierLegendary: "伝説のグランドマスター",
    levelup_tierSilver: "シルバー・コンペティター",
    levelup_tierSupreme: "至高のチャンピオン",
    levelup_title: "レベルアップ！",
    loading_step1: "接続中…",
    loading_step2: "プレイヤー情報を同期中…",
    loading_step3: "ボードとスキンを読み込み中…",
    loading_step4: "セッションを確認中…",
    loading_step5: "ゲームを起動中…",
    loading_step6: "もうすぐ完了…",
    loading_systemLoading: "読み込み中…",
    lobbyProfile_bioLabel: "自己紹介（Bio）",
    lobbyProfile_bioPlaceholder: "自己紹介を書いてみよう…",
    lobbyProfile_changePassword: "アカウントパスワードを変更 / 設定",
    lobbyProfile_currentPassword: "現在のパスワード",
    lobbyProfile_usernameHint: "小文字・数字・アンダースコアのみ（例：naufal_01、12naufal_）",
    lobby_badgesDesc: "対戦してバッジをアンロックして、レベルを上げよう！",
    lobby_badgesRanks: "バッジとランク",
    lobby_expGrows: "レベルが上がるほど必要なEXPは増えていきます",
    lobby_expPerLevel: "レベルごとの必要経験値",
    lobby_first: "1位",
    lobby_friendsLeaderboard: "フレンドランキング",
    lobby_friendsLeaderboardDesc: "フレンドの中での自分の順位をチェックしよう。",
    lobby_global: "全体",
    lobby_globalLeaderboard: "世界ランキング",
    lobby_globalLeaderboardDesc: "世界中のトッププレイヤーと自分の実力を比べよう。",
    lobby_heroBadge: "{n}のマルチプレイヤーゲーム",
    lobby_heroDesc: "自分だけのテーブルを作って、フレンドとオンラインで対戦したり、1つのデバイスで一緒に遊んだりしよう。",
    lobby_heroTitle: "ゲームで遊ぶ",
    lobby_hostMatch: "ホストする",
    lobby_joinCode: "コードで参加",
    lobby_levelHeader: "レベル",
    lobby_levels: "レベル",
    lobby_loadingLeaderboard: "ランキングを読み込み中…",
    lobby_loadingRealm: "ロビーを読み込み中…",
    lobby_noPlayersFound: "このリストにプレイヤーがいません。",
    lobby_notRanked: "ランク外",
    lobby_openProfile: "プロフィールを開く",
    lobby_pickRandomGame: "ランダムなゲームを選ぶ",
    lobby_quickRandom: "ランダム",
    lobby_rank: "順位",
    lobby_ranks: "ランク",
    lobby_second: "2位",
    lobby_signInUnlock: "ログインして全機能をアンロック",
    lobby_signInUnlockDesc: "コインを貯めて、レベルアップして、3Dスキンを装備して、ミッションをクリアして、{n}のゲームすべてでフレンドに挑戦しよう。",
    lobby_third: "3位",
    lobby_totalExpNeeded: "必要な合計EXP",
    lobby_unlockedRanks: "アンロック済みランク",
    lobby_viewProfile: "プロフィールを見る",
    lobby_winRate: "勝率",
    lobby_wins: "勝利数",
    lobby_xpRating: "XP",
    lobby_sortWins: "勝利数",
    lobby_sortRating: "レート",
    rating_label: "レート",
    rating_rank: "ランク",
    rating_bronze: "ブロンズ",
    rating_silver: "シルバー",
    rating_gold: "ゴールド",
    rating_platinum: "プラチナ",
    rating_diamond: "ダイヤ",
    rating_master: "マスター",
    rating_byGame: "ゲーム別レート",
    rating_best: "最高レート",
    rating_total: "総合レート",
    rating_noRanked: "ランク戦はまだ未プレイ（全ゲーム0ptから）",
    game_ratingChange: "レート変動",
    matchMode_label: "対戦タイプ",
    matchMode_casual: "通常戦",
    matchMode_ranked: "ランク戦",
    matchMode_casualDesc: "参加費あり可。レートは変動しません。",
    matchMode_rankedDesc: "レートが変動します。参加費なし・ボット不可。",
    rating_yourCurrent: "あなたの現在のレート",
    rating_unplayedInitial: "未プレイ・初期値",
    quickMatch_title: "クイックマッチ",
    quickMatch_desc: "ゲームと対戦タイプを選ぶと、相手を自動で探します。",
    quickMatch_search: "相手を探す",
    quickMatch_searching: "相手を探しています…",
    quickMatch_players: "{count}/{needed}人",
    quickMatch_elapsed: "{seconds}秒待機中",
    quickMatch_found: "マッチしました！",
    quickMatch_starting: "対戦を開始します…",
    quickMatch_casualFree: "通常戦のクイックマッチは参加費なし。賭けたいときは部屋作成から。",
    quickMatch_error: "クイックマッチに失敗しました。もう一度お試しください。",
    season_label: "{year}年{month}月シーズン",
    season_daysLeft: "リセットまであと{days}日",
    season_hint: "月末にレートがリセットされ、ゲームごとに到達した最高ランクに応じて報酬がもらえます。",
    season_rewardReady: "前シーズンの報酬 {coins}コインを受け取れます",
    season_claim: "受け取る",
    season_claimed: "シーズン報酬 {coins}コインを受け取りました",
    season_lastResults: "前シーズンの結果",
    season_peak: "最高 {peak}",
    notif_acceptConnection: "フレンド申請を承認",
    notif_acceptPlay: "承認してプレイ",
    notif_accepted: "承認済み",
    notif_clearAll: "すべてクリア",
    notif_clearAllTitle: "すべての通知をクリア",
    notif_delete: "通知を削除",
    notif_empty: "通知や招待はまだありません。",
    notif_friendRequest: "からフレンド申請が届きました。",
    notif_giftReceived: "ギフトを受け取りました",
    notif_giftSent: "がギフトを送りました： ",
    notif_giftThanks: "ありがとう！",
    notif_invitedBoard: "がNJ Playのボードに招待しました：",
    notif_newCount: "{count}件の新着",
    notif_received: "受け取り済み",
    notif_rejected: "拒否済み",
    notif_statusHistory: "ステータス履歴",
    perm_allow: "許可",
    perm_blocked: "ブロック中",
    perm_blockedIntro: "ブラウザの権限の一部がブロックされているようです。権限を許可すると、こんなふうに楽しめます：",
    perm_copyDirectUrl: "直接URLをコピー",
    perm_directTabUrl: "直接タブURL",
    perm_dismissGuide: "ガイドを閉じる",
    perm_enable: "有効化",
    perm_geoDesc: "近くのゲームを見つけて、快適にプレイできます。",
    perm_geolocationTitle: "位置情報",
    perm_iframeBlock: "iframe内でのプッシュ通知の設定をブロック",
    perm_iframeIntro1: "現在、NJ Playを",
    perm_iframeIntro2: "内でプレビューしています。ブラウザは",
    perm_iframeIntro3: "します（プライバシーとセキュリティのため）。",
    perm_iframeStep1Post: "でChrome/Firefoxから開いてください。",
    perm_iframeStep1Pre: "このゲームを",
    perm_iframeStep2: "Chrome（デスクトップ）とFirefox（モバイル）で別々のアカウントにログインしてください。",
    perm_iframeStep3Post: "を両方のデバイスでクリックして、プッシュ通知の権限を許可してください。",
    perm_iframeStep3Pre: "上部ヘッダーの設定パネルで、",
    perm_iframeStep4: "アクティブなルームからお互いを招待すると、リアルタイムのプッシュメッセージが届きます！",
    perm_iframeTestTitle: "モバイルのプッシュ通知をテストするには：",
    perm_iframeWrapper: "iframeラッパー",
    perm_locationWord: "位置情報",
    perm_lockIcon: "鍵アイコン",
    perm_notificationsWord: "通知",
    perm_openNewTab: "新しいタブでゲームを開く",
    perm_pushDesc: "タブを閉じているときや他のサイトを見ているときでも、ゲームの招待やホストからの通知を受け取れます。",
    perm_restoreGuide: "かんたん設定復旧ガイド",
    perm_settingsSlider: "設定スライダー",
    perm_step1Mid: "または",
    perm_step1Post: "をブラウザのアドレスバーの左側でクリックしてください。",
    perm_step1Pre: "",
    perm_step2Mid1: "と",
    perm_step2Mid2: "の権限を",
    perm_step2Post: "に切り替えてください。",
    perm_step2Pre: "",
    perm_step3: "ページを更新してブラウザの権限を適用すれば、すべての機能を楽しめます！",
    perm_subtitleBlocked: "より良いプレイのために機能を有効にしよう",
    perm_subtitleIframe: "プッシュ通知の制限について",
    perm_titleBlocked: "権限がブロックされています",
    perm_titleIframe: "プレビューで開いています",
    perm_understandClose: "わかった",
    profile_aboutPlayer: "プレイヤーについて",
    profile_addFriend: "フレンド追加",
    profile_addFriendFail: "フレンドを追加できませんでした",
    profile_anonymous: "名無しのプレイヤー",
    profile_avatarAlt: "アバター",
    profile_avatarHint: "どんな画像でもOK——JPGでもPNGでも。選んで切り取ってアイコンにしよう。",
    profile_avatarLabel: "アバター",
    profile_avatarTip: "ヒント：任意のWeb画像URLを貼り付けるか、下のグリッドからイラストアバターを選んでください：",
    profile_badgesTitle: "アンロック済みバッジ（{count}）",
    profile_badgesUnlocked: "{unlocked} / {total} アンロック済み",
    profile_battles: "対戦数",
    profile_bio: "自己紹介",
    profile_bioLabel: "自己紹介 / ステータス",
    profile_bioPlaceholder: "他のプレイヤーに自分のプレイスタイルを伝えよう…",
    profile_canvasUnsupported: "このブラウザーはCanvasに対応していません。",
    profile_changeAvatar: "アバターを変更",
    profile_changePassword: "パスワードを変更",
    profile_chooseImage: "画像ファイルを選んでください。",
    profile_confirmPassword: "新しいパスワード（確認）",
    profile_controlDesc: "経験値のステータスを見たり、アンロック済みバッジを装備したりしよう",
    profile_controlTitle: "プレイヤープロフィール",
    profile_convertFail: "その画像を変換できませんでした。",
    profile_copyUserId: "ユーザーIDをクリップボードにコピー",
    profile_copyUsername: "ユーザー名をコピー",
    profile_country: "国",
    profile_cropAlt: "切り取りプレビュー",
    profile_cropHint: "ドラッグで移動・スライダーでズーム。どんな画像でもOK（JPG、PNGなど）。",
    profile_cropReadError: "その画像を読み込めませんでした。JPGかPNGで試してください。",
    profile_cropTitle: "アイコンを選ぼう",
    profile_currentPassword: "現在のパスワード",
    profile_currentPasswordHint: "パスワード変更に必要です",
    profile_defaultBadge: "アーケードチャンピオン",
    profile_displayName: "表示名",
    profile_editHandleId: "ハンドルIDを編集",
    profile_errorOccurred: "エラーが発生しました",
    profile_female: "女性",
    profile_friendAdded: "フレンド追加済み",
    profile_gamesToUnlock: "アンロックまであと{n}試合",
    profile_identityTitle: "プロフィール情報",
    profile_inGame: "ゲーム中",
    profile_lastOnline: "最終オンライン: {when}",
    profile_minutesAgo: "{n}分前",
    profile_hoursAgo: "{n}時間前",
    profile_daysAgo: "{n}日前",
    profile_joined: "参加日：",
    profile_levelProgress: "レベル進行状況",
    profile_losses: "総敗北数",
    profile_lvl: "Lv.{n}",
    profile_male: "男性",
    profile_newPassword: "新しいパスワード（8文字以上）",
    profile_newPasswordHint: "空欄のままにすると現在のパスワードを維持します",
    profile_newPasswordHint2: "新しいパスワードをここに入力して更新します。",
    profile_noBadgesDesc: "対戦して、プロフィールに飾れるバッジを手に入れよう！",
    profile_noBadgesTitle: "まだバッジをアンロックしていません",
    profile_noBio: "自己紹介はまだ書かれていません。",
    profile_noLocation: "場所が未選択",
    profile_other: "その他",
    profile_pasteImageLink: "カスタム画像リンクを貼り付け（https://…）",
    profile_performance: "成績",
    profile_photoAvatar: "プロフィール写真 / アバター",
    profile_playerName: "プレイヤー",
    profile_preview: "プレビュー",
    profile_pwdEnterCurrent: "現在のパスワードを入力してください。",
    profile_pwdFail: "パスワードの更新に失敗しました。",
    profile_pwdMinLength: "パスワードは8文字以上で入力してください。",
    profile_pwdMismatch: "パスワードが一致しません。",
    profile_pwdSuccess: "パスワードを更新しました！",
    profile_recentlyJoined: "最近参加",
    profile_remove: "削除",
    profile_removeFail: "アバターの削除に失敗しました。",
    profile_saveChanges: "プロフィールを保存",
    profile_saveFail: "設定の保存に失敗しました。",
    profile_saveSuccess: "プロフィール設定を保存しました！",
    profile_saving: "保存中…",
    profile_selectAvatar: "プリセットアバターを選択",
    profile_selectBadge: "公開バッジを選択",
    profile_selectCountry: "国を選択",
    profile_selectGender: "性別を選択",
    profile_selectLocation: "場所（国）を選択",
    profile_sending: "送信中…",
    profile_setPassword: "新しいパスワードを設定",
    profile_specialBadges: "スペシャルバッジ",
    profile_tabBadges: "バッジ",
    profile_tabEdit: "プロフィールを編集",
    profile_tabOverview: "概要",
    profile_tapToEquip: "タップして装備",
    profile_testLevelUp: "レベルアップをテスト",
    profile_trophiesEarned: "トロフィー {earned} / {total} 個獲得",
    profile_unlockedFromStart: "最初からアンロック済み",
    profile_updateProfile: "プロフィールを更新",
    profile_updating: "更新中…",
    profile_uploadFail: "アバターのアップロードに失敗しました。",
    profile_uploading: "アップロード中…",
    profile_useIcon: "このアイコンを使う",
    profile_usernameHint: "アカウントのユーザー名です——2〜15文字の小文字英字・数字・_のみ。",
    profile_usernameInvalid: "ユーザー名は2〜15文字の小文字英字・数字・_で入力してください。",
    profile_winRate: "勝率",
    profile_wins: "総勝利数",
    profile_zoomAria: "ズーム",
    quest_DailyQuickStart: "クイックスタート",
    quest_DailyQuickStartDesc: "今日ログインする。",
    quest_DailyPlay3: "3対戦チャレンジ",
    quest_DailyPlay3Desc: "今日3対戦する。",
    quest_DailyWin2: "2勝チャレンジ",
    quest_DailyWin2Desc: "今日2勝する。",
    quest_DailyPlay5: "5対戦チャレンジ",
    quest_DailyPlay5Desc: "今日5対戦する。",
    quest_DailyMoves100: "100手チャレンジ",
    quest_DailyMoves100Desc: "今日100手打つ。",
    quest_DailyExplorer4: "4種類探検",
    quest_DailyExplorer4Desc: "今日4種類のゲームで遊ぶ。",
    quest_DailyPlay8: "8対戦チャレンジ",
    quest_DailyPlay8Desc: "今日8対戦する。",
    quest_DailyWin3: "3勝チャレンジ",
    quest_DailyWin3Desc: "今日3勝する。",
    quest_DailyMoves200: "200手チャレンジ",
    quest_DailyMoves200Desc: "今日200手打つ。",
    quest_DailyExplorer5: "5種類探検",
    quest_DailyExplorer5Desc: "今日5種類のゲームで遊ぶ。",
    quest_DailyWin5: "5勝チャレンジ",
    quest_DailyWin5Desc: "今日5勝する。",
    quest_DailyFriend2: "フレンドと2対戦",
    quest_DailyFriend2Desc: "今日フレンドと2対戦する。",
    quest_DailyFriend3: "フレンドと3対戦",
    quest_DailyFriend3Desc: "今日フレンドと3対戦する。",
    quest_DailyPlay12: "12対戦マラソン",
    quest_DailyPlay12Desc: "今日12対戦する。",
    quest_WeeklyPlay25: "ウィークリー25対戦",
    quest_WeeklyPlay25Desc: "今週25対戦する。",
    quest_WeeklyWin10: "ウィークリー10勝",
    quest_WeeklyWin10Desc: "今週10勝する。",
    quest_WeeklyPlay35: "ウィークリー35対戦",
    quest_WeeklyPlay35Desc: "今週35対戦する。",
    quest_WeeklyExplorer8: "ウィークリー8種類探検",
    quest_WeeklyExplorer8Desc: "今週8種類のゲームで遊ぶ。",
    quest_WeeklyMoves600: "ウィークリー600手",
    quest_WeeklyMoves600Desc: "今週600手打つ。",
    quest_WeeklyFriend6: "フレンドと6対戦",
    quest_WeeklyFriend6Desc: "今週フレンドと6対戦する。",
    quest_WeeklyWin15: "ウィークリー15勝",
    quest_WeeklyWin15Desc: "今週15勝する。",
    quest_WeeklyPlay45: "ウィークリー45対戦",
    quest_WeeklyPlay45Desc: "今週45対戦する。",
    quest_WeeklyExplorer10: "ウィークリー10種類探検",
    quest_WeeklyExplorer10Desc: "今週10種類のゲームで遊ぶ。",
    quest_WeeklyFriend10: "フレンドと10対戦",
    quest_WeeklyFriend10Desc: "今週フレンドと10対戦する。",
    quest_WeeklyMoves1000: "ウィークリー1,000手",
    quest_WeeklyMoves1000Desc: "今週1,000手打つ。",
    quest_WeeklyWin25: "ウィークリー25勝",
    quest_WeeklyWin25Desc: "今週25勝する。",
    quest_MonthlyPlay100: "マンスリー100対戦",
    quest_MonthlyPlay100Desc: "今月100対戦する。",
    quest_MonthlyWin35: "マンスリー35勝",
    quest_MonthlyWin35Desc: "今月35勝する。",
    quest_MonthlyPlay140: "マンスリー140対戦",
    quest_MonthlyPlay140Desc: "今月140対戦する。",
    quest_MonthlyExplorer12: "マンスリー12種類探検",
    quest_MonthlyExplorer12Desc: "今月12種類のゲームで遊ぶ。",
    quest_MonthlyMoves2500: "マンスリー2,500手",
    quest_MonthlyMoves2500Desc: "今月2,500手打つ。",
    quest_MonthlyFriend20: "フレンドと20対戦",
    quest_MonthlyFriend20Desc: "今月フレンドと20対戦する。",
    quest_MonthlyWin50: "マンスリー50勝",
    quest_MonthlyWin50Desc: "今月50勝する。",
    quest_MonthlyPlay180: "マンスリー180対戦",
    quest_MonthlyPlay180Desc: "今月180対戦する。",
    quest_MonthlyFriend30: "フレンドと30対戦",
    quest_MonthlyFriend30Desc: "今月フレンドと30対戦する。",
    quest_MonthlyExplorer18: "全18種類探検",
    quest_MonthlyExplorer18Desc: "今月18種類のゲームで遊ぶ。",
    quest_MonthlyMoves4000: "マンスリー4,000手",
    quest_MonthlyMoves4000Desc: "今月4,000手打つ。",
    quest_MonthlyWin80: "マンスリー80勝",
    quest_MonthlyWin80Desc: "今月80勝する。",
    quest_allCompleted: "すべて完了（{count}件のタスク）",
    quest_beginnerJourney: "ビギナージャーニー",
    quest_beginnerJourneyDesc: "10対戦する。",
    quest_claim: "受け取る",
    quest_claimAll: "まとめて受け取る",
    quest_claimable: "受け取り可能",
    quest_claimed: "受け取り済み",
    quest_collectionMaster: "コレクションマスター",
    quest_collectionMasterDesc: "スキンやカスタムアイテムを20個持つ。",
    quest_dailyHeading: "デイリークエスト",
    quest_dailyResetNote: "毎日0時にリセットされます",
    quest_gameExplorer: "ゲーム探検家",
    quest_gameExplorerLifetimeDesc: "5種類のゲームで遊ぶ。",
    quest_gameMaster: "ゲームマスター",
    quest_gameMasterDesc: "合計500勝する。",
    quest_inProgress: "進行中",
    quest_lifetimeHeading: "生涯実績",
    quest_lifeMatchesName: "累計{count}対戦",
    quest_lifeMatchesDesc: "合計{count}対戦する。",
    quest_lifeWinsName: "累計{count}勝",
    quest_lifeWinsDesc: "合計{count}勝する。",
    quest_lifeGamesName: "{count}種類探検",
    quest_lifeGamesDesc: "{count}種類のゲームで遊ぶ。",
    quest_lifeFriendName: "フレンドと{count}対戦",
    quest_lifeFriendDesc: "フレンドと合計{count}対戦する。",
    quest_lifeCollectionName: "コレクション{count}個",
    quest_lifeCollectionDesc: "スキンやカスタムアイテムを{count}個持つ。",
    quest_lifeStreakName: "{count}連勝",
    quest_lifeStreakDesc: "{count}連勝する。",
    quest_lifeMultiName: "{count}種類で10勝",
    quest_lifeMultiDesc: "{count}種類のゲームでそれぞれ10勝する。",
    quest_lifeLevelName: "レベル{count}到達",
    quest_lifeLevelDesc: "プレイヤーレベル{count}に到達する。",
    quest_lifeCatMatches: "累計対戦",
    quest_lifeCatWins: "累計勝利",
    quest_lifeCatGames: "ゲーム種類",
    quest_lifeCatFriend: "フレンド対戦",
    quest_lifeCatCollection: "コレクション",
    quest_lifeCatStreak: "連勝",
    quest_lifeCatMulti: "10勝したゲーム",
    quest_lifeCatLevel: "プレイヤーレベル",
    quest_tierLabel: "段階 {current}/{total}",
    quest_tierMax: "MAX",
    quest_monthlyHeading: "マンスリークエスト",
    quest_monthlyResetNote: "毎月1日0時にリセットされます",
    quest_masterPlayer: "マスタープレイヤー",
    quest_masterPlayerDesc: "100勝する。",
    quest_multiGameChampion: "マルチゲームチャンピオン",
    quest_multiGameChampionDesc: "5種類のゲームでそれぞれ10勝する。",
    quest_perfectStreak: "パーフェクトストリーク",
    quest_perfectStreakDesc: "10連勝する。",
    quest_socialLegend: "ソーシャルレジェンド",
    quest_socialLegendDesc: "フレンドと500対戦する。",
    quest_tab: "クエスト",
    quest_catDaily: "デイリー",
    quest_catWeekly: "ウィークリー",
    quest_catMonthly: "マンスリー",
    quest_catLifetime: "実績",
    quest_claimAllEvery: "全部まとめて受け取る",
    quest_ultimateLegend: "アルティメットレジェンド",
    quest_ultimateLegendDesc: "5,000対戦する。",
    quest_veteranPlayer: "ベテランプレイヤー",
    quest_veteranPlayerDesc: "1,000対戦する。",
    quest_weeklyHeading: "ウィークリークエスト",
    quest_weeklyResetNote: "毎週月曜0時にリセットされます",
    quota_alertPercent: "{percent}%（警告）",
    quota_clearFlag: "クォータフラグをクリア",
    quota_confirmReset: "ローカルの1日あたりのクォータ計測データをリセットしますか？",
    quota_d1Deletes: "D1 削除",
    quota_d1Reads: "D1 読み取り",
    quota_d1Writes: "D1 書き込み",
    quota_flagCleared: "クォータのステータスフラグをクリアしました。",
    quota_healthCritical: "80%以上・上限アラート",
    quota_healthExhausted: "クォータを使い切りました",
    quota_healthNormal: "正常",
    quota_healthWarning: "使用量は中程度",
    quota_limitPerDay: "上限: {limit} / 日",
    quota_opsPerMin: "{count}回/分",
    quota_resetCounters: "カウンターをリセット",
    quota_resetCountersTitle: "1日あたりのカウンターをリセット",
    quota_resetSuccess: "1日あたりの計測データをリセットしました。",
    quota_roomPurges: "ルームの削除とリセット",
    quota_subtitle: "D1データベース操作のローカル計測です。",
    quota_title: "リアルタイム・クォータモニター",
    quota_warning80: "80%以上・警告",
    reward_awesome: "受け取る",
    reward_desc: "新しいバッジとゴールドコインをゲット！遊び続けてすべてのバッジをアンロックしよう！",
    reward_njMoneyReward: "NJマネー報酬",
    reward_uniqueBadge: "ユニークバッジ",
    reward_unlocked: "報酬を受け取りました",
    room_arenaSetup: "{game}の設定",
    room_betPlaceholder: "参加費を入力（最小500）",
    room_booting: "ルームを作成中…",
    room_casinoChips: "チップのプリセット",
    room_claimFaction: "参加する色を選ぼう。埋まっている色は選べません。",
    room_claimJoin: "色を選んで参加",
    room_codeExample: "例：LUDO99",
    room_codeLabel: "6桁のルームコード",
    room_confirmPlay: "確定してプレイ",
    room_createTable: "テーブルを作って色を選ぶ",
    solo_playAlone: "1人で遊ぶ",
    solo_vsBot: "Botと対戦",
    solo_freeExpOnly: "参加費0・報酬はEXPのみ",
    solo_starting: "Bot対戦の準備中…",
    difficulty_label: "ボットの強さ",
    difficulty_easy: "よわい",
    difficulty_normal: "ふつう",
    difficulty_hard: "つよい",
    room_customBet: "カスタム参加費",
    room_doubleToken: "ダブルトークンブロック",
    room_doubleTokenDesc: "同じトークン2つでキャプチャを防ぐ",
    room_enterCode: "ルームコードを入力",
    room_enterCodeDesc: "フレンドの6桁のルームコードを入力して対戦に参加しよう。",
    room_hostDifferent: "別の参加費でテーブルを作りたい場合は、キャンセルして自分で作れます。",
    room_hostPlayer: "ホストプレイヤー",
    room_likeToJoin: "参加しますか？",
    room_go19: "19路盤",
    room_go9: "9路盤",
    room_goBoardSize: "盤の大きさ",
    room_goRules: "囲碁ルール",
    room_ludoRules: "ルドのカスタムルール",
    room_max: "最大",
    room_min: "最小",
    room_minMax: "最小：{min}・最大：{max} NJ",
    room_oneCoinDesc: "最初から1つのトークンがボード上にある",
    room_onlineBadge: "NJ Play オンライン",
    room_pickColor: "色を選んでロビーを作ろう。",
    room_playersRange: "2～4人",
    room_playingAs: "ユーザー名：",
    room_prizePool: "賞金プール（推定）",
    room_requireKillDesc: "ホームに入るには、相手のコマを1つ以上取る必要がある",
    room_requireSix: "出るには6が必要",
    room_requireSixDesc: "6でのみトークンを出せる（オフなら1か6）",
    room_rollSixDesc: "ボード上で6が出たら追加ターンを許可",
    room_select: "選択",
    room_selectColor: "色を選ぶ",
    room_selectStake: "参加費を選択",
    room_selectedStake: "選択中：{amount} NJ",
    room_setupTitle: "ロビー設定",
    room_snakesRules: "ヘビとはしごのルール",
    room_stakesAtStake: "参加費",
    room_stakesMid: " がこのルームを ",
    room_stakesPrefix: "プレイヤー ",
    room_stakesSuffix: " NJマネーで作成しました。",
    room_step1: "ステップ 1/2",
    room_step2: "ステップ 2/2",
    room_tableName: "{name}のテーブル",
    room_taken: "使用中",
    room_tierFree: "無料",
    room_tierHighRoller: "高額ベット",
    room_tierProStake: "プロベット",
    room_tierStandard: "スタンダード",
    room_turnTimer: "20秒ターン",
    room_verifying: "ルームを確認中…",
    settings_cacheDesc: "一時的なタブのキャッシュを消去",
    settings_cacheTitle: "セッションキャッシュ",
    settings_chooseLang: "表示言語を選ぶ",
    settings_cleared: "消去しました！",
    settings_closeTitle: "設定を閉じる",
    settings_flushCache: "キャッシュを消去",
    settings_fpsBadge: "60FPSが有効",
    settings_gameDesc: "サイコロ・移動・キャプチャ",
    settings_musicDesc: "BGM",
    settings_muteTitle: "ミュート",
    settings_muted: "ミュート中",
    settings_perfDesc: "NJ Playは60FPSのなめらかなアニメーションで動きます。",
    settings_perfTitle: "パフォーマンスとアニメーション速度",
    settings_preferences: "設定",
    settings_tabAccount: "アカウントとデバイス",
    settings_tabGameplay: "ゲームプレイ",
    settings_tabSound: "効果音と音楽",
    settings_testSound: "効果音をテスト",
    settings_uiDesc: "ボタンやタブのタップ音",
    settings_uidLabel: "アカウントUID",
    settings_unmuteTitle: "ミュート解除",
    shop_active: "装備中",
    shop_balanceLabel: "NJマネー残高",
    shop_catApp: "アプリテーマ",
    shop_catBoard: "ボードテーマ",
    shop_catBoarder: "フレームテーマ",
    shop_catChess: "チェスの駒セット",
    shop_catChessBoard: "チェス盤",
    shop_catDice: "サイコロテーマ",
    shop_catShogi: "将棋の駒セット",
    shop_catShogiBoard: "将棋盤",
    shop_catTitleBoard: "ボードテーマ",
    shop_catTitleBoarder: "ボーダーテーマ",
    shop_catTitleChess: "チェスの駒プリセット",
    shop_catTitleChessBoard: "チェス盤プリセット",
    shop_catTitleCoin: "トークンテーマ",
    shop_catTitleDice: "サイコロテーマ",
    shop_catTitleShogi: "将棋の駒プリセット",
    shop_catTitleShogiBoard: "将棋盤プリセット",
    shop_catTitleTheme: "アプリテーマ",
    shop_catToken: "トークンテーマ",
    shop_customColorAria: "カスタムの壁紙の色を選ぶ",
    shop_customizeDesc: "サイコロやトークン、ボードのデザインをアンロックして、対戦を自分らしく彩ろう。",
    shop_customizeTitle: "テーマをカスタマイズ",
    shop_directory: "カテゴリー",
    shop_equip: "装備する",
    shop_hintBoard: "ボードの見た目をカスタマイズ",
    shop_hintBoarder: "木製のボーダーと金のフレーム",
    shop_hintChess: "集められるチェスの駒デザイン——装備すると盤上の駒がすべて変わる",
    shop_hintChessBoard: "lichessの盤面デザイン——装備するとチェス盤が変わる",
    shop_hintCoin: "限定トークンを装備してアピールしよう",
    shop_hintDice: "3Dサイコロのアニメーションをアンロック",
    shop_hintShogi: "集められる将棋の駒デザイン——装備すると盤上の駒がすべて変わる",
    shop_hintShogiBoard: "lishogiの盤面デザイン——装備すると将棋盤が変わる",
    shop_hintTheme: "アプリ全体をおしゃれに変えるオーバーレイを装備",
    shop_localOnly: "ローカルのみ表示",
    shop_localOnlyNote: "ボード＆ボーダーテーマはあなただけに表示されます。",
    shop_resetAll: "すべてデフォルトに戻す",
    shop_shortBoard: "ボード",
    shop_shortChess: "チェス",
    shop_shortChessBoard: "チェス盤",
    shop_shortDice: "サイコロ",
    shop_shortFrame: "フレーム",
    shop_shortShogi: "将棋",
    shop_shortShogiBoard: "将棋盤",
    shop_shortTheme: "テーマ",
    shop_shortToken: "トークン",
    shop_unlock: "アンロック",
    shop_wallpaperCustom: "カスタム",
    shop_wallpaperDesc: "パネルはガラス製——後ろの色を選ぼう。すぐに反映されます。Liquid Glass専用です。",
    shop_wallpaperTitle: "Liquid Glassの壁紙",
    spin_cooldownAlert: "今日はもう回しました。また明日！",
    spin_credited: "コインは残高に追加されました。",
    spin_freeReward: "無料デイリーリワード",
    spin_freeSpin: "無料スピン",
    spin_nextIn: "次の無料スピンまで：",
    spin_sectorCoins: "NJコイン",
    spin_sectorJackpot: "ジャックポット！",
    spin_sectorMystery: "ミステリーボックス",
    spin_spinFree: "無料で回す！",
    spin_spinning: "回転中…",
    spin_subtitle: "24時間に1回回して、無料のNJコインやジャックポットをゲット！",
    spin_title: "ラッキースピン",
    spin_wonCoins: "{coins} NJコイン",
    spin_youWon: "当たった！",
    loginBonus_title: "ログインボーナス",
    loginBonus_days: "連続{days}日",
    loginBonus_day: "{day}日目",
    loginBonus_hint: "毎日ログインでコインGET！0時（日本時間）にリセット。",
    loginBonus_claimedToday: "受取済み +{coins}",
    theme_desc_cyber: "エレクトリックシアンの光が映えるダークなゲーミングインターフェース。アプリ全体の見た目が変わります。",
    theme_desc_default: "新しいフロストガラス風デザイン：やわらかなミントの背景、半透明の白パネル、ティールのアクセント。",
    theme_desc_ebony: "神秘的な炭黒の磨き上げたエボニー材テーマ。暗い枠とセリフフォント付き。アプリ全体の見た目が変わります。",
    theme_desc_glass: "濃いめのフロストティール——定番の見た目をさらに鮮やかに。アプリ全体の見た目が変わります。",
    theme_desc_light: "明るくシンプルなインターフェースで読みやすい。アプリ全体の見た目が変わります。",
    theme_desc_liquidGlass: "AppleのiOS 26 Liquid Glass：鮮やかな壁紙の上に浮かぶ超半透明パネル。光の反射と波打つような輝き。アプリ全体の見た目が変わります。",
    theme_desc_mahogany: "気品のある赤茶色のマホガニー材テーマ。金の枠とセリフフォント付き。アプリ全体の見た目が変わります。",
    theme_desc_oak: "温かみのあるハニーゴールドのオーク材テーマ。真鍮のボーダーとセリフフォント付き。アプリ全体の見た目が変わります。",
    theme_desc_pine: "居心地のいいハニーアンバーのパイン材テーマ。やわらかな木の枠とセリフフォント付き。アプリ全体の見た目が変わります。",
    theme_desc_royal: "金のアクセントが映える高級感のある黒いインターフェース。アプリ全体の見た目が変わります。",
    theme_desc_walnut: "深みのあるチョコレート色のウォルナット材テーマ。銅のボーダーとセリフフォント付き。アプリ全体の見た目が変わります。",
    toast_adminUserUpdated: "{name}を更新しました！",
    toast_alreadyFriends: "{name}とはすでにフレンドです！",
    toast_challengeSent: "{name}に挑戦を送りました！",
    toast_forceLogoutAllSent: "全ユーザーをログアウトさせました。",
    toast_forceLogoutSent: "{name}をログアウトさせました。",
    toast_friendConnected: "{name}とフレンドになりました！",
    toast_friendRemoved: "{name}をフレンドから削除しました。",
    toast_friendRequestCancelled: "{name}へのフレンド申請をキャンセルしました。",
    toast_friendRequestSent: "{name}にフレンド申請を送りました！",
    toast_friendsUpdated: "フレンドリストを更新しました！",
    toast_passwordChanged: "パスワードを変更しました。",
    toast_profileUpdated: "プロフィールを更新しました！",
    toast_roomsDeleted: "すべてのルームを削除しました。",
    toast_userDeleted: "ユーザー{name}を削除しました。",
    product_dice_classic: "クラシックウッド",
    product_dice_golden: "インペリアルゴールド",
    product_dice_laser: "サイバーネオン",
    product_dice_cosmic: "ギャラクティックネビュラ",
    product_dice_crimson: "ドラゴンファイヤールビー",
    product_dice_emerald: "マトリックスエメラルド",
    product_dice_sapphire: "ディープアイスサファイア",
    product_dice_amethyst: "ロイヤルアメジスト",
    product_dice_lava: "インファーナルマグマ",
    product_dice_void: "ダークヴォイドオブシディアン",
    product_dice_ghost: "スペクトラルファントム",
    product_dice_iron: "ブラックスミスフォージドアイアン",
    product_dice_toxic: "バイオトキシックスラッジ",
    product_dice_bone: "エンシェントルーンボーン",
    product_coin_classic: "スタンダードグロス",
    product_coin_golden: "ソリッドオロゴールド",
    product_coin_shield: "ホロパワーシールド",
    product_coin_cosmic: "ギャラクティックネビュラコア",
    product_coin_diamond: "フローレスダイヤモンド",
    product_coin_dragon: "ドラゴンソウルオーブ",
    product_board_classic: "デフォルトサイバーキャンバス",
    product_board_marble: "ロイヤルローマンマーブル",
    product_board_cyberpunk: "ネオントウキョウグリッド",
    product_board_cosmic: "アストラルディープスペース",
    product_board_diamond: "ダイヤモンドプラチナエリート",
    product_board_crimson: "クリムゾンドラゴンアリーナ",
    product_board_emerald: "エンチャンテッドエメラルドフォレスト",
    product_border_classic: "クラシックボーダーフレーム",
    product_border_wooden_oak: "クラシックオークウッド",
    product_border_wooden_walnut: "ダークウォルナットウッド",
    product_border_wooden_mahogany: "ロイヤルマホガニー",
    product_border_wooden_pine: "ラスティックパインウッド",
    product_border_wooden_ebony: "エボニーティンバー",
    product_theme_default: "フロストティール",
    product_theme_light: "クリーンライト",
    product_theme_glass: "グラスUI",
    product_theme_cyber: "サイバーネオン",
    product_theme_royal: "ロイヤルゴールド",
    product_theme_wooden_oak: "クラシックオークウッド",
    product_theme_wooden_walnut: "ダークウォルナットウッド",
    product_theme_wooden_mahogany: "ロイヤルマホガニー",
    product_theme_wooden_pine: "ラスティックパインウッド",
    product_theme_wooden_ebony: "エボニーティンバー",
    product_theme_liquid_glass: "リキッドグラス",
    product_wallpaper_aurora: "オーロラ",
    product_wallpaper_sunset: "サンセット",
    product_wallpaper_ocean: "オーシャン",
    product_wallpaper_forest: "フォレスト",
    product_wallpaper_candy: "キャンディ",
    product_wallpaper_lavender: "ラベンダー",
    product_wallpaper_custom: "カスタム",
    product_chess_default: "シーバーネット",
    product_chess_merida: "メリダ",
    product_chess_alpha: "アルファ",
    product_chess_pirouetti: "ピロエッティ",
    product_chess_chessnut: "チェスナット",
    product_chess_chess7: "チェスセブン",
    product_chess_reillycraig: "ライリークレイグ",
    product_chess_companion: "コンパニオン",
    product_chess_riohacha: "リオアチャ",
    product_chess_kosal: "コサル",
    product_chess_leipzig: "ライプツィヒ",
    product_chess_fantasy: "ファンタジー",
    product_chess_spatial: "スペイシャル",
    product_chess_celtic: "ケルティック",
    product_chess_california: "カリフォルニア",
    product_chess_caliente: "カリエンテ",
    product_chess_pixel: "ピクセル",
    product_chess_firi: "フィリ",
    product_chess_rhosgfx: "ロスジーエフエックス",
    product_chess_maestro: "マエストロ",
    product_chess_fresca: "フレスカ",
    product_chess_cardinal: "カーディナル",
    product_chess_gioco: "ジョーコ",
    product_chess_tatiana: "タティアナ",
    product_chess_staunty: "ストーンティ",
    product_chess_cooke: "クック",
    product_chess_papercut: "ペーパーカット",
    product_chess_minimal_warmth: "ミニマルウォームス",
    product_chess_governor: "ガバナー",
    product_chess_dubrovny: "ドゥブロヴニー",
    product_chess_shahi_ivory_brown: "シャヒアイボリーブラウン",
    product_chess_icpieces: "アイシーピーシーズ",
    product_chess_mpchess: "エムピーチェス",
    product_chess_kiwen_suwi: "キウェンスウィ",
    product_chess_totoy: "トトイ",
    product_chess_chessboart: "チェスボアート",
    product_chess_horsey: "ホーシー",
    product_chess_anarcandy: "アナーキャンディ",
    product_chess_xkcd: "エックスケーシーディー",
    product_chess_shapes: "シェイプス",
    product_chess_letter: "レター",
    product_chess_disguised: "ディスガイズド",
    product_chessboard_default: "クラシックグリーン",
    product_chessboard_blue_marble: "ブルーマーブル",
    product_chessboard_blue: "ブルー",
    product_chessboard_blue2: "ブルー2",
    product_chessboard_blue3: "ブルー3",
    product_chessboard_brown: "ブラウン",
    product_chessboard_canvas2: "キャンバス",
    product_chessboard_green_plastic: "グリーンプラスチック",
    product_chessboard_green: "グリーン",
    product_chessboard_grey: "グレー",
    product_chessboard_horsey: "ホーシー",
    product_chessboard_ic: "IC",
    product_chessboard_leather: "レザー",
    product_chessboard_maple: "メープル",
    product_chessboard_maple2: "メープル2",
    product_chessboard_marble: "マーブル",
    product_chessboard_metal: "メタル",
    product_chessboard_olive: "オリーブ",
    product_chessboard_pink_pyramid: "ピンク",
    product_chessboard_purple_diag: "パープルダイアゴナル",
    product_chessboard_purple: "パープル",
    product_chessboard_wood: "ウッド",
    product_chessboard_wood2: "ウッド2",
    product_chessboard_wood3: "ウッド3",
    product_chessboard_wood4: "ウッド4",
    product_chessboard_chessboart: "チェスボアート",
    product_chessboard_newspaper: "ニュースペーパー",
    product_shogi_default: "クラシックウッド",
    product_shogi_1kanji_3d: "カンジ3D",
    product_shogi_2kanji_3d: "2カンジ3D",
    product_shogi_alfaerie: "アルファエリー",
    product_shogi_better_8_bit: "8ビットピクセル・オルト",
    product_shogi_characters: "キャラクターズ",
    product_shogi_dewitt_1kanji: "デウィット1カンジ",
    product_shogi_dewitt_2kanji: "デウィット2カンジ",
    product_shogi_dewitt_czech: "デウィット・チェコ",
    product_shogi_dobutsu: "どうぶつ",
    product_shogi_engraved_cz: "エングレーブド・チェコ",
    product_shogi_engraved_cz_bnw: "エングレーブド・チェコ白黒",
    product_shogi_firi: "フィリ",
    product_shogi_glass: "グラス",
    product_shogi_greenwade: "グリーンウェイド",
    product_shogi_hitomoji: "ヒトモジ",
    product_shogi_international: "インターナショナル・バリアント",
    product_shogi_intl_bnw: "インターナショナル白黒",
    product_shogi_intl_colored_2d: "インターナショナルカラー2D",
    product_shogi_intl_colored_3d: "インターナショナルカラー3D",
    product_shogi_intl_monochrome_2d: "インターナショナルモノクローム2D",
    product_shogi_intl_portella: "インターナショナル・ポルテラ",
    product_shogi_intl_shadowed: "インターナショナルシャドウ",
    product_shogi_intl_wooden_3d: "インターナショナルウッデン3D",
    product_shogi_joyful: "ジョイフル",
    product_shogi_kanji_brown: "カンジ・ブラウン",
    product_shogi_kanji_guide_shadowed: "カンジガイドシャドウ",
    product_shogi_kanji_light: "カンジ・ライト",
    product_shogi_kanji_red_wood: "カンジ・レッドウッド",
    product_shogi_logy_games: "ロジーゲームズ",
    product_shogi_mnemonic: "ニーモニック",
    product_shogi_modernica: "モデルニカ",
    product_shogi_orangain: "オランゲイン",
    product_shogi_pixel: "ピクセル8ビット",
    product_shogi_portella: "ポルテラ",
    product_shogi_portella_2kanji: "ポルテラ2カンジ",
    product_shogi_ryoko_1kanji: "リョウコ1カンジ",
    product_shogi_shogi_bnw: "将棋白黒",
    product_shogi_shogi_cz: "ショウギ・チェコ",
    product_shogi_shogi_fcz: "チェコ",
    product_shogi_simple_kanji: "シンプルカンジ",
    product_shogi_vald_opt: "バルディビア2",
    product_shogi_valdivia: "バルディビア",
    product_shogi_western: "ウェスタン",
    product_shogiboard_default: "クラシックウッド",
    product_shogiboard_kaya1: "榧",
    product_shogiboard_kaya2: "榧2",
    product_shogiboard_kinkaku: "金閣寺",
    product_shogiboard_oak: "オーク",
    product_shogiboard_painting1: "絵画1",
    product_shogiboard_painting2: "絵画2",
    product_shogiboard_space: "宇宙",
    product_shogiboard_wood: "ウッド",
    product_shogiboard_wood1: "ウッド別版",
    product_shogiboard_blue: "ブルー",
    product_shogiboard_gray: "グレー",
    product_shogiboard_natural: "ナチュラル",
    product_shogiboard_orange: "オレンジ",
    game_name_ludo: "ルドー",
    game_name_snakes: "すごろく",
    game_name_bingo: "ビンゴ",
    game_name_chess: "チェス",
    game_name_checkers: "チェッカー",
    game_name_quoridor: "コリドール",
    game_name_go: "囲碁",
    game_name_reversi: "オセロ",
    game_name_gomoku: "五目並べ",
    game_name_connect4: "コネクトフォー",
    game_name_xox: "〇×ゲーム",
    game_name_find: "数字探し",
    game_name_word: "ワードファインダー",
    game_name_memory: "神経衰弱",
    game_name_dots: "ドッツ＆ボックス",
    game_name_sos: "SOS",
    game_name_shogi: "将棋",
    game_name_mahjong: "麻雀",
    game_descMahjong: "4人打ちリーチ麻雀の半荘。手を作ってリーチして、大きな和了を狙おう。",
    game_descMahjongAlt: "4人打ちリーチ麻雀・半荘戦。",
    gameinfo_mahjong_overview: "4人打ちリーチ麻雀の半荘戦（東場＋南場）。全員25,000点持ちでスタートし、南4局終了時にトップを目指します。",
    gameinfo_mahjong_how1: "牌をツモって1枚切ります。4面子1雀頭を揃え、役が1つ以上あれば和了できます。",
    gameinfo_mahjong_how2: "捨て牌をポン・チー・カンして手を進めるか、門前のままテンパイでリーチを宣言しましょう。",
    gameinfo_mahjong_how3: "ツモまたはロンで和了。ドラ・裏ドラで翻数が増えます。",
    gameinfo_mahjong_rule1: "赤ドラあり、喰いタンあり、後付けあり。ダブロン・トリロンもありです。",
    gameinfo_mahjong_rule2: "鳴きの応答は15秒以内。無応答はパスになります。打牌は20秒でツモ切りになります。",
    gameinfo_mahjong_rule3: "0点未満になると半荘終了。最終順位にはウマ・オカが付きます。",
    gameinfo_mahjong_tip1: "リーチは1翻＋裏ドラ＋一発のチャンスで強力。待ちが良いときは積極的に宣言しよう。",
    gameinfo_mahjong_tip2: "河を見て放銃を避けよう。相手のリーチには安全牌で降りるのも大事。",
    gameinfo_mahjong_tip3: "三元牌や場風・自風の役牌は、鳴いても役になるので便利です。",
    mj_tsumo: "ツモ",
    mj_ron: "ロン",
    mj_pon: "ポン",
    mj_chi: "チー",
    mj_kan: "カン",
    mj_riichi: "リーチ",
    mj_pass: "パス",
    mj_kyuushu: "九種九牌",
    mj_nextRound: "次の局へ",
    mj_finalResult: "最終結果",
    mj_cancel: "キャンセル",
    mj_east: "東",
    mj_south: "南",
    mj_west: "西",
    mj_north: "北",
    mj_round: "{wind}{kyoku}局",
    mj_honba: "{n}本場",
    mj_sticks: "供託{n}",
    mj_dora: "ドラ",
    mj_ura: "裏ドラ",
    mj_wall: "残り{n}",
    mj_points: "{n}点",
    mj_hanFu: "{han}翻 {fu}符",
    mj_yakuman: "役満",
    mj_tenpai: "テンパイ",
    mj_noten: "ノーテン",
    mj_yourTurn: "あなたの番です。牌を切ってください",
    mj_riichiMode: "リーチ宣言する牌を選んでください",
    mj_claimPrompt: "鳴きますか？",
    mj_waitingOthers: "他のプレイヤーを待っています…",
    mj_dealer: "親",
    mj_needFour: "麻雀は4人揃わないと開始できません（空席はBotで埋められます）。",
    mj_chooseMeld: "鳴き方を選んでください",
    mj_from: "{name}から",
    mj_yakuHints: "狙える役",
    mj_hintTiles: "この役の構成牌を表示",
    mj_yakuDistance: "あと{n}枚",
    mj_hanOnly: "{n}翻",
    mj_waits: "待ち",
    mj_shanten: "{n}シャンテン",
    mj_yakuless: "役なし",
    mj_furiten: "フリテン",
    mj_showHints: "狙える役を表示",
    mj_hideHints: "狙える役を隠す",
    mj_ukeire: "受け入れ",
    mj_ukeireTotal: "計{n}枚",
    mj_ukeireDiscard: "切る",
    mj_remaining: "残り{n}枚",
    mj_neededTiles: "必要な牌（あと{n}枚）",
    mj_targetCombination: "目標の組み合わせ",
    game_arcade_snakes_classic: "すごろくクラシック",
    game_arcade_xox_multi: "〇×ゲーム マルチ",
    game_arcade_xox_glow: "〇×ゲーム グロー",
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

// v1.2.22: merged translations for a language — English fills every key
// the language does not have yet, so t.<key> is always a string.
export function getT(lang: Language): Translations {
  return { ...translations.en, ...translations[lang] };
}

// v1.2.22: hook for function components. Re-renders the component when
// the language changes (Settings dispatches 'languagechange').
// Usage: const { t } = useLanguage(); then t.play, t.shop, ...
export function useLanguage(): { lang: Language; t: Translations } {
  const [lang, setLang] = useState<Language>(() => getLanguage());
  useEffect(() => {
    const handleLangChange = () => setLang(getLanguage());
    window.addEventListener('languagechange', handleLangChange);
    return () => window.removeEventListener('languagechange', handleLangChange);
  }, []);
  return { lang, t: getT(lang) };
}

// v1.2.22: replace {name} placeholders, e.g.
// formatStr(t.toast_wonCoins, { coins: 500 }) for "You won {coins} coins!"
export function formatStr(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

// Game display names (v1.2.24): one canonical name per game id, translated
// everywhere a game name is shown (game lists, info modal, arcade, board
// headers). The English side is unified too — the three game lists used to
// disagree ('Othello' vs 'Reversi', 'Snake Ladder' vs 'Snakes & Ladders',
// 'Dot & Box' vs 'Dots & Boxes', 'Find Word' vs 'Word Finder', 'XOX' vs
// 'Tic-Tac-Toe', 'SOS Game' vs 'SOS'). The server-side game_type enum is
// untouched; this is display only.
export const GAME_NAME_KEYS: Record<string, keyof Translations> = {
  ludo: 'game_name_ludo',
  snakes: 'game_name_snakes',
  bingo: 'game_name_bingo',
  chess: 'game_name_chess',
  checkers: 'game_name_checkers',
  quoridor: 'game_name_quoridor',
  go: 'game_name_go',
  reversi: 'game_name_reversi',
  gomoku: 'game_name_gomoku',
  connect4: 'game_name_connect4',
  xox: 'game_name_xox',
  find: 'game_name_find',
  word: 'game_name_word',
  memory: 'game_name_memory',
  dots: 'game_name_dots',
  sos: 'game_name_sos',
  shogi: 'game_name_shogi',
  mahjong: 'game_name_mahjong',
};

/** Display name of a game in the active language (falls back to the id). */
export function gameName(t: Translations, gameType: string): string {
  const key = GAME_NAME_KEYS[gameType];
  return key ? t[key] : gameType;
}
