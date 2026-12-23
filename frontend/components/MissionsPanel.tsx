"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { MirrorScaleChart, TelescopeArt } from "@/components/MissionGraphics";

const MissionsScene3D = dynamic(() => import("@/components/MissionsScene3D"), { ssr: false });
import {
  ARCHIVE_MISSIONS,
  GOALS,
  GOAL_SCORES,
  MISSIONS,
  RADIUS_CHOICES,
  RULER_TICKS_NM,
  coversWavelength,
  formatWavelength,
  fractionToNm,
  instrumentFamily,
  nmToFraction,
  profileOf,
  type GoalKey,
  type MissionKey,
} from "@/lib/missions";
import type { MissionCoverage, MissionInstrument, MissionsResponse } from "@/lib/types";

type Live = { kind: "loading" } | { kind: "error" } | { kind: "ready"; data: MissionsResponse };

const SLIDER_STEPS = 1000;

/** Share of a log-scaled bar: the biggest value of the set fills the bar. */
const logShare = (value: number, min: number, max: number) =>
  Math.max(4, Math.round(((Math.log10(value) - Math.log10(min)) / (Math.log10(max) - Math.log10(min))) * 100));

const minutes = (seconds: number | null) => (seconds == null ? "—" : `${Math.round(seconds / 60)}`);

/**
 * Hubble, Webb and Roman side by side with SPHEREx: what each one is for (interactive goal picker,
 * wavelength ruler, comparison) and what each one actually observed at this position (MAST).
 * Mounted only while its panel is open, like the NEOSSat panel.
 */
export default function MissionsPanel({ ra, dec, compact = false }: { ra: number; dec: number; compact?: boolean }) {
  const t = useTranslations("missionsPanel");
  const [live, setLive] = useState<Live>({ kind: "loading" });
  const [radius, setRadius] = useState(0.05);
  const [selected, setSelected] = useState<MissionKey>("HST");
  const [sceneSelected, setSceneSelected] = useState<MissionKey>("JWST");
  const [goal, setGoal] = useState<GoalKey | null>(null);
  const [slider, setSlider] = useState(Math.round(nmToFraction(1600) * SLIDER_STEPS));
  const [instrument, setInstrument] = useState<string | null>(null);

  const pickMission = (key: MissionKey) => {
    setSceneSelected(key);
    if (key !== "SPHEREX") setSelected(key);
  };

  useEffect(() => {
    const controller = new AbortController();
    setLive({ kind: "loading" });
    api
      .missionCoverage(ra, dec, radius, { signal: controller.signal })
      .then((data) => setLive({ kind: "ready", data }))
      .catch((e) => !(e instanceof DOMException && e.name === "AbortError") && setLive({ kind: "error" }));
    return () => controller.abort();
  }, [ra, dec, radius]);

  useEffect(() => setInstrument(null), [selected, radius, ra, dec]);

  const coverageOf = (key: MissionKey): MissionCoverage | null =>
    live.kind === "ready" ? (live.data.missions.find((m) => m.mission === key) ?? null) : null;

  const wavelengthNm = fractionToNm(slider / SLIDER_STEPS);
  const covering = MISSIONS.filter((m) => coversWavelength(m, wavelengthNm));
  const ranked = useMemo(
    () => (goal ? [...MISSIONS].sort((a, b) => GOAL_SCORES[goal][b.key] - GOAL_SCORES[goal][a.key]) : MISSIONS),
    [goal],
  );

  const chip = (active: boolean) =>
    `rounded border px-2 py-1 text-xs transition-colors ${
      active ? "border-pulse bg-pulse/20 text-starlight" : "border-line text-mutedstar hover:border-pulse hover:text-starlight"
    }`;

  return (
    <div className="space-y-5 p-3 text-xs text-mutedstar" data-testid="missions-panel">
      <p>{t("intro")}</p>

      {/* Interactive Three.js 3D view (hidden in compact sidebar to avoid duplicate WebGL canvases) */}
      {!compact && <MissionsScene3D selected={sceneSelected} onSelect={pickMission} />}

      {/* Interactive telescope gallery */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="missions-gallery">
        {MISSIONS.map((m) => {
          const isSelected = selected === m.key;
          const found = coverageOf(m.key);
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => pickMission(m.key)}
              aria-pressed={m.key !== "SPHEREX" ? isSelected : undefined}
              className={`group flex flex-col overflow-hidden rounded-lg border text-left transition-colors ${
                isSelected ? `${m.color.border} bg-panel` : "border-line bg-abyss/50 hover:border-mutedstar"
              } ${m.key === "SPHEREX" ? "cursor-default" : "cursor-pointer"}`}
            >
              <TelescopeArt mission={m.key} className="h-20 w-full transition-transform duration-200 group-hover:scale-[1.03]" />
              <div className="space-y-0.5 p-2 pt-1">
                <div className="flex items-center justify-between gap-1">
                  <span className={`font-semibold ${m.color.text}`}>{t(`missions.${m.key}.short`)}</span>
                  <span className="font-mono text-[10px] text-starlight">{`${m.apertureM} m`}</span>
                </div>
                <p className="truncate text-[10px] text-mutedstar">
                  {m.key === "SPHEREX"
                    ? `${formatWavelength(m.waveMinNm)}–${formatWavelength(m.waveMaxNm)}`
                    : found
                      ? found.error
                        ? t("goalHere.error")
                        : t("goalHere.count", { count: found.count })
                      : t("goalHere.loading")}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* 1. What do you want to do? */}
      <section aria-labelledby="missions-goal" className="space-y-2">
        <h3 id="missions-goal" className="font-semibold text-starlight">{t("goalTitle")}</h3>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="missions-goal">
          {GOALS.map((g) => (
            <button key={g} type="button" aria-pressed={goal === g} className={chip(goal === g)} onClick={() => setGoal(goal === g ? null : g)}>
              {t(`goals.${g}.label`)}
            </button>
          ))}
        </div>
        {goal ? (
          <div className="space-y-1.5" data-testid="goal-result" aria-live="polite">
            <p className="text-starlight">{t(`goals.${goal}.why`)}</p>
            <ul className="space-y-1">
              {ranked.map((m) => {
                const score = GOAL_SCORES[goal][m.key];
                const found = coverageOf(m.key);
                return (
                  <li key={m.key} className="flex items-center gap-2">
                    <button type="button" onClick={() => m.key !== "SPHEREX" && setSelected(m.key)} className={`w-20 text-left font-semibold ${m.color.text}`}>
                      {t(`missions.${m.key}.short`)}
                    </button>
                    <span className="flex gap-0.5" role="img" aria-label={t("scoreLabel", { score })}>
                      {[1, 2, 3].map((i) => (
                        <span key={i} className={`h-2 w-6 rounded-sm ${i <= score ? m.color.bar : "bg-line"}`} />
                      ))}
                    </span>
                    <span className="text-mutedstar">
                      {m.key === "SPHEREX"
                        ? t("goalHere.sphere")
                        : found
                          ? found.error
                            ? t("goalHere.error")
                            : t("goalHere.count", { count: found.count })
                          : t("goalHere.loading")}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <p>{t("goalHint")}</p>
        )}
      </section>

      {/* 2. Wavelength ruler */}
      <section aria-labelledby="missions-ruler" className="space-y-2">
        <h3 id="missions-ruler" className="font-semibold text-starlight">{t("rulerTitle")}</h3>
        <div className="relative space-y-1.5 rounded border border-line bg-abyss/50 p-2 pb-6">
          {MISSIONS.map((m) => (
            <div key={m.key} className="flex items-center gap-2">
              <span className={`w-14 shrink-0 font-semibold ${m.color.text}`}>{t(`missions.${m.key}.short`)}</span>
              <div className="relative h-3 flex-1 rounded-sm bg-line/40">
                <div
                  className={`absolute top-0 h-3 rounded-sm ${m.color.bar} ${coversWavelength(m, wavelengthNm) ? "opacity-100" : "opacity-40"}`}
                  style={{ left: `${nmToFraction(m.waveMinNm) * 100}%`, width: `${(nmToFraction(m.waveMaxNm) - nmToFraction(m.waveMinNm)) * 100}%` }}
                />
              </div>
            </div>
          ))}
          <div className="pointer-events-none absolute inset-y-2 left-[4.5rem] right-2">
            <div className="absolute inset-y-0 w-px bg-starlight" style={{ left: `${(slider / SLIDER_STEPS) * 100}%` }} />
            {RULER_TICKS_NM.map((nm) => (
              <span key={nm} className="absolute bottom-[-18px] -translate-x-1/2 font-mono text-[10px]" style={{ left: `${nmToFraction(nm) * 100}%` }}>
                {formatWavelength(nm)}
              </span>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2">
          <span className="shrink-0">{t("rulerSlider")}</span>
          <input
            type="range" min={0} max={SLIDER_STEPS} value={slider}
            onChange={(e) => setSlider(Number(e.target.value))}
            aria-valuetext={formatWavelength(wavelengthNm)}
            className="flex-1 accent-[#6f9be8]"
          />
          <b className="w-16 text-right font-mono text-starlight">{formatWavelength(wavelengthNm)}</b>
        </label>
        <p className="text-starlight" aria-live="polite" data-testid="ruler-result">
          {covering.length
            ? t("rulerCovered", { missions: covering.map((m) => t(`missions.${m.key}.short`)).join(" · ") })
            : t("rulerNone")}
        </p>
        <p>{t(`rulerBand.${wavelengthNm < 400 ? "uv" : wavelengthNm < 750 ? "visible" : wavelengthNm < 5000 ? "nearIr" : "midIr"}`)}</p>
      </section>

      {/* 3. One telescope in detail + what it saw here */}
      <section aria-labelledby="missions-detail" className="space-y-3">
        <h3 id="missions-detail" className="font-semibold text-starlight">{t("detailTitle")}</h3>
        <div className="flex flex-wrap gap-2" role="tablist" aria-labelledby="missions-detail">
          {ARCHIVE_MISSIONS.map((key) => (
            <button
              key={key} type="button" role="tab" aria-selected={selected === key} className={chip(selected === key)}
              onClick={() => setSelected(key)}
            >
              {t(`missions.${key}.name`)}
            </button>
          ))}
        </div>
        <MissionDetail mission={selected as "HST" | "JWST" | "ROMAN"} live={live} coverage={coverageOf(selected)} instrument={instrument} onInstrument={setInstrument} />
        <div className="flex flex-wrap items-center gap-2">
          <span>{t("radiusLabel")}</span>
          {RADIUS_CHOICES.map((r) => (
            <button key={r.deg} type="button" aria-pressed={radius === r.deg} className={chip(radius === r.deg)} onClick={() => setRadius(r.deg)}>
              {r.label}
            </button>
          ))}
          {live.kind === "ready" && (
            <a href={live.data.archive_url} target="_blank" rel="noopener noreferrer" className="ml-auto rounded border border-line px-2 py-1 text-starlight hover:border-pulse">
              {t("openMast")}
            </a>
          )}
        </div>
        {live.kind === "ready" && live.data.truncated && <p className="text-gold">{t("truncated")}</p>}
      </section>

      {/* 4. Side by side */}
      <section aria-labelledby="missions-compare" className="space-y-2">
        <h3 id="missions-compare" className="font-semibold text-starlight">{t("compareTitle")}</h3>
        <MirrorScaleChart
          missions={MISSIONS}
          selected={selected}
          labels={{
            SPHEREX: t("missions.SPHEREX.short"),
            HST: t("missions.HST.short"),
            JWST: t("missions.JWST.short"),
            ROMAN: t("missions.ROMAN.short"),
          }}
          onSelect={(key) => {
            if (key !== "SPHEREX") setSelected(key);
          }}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-left" data-testid="missions-compare">
            <thead>
              <tr className="text-starlight">
                <th scope="col" className="py-1 pr-2 font-semibold">{t("compare.metric")}</th>
                {MISSIONS.map((m) => (
                  <th key={m.key} scope="col" className={`px-2 py-1 font-semibold ${m.color.text}`}>{t(`missions.${m.key}.short`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <CompareRow label={t("compare.aperture")} cells={MISSIONS.map((m) => ({ key: m.key, text: `${m.apertureM} m`, share: logShare(m.apertureM, 0.1, 10), bar: m.color.bar }))} />
              <CompareRow label={t("compare.range")} cells={MISSIONS.map((m) => ({ key: m.key, text: `${formatWavelength(m.waveMinNm)}–${formatWavelength(m.waveMaxNm)}`, share: null, bar: m.color.bar }))} />
              <CompareRow label={t("compare.sharpness")} cells={MISSIONS.map((m) => ({ key: m.key, text: `${m.sharpnessArcsec}″`, share: 100 - logShare(m.sharpnessArcsec, 0.02, 10) + 4, bar: m.color.bar }))} />
              <CompareRow label={t("compare.field")} cells={MISSIONS.map((m) => ({ key: m.key, text: `${m.fovSqDeg} deg²`, share: logShare(m.fovSqDeg, 0.001, 100), bar: m.color.bar }))} />
              <CompareRow label={t("compare.launch")} cells={MISSIONS.map((m) => ({ key: m.key, text: m.launched ? `${m.launchYear}` : t("compare.planned", { year: m.launchYear }), share: null, bar: m.color.bar }))} />
              <CompareRow label={t("compare.orbit")} cells={MISSIONS.map((m) => ({ key: m.key, text: t(`orbits.${m.orbit}`), share: null, bar: m.color.bar }))} />
              <CompareRow label={t("compare.archive")} cells={MISSIONS.map((m) => ({ key: m.key, text: m.archive, share: null, bar: m.color.bar }))} />
            </tbody>
          </table>
        </div>
        <p>{t("compareNote")}</p>
      </section>
    </div>
  );
}

function CompareRow({ label, cells }: { label: string; cells: { key: string; text: string; share: number | null; bar: string }[] }) {
  return (
    <tr className="border-t border-line/60">
      <th scope="row" className="py-1 pr-2 text-left font-normal">{label}</th>
      {cells.map((c) => (
        <td key={c.key} className="px-2 py-1 align-top">
          <span className="text-starlight">{c.text}</span>
          {c.share != null && (
            <span className="mt-1 block h-1.5 rounded-sm bg-line/40">
              <span className={`block h-1.5 rounded-sm ${c.bar}`} style={{ width: `${Math.min(100, c.share)}%` }} />
            </span>
          )}
        </td>
      ))}
    </tr>
  );
}

function MissionDetail({
  mission, live, coverage, instrument, onInstrument,
}: {
  mission: "HST" | "JWST" | "ROMAN";
  live: Live;
  coverage: MissionCoverage | null;
  instrument: string | null;
  onInstrument: (name: string | null) => void;
}) {
  const t = useTranslations("missionsPanel");
  const profile = profileOf(mission);
  const chosen: MissionInstrument | undefined = coverage?.by_instrument.find((i) => i.name === instrument);
  const observations = coverage ? (instrument ? coverage.recent.filter((o) => o.instrument === instrument) : coverage.recent) : [];

  return (
    <div className={`space-y-3 rounded border ${profile.color.border} bg-deep/60 p-3`} role="tabpanel" data-testid={`mission-${mission}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <TelescopeArt mission={mission} className="h-24 w-44 shrink-0 rounded-lg border border-line/70 bg-abyss/60" />
        <p className="text-starlight">{t(`missions.${mission}.summary`)}</p>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
        {[
          [t("compare.aperture"), `${profile.apertureM} m`],
          [t("compare.range"), `${formatWavelength(profile.waveMinNm)}–${formatWavelength(profile.waveMaxNm)}`],
          [t("compare.sharpness"), `${profile.sharpnessArcsec}″`],
          [t("compare.field"), `${profile.fovSqDeg} deg²`],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className="font-mono text-starlight">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <h4 className="mb-1 font-semibold text-emerald-300">{t("goodFor")}</h4>
          <ul className="list-disc space-y-0.5 pl-4">
            {([1, 2, 3] as const).map((i) => <li key={i}>{t(`missions.${mission}.good.${i}`)}</li>)}
          </ul>
        </div>
        <div>
          <h4 className="mb-1 font-semibold text-red-300">{t("notFor")}</h4>
          <ul className="list-disc space-y-0.5 pl-4">
            {([1, 2, 3] as const).map((i) => <li key={i}>{t(`missions.${mission}.bad.${i}`)}</li>)}
          </ul>
        </div>
      </div>
      <p className="text-mutedstar">{t(`missions.${mission}.vsSphere`)}</p>

      <div className="space-y-2 border-t border-line pt-2" aria-live="polite">
        <h4 className="font-semibold text-starlight">{t("hereTitle")}</h4>
        {live.kind === "loading" && <p>{t("loading")}</p>}
        {live.kind === "error" && <p className="text-pulse">{t("error")}</p>}
        {live.kind === "ready" && coverage?.error && <p className="text-pulse">{t("missionError")}</p>}
        {live.kind === "ready" && coverage && !coverage.error && coverage.count === 0 && (
          <p className="text-starlight" data-testid="mission-none">
            {t("none", { radius: live.data.radius_deg })} {mission === "ROMAN" && t("romanNote")}
          </p>
        )}
        {live.kind === "ready" && coverage && !coverage.error && coverage.count > 0 && (
          <>
            <p className="text-starlight" data-testid="mission-summary">
              {t("found", { count: coverage.count, first: coverage.first_date ?? "", last: coverage.last_date ?? "", radius: live.data.radius_deg })}
            </p>
            {coverage.exclusive_count > 0 && (
              <p>{t("rights", { open: coverage.public_count, held: coverage.exclusive_count })}</p>
            )}
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("instrumentsLabel")}>
              {coverage.by_instrument.map((i) => (
                <button key={i.name} type="button" aria-pressed={instrument === i.name} className={`rounded border px-2 py-1 ${instrument === i.name ? "border-pulse bg-pulse/20 text-starlight" : "border-line hover:border-pulse"}`} onClick={() => onInstrument(instrument === i.name ? null : i.name)}>
                  {i.name} <b className="font-mono">{i.count}</b>
                </button>
              ))}
            </div>
            {chosen && <InstrumentCard info={chosen} />}
            <ul className="grid gap-2 sm:grid-cols-2" data-testid="mission-observations">
              {observations.map((o) => (
                <li key={o.obs_id} className="flex gap-2 rounded border border-line p-2">
                  {o.preview_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={o.preview_url} alt={t("previewAlt", { id: o.obs_id })} loading="lazy" className="h-14 w-14 shrink-0 rounded object-cover" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-mono text-starlight">{o.obs_id}</p>
                    <p className="truncate">{o.instrument} · {o.filters || "—"}</p>
                    <p>{o.date ?? "—"} · {t("exposure", { minutes: minutes(o.exposure_s) })}</p>
                    <p className={o.public ? "text-emerald-300" : "text-gold"}>
                      {o.public ? t("public") : t("held", { date: o.release_date ?? "—" })}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            {observations.length === 0 && <p>{t("noneForInstrument")}</p>}
          </>
        )}
      </div>
    </div>
  );
}

const INSTRUMENT_KEYS = new Set([
  "ACS", "WFC3", "STIS", "COS", "WFPC2", "NICMOS", "NIRCAM", "NIRSPEC", "MIRI", "NIRISS", "WFI",
]);
const PRODUCT_KEYS = new Set(["image", "spectrum", "cube", "timeseries", "measurements"]);

function InstrumentCard({ info }: { info: MissionInstrument }) {
  const t = useTranslations("missionsPanel");
  const rawFamily = instrumentFamily(info.name);
  const familyKey = INSTRUMENT_KEYS.has(rawFamily)
    ? (`instruments.${rawFamily}` as Parameters<typeof t>[0])
    : "instruments.generic";
  const products = Object.entries(info.products).sort((a, b) => b[1] - a[1]);
  return (
    <div className="space-y-1 rounded border border-line bg-abyss/50 p-2" data-testid="instrument-card">
      <p className="text-starlight">{t(familyKey)}</p>
      <p>
        {info.wave_min_nm && info.wave_max_nm
          ? t("instrumentRange", { range: `${formatWavelength(info.wave_min_nm)}–${formatWavelength(info.wave_max_nm)}` })
          : t("instrumentNoRange")}
      </p>
      <p>
        {t("instrumentProducts", {
          products: products
            .map(([kind, n]) => `${PRODUCT_KEYS.has(kind) ? t(`products.${kind}` as Parameters<typeof t>[0]) : kind} ${n}`)
            .join(", "),
        })}
      </p>
      {info.filters.length > 0 && <p>{t("instrumentFilters", { filters: info.filters.join(", ") })}</p>}
      <p>{t("instrumentTime", { hours: info.exposure_hours, first: info.first_date ?? "—", last: info.last_date ?? "—" })}</p>
    </div>
  );
}
