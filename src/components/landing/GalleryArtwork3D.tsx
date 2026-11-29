import { motion, useReducedMotion } from 'framer-motion';
import type { GalleryCategorySlide } from '../../data/galleryCategories';

interface GalleryArtwork3DProps {
  slide: GalleryCategorySlide;
}

export function GalleryArtwork3D({ slide }: GalleryArtwork3DProps) {
  const reduced = useReducedMotion() ?? false;

  const floatSlow = reduced
    ? undefined
    : { y: [0, -8, 0], transition: { duration: 4.5, repeat: Infinity, ease: 'easeInOut' as const } };
  const floatAlt = reduced
    ? undefined
    : { y: [0, 7, 0], transition: { duration: 5.2, repeat: Infinity, ease: 'easeInOut' as const } };

  if (slide.id === 'scholarships') {
    return (
      <div className="relative flex h-64 w-full items-center justify-center sm:h-80" style={{ perspective: '900px' }}>
        <div
          aria-hidden="true"
          className="absolute h-52 w-52 rounded-full blur-3xl opacity-45"
          style={{ background: `radial-gradient(circle, ${slide.primaryColor}, ${slide.secondaryColor})` }}
        />

        {/* Floating Books Base Layer */}
        <motion.div
          animate={floatAlt}
          className="relative flex flex-col items-center"
          style={{ transform: 'rotateX(14deg) rotateY(-12deg)', transformStyle: 'preserve-3d' }}
        >
          {/* Sculpted Graduation Cap */}
          <motion.div animate={floatSlow} className="mb-3">
            <svg width="180" height="120" viewBox="0 0 180 120" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="capTop" x1="0" y1="0" x2="180" y2="90" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#3B82F6" />
                  <stop offset="100%" stopColor="#1D4ED8" />
                </linearGradient>
                <linearGradient id="goldTrim" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FDE68A" />
                  <stop offset="100%" stopColor="#D97706" />
                </linearGradient>
              </defs>
              {/* Crown base */}
              <path d="M52 58V84C52 94 128 94 128 84V58L90 73L52 58Z" fill="#1E3A8A" stroke="#60A5FA" strokeWidth="1.5" />
              {/* Mortarboard diamond */}
              <path d="M90 14L168 46L90 78L12 46L90 14Z" fill="url(#capTop)" stroke="#93C5FD" strokeWidth="1.5" />
              {/* Center button & gold tassel */}
              <circle cx="90" cy="46" r="4.5" fill="url(#goldTrim)" />
              <path d="M90 46L146 66V95" stroke="url(#goldTrim)" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M141 95H151L149 112H143L141 95Z" fill="url(#goldTrim)" />
            </svg>
          </motion.div>

          {/* Stacked Books */}
          <div className="flex flex-col items-center gap-1.5">
            <div className="h-5 w-40 rounded-md border border-blue-300/40 bg-gradient-to-r from-blue-600 to-blue-800 shadow-lg" />
            <div className="h-5 w-48 rounded-md border border-amber-300/40 bg-gradient-to-r from-amber-500 to-amber-700 shadow-lg" />
          </div>
        </motion.div>

        {/* Floating Award Medal */}
        <motion.div
          animate={floatSlow}
          className="absolute right-6 top-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-300/45 bg-amber-500/20 shadow-xl backdrop-blur-md sm:right-10"
        >
          <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
            <circle cx="18" cy="14" r="9" fill="#F59E0B" stroke="#FDE68A" strokeWidth="1.5" />
            <path d="M13 22L11 33L18 29L25 33L23 22" fill="#2563EB" stroke="#93C5FD" strokeWidth="1.2" />
          </svg>
        </motion.div>
      </div>
    );
  }

  if (slide.id === 'internships') {
    return (
      <div className="relative flex h-64 w-full items-center justify-center sm:h-80" style={{ perspective: '900px' }}>
        <div
          aria-hidden="true"
          className="absolute h-52 w-52 rounded-full blur-3xl opacity-45"
          style={{ background: `radial-gradient(circle, ${slide.primaryColor}, ${slide.secondaryColor})` }}
        />

        {/* Floating 3D Workspace Laptop */}
        <motion.div
          animate={floatSlow}
          className="relative"
          style={{ transform: 'rotateX(12deg) rotateY(14deg)', transformStyle: 'preserve-3d' }}
        >
          <div className="w-56 rounded-2xl border border-orange-300/35 bg-gradient-to-br from-[#2B1D1B] to-[#1A1315] p-3 shadow-2xl sm:w-64">
            <div className="flex items-center gap-1.5 border-b border-white/10 pb-2">
              <span className="h-2 w-2 rounded-full bg-[#FF6B5B]" />
              <span className="h-2 w-2 rounded-full bg-[#F97316]" />
              <span className="h-2 w-2 rounded-full bg-amber-300" />
            </div>
            <div className="mt-3 space-y-2">
              <div className="h-3 w-3/4 rounded bg-gradient-to-r from-[#FF6B5B]/80 to-[#F97316]/60" />
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="h-14 rounded-lg border border-orange-400/25 bg-orange-500/15" />
                <div className="col-span-2 h-14 rounded-lg border border-white/10 bg-white/5 p-2">
                  <div className="h-2 w-2/3 rounded bg-white/30" />
                  <div className="mt-2 h-2 w-1/2 rounded bg-[#FF6B5B]/55" />
                </div>
              </div>
            </div>
          </div>
          {/* Keyboard deck */}
          <div className="mx-auto mt-1 h-4 w-64 rounded-b-xl border-x border-b border-orange-300/25 bg-gradient-to-b from-orange-950/70 to-black/70 shadow-xl sm:w-72" />
        </motion.div>

        {/* Floating Task Pill */}
        <motion.div
          animate={floatAlt}
          className="absolute bottom-6 left-4 rounded-xl border border-orange-300/35 bg-[#2A1816]/90 px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-md sm:left-8"
        >
          <span className="font-semibold text-[#FF8A75]">Sprint Ready</span>
          <p className="mt-0.5 text-[11px] text-orange-100/80">PR Review · Portfolio Task</p>
        </motion.div>
      </div>
    );
  }

  if (slide.id === 'hackathons') {
    return (
      <div className="relative flex h-64 w-full items-center justify-center sm:h-80" style={{ perspective: '900px' }}>
        <div
          aria-hidden="true"
          className="absolute h-56 w-56 rounded-full blur-3xl opacity-45"
          style={{ background: `radial-gradient(circle, ${slide.primaryColor}, ${slide.secondaryColor})` }}
        />

        <motion.div
          animate={floatSlow}
          className="relative flex items-center justify-center"
          style={{ transform: 'rotateX(10deg) rotateY(-10deg)' }}
        >
          {/* Futuristic Dual Screen Workstation */}
          <div className="relative flex items-end gap-2.5">
            <div className="h-32 w-24 -skew-y-3 rounded-xl border border-cyan-400/40 bg-[#0D1F2D]/90 p-2.5 shadow-xl backdrop-blur-md">
              <div className="h-2 w-12 rounded bg-cyan-400/80" />
              <div className="mt-2.5 space-y-1.5">
                <div className="h-1.5 w-full rounded bg-cyan-300/30" />
                <div className="h-1.5 w-4/5 rounded bg-violet-400/45" />
                <div className="h-1.5 w-3/4 rounded bg-cyan-300/25" />
              </div>
            </div>
            <div className="h-36 w-44 rounded-2xl border border-violet-400/45 bg-[#151833]/95 p-3 shadow-2xl backdrop-blur-md">
              <div className="flex items-center justify-between">
                <span className="h-2 w-14 rounded bg-gradient-to-r from-cyan-400 to-violet-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
              </div>
              <svg viewBox="0 0 140 70" className="mt-3 h-20 w-full" fill="none" aria-hidden="true">
                <path d="M10 55 L45 25 L85 40 L130 12" stroke="#06B6D4" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="45" cy="25" r="4" fill="#8B5CF6" />
                <circle cx="85" cy="40" r="4" fill="#06B6D4" />
                <circle cx="130" cy="12" r="4" fill="#A78BFA" />
              </svg>
            </div>
          </div>
        </motion.div>

        <motion.div
          animate={floatAlt}
          className="absolute right-6 top-6 rounded-xl border border-cyan-400/35 bg-[#0F2436]/90 px-3 py-2 text-[11px] font-semibold text-cyan-300 shadow-lg"
        >
          48h Build Node · Connected
        </motion.div>
      </div>
    );
  }

  if (slide.id === 'competitions') {
    return (
      <div className="relative flex h-64 w-full items-center justify-center sm:h-80" style={{ perspective: '900px' }}>
        <div
          aria-hidden="true"
          className="absolute h-52 w-52 rounded-full blur-3xl opacity-45"
          style={{ background: `radial-gradient(circle, ${slide.primaryColor}, ${slide.secondaryColor})` }}
        />

        <motion.div
          animate={floatSlow}
          className="relative flex flex-col items-center"
          style={{ transform: 'rotateX(8deg) rotateY(-10deg)' }}
        >
          {/* Sculpted 3D Trophy */}
          <svg width="160" height="165" viewBox="0 0 160 165" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="trophyGold" x1="25" y1="15" x2="135" y2="130" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="55%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#DC2626" />
              </linearGradient>
            </defs>
            {/* Handles */}
            <path d="M44 36C24 36 22 66 46 72" stroke="#FACC15" strokeWidth="5" strokeLinecap="round" />
            <path d="M116 36C136 36 138 66 114 72" stroke="#EF4444" strokeWidth="5" strokeLinecap="round" />
            {/* Cup */}
            <path d="M44 26H116V62C116 86 98 102 80 102C62 102 44 86 44 62V26Z" fill="url(#trophyGold)" stroke="#FEF9C3" strokeWidth="2" />
            {/* Stem & Podium Base */}
            <rect x="72" y="102" width="16" height="24" rx="4" fill="#FACC15" />
            <rect x="46" y="126" width="68" height="20" rx="6" fill="#991B1B" stroke="#FCA5A5" strokeWidth="1.5" />
          </svg>
        </motion.div>

        <motion.div
          animate={floatAlt}
          className="absolute left-6 top-8 rounded-xl border border-yellow-300/40 bg-[#2E1818]/90 px-3 py-2 text-[11px] font-semibold text-yellow-300 shadow-lg"
        >
          Olympiad &amp; Case Finals
        </motion.div>
      </div>
    );
  }

  if (slide.id === 'research') {
    return (
      <div className="relative flex h-64 w-full items-center justify-center sm:h-80" style={{ perspective: '900px' }}>
        <div
          aria-hidden="true"
          className="absolute h-52 w-52 rounded-full blur-3xl opacity-45"
          style={{ background: `radial-gradient(circle, ${slide.primaryColor}, ${slide.secondaryColor})` }}
        />

        <motion.div
          animate={floatSlow}
          className="relative flex items-center gap-6"
          style={{ transform: 'rotateX(10deg) rotateY(10deg)' }}
        >
          {/* Laboratory Flask */}
          <svg width="130" height="150" viewBox="0 0 130 150" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="flaskLiquid" x1="20" y1="80" x2="110" y2="140" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#10B981" />
                <stop offset="100%" stopColor="#14B8A6" />
              </linearGradient>
            </defs>
            <path d="M48 16H82V50L110 118C113 126 107 134 98 134H32C23 134 17 126 20 118L48 50V16Z" fill="#0B2924" stroke="#5EEAD4" strokeWidth="2.5" />
            <path d="M31 94H99L108 118C110 123 106 128 100 128H30C24 128 20 123 22 118L31 94Z" fill="url(#flaskLiquid)" fillOpacity="0.85" />
            <circle cx="56" cy="112" r="4" fill="#A7F3D0" />
            <circle cx="74" cy="105" r="3" fill="#99F6E4" />
            <circle cx="65" cy="78" r="3" fill="#5EEAD4" />
          </svg>

          {/* Molecular Orbit Card */}
          <div className="hidden rounded-2xl border border-emerald-400/35 bg-[#0C2621]/90 p-3.5 shadow-xl sm:block">
            <svg width="88" height="88" viewBox="0 0 88 88" fill="none" aria-hidden="true">
              <circle cx="44" cy="44" r="28" stroke="#14B8A6" strokeWidth="1.5" strokeDasharray="4 4" />
              <circle cx="44" cy="44" r="9" fill="#10B981" />
              <circle cx="44" cy="16" r="5" fill="#5EEAD4" />
              <circle cx="68" cy="58" r="5" fill="#34D399" />
              <circle cx="20" cy="58" r="5" fill="#14B8A6" />
            </svg>
          </div>
        </motion.div>
      </div>
    );
  }

  // fellowships
  return (
    <div className="relative flex h-64 w-full items-center justify-center sm:h-80" style={{ perspective: '900px' }}>
      <div
        aria-hidden="true"
        className="absolute h-52 w-52 rounded-full blur-3xl opacity-45"
        style={{ background: `radial-gradient(circle, ${slide.primaryColor}, ${slide.secondaryColor})` }}
      />

      <motion.div
        animate={floatSlow}
        className="relative flex items-center justify-center"
        style={{ transform: 'rotateX(12deg) rotateY(-10deg)' }}
      >
        <svg width="200" height="190" viewBox="0 0 200 190" fill="none" aria-hidden="true">
          <ellipse cx="100" cy="95" rx="76" ry="30" transform="rotate(-24 100 95)" stroke="#CBD5E1" strokeWidth="1.8" strokeOpacity="0.7" />
          <ellipse cx="100" cy="95" rx="76" ry="30" transform="rotate(28 100 95)" stroke="#A78BFA" strokeWidth="2" />
          <circle cx="100" cy="95" r="34" fill="#1E1B38" stroke="#E2E8F0" strokeWidth="2" />
          <path d="M100 68L108 95L100 122L92 95L100 68Z" fill="#A78BFA" />
          <path d="M73 95L100 87L127 95L100 103L73 95Z" fill="#E2E8F0" />
          <circle cx="36" cy="64" r="4" fill="#CBD5E1" />
          <circle cx="164" cy="126" r="5" fill="#A78BFA" />
        </svg>
      </motion.div>
    </div>
  );
}
