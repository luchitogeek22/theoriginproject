"use client";

/** LIVING SKY — celestial exploration wired to live archive queries & docked interactive modules. */

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useFormatter, useTranslations } from "next-intl";
import {
  Activity,
  BookOpen,
  ChevronRight,
  Clock,
  Loader2,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Sparkles,
  Telescope,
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

type SideTab = "results" | "missions" | "candidates" | "copilot" | "journal";

export default function LivingSky() {
  const t = useTranslations("livingSkyPage");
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
  const [canvasMode, setCanvasMode] = useState<"sphere" | "cosmic">("sphere");

  // Inline candidates loader (only fetches when the Candidates tab is opened).
  const [apiCandidates, setApiCandidates] = useState<Candidate[] | null>(null);
  const [candLoading, setCandLoading] = useState(false);
  const [candError, setCandError] = useState("");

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

  const openModule = (next: SideTab) => {
    setTab(next);
    setPanelOpen(true);
  };

  const observations = search?.items ?? [];

  const dockItems: { id: SideTab; label: string; icon: React.ReactNode }[] = [
    { id: "results", label: t("tabResults"), icon: <Search size={15} /> },
    { id: "missions", label: t("tabMissions"), icon: <Telescope size={15} /> },
    { id: "candidates", label: t("tabCandidates"), icon: <Sparkles size={15} /> },
    { id: "copilot", label: t("tabCopilot"), icon: <Activity size={15} /> },
    { id: "journal", label: t("tabJournal"), icon: <BookOpen size={15} /> },
  ];

  return (
    <div className="flex h-full">
      <div className="relative min-w-0 flex-1">
        {canvasMode === "sphere" ? (
          <SkyView observations={observations} onSelectObservation={setDetail} />
        ) : (
          <CosmicScope3D />
        )}

        {/* Top-left canvas mode switcher */}
        <div className="absolute left-3 top-3 z-20 flex gap-1 rounded-lg border border-line bg-abyss/85 p-1 backdrop-blur">
          <button
            type="button"
            onClick={() => setCanvasMode("sphere")}
            aria-pressed={canvasMode === "sphere"}
            className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
              canvasMode === "sphere" ? "bg-pulse text-starlight" : "text-mutedstar hover:text-starlight"
            }`}
          >
            {t("viewSphere")}
          </button>
          <button
            type="button"
            onClick={() => setCanvasMode("cosmic")}
            aria-pressed={canvasMode === "cosmic"}
            className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
              canvasMode === "cosmic" ? "bg-pulse text-starlight" : "text-mutedstar hover:text-starlight"
            }`}
          >
            {t("viewCosmic")}
          </button>
        </div>

        {/* Left-side floating module dock (Solar System Scope-style quick access without leaving the canvas) */}
        <nav
          aria-label={t("tabResults")}
          className="absolute left-3 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-1.5 rounded-xl border border-line bg-abyss/85 p-1.5 backdrop-blur"
        >
          {dockItems.map((item) => {
            const active = panelOpen && tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openModule(item.id)}
                title={item.label}
                aria-label={item.label}
                aria-pressed={active}
                className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                  active
                    ? "border-pulse bg-pulse/25 text-starlight"
                    : "border-transparent text-mutedstar hover:border-line hover:bg-panel hover:text-starlight"
                }`}
              >
                {item.icon}
              </button>
            );
          })}
          <div className="my-0.5 h-px bg-line/70" />
          <button
            type="button"
            onClick={() => router.push("/time-explorer")}
            title={t("openExplorer")}
            aria-label={t("openExplorer")}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-mutedstar hover:border-line hover:bg-panel hover:text-starlight"
          >
            <Clock size={15} />
          </button>
        </nav>
      </div>

      {panelOpen ? (
        <aside className="flex w-[340px] shrink-0 flex-col border-l border-line bg-deep/80 lg:w-[390px]">
          <div className="flex items-center justify-between gap-1 border-b border-line px-2 py-2">
            <div className="flex flex-wrap gap-1 text-[11px]">
              {dockItems.map((item) => (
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
              <CopilotPanel />
            </div>
          )}

          {tab === "missions" && (
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-1">
              {target ? (
                <MissionsPanel ra={target.ra_deg} dec={target.dec_deg} />
              ) : (
                <div className="space-y-2 p-3 text-xs text-mutedstar">
                  <SearchBar compact />
                  <p>{t("missionsNoTarget")}</p>
                </div>
              )}
            </div>
          )}

          {tab === "candidates" && (
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-3 text-xs text-mutedstar">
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
                </div>
              ) : (
                <p>{t("journalEmpty")}</p>
              )}
              <div className="mt-3 flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => router.push("/journal")}
                  className="w-full rounded border border-line px-2 py-1.5 text-[11px] text-starlight hover:border-pulse"
                >
                  {t("journalOpenFull")}
                </button>
                <button
                  type="button"
                  onClick={() => router.push("/spectral-lab")}
                  className="w-full rounded border border-line px-2 py-1.5 text-[11px] text-starlight hover:border-pulse"
                >
                  {t("openSpectral")}
                </button>
              </div>
            </div>
          )}

          {tab === "results" && (
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-3">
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
                  <button
                    onClick={() => requestFocus(target.ra_deg, target.dec_deg)}
                    className="mt-1 text-pulse hover:underline"
                  >
                    {t("centerSphere")}
                  </button>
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
              onClick={() => router.push("/time-explorer")}
              disabled={selected.length === 0}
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
