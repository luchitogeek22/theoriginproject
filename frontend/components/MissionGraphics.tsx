"use client";

import type { MissionKey, MissionProfile } from "@/lib/missions";

/** Stylized vector silhouettes for each space telescope, colored with the app's mission palette. */
export function TelescopeArt({ mission, className = "h-20 w-full" }: { mission: MissionKey; className?: string }) {
  if (mission === "SPHEREX") {
    return (
      <svg viewBox="0 0 180 100" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="spGlow" cx="50%" cy="45%" r="50%">
            <stop offset="0%" stopColor="#6f9be8" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#0a1122" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="180" height="100" fill="url(#spGlow)" rx="8" />
        {/* Conical photon shields */}
        <polygon points="55,22 125,22 108,76 72,76" fill="#0d1528" stroke="#6f9be8" strokeWidth="1.5" />
        <polygon points="62,28 118,28 104,70 76,70" fill="#132242" stroke="#4263FF" strokeWidth="1" opacity="0.9" />
        <polygon points="69,34 111,34 100,64 80,64" fill="#1a2f59" stroke="#6f9be8" strokeWidth="1" opacity="0.85" />
        {/* Telescope barrel */}
        <rect x="83" y="24" width="14" height="32" rx="3" fill="#2456b8" stroke="#e8eefc" strokeWidth="1" />
        <ellipse cx="90" cy="24" rx="7" ry="2.5" fill="#42D9F5" opacity="0.7" />
        {/* Spacecraft bus & solar panel */}
        <rect x="76" y="76" width="28" height="10" rx="2" fill="#1c2946" stroke="#6f9be8" strokeWidth="1.2" />
        <rect x="44" y="78" width="28" height="6" rx="1" fill="#2456b8" opacity="0.85" />
        <rect x="108" y="78" width="28" height="6" rx="1" fill="#2456b8" opacity="0.85" />
      </svg>
    );
  }

  if (mission === "HST") {
    return (
      <svg viewBox="0 0 180 100" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="hstGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#c8a45c" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#0a1122" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="180" height="100" fill="url(#hstGlow)" rx="8" />
        {/* Solar wings */}
        <rect x="16" y="42" width="44" height="14" rx="1.5" fill="#1e3a6e" stroke="#c8a45c" strokeWidth="1.2" />
        <line x1="31" y1="42" x2="31" y2="56" stroke="#6f9be8" strokeWidth="0.7" opacity="0.7" />
        <line x1="45" y1="42" x2="45" y2="56" stroke="#6f9be8" strokeWidth="0.7" opacity="0.7" />
        <rect x="120" y="42" width="44" height="14" rx="1.5" fill="#1e3a6e" stroke="#c8a45c" strokeWidth="1.2" />
        <line x1="135" y1="42" x2="135" y2="56" stroke="#6f9be8" strokeWidth="0.7" opacity="0.7" />
        <line x1="149" y1="42" x2="149" y2="56" stroke="#6f9be8" strokeWidth="0.7" opacity="0.7" />
        {/* Struts */}
        <line x1="60" y1="49" x2="72" y2="49" stroke="#e8eefc" strokeWidth="1.5" />
        <line x1="108" y1="49" x2="120" y2="49" stroke="#e8eefc" strokeWidth="1.5" />
        {/* Cylindrical tube */}
        <rect x="72" y="24" width="36" height="58" rx="4" fill="#1c2946" stroke="#c8a45c" strokeWidth="1.5" />
        <rect x="76" y="54" width="28" height="24" rx="2" fill="#0d1528" stroke="#93a1c0" strokeWidth="0.9" />
        {/* Open aperture door */}
        <path d="M72 24 L60 12 L96 12 L108 24 Z" fill="#2c3e66" stroke="#c8a45c" strokeWidth="1.2" opacity="0.9" />
        <ellipse cx="90" cy="24" rx="16" ry="3.5" fill="#04070f" stroke="#e8eefc" strokeWidth="0.8" />
        {/* High-gain antennas */}
        <line x1="78" y1="82" x2="70" y2="92" stroke="#93a1c0" strokeWidth="1" />
        <line x1="102" y1="82" x2="110" y2="92" stroke="#93a1c0" strokeWidth="1" />
      </svg>
    );
  }

  if (mission === "JWST") {
    return (
      <svg viewBox="0 0 180 100" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="jwstGlow" cx="50%" cy="48%" r="52%">
            <stop offset="0%" stopColor="#42D9F5" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#0a1122" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="180" height="100" fill="url(#jwstGlow)" rx="8" />
        {/* 5-layer diamond sunshield */}
        <polygon points="90,62 154,74 90,86 26,74" fill="#132242" stroke="#42D9F5" strokeWidth="1" opacity="0.65" />
        <polygon points="90,58 148,69 90,80 32,69" fill="#1c2946" stroke="#93a1c0" strokeWidth="0.8" opacity="0.75" />
        <polygon points="90,54 142,64 90,74 38,64" fill="#25355a" stroke="#e8eefc" strokeWidth="1" opacity="0.9" />
        {/* Hexagonal primary mirror (gold) */}
        <g transform="translate(90,34)" fill="#c8a45c" stroke="#0a1122" strokeWidth="1.2">
          <polygon points="0,-16 8,-11 8,-2 0,3 -8,-2 -8,-11" />
          <polygon points="-15,-7 -7,-2 -7,7 -15,12 -23,7 -23,-2" />
          <polygon points="15,-7 23,-2 23,7 15,12 7,7 7,-2" />
          <polygon points="-15,10 -7,15 -7,24 -15,29 -23,24 -23,15" opacity="0.95" />
          <polygon points="15,10 23,15 23,24 15,29 7,24 7,15" opacity="0.95" />
          <polygon points="0,10 8,15 8,24 0,29 -8,24 -8,15" fill="#04070f" stroke="#c8a45c" />
        </g>
        {/* Secondary mirror tripod */}
        <line x1="90" y1="22" x2="90" y2="9" stroke="#e8eefc" strokeWidth="1" />
        <line x1="72" y1="54" x2="90" y2="9" stroke="#93a1c0" strokeWidth="0.9" />
        <line x1="108" y1="54" x2="90" y2="9" stroke="#93a1c0" strokeWidth="0.9" />
        <circle cx="90" cy="9" r="3" fill="#42D9F5" />
      </svg>
    );
  }

  // ROMAN
  return (
    <svg viewBox="0 0 180 100" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="romGlow" cx="50%" cy="48%" r="50%">
          <stop offset="0%" stopColor="#9675FF" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#0a1122" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="180" height="100" fill="url(#romGlow)" rx="8" />
      {/* Sunshield / solar panel wing */}
      <polygon points="52,20 74,20 74,80 52,74" fill="#1e2d52" stroke="#9675FF" strokeWidth="1.2" />
      <line x1="63" y1="20" x2="63" y2="77" stroke="#6f9be8" strokeWidth="0.7" opacity="0.65" />
      {/* Wide-field telescope barrel */}
      <rect x="74" y="24" width="44" height="52" rx="5" fill="#1c2946" stroke="#9675FF" strokeWidth="1.5" />
      <ellipse cx="96" cy="24" rx="22" ry="4" fill="#04070f" stroke="#9675FF" strokeWidth="1.2" />
      {/* WFI prism/sensor window */}
      <rect x="84" y="42" width="24" height="22" rx="2" fill="#0d1528" stroke="#42D9F5" strokeWidth="1" opacity="0.85" />
      <rect x="88" y="46" width="7" height="6" fill="#9675FF" opacity="0.7" />
      <rect x="97" y="46" width="7" height="6" fill="#9675FF" opacity="0.7" />
      <rect x="88" y="54" width="7" height="6" fill="#9675FF" opacity="0.7" />
      <rect x="97" y="54" width="7" height="6" fill="#9675FF" opacity="0.7" />
      {/* Side spacecraft bus */}
      <rect x="118" y="56" width="16" height="22" rx="2" fill="#25355a" stroke="#e8eefc" strokeWidth="0.9" />
    </svg>
  );
}

const MIRROR_COLORS: Record<MissionKey, string> = {
  SPHEREX: "#6f9be8",
  HST: "#c8a45c",
  JWST: "#42D9F5",
  ROMAN: "#9675FF",
};

/** Interactive proportional mirror diameter chart (true relative scale in metres). */
export function MirrorScaleChart({
  missions,
  selected,
  labels,
  onSelect,
}: {
  missions: MissionProfile[];
  selected: MissionKey;
  labels: Record<MissionKey, string>;
  onSelect: (key: MissionKey) => void;
}) {
  const maxAperture = 6.5;
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {missions.map((m) => {
        const radius = Math.max(5, Math.round((m.apertureM / maxAperture) * 34));
        const active = selected === m.key;
        const stroke = MIRROR_COLORS[m.key];
        return (
          <button
            key={m.key}
            type="button"
            onClick={() => onSelect(m.key)}
            aria-pressed={active}
            className={`flex flex-col items-center rounded-lg border p-2 transition-colors ${
              active ? `${m.color.border} bg-panel` : "border-line bg-abyss/50 hover:border-mutedstar"
            }`}
          >
            <svg viewBox="0 0 80 80" className="h-16 w-16" aria-hidden="true">
              <circle cx="40" cy="40" r="36" fill="none" stroke="#1c2946" strokeDasharray="2 2" />
              <circle cx="40" cy="40" r={radius} fill={stroke} fillOpacity="0.22" stroke={stroke} strokeWidth="2" />
              {m.key === "JWST" && (
                <circle cx="40" cy="40" r={Math.max(2, radius * 0.16)} fill="#04070f" stroke={stroke} strokeWidth="1" />
              )}
            </svg>
            <span className={`mt-1 font-semibold ${m.color.text}`}>{labels[m.key]}</span>
            <span className="font-mono text-[11px] text-starlight">{`${m.apertureM} m`}</span>
          </button>
        );
      })}
    </div>
  );
}
