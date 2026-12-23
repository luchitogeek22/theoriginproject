"use client";

/** LIVING SKY — all-in-one, kid-friendly interactive observatory without leaving the 3D universe. */

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import {
  ChevronRight,
  Loader2,
  PanelRightClose,
  PanelRightOpen,
  Save,
  Search,
  X,
} from "lucide-react";
import SkyView from "@/components/SkyView";
import SearchBar from "@/components/SearchBar";
import CopilotPanel from "@/components/CopilotPanel";
import { useRouter } from "@/i18n/navigation";
import { api } from "@/lib/api";
import { mjdToDate } from "@/lib/coords";
import { useErrorText } from "@/lib/errors";
import { useResearch } from "@/lib/store";
import type { Candidate, Observation } from "@/lib/types";

const CosmicScope3D = dynamic(() => import("@/components/CosmicScope3D"), { ssr: false });
const MissionsPanel = dynamic(() => import("@/components/MissionsPanel"), { ssr: false });
const SpectrumPanel = dynamic(() => import("@/components/SpectrumPanel"), { ssr: false });

type SideTab = "results" | "missions" | "spectrum" | "candidates" | "copilot" | "journal";
type CanvasMode = "sphere" | "solar" | "galaxy";

interface OverlayTarget {
  name: string;
  ra: number;
  dec: number;
  mode: string;
}

const QUICK_TARGETS: (OverlayTarget & { blurbKey: "barnard" | "epsilon" | "wise" | "rw" | "r_draconis" })[] = [
  { name: "Barnard's Star", ra: 269.452077, dec: 4.693365, mode: "motion", blurbKey: "barnard" },
  { name: "Epsilon Indi B", ra: 331.044147, dec: -56.782844, mode: "motion", blurbKey: "epsilon" },
  { name: "WISE 0855", ra: 133.818908, dec: -7.247048, mode: "motion", blurbKey: "wise" },
  { name: "RW Aurigae", ra: 76.956526, dec: 30.401438, mode: "brightness", blurbKey: "rw" },
  { name: "R Draconis", ra: 248.167611, dec: 66.754979, mode: "brightness", blurbKey: "r_draconis" },
];

export default function LivingSky() {
  const t = useTranslations("livingSkyPage");
  const locale = useLocale();
  const format = useFormatter();
  const errorText = useErrorText();
  const router = useRouter();
  const { mode, target, search, setSearch, selected, cutouts, candidates: sessionCandidates, toggleSelected, requestFocus } = useResearch();

  const [radius, setRadius] = useState(12);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState<Observation | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [tab, setTab] = useState<SideTab>("results");
  const [canvasMode, setCanvasMode] = useState<CanvasMode>("sphere");
  const [overlayTarget, setOverlayTarget] = useState<OverlayTarget | null>(null);

  // Inline candidates loader (only fetches when the Candidates tab is opened).
  const [apiCandidates, setApiCandidates] = useState<Candidate[] | null>(null);
  const [candLoading, setCandLoading] = useState(false);
  const [candError, setCandError] = useState("");

  // Inline journal save state.
  const [savingJournal, setSavingJournal] = useState(false);
  const [journalMsg, setJournalMsg] = useState("");
  const [journalIsError, setJournalIsError] = useState(false);

  useEffect(() => {
    if (tab !== "candidates") return;
    let cancelled = false;
    setCandLoading(true);
    setCandError("");
    api
      .candidates(30)
      .then((list) => !cancelled && setApiCandidates(list))
      .catch(() => !cancelled && setCandError(t("candidatesError")))
      .finally(() => !cancelled && setCandLoading(false));
    return () => {
      cancelled = true;
    };
  }, [tab, t]);

  const requery = async () => {
    if (!target || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.searchObservations({
        ra_deg: target.ra_deg,
        dec_deg: target.dec_deg,
        radius_arcmin: radius,
      });
      setSearch(res);
    } catch (e) {
      setError(errorText(e, t("archiveQueryFailed")));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveJournal = async () => {
    if (!target || savingJournal) return;
    setSavingJournal(true);
    setJournalMsg("");
    setJournalIsError(false);
    try {
      await api.saveResearch({
        title: `${target.name} — Living Sky`,
        target_name: target.name,
        ra_deg: target.ra_deg,
        dec_deg: target.dec_deg,
        payload: {
          selected_observations: selected.map((o) => o.obs_id),
          cutouts: cutouts.length,
          candidates: sessionCandidates.length,
          source: "living-sky",
        },
      });
      setJournalMsg(t("journalSaved"));
    } catch {
      setJournalIsError(true);
      setJournalMsg(t("journalError"));
    } finally {
      setSavingJournal(false);
    }
  };

  const observations = search?.items ?? [];

  const tabs: { id: SideTab; label: string }[] = [
    { id: "results", label: t("tabResults") },
    { id: "missions", label: t("tabMissions") },
    { id: "spectrum", label: t("tabSpectrum") },
    { id: "candidates", label: t("tabCandidates") },
    { id: "copilot", label: t("tabCopilot") },
    { id: "journal", label: t("tabJournal") },
  ];

  const modeBtn = (id: CanvasMode, label: string) => (
    <button
      key={id}
      type="button"
      onClick={() => setCanvasMode(id)}
      aria-pressed={canvasMode === id}
      className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
        canvasMode === id ? "bg-pulse text-starlight" : "text-mutedstar hover:text-starlight"
      }`}
    >
      {label}
    </button>
  );

  const kidTip = (
    <p className="mb-2.5 rounded-lg border border-pulse/30 bg-pulse/10 px-2.5 py-1.5 text-[11px] leading-snug text-starlight/95">
      {t(`kidTips.${tab}`)}
    </p>
  );

  const activeRa = overlayTarget?.ra ?? target?.ra_deg ?? null;
  const activeDec = overlayTarget?.dec ?? target?.dec_deg ?? null;

  return (
    <div className="flex h-full">
      <div className="relative min-w-0 flex-1">
        {canvasMode === "sphere" ? (
          <SkyView observations={observations} onSelectObservation={setDetail} />
        ) : (
          <CosmicScope3D
            scale={canvasMode}
            onScaleChange={(next) => setCanvasMode(next)}
            onOpenTarget={(tgt) => setOverlayTarget(tgt)}
          />
        )}

        {/* Single unified 3-way view selector */}
        <div className="absolute left-3 top-3 z-20 flex gap-1 rounded-lg border border-line bg-abyss/85 p-1 backdrop-blur">
          {modeBtn("sphere", t("viewSphere"))}
          {modeBtn("solar", t("viewSolar"))}
          {modeBtn("galaxy", t("viewGalaxy"))}
        </div>

        {/* All-in-one floating Time Explorer overlay (stays inside Living Sky over the 3D universe) */}
        {overlayTarget && (
          <div className="absolute inset-3 z-30 flex flex-col overflow-hidden rounded-xl border border-pulse/50 bg-abyss/95 shadow-2xl backdrop-blur">
            <div className="flex items-center justify-between border-b border-line bg-deep px-3 py-2">
              <p className="text-xs font-semibold text-starlight">
                {t("timeOverlayTitle", { name: overlayTarget.name })}
              </p>
              <button
                type="button"
                onClick={() => setOverlayTarget(null)}
                className="flex items-center gap-1 rounded border border-line px-2 py-1 text-[11px] text-starlight hover:border-pulse"
              >
                <X size={13} />
                {t("closeOverlay")}
              </button>
            </div>
            <iframe
              title={overlayTarget.name}
              src={`/${locale}/time-explorer?ra=${overlayTarget.ra.toFixed(6)}&dec=${overlayTarget.dec.toFixed(6)}&fov=6&mode=${overlayTarget.mode}&name=${encodeURIComponent(overlayTarget.name)}&embed=1`}
              className="h-full w-full flex-1 border-0 bg-abyss"
            />
          </div>
        )}
      </div>

      {panelOpen ? (
        <aside className="flex w-[340px] shrink-0 flex-col border-l border-line bg-deep/80 lg:w-[400px]">
          <div className="flex items-center justify-between gap-1 border-b border-line px-2 py-2">
            <div className="flex flex-wrap gap-1 text-[11px]">
              {tabs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`rounded px-2 py-1 transition-colors ${
                    tab === item.id ? "bg-panel font-semibold text-pulse" : "text-mutedstar hover:text-starlight"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button onClick={() => setPanelOpen(false)} aria-label={t("hidePanel")} className="shrink-0 text-mutedstar hover:text-starlight">
              <PanelRightClose size={15} />
            </button>
          </div>

          {tab === "copilot" && (
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-3">
              {kidTip}
              <CopilotPanel />
            </div>
          )}

          {tab === "missions" && (
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-2">
              <div className="px-1">{kidTip}</div>
              {activeRa !== null && activeDec !== null ? (
                <MissionsPanel ra={activeRa} dec={activeDec} compact />
              ) : (
                <div className="space-y-2 p-2 text-xs text-mutedstar">
                  <SearchBar compact />
                  <p>{t("missionsNoTarget")}</p>
                </div>
              )}
            </div>
          )}

          {tab === "spectrum" && (
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-3">
              {kidTip}
              {activeRa !== null && activeDec !== null ? (
                <SpectrumPanel ra={activeRa} dec={activeDec} />
              ) : (
                <div className="space-y-2 text-xs text-mutedstar">
                  <SearchBar compact />
                  <p>{t("spectrumNoTarget")}</p>
                </div>
              )}
            </div>
          )}

          {tab === "candidates" && (
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-3 text-xs text-mutedstar">
              {kidTip}
              {candLoading && <p>{t("candidatesLoading")}</p>}
              {candError && <p className="text-red-300">{candError}</p>}
              {!candLoading && !candError && apiCandidates && apiCandidates.length === 0 && (
                <p>{t("candidatesEmpty")}</p>
              )}
              {!candLoading && !candError && apiCandidates && apiCandidates.length > 0 && (
                <ul className="space-y-1.5">
                  {apiCandidates.map((c) => (
                    <li key={c.id} className="rounded border border-line bg-panel/60 p-2">
                      <p className="font-semibold text-starlight">{`#${c.id} · ${c.kind}`}</p>
                      <p className="font-mono text-[11px] text-mutedstar">
                        {`${c.ra_deg.toFixed(4)}°, ${c.dec_deg.toFixed(4)}°`}
                      </p>
                      <p className="text-[11px] text-mutedstar">{c.quality}</p>
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                onClick={() => router.push("/candidates")}
                className="mt-3 w-full rounded border border-line px-2 py-1.5 text-[11px] text-starlight hover:border-pulse"
              >
                {t("candidatesOpenAll")}
              </button>
            </div>
          )}

          {tab === "journal" && (
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-3 text-xs text-mutedstar">
              {kidTip}
              {target ? (
                <div className="space-y-2 rounded border border-line bg-panel/60 p-2.5">
                  <p className="font-semibold text-starlight">{target.name}</p>
                  <p className="font-mono text-[11px]">
                    {`${target.ra_deg.toFixed(5)}°, ${target.dec_deg.toFixed(5)}° · ${target.frame}/${target.epoch}`}
                  </p>
                  <p className="text-starlight">
                    {t("journalSummary", {
                      selected: selected.length,
                      cutouts: cutouts.length,
                      candidates: sessionCandidates.length,
                    })}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleSaveJournal()}
                    disabled={savingJournal}
                    className="flex w-full items-center justify-center gap-1.5 rounded bg-pulse px-2.5 py-1.5 text-[11px] font-semibold text-starlight hover:brightness-110 disabled:opacity-50"
                  >
                    {savingJournal ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                    {savingJournal ? t("journalSaving") : t("saveJournal")}
                  </button>
                  {journalMsg && (
                    <p className={journalIsError ? "text-red-300" : "text-emerald-300"}>{journalMsg}</p>
                  )}
                </div>
              ) : (
                <p>{t("journalEmpty")}</p>
              )}
              <button
                type="button"
                onClick={() => router.push("/journal")}
                className="mt-3 w-full rounded border border-line px-2 py-1.5 text-[11px] text-starlight hover:border-pulse"
              >
                {t("journalOpenFull")}
              </button>
            </div>
          )}

          {tab === "results" && (
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-3">
              {kidTip}
              <SearchBar compact />
              {target && (
                <div className="mt-2 rounded border border-line bg-panel/60 p-2 text-[11px]">
                  <p className="font-semibold text-starlight">{target.name}</p>
                  <p className="text-mutedstar">
                    {target.ra_deg.toFixed(5)}°, {target.dec_deg.toFixed(5)}° · {target.frame}/{target.epoch}
                  </p>
                  <p className="text-mutedstar/70">
                    {t("resolvedBy", { resolver: target.resolver || "—" })}
                    {target.catalog_id ? ` · ${target.catalog_id}` : ""}
                  </p>
                  {target.warning && <p className="text-gold">{target.warning}</p>}
                  {canvasMode === "sphere" && (
                    <button
                      onClick={() => requestFocus(target.ra_deg, target.dec_deg)}
                      className="mt-1 text-pulse hover:underline"
                    >
                      {t("centerSphere")}
                    </button>
                  )}
                </div>
              )}

              <div className="mt-2 flex items-center gap-2 text-[11px] text-mutedstar">
                <label className="flex items-center gap-1">
                  {t("radius")}
                  <input
                    type="range"
                    min={2}
                    max={60}
                    value={radius}
                    onChange={(e) => setRadius(Number(e.target.value))}
                    className="w-20"
                    aria-label={t("radiusAria")}
                  />
                  {radius}′
                </label>
                <button
                  onClick={() => void requery()}
                  disabled={!target || busy}
                  className="flex items-center gap-1 rounded border border-line px-2 py-1 hover:border-pulse disabled:opacity-40"
                >
                  {busy ? <Loader2 size={12} className="animate-spin" /> : <Search size={12} />}
                  {t("query")}
                </button>
              </div>
              {error && <p className="mt-1 text-[11px] text-red-300">{error}</p>}

              {search && (
                <p className="mt-2 text-[11px] text-mutedstar">
                  {search.count === 0
                    ? t("noObservations")
                    : t("summary", {
                        count: search.count,
                        date: format.dateTime(new Date(search.queried_at), { dateStyle: "medium", timeStyle: "medium" }),
                        cached: search.cached ? "yes" : "no",
                      })}
                </p>
              )}
              {search?.warnings.map((w, i) => (
                <p key={i} className="mt-1 text-[11px] text-gold">{w}</p>
              ))}

              {observations.length === 0 ? (
                <div className="mt-4 space-y-1.5 border-t border-line/60 pt-3">
                  <p className="text-[11px] font-semibold text-starlight">{t("quickTargets")}</p>
                  {QUICK_TARGETS.map((qt) => (
                    <button
                      key={qt.name}
                      type="button"
                      onClick={() => setOverlayTarget(qt)}
                      className="flex w-full flex-col gap-0.5 rounded-lg border border-line bg-panel/45 px-2.5 py-2 text-left transition-colors hover:border-pulse"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-starlight">{qt.name}</span>
                        <span className="font-mono text-[10px] text-mutedstar">
                          {`${qt.ra.toFixed(1)}°, ${qt.dec.toFixed(1)}°`}
                        </span>
                      </div>
                      <span className="text-[10px] text-mutedstar">{t(`quickBlurbs.${qt.blurbKey}`)}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <ul className="mt-2 flex flex-col gap-1.5">
                  {observations.map((o, i) => {
                    const isSel = selected.some((s) => s.id === o.id && s.obs_id === o.obs_id);
                    return (
                      <li key={`${o.obs_id}-${i}`}>
                        <button
                          onClick={() => toggleSelected(o)}
                          className={`w-full rounded border p-2 text-left text-[11px] transition-colors ${
                            isSel ? "border-pulse bg-panel" : "border-line bg-deep hover:border-pulse/50"
                          }`}
                        >
                          <p className="truncate font-medium text-starlight">{o.obs_id || t("noObsId")}</p>
                          <p className="text-mutedstar">
                            {o.collection} · {o.date_obs || mjdToDate(o.t_min_mjd)}
                            {mode === "investigate" && ` · det ${o.detector || "—"} · ${o.band || "—"}`}
                          </p>
                          {mode === "investigate" && (
                            <p className="truncate text-mutedstar/70">{o.access_url}</p>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {detail && (
                <div className="mt-2 rounded border border-gold/50 bg-panel/60 p-2 text-[11px]">
                  <p className="font-semibold text-starlight">{t("detailTitle")}</p>
                  <p className="text-mutedstar">{detail.obs_id}</p>
                  <p className="text-mutedstar">{detail.collection} · {detail.date_obs || mjdToDate(detail.t_min_mjd)}</p>
                  <p className="text-mutedstar">
                    {t("detailMeta", {
                      detector: detail.detector || "—",
                      band: detail.band || "—",
                      type: detail.dataproduct_type || "—",
                    })}
                  </p>
                  {detail.ra_deg !== null && (
                    <button
                      onClick={() => requestFocus(detail.ra_deg as number, detail.dec_deg as number)}
                      className="mt-1 text-pulse hover:underline"
                    >
                      {t("centerFootprint")}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="border-t border-line p-2">
            <button
              onClick={() =>
                target
                  ? setOverlayTarget({ name: target.name, ra: target.ra_deg, dec: target.dec_deg, mode: "motion" })
                  : router.push("/time-explorer")
              }
              disabled={selected.length === 0 && !target}
              className="flex w-full items-center justify-center gap-1 rounded bg-pulse px-3 py-2 text-xs font-bold text-starlight hover:brightness-110 disabled:opacity-40"
            >
              {t("startInvestigation", { count: selected.length })} <ChevronRight size={14} />
            </button>
            {selected.length === 1 && (
              <p className="mt-1 text-center text-[10px] text-mutedstar">{t("compareHint")}</p>
            )}
          </div>
        </aside>
      ) : (
        <button
          onClick={() => setPanelOpen(true)}
          aria-label={t("showPanel")}
          className="border-l border-line bg-deep/70 px-1.5 text-mutedstar hover:text-starlight"
        >
          <PanelRightOpen size={15} />
        </button>
      )}
    </div>
  );
}
