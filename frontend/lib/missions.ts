/**
 * What each telescope is built for. These are published instrument facts (rounded), not archive
 * data: the live coverage at a position always comes from MAST through `/api/v1/sky/missions`.
 */

export type MissionKey = "SPHEREX" | "HST" | "JWST" | "ROMAN";
export type ArchiveMissionKey = Exclude<MissionKey, "SPHEREX">;
export type GoalKey = "sharp" | "wide" | "cold" | "uv" | "spectrum" | "history";

export interface MissionProfile {
  key: MissionKey;
  /** Primary mirror diameter, metres. */
  apertureM: number;
  /** Wavelength range covered by its instruments, nanometres. */
  waveMinNm: number;
  waveMaxNm: number;
  /** Typical sharpness of a detail in the image, arcseconds (smaller is sharper). */
  sharpnessArcsec: number;
  /** Area of sky seen in one pointing, square degrees (approximate). */
  fovSqDeg: number;
  /** Year the telescope started, or the planned year for one not yet launched. */
  launchYear: number;
  launched: boolean;
  orbit: "leo" | "l2" | "geosync";
  archive: "IRSA" | "MAST";
  /** Tailwind classes: text colour, bar fill, border. */
  color: { text: string; bar: string; border: string };
}

export const MISSIONS: MissionProfile[] = [
  {
    key: "SPHEREX", apertureM: 0.2, waveMinNm: 750, waveMaxNm: 5000, sharpnessArcsec: 6.2, fovSqDeg: 40,
    launchYear: 2025, launched: true, orbit: "leo", archive: "IRSA",
    color: { text: "text-pulse", bar: "bg-pulse", border: "border-pulse" },
  },
  {
    key: "HST", apertureM: 2.4, waveMinNm: 115, waveMaxNm: 2500, sharpnessArcsec: 0.05, fovSqDeg: 0.003,
    launchYear: 1990, launched: true, orbit: "leo", archive: "MAST",
    color: { text: "text-gold", bar: "bg-gold", border: "border-gold" },
  },
  {
    key: "JWST", apertureM: 6.5, waveMinNm: 600, waveMaxNm: 28500, sharpnessArcsec: 0.07, fovSqDeg: 0.003,
    launchYear: 2021, launched: true, orbit: "l2", archive: "MAST",
    color: { text: "text-ion", bar: "bg-ion", border: "border-ion" },
  },
  {
    key: "ROMAN", apertureM: 2.4, waveMinNm: 480, waveMaxNm: 2300, sharpnessArcsec: 0.11, fovSqDeg: 0.28,
    launchYear: 2027, launched: false, orbit: "l2", archive: "MAST",
    color: { text: "text-nebula", bar: "bg-nebula", border: "border-nebula" },
  },
];

export const ARCHIVE_MISSIONS: ArchiveMissionKey[] = ["HST", "JWST", "ROMAN"];

export const profileOf = (key: MissionKey): MissionProfile => MISSIONS.find((m) => m.key === key) as MissionProfile;

export const GOALS: GoalKey[] = ["sharp", "wide", "cold", "uv", "spectrum", "history"];

/** 0 = cannot do it, 3 = what it was designed for. */
export const GOAL_SCORES: Record<GoalKey, Record<MissionKey, 0 | 1 | 2 | 3>> = {
  sharp: { SPHEREX: 0, HST: 2, JWST: 3, ROMAN: 2 },
  wide: { SPHEREX: 3, HST: 1, JWST: 1, ROMAN: 3 },
  cold: { SPHEREX: 2, HST: 0, JWST: 3, ROMAN: 1 },
  uv: { SPHEREX: 0, HST: 3, JWST: 0, ROMAN: 0 },
  spectrum: { SPHEREX: 2, HST: 2, JWST: 3, ROMAN: 1 },
  history: { SPHEREX: 1, HST: 3, JWST: 1, ROMAN: 0 },
};

export const RADIUS_CHOICES = [
  { deg: 0.0167, label: "1′" },
  { deg: 0.05, label: "3′" },
  { deg: 0.1, label: "6′" },
  { deg: 0.2, label: "12′" },
];

/** The ruler spans far ultraviolet to far infrared on a logarithmic axis. */
export const RULER_MIN_NM = 90;
export const RULER_MAX_NM = 30000;

export const nmToFraction = (nm: number) =>
  (Math.log10(nm) - Math.log10(RULER_MIN_NM)) / (Math.log10(RULER_MAX_NM) - Math.log10(RULER_MIN_NM));

export const fractionToNm = (fraction: number) =>
  RULER_MIN_NM * Math.pow(RULER_MAX_NM / RULER_MIN_NM, Math.min(1, Math.max(0, fraction)));

export const RULER_TICKS_NM = [100, 300, 1000, 3000, 10000, 30000];

export function formatWavelength(nm: number): string {
  if (nm < 1000) return `${Math.round(nm)} nm`;
  const micrometres = nm / 1000;
  return `${micrometres < 10 ? micrometres.toFixed(1) : Math.round(micrometres)} µm`;
}

/** "WFC3/UVIS" → "WFC3", "NIRCAM/IMAGE" → "NIRCAM": the key of the instrument's plain-language note. */
export const instrumentFamily = (name: string) => name.split("/")[0].replace(/[^A-Za-z0-9]/g, "").toUpperCase();

export const coversWavelength = (profile: MissionProfile, nm: number) =>
  nm >= profile.waveMinNm && nm <= profile.waveMaxNm;
