'use client';

// components/RiggedFighter.tsx
// Bone-rigged Chibi ASN & Bot characters with articulated joints,
// dynamic facial expressions, and CPNS parody weapons.

import { motion } from 'framer-motion';

export type FighterVariant =
  | 'cumlaude'
  | 'umum'
  | 'daerah'
  | 'bot_magang'
  | 'bot_pns'
  | 'bot_eselon';

export type FighterPose =
  | 'idle'
  | 'attack'
  | 'crit'
  | 'hit'
  | 'stun'
  | 'heal'
  | 'ultimate'
  | 'defeat'
  | 'victory';

interface RiggedFighterProps {
  variant: FighterVariant;
  pose: FighterPose;
  facing?: 'right' | 'left';
  size?: number;
}

const OUTLINE = '#0f172a';

const PALETTES: Record<
  FighterVariant,
  {
    skin: string;
    torso: string;
    torsoAccent: string;
    pants: string;
    hairOrHelm: string;
    weaponGlow: string;
    isBot: boolean;
  }
> = {
  cumlaude: {
    skin: '#fde0c2',
    torso: '#f8fafc',
    torsoAccent: '#f59e0b',
    pants: '#1e293b',
    hairOrHelm: '#1e293b',
    weaponGlow: '#fbbf24',
    isBot: false,
  },
  umum: {
    skin: '#fcd5b5',
    torso: '#d6b672',
    torsoAccent: '#0ea5e9',
    pants: '#8c723b',
    hairOrHelm: '#0369a1',
    weaponGlow: '#38bdf8',
    isBot: false,
  },
  daerah: {
    skin: '#f4c7a1',
    torso: '#1d4ed8',
    torsoAccent: '#10b981',
    pants: '#0f172a',
    hairOrHelm: '#0d9488',
    weaponGlow: '#34d399',
    isBot: false,
  },
  bot_magang: {
    skin: '#cbd5e1',
    torso: '#94a3b8',
    torsoAccent: '#facc15',
    pants: '#475569',
    hairOrHelm: '#f8fafc',
    weaponGlow: '#facc15',
    isBot: true,
  },
  bot_pns: {
    skin: '#1e293b',
    torso: '#334155',
    torsoAccent: '#ef4444',
    pants: '#0f172a',
    hairOrHelm: '#38bdf8',
    weaponGlow: '#f43f5e',
    isBot: true,
  },
  bot_eselon: {
    skin: '#18181b',
    torso: '#7f1d1d',
    torsoAccent: '#f59e0b',
    pants: '#09090b',
    hairOrHelm: '#fbbf24',
    weaponGlow: '#f59e0b',
    isBot: true,
  },
};

export default function RiggedFighter({
  variant,
  pose,
  facing = 'right',
  size = 86,
}: RiggedFighterProps) {
  const pal = PALETTES[variant];
  const isAttack = pose === 'attack' || pose === 'crit';
  const isCrit = pose === 'crit';
  const isHit = pose === 'hit';
  const isStun = pose === 'stun';
  const isHeal = pose === 'heal';
  const isUlt = pose === 'ultimate';

  // Root bounce / lunge motion
  const rootAnimate = isAttack
    ? { x: [0, 22, 0], y: [0, -5, 0], rotate: [0, 8, 0] }
    : isUlt
    ? { y: [0, -14, -10, 0], scale: [1, 1.12, 1.1, 1] }
    : isHit
    ? { x: [0, -10, 5, -3, 0], rotate: [0, -12, 5, 0] }
    : isStun
    ? { rotate: [-5, 5, -5] }
    : isHeal
    ? { y: [0, -6, 0] }
    : { y: [0, -2.5, 0] };

  const rootTransition =
    isAttack || isHit || isUlt
      ? { duration: 0.42, ease: 'easeOut' as const }
      : {
          repeat: Infinity,
          duration: isStun ? 0.32 : isHeal ? 0.8 : 2.1,
          ease: 'easeInOut' as const,
        };

  // Head tilt bone
  const headAnimate = isAttack
    ? { rotate: [0, 8, 0] }
    : isHit
    ? { rotate: -14, y: -2 }
    : isStun
    ? { rotate: [-10, 10, -10] }
    : isHeal
    ? { rotate: [-4, 4, -4] }
    : { rotate: [-1.5, 1.5, -1.5] };

  // Weapon arm bone (pivot at right shoulder ~ 72, 68)
  const weaponArmAnimate = isAttack
    ? { rotate: [0, -65, 55, 0] }
    : isUlt
    ? { rotate: [0, -110, 35, 0] }
    : isHeal
    ? { rotate: -85 }
    : isHit
    ? { rotate: 32 }
    : isStun
    ? { rotate: [15, 30, 15] }
    : { rotate: [-5, 6, -5] };

  // Off-hand bone (pivot at left shoulder ~ 38, 68)
  const offArmAnimate = isAttack
    ? { rotate: [0, 25, -15, 0] }
    : isHeal
    ? { rotate: 75 }
    : isHit
    ? { rotate: -35 }
    : { rotate: [4, -4, 4] };

  return (
    <div
      className="relative flex items-center justify-center select-none pointer-events-none"
      style={{
        width: size,
        height: size,
        transform: facing === 'left' ? 'scaleX(-1)' : undefined,
      }}
    >
      <svg viewBox="0 0 110 110" width={size} height={size} className="overflow-visible">
        {/* Ground Shadow */}
        <motion.ellipse
          cx="55"
          cy="101"
          rx="23"
          ry="5.5"
          fill="rgba(0,0,0,0.45)"
          animate={
            isUlt
              ? { rx: [23, 15, 23], opacity: [0.45, 0.25, 0.45] }
              : { rx: [23, 21, 23] }
          }
          transition={{ repeat: isUlt ? 0 : Infinity, duration: 2.1 }}
        />

        {/* Heal / Crit / Ultimate Back Aura */}
        {(isHeal || isUlt || isCrit) && (
          <motion.circle
            cx="55"
            cy="60"
            r="36"
            fill={isHeal ? '#34d399' : '#fbbf24'}
            opacity={0.22}
            animate={{ r: [32, 42, 32], opacity: [0.18, 0.35, 0.18] }}
            transition={{ repeat: Infinity, duration: 0.9 }}
          />
        )}

        {/* ── ARTICULATED RIG ROOT ── */}
        <motion.g
          animate={rootAnimate}
          transition={rootTransition}
          style={{ transformOrigin: '55px 92px' }}
        >
          {/* Legs */}
          <rect
            x="41"
            y="84"
            width="10"
            height="14"
            rx="4"
            fill={pal.pants}
            stroke={OUTLINE}
            strokeWidth="2.5"
          />
          <rect
            x="59"
            y="84"
            width="10"
            height="14"
            rx="4"
            fill={pal.pants}
            stroke={OUTLINE}
            strokeWidth="2.5"
          />

          {/* Off-Hand (Back Arm) */}
          <motion.g
            animate={offArmAnimate}
            transition={{
              repeat: isAttack || isUlt || isHit ? 0 : Infinity,
              duration: isAttack ? 0.42 : 2.1,
            }}
            style={{ transformOrigin: '38px 68px' }}
          >
            <rect
              x="25"
              y="66"
              width="12"
              height="18"
              rx="6"
              fill={pal.torso}
              stroke={OUTLINE}
              strokeWidth="2.5"
            />
            <circle cx="31" cy="83" r="4.5" fill={pal.skin} stroke={OUTLINE} strokeWidth="2.2" />
          </motion.g>

          {/* Torso */}
          <g>
            <rect
              x="36"
              y="62"
              width="38"
              height="27"
              rx="10"
              fill={pal.torso}
              stroke={OUTLINE}
              strokeWidth="2.8"
            />
            {/* Role-specific uniform details */}
            {variant === 'cumlaude' && (
              <>
                {/* Cumlaude sash + tie */}
                <path d="M41 63 L69 87 L61 88 L37 68 Z" fill="#dc2626" stroke={OUTLINE} strokeWidth="1.6" />
                <path d="M53 64 L57 64 L56 76 L55 78 L54 76 Z" fill="#f59e0b" />
              </>
            )}
            {variant === 'umum' && (
              <>
                {/* Khaki pocket & name tag */}
                <rect x="42" y="69" width="8" height="6" rx="1.5" fill="#b89852" stroke={OUTLINE} strokeWidth="1.5" />
                <rect x="59" y="69" width="9" height="4" rx="1" fill="#0f172a" />
              </>
            )}
            {variant === 'daerah' && (
              <>
                {/* KORPRI geometric motif */}
                <path d="M40 72 L48 67 L55 72 L62 67 L70 72" fill="none" stroke="#60a5fa" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M40 80 L48 75 L55 80 L62 75 L70 80" fill="none" stroke="#34d399" strokeWidth="2.2" strokeLinecap="round" />
              </>
            )}
            {variant === 'bot_magang' && (
              <rect x="46" y="68" width="18" height="13" rx="3" fill="#fef08a" stroke={OUTLINE} strokeWidth="1.8" />
            )}
            {variant === 'bot_pns' && (
              <>
                <rect x="48" y="65" width="14" height="18" rx="4" fill="#0f172a" />
                <path d="M55 66 L58 76 L55 80 L52 76 Z" fill="#ef4444" />
              </>
            )}
            {variant === 'bot_eselon' && (
              <>
                {/* Golden shoulder pauldrons & core */}
                <path d="M33 65 Q38 58 46 65 Z" fill="#fbbf24" stroke={OUTLINE} strokeWidth="2" />
                <path d="M77 65 Q72 58 64 65 Z" fill="#fbbf24" stroke={OUTLINE} strokeWidth="2" />
                <circle cx="55" cy="74" r="5" fill="#fbbf24" stroke={OUTLINE} strokeWidth="1.8" />
              </>
            )}
          </g>

          {/* ── HEAD + DYNAMIC EXPRESSIONS ── */}
          <motion.g
            animate={headAnimate}
            transition={{
              repeat: isAttack || isHit ? 0 : Infinity,
              duration: isStun ? 0.35 : 2.2,
            }}
            style={{ transformOrigin: '55px 54px' }}
          >
            {/* Chibi Head Base */}
            {pal.isBot ? (
              <rect
                x="30"
                y="18"
                width="50"
                height="44"
                rx="15"
                fill={pal.skin}
                stroke={OUTLINE}
                strokeWidth="3"
              />
            ) : (
              <rect
                x="31"
                y="19"
                width="48"
                height="43"
                rx="20"
                fill={pal.skin}
                stroke={OUTLINE}
                strokeWidth="3"
              />
            )}

            {/* Ears (humans) or Side Bolts (bots) */}
            {pal.isBot ? (
              <>
                <rect x="25" y="34" width="6" height="12" rx="2" fill={pal.torsoAccent} stroke={OUTLINE} strokeWidth="2" />
                <rect x="79" y="34" width="6" height="12" rx="2" fill={pal.torsoAccent} stroke={OUTLINE} strokeWidth="2" />
              </>
            ) : (
              <>
                <circle cx="30" cy="42" r="4.5" fill={pal.skin} stroke={OUTLINE} strokeWidth="2.4" />
                <circle cx="80" cy="42" r="4.5" fill={pal.skin} stroke={OUTLINE} strokeWidth="2.4" />
              </>
            )}

            {/* Hair / Hats / Helmets */}
            {variant === 'cumlaude' && (
              <>
                {/* Hair bangs */}
                <path d="M32 33 Q40 18 55 19 Q70 18 78 33 Q67 27 55 30 Q43 27 32 33 Z" fill="#1e293b" stroke={OUTLINE} strokeWidth="2.2" />
                {/* Graduation Mortarboard Toga */}
                <polygon points="55,6 83,16 55,25 27,16" fill="#0f172a" stroke={OUTLINE} strokeWidth="2.2" />
                <line x1="77" y1="17" x2="77" y2="28" stroke="#fbbf24" strokeWidth="2.4" strokeLinecap="round" />
                <circle cx="77" cy="29" r="2.5" fill="#fbbf24" />
              </>
            )}

            {variant === 'umum' && (
              <>
                {/* Navy ASN Field Cap */}
                <path d="M31 31 Q35 15 55 15 Q75 15 79 31 Z" fill="#0369a1" stroke={OUTLINE} strokeWidth="2.5" />
                <path d="M34 30 L84 31 Q74 26 55 27 Z" fill="#0284c7" stroke={OUTLINE} strokeWidth="2" />
                <circle cx="55" cy="22" r="3" fill="#fbbf24" stroke={OUTLINE} strokeWidth="1.5" />
              </>
            )}

            {variant === 'daerah' && (
              <>
                <path d="M32 33 Q42 19 55 19 Q68 19 78 33 Z" fill="#0f172a" />
                {/* Teal Traditional Udeng Headband */}
                <rect x="30" y="23" width="50" height="9" rx="4" fill="#0d9488" stroke={OUTLINE} strokeWidth="2.3" />
                <polygon points="55,12 61,24 49,24" fill="#34d399" stroke={OUTLINE} strokeWidth="2" />
              </>
            )}

            {variant === 'bot_magang' && (
              <>
                {/* Screen face plate */}
                <rect x="35" y="25" width="40" height="29" rx="9" fill="#0f172a" />
                {/* Folded paper hat */}
                <polygon points="55,5 72,19 38,19" fill="#f8fafc" stroke={OUTLINE} strokeWidth="2.2" />
              </>
            )}

            {variant === 'bot_pns' && (
              <>
                <rect x="35" y="26" width="40" height="26" rx="8" fill="#090d16" />
                {/* Antenna */}
                <line x1="55" y1="18" x2="55" y2="9" stroke={OUTLINE} strokeWidth="2.5" />
                <circle cx="55" cy="8" r="3.5" fill="#38bdf8" stroke={OUTLINE} strokeWidth="2" />
              </>
            )}

            {variant === 'bot_eselon' && (
              <>
                <rect x="35" y="26" width="40" height="27" rx="8" fill="#09090b" />
                {/* Golden Boss Crown */}
                <polygon
                  points="36,19 41,7 50,15 55,5 60,15 69,7 74,19"
                  fill="#fbbf24"
                  stroke={OUTLINE}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
              </>
            )}

            {/* ── FACIAL EXPRESSIONS (Human & Bot) ── */}
            {!pal.isBot ? (
              <g>
                {/* Glasses for Cumlaude */}
                {variant === 'cumlaude' && (
                  <g stroke="#0f172a" strokeWidth="2" fill="rgba(255,255,255,0.22)">
                    <rect x="38" y="36" width="13" height="10" rx="3" />
                    <rect x="59" y="36" width="13" height="10" rx="3" />
                    <line x1="51" y1="41" x2="59" y2="41" />
                  </g>
                )}

                {/* Eyes */}
                {isHit ? (
                  <>
                    <path d="M41 38 L47 41 L41 44" fill="none" stroke={OUTLINE} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M69 38 L63 41 L69 44" fill="none" stroke={OUTLINE} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                  </>
                ) : isStun ? (
                  <>
                    <circle cx="44" cy="41" r="4" fill="none" stroke={OUTLINE} strokeWidth="2.4" />
                    <circle cx="44" cy="41" r="1.4" fill={OUTLINE} />
                    <circle cx="66" cy="41" r="4" fill="none" stroke={OUTLINE} strokeWidth="2.4" />
                    <circle cx="66" cy="41" r="1.4" fill={OUTLINE} />
                  </>
                ) : isHeal ? (
                  <>
                    <path d="M40 42 Q44 37 48 42" fill="none" stroke={OUTLINE} strokeWidth="2.6" strokeLinecap="round" />
                    <path d="M62 42 Q66 37 70 42" fill="none" stroke={OUTLINE} strokeWidth="2.6" strokeLinecap="round" />
                  </>
                ) : (
                  <>
                    {/* Fierce eyebrows when attacking */}
                    {(isAttack || isUlt) && (
                      <>
                        <line x1="39" y1="35" x2="49" y2="38" stroke={OUTLINE} strokeWidth="2.5" strokeLinecap="round" />
                        <line x1="71" y1="35" x2="61" y2="38" stroke={OUTLINE} strokeWidth="2.5" strokeLinecap="round" />
                      </>
                    )}
                    <circle cx="44" cy="41" r="3.2" fill={OUTLINE} />
                    <circle cx="66" cy="41" r="3.2" fill={OUTLINE} />
                    <circle cx="45.2" cy="39.8" r="1.1" fill="#ffffff" />
                    <circle cx="67.2" cy="39.8" r="1.1" fill="#ffffff" />
                  </>
                )}

                {/* Cheeks */}
                <circle cx="38" cy="48" r="2.8" fill="#fb7185" opacity="0.45" />
                <circle cx="72" cy="48" r="2.8" fill="#fb7185" opacity="0.45" />

                {/* Mouth */}
                {isHit ? (
                  <circle cx="55" cy="52" r="3.2" fill="#9f1239" stroke={OUTLINE} strokeWidth="1.8" />
                ) : isStun ? (
                  <path d="M49 52 Q52 49 55 52 Q58 55 61 52" fill="none" stroke={OUTLINE} strokeWidth="2.2" strokeLinecap="round" />
                ) : isAttack || isUlt ? (
                  <path d="M49 50 Q55 56 61 50 Z" fill="#9f1239" stroke={OUTLINE} strokeWidth="1.8" />
                ) : (
                  <path d="M49 50 Q55 55 61 50" fill="none" stroke={OUTLINE} strokeWidth="2.3" strokeLinecap="round" />
                )}
              </g>
            ) : (
              /* Bot LED Visor Expressions */
              <g>
                {isHit ? (
                  <>
                    <path d="M41 36 L48 41 M48 36 L41 41" stroke="#f87171" strokeWidth="2.8" strokeLinecap="round" />
                    <path d="M62 36 L69 41 M69 36 L62 41" stroke="#f87171" strokeWidth="2.8" strokeLinecap="round" />
                  </>
                ) : isStun ? (
                  <text x="55" y="43" textAnchor="middle" fill="#fbbf24" fontSize="11" fontWeight="900">
                    @ _ @
                  </text>
                ) : isAttack || isUlt ? (
                  <>
                    <polygon points="40,35 50,39 40,42" fill={pal.weaponGlow} />
                    <polygon points="70,35 60,39 70,42" fill={pal.weaponGlow} />
                  </>
                ) : (
                  <>
                    <rect x="41" y="36" width="8" height="6" rx="2.5" fill={pal.weaponGlow} />
                    <rect x="61" y="36" width="8" height="6" rx="2.5" fill={pal.weaponGlow} />
                  </>
                )}
                {/* LED mouth bar */}
                <rect
                  x="47"
                  y="47"
                  width="16"
                  height="3"
                  rx="1.5"
                  fill={isHit ? '#ef4444' : pal.weaponGlow}
                  opacity="0.85"
                />
              </g>
            )}

            {/* Spinning Stun Stars */}
            {isStun && (
              <motion.g
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1.2, ease: 'linear' }}
                style={{ transformOrigin: '55px 12px' }}
              >
                <circle cx="38" cy="12" r="3" fill="#facc15" stroke={OUTLINE} strokeWidth="1.5" />
                <circle cx="55" cy="7" r="3.5" fill="#fbbf24" stroke={OUTLINE} strokeWidth="1.5" />
                <circle cx="72" cy="12" r="3" fill="#facc15" stroke={OUTLINE} strokeWidth="1.5" />
              </motion.g>
            )}
          </motion.g>

          {/* ── WEAPON ARM (Front Articulated Joint) ── */}
          <motion.g
            animate={weaponArmAnimate}
            transition={{
              repeat: isAttack || isUlt || isHit ? 0 : Infinity,
              duration: isAttack || isUlt ? 0.42 : isStun ? 0.35 : 2.1,
            }}
            style={{ transformOrigin: '74px 68px' }}
          >
            <rect
              x="71"
              y="66"
              width="12"
              height="18"
              rx="6"
              fill={pal.torso}
              stroke={OUTLINE}
              strokeWidth="2.5"
            />
            <circle cx="77" cy="83" r="4.5" fill={pal.skin} stroke={OUTLINE} strokeWidth="2.2" />

            {/* CPNS Parody Weapons */}
            {variant === 'cumlaude' && (
              /* Golden Lightning Pen */
              <g transform="translate(77, 81) rotate(-35)">
                <rect x="-3" y="-26" width="6" height="24" rx="2" fill="#fbbf24" stroke={OUTLINE} strokeWidth="2" />
                <polygon points="-3,-26 3,-26 0,-34" fill="#fef08a" stroke={OUTLINE} strokeWidth="1.8" />
                <rect x="-3" y="-8" width="6" height="4" fill="#0f172a" />
              </g>
            )}

            {variant === 'umum' && (
              /* Stopmap Berkas Shield */
              <g transform="translate(79, 76)">
                <rect x="-6" y="-14" width="16" height="24" rx="4" fill="#0ea5e9" stroke={OUTLINE} strokeWidth="2.4" />
                <rect x="-2" y="-17" width="8" height="4" rx="1.5" fill="#fbbf24" stroke={OUTLINE} strokeWidth="1.5" />
                <line x1="-2" y1="-5" x2="6" y2="-5" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
                <line x1="-2" y1="1" x2="6" y2="1" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
              </g>
            )}

            {variant === 'daerah' && (
              /* Glowing Emerald Orb Wand */
              <g transform="translate(77, 81) rotate(-25)">
                <rect x="-2.2" y="-22" width="4.4" height="22" rx="2" fill="#0f172a" />
                <circle cx="0" cy="-26" r="7" fill="#34d399" stroke={OUTLINE} strokeWidth="2.2" />
                <circle cx="-2" cy="-28" r="2" fill="#ecfdf5" />
              </g>
            )}

            {variant === 'bot_magang' && (
              /* Giant 2B Yellow Pencil */
              <g transform="translate(77, 81) rotate(-32)">
                <rect x="-3.5" y="-24" width="7" height="22" rx="1.5" fill="#facc15" stroke={OUTLINE} strokeWidth="2" />
                <rect x="-3.5" y="-4" width="7" height="5" rx="1" fill="#f43f5e" stroke={OUTLINE} strokeWidth="1.8" />
                <polygon points="-3.5,-24 3.5,-24 0,-31" fill="#fde68a" stroke={OUTLINE} strokeWidth="1.8" />
              </g>
            )}

            {variant === 'bot_pns' && (
              /* Giant BKN Office Stamp */
              <g transform="translate(78, 80) rotate(-20)">
                <rect x="-3" y="-18" width="6" height="16" rx="3" fill="#b45309" stroke={OUTLINE} strokeWidth="2" />
                <rect x="-9" y="-23" width="18" height="7" rx="2" fill="#ef4444" stroke={OUTLINE} strokeWidth="2.2" />
              </g>
            )}

            {variant === 'bot_eselon' && (
              /* Cyber Gold Gavel */
              <g transform="translate(78, 81) rotate(-30)">
                <rect x="-2.5" y="-26" width="5" height="26" rx="2" fill="#18181b" stroke={OUTLINE} strokeWidth="2" />
                <rect x="-10" y="-30" width="20" height="10" rx="3" fill="#fbbf24" stroke={OUTLINE} strokeWidth="2.2" />
              </g>
            )}
          </motion.g>

          {/* Hit Flash Overlay */}
          {isHit && (
            <motion.rect
              x="28"
              y="16"
              width="54"
              height="80"
              rx="18"
              fill="#ffffff"
              initial={{ opacity: 0.7 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 0.28 }}
            />
          )}
        </motion.g>
      </svg>
    </div>
  );
}
