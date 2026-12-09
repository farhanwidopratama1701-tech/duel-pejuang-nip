export type Kategori = 'TWK' | 'TIU' | 'TKP';
export type ArenaQuestionFocus = 'all' | 'twk' | 'tiu' | 'tkp' | 'figural' | 'review';
export type ExamTrack = 'skd-cpns' | 'skb-rumpun' | 'psikotes-skb' | 'kedinasan' | 'pppk';
export type QuestionPackSlug = 'twk' | 'tiu' | 'tkp';
export type Formasi = 'cumlaude' | 'umum' | 'daerah';
export type TierRank = 'honorer' | 'cpns' | 'pelaksana' | 'analis' | 'kasi' | 'eselon';
export type BotDifficulty = 'magang' | 'pns' | 'eselon';
export type BattleMode = '1v1' | '2v2' | '3v3';
export type TeamId = 'A' | 'B';

export interface RoomMember {
  userId: string;
  nickname: string;
  formasi: Formasi;
  team: TeamId;
  maxHp: number;
  deviceType?: 'mobile' | 'desktop';
  isBot?: boolean;
}

export interface OpponentBattleEvent {
  seq: number;
  type: 'damage' | 'heal' | 'ultimate' | 'quit';
  amount: number;
  senderTeam?: TeamId;
  senderUserId?: string;
  attackerName?: string;
  isCritical?: boolean;
  label?: string;
}

export const BATTLE_MODE_INFO: Record<BattleMode, {
  label: string;
  short: string;
  teamSize: number;
  desc: string;
}> = {
  '1v1': { label: 'Duel 1v1', short: '1v1', teamSize: 1, desc: '1 lawan 1' },
  '2v2': { label: 'Duo 2v2', short: '2v2', teamSize: 2, desc: '2 lawan 2' },
  '3v3': { label: 'Trio 3v3', short: '3v3', teamSize: 3, desc: '3 lawan 3' },
};

export const ARENA_FOCUS_OPTIONS: {
  id: ArenaQuestionFocus;
  label: string;
  short: string;
  desc: string;
}[] = [
  { id: 'all', label: 'SKD Campuran', short: 'Campuran', desc: 'Seimbang TWK · TIU · TKP' },
  { id: 'twk', label: 'Khusus TWK', short: 'TWK', desc: 'Pilar, UUD, Nasionalisme & B.Indo' },
  { id: 'tiu', label: 'Khusus TIU', short: 'TIU', desc: 'Verbal, Numerik & Figural SVG' },
  { id: 'tkp', label: 'Khusus TKP', short: 'TKP', desc: 'Skor bertingkat 1–5 pelayanan ASN' },
  { id: 'figural', label: 'Figural SVG', short: 'Figural', desc: 'Adu cepat pola gambar visual' },
  { id: 'review', label: 'PR Salah & Ragu', short: 'Ulang PR', desc: 'Remedial soal salah & ragu' },
];

export interface Question {
  id: string;
  kategori: Kategori;
  subkategori: string;
  pertanyaan: string;
  pilihan: { A: string; B: string; C: string; D: string; E: string };
  jawaban: string | null;
  pembahasan: string;
  tkpScores: { A: number; B: number; C: number; D: number; E: number } | null;
  examTrack?: ExamTrack;
  moduleSlug?: string;
  scoreScale?: '5-4-3-2-1' | '1-4';
}

export interface QuestionBankManifest {
  ok: boolean;
  version: string;
  total: number;
  counts: Record<Kategori, number>;
  packs: QuestionPackSlug[];
}

export interface PlayerProfile {
  nickname: string;
  rankPoints: number;
  winStreak: number;
  selectedFormasi: Formasi;
}

export interface PlayerState {
  id: string;
  profile: PlayerProfile;
  hp: number;
  maxHp: number;
  energy: number;
  isStunned: boolean;
  stunUntil: number;
  deviceType?: 'mobile' | 'desktop';
}

export interface BroadcastEvent {
  type: 'answer' | 'skill1' | 'skill2' | 'ultimate' | 'sabotage' | 'game_start' | 'game_end' | 'hp_update' | 'ready';
  payload: Record<string, unknown>;
  senderId: string;
}

export const TIER_RANKS: Record<TierRank, {
  label: string;
  min: number;
  max: number;
  color: string;
  bgColor: string;
  borderColor: string;
  emoji: string;
}> = {
  honorer:   { label: 'Honorer K2',         min: 0,    max: 99,       color: 'text-slate-700',  bgColor: 'bg-slate-200',  borderColor: 'border-slate-400', emoji: '🪨' },
  cpns:      { label: 'CPNS Magang',         min: 100,  max: 249,      color: 'text-amber-800',  bgColor: 'bg-amber-200',  borderColor: 'border-amber-500', emoji: '🥉' },
  pelaksana: { label: 'Pelaksana Terampil',  min: 250,  max: 449,      color: 'text-slate-600',  bgColor: 'bg-slate-300',  borderColor: 'border-slate-500', emoji: '🥈' },
  analis:    { label: 'Analis Pertama',      min: 450,  max: 699,      color: 'text-blue-700',   bgColor: 'bg-blue-100',   borderColor: 'border-blue-500',  emoji: '💎' },
  kasi:      { label: 'Kepala Seksi',        min: 700,  max: 999,      color: 'text-purple-700', bgColor: 'bg-purple-100', borderColor: 'border-purple-500',emoji: '💜' },
  eselon:    { label: 'Pejabat Eselon I',   min: 1000, max: Infinity,  color: 'text-yellow-700', bgColor: 'bg-yellow-100', borderColor: 'border-yellow-500',emoji: '🏆' },
};

export const FORMASI_INFO: Record<Formasi, {
  label: string;
  desc: string;
  icon: string;
  detailDesc: string;
}> = {
  cumlaude: {
    label: 'Cumlaude',
    desc: 'Burst Damage',
    icon: '⚡',
    detailDesc: '+8 bonus speed damage jika jawab benar < 5 detik (role lain +5)',
  },
  umum: {
    label: 'Umum',
    desc: 'Tank / Ketahanan',
    icon: '🛡️',
    detailDesc: 'HP awal 120 (lebih tebal), efek stun hanya 1.5 detik',
  },
  daerah: {
    label: 'Putra/Putri Daerah',
    desc: 'Support / Regen',
    icon: '💚',
    detailDesc: '+8 HP setiap jawab TKP dengan skor maksimal (poin 5)',
  },
};

export const BOT_DIFFICULTY_INFO: Record<BotDifficulty, {
  label: string;
  tag: string;
  desc: string;
  accuracy: number;
  minDelayMs: number;
  maxDelayMs: number;
  rewardRp: number;
  formasi: Formasi;
}> = {
  magang: {
    label: 'Bot Magang',
    tag: 'MUDAH',
    desc: 'Santai · +10 RP',
    accuracy: 0.45,
    minDelayMs: 6500,
    maxDelayMs: 10000,
    rewardRp: 10,
    formasi: 'umum',
  },
  pns: {
    label: 'Bot PNS',
    tag: 'SEDANG',
    desc: 'Seimbang · +18 RP',
    accuracy: 0.68,
    minDelayMs: 4500,
    maxDelayMs: 7500,
    rewardRp: 18,
    formasi: 'daerah',
  },
  eselon: {
    label: 'Bot Eselon',
    tag: 'SULIT',
    desc: 'Agresif · +30 RP',
    accuracy: 0.85,
    minDelayMs: 3200,
    maxDelayMs: 5600,
    rewardRp: 30,
    formasi: 'cumlaude',
  },
};
