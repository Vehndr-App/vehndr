"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import GoalsAdminReminders from "./GoalsAdminReminders";
import GoalsFeaturedRings from "./GoalsFeaturedRings";
import GoalsManualFeaturedRings from "./GoalsManualFeaturedRings";
import GoalsYearDots from "./GoalsYearDots";
import { normalizeGoalsColor } from "./goalsPalette";
import {
  formatGoalsDate,
  formatGoalsWeekRange,
  getFeaturedRings,
  getGoalsWorkspace,
  listAdminGoalItems,
  listFocusAreas,
  listVisionBoardTiles,
} from "../../services/goals";

export default function GoalsHome({ context, basePath }) {
  const [workspace, setWorkspace] = useState(null);
  const [focusAreas, setFocusAreas] = useState([]);
  const [featuredRings, setFeaturedRings] = useState([]);
  const [visionTiles, setVisionTiles] = useState([]);
  const [adminItems, setAdminItems] = useState([]);
  const [error, setError] = useState("");

  function loadStage2Extras(stage2Ready) {
    if (!stage2Ready) return;
    getFeaturedRings(context)
      .then((res) => {
        const rings = (res.featuredRings || []).filter((r) => r.goal && r.goal.id);
        setFeaturedRings(rings);
      })
      .catch(() => setFeaturedRings([]));
    listVisionBoardTiles(context)
      .then((res) => setVisionTiles(res.tiles || []))
      .catch(() => setVisionTiles([]));
    if (context === "admin") {
      listAdminGoalItems(context)
        .then((res) => setAdminItems(res.adminItems || []))
        .catch(() => setAdminItems([]));
    }
  }

  useEffect(() => {
    getGoalsWorkspace(context)
      .then((ws) => {
        setWorkspace(ws);
        if (ws.setupCompleted) {
          loadStage2Extras(ws.stage2Ready);
          return listFocusAreas(context).then((res) =>
            setFocusAreas(
              (res.focusAreas || []).map((a) => ({
                ...a,
                color: normalizeGoalsColor(a.color, a.name),
              }))
            )
          );
        }
        return null;
      })
      .catch((err) => {
        const msg = err?.message || "";
        if (err?.status === 500 || msg.includes("500")) {
          setWorkspace({ setupCompleted: false, schemaPending: true, yearProgress: {} });
          return;
        }
        setError(msg || "Could not load goals.");
      });
  }, [context]);

  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (!workspace) return <p className="text-sm text-[#28231e]/60">Loading goals…</p>;

  const dbPending = workspace.schemaPending === true;
  const dateLabel = formatGoalsDate(workspace.today, workspace.timeZone);
  const weekly = workspace.weeklyActions || {};
  const stage2Ready = workspace.stage2Ready === true;

  if (!workspace.setupCompleted) {
    return (
      <div className="space-y-4">
        {dateLabel ? <p className="text-sm text-[#28231e]/60">{dateLabel}</p> : null}
        {dbPending ? (
          <div className="rounded-[20px] border border-[#ffc24b]/40 bg-[#fff8eb] px-4 py-3">
            <p className="text-sm text-[#28231e]/85">
              The Goals database on the server is still updating. You can open setup to look around—if saving fails, wait a
              few minutes and try again.
            </p>
          </div>
        ) : null}
        <div className="rounded-[20px] bg-white p-6 shadow-sm">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Welcome</p>
          <h1 className="mt-1 font-display text-2xl font-bold">Your goals space</h1>
          <p className="mt-2 text-sm text-[#28231e]/80">
            Pick six focus areas and today&apos;s little goals. Nothing saves until you confirm.
          </p>
          <Link
            href={`${basePath}/setup`}
            className="mt-5 inline-block rounded-full bg-[#ff4bb1] px-6 py-2.5 text-sm font-semibold text-white"
          >
            Start setup
          </Link>
        </div>
      </div>
    );
  }

  const p = workspace.yearProgress || {};

  return (
    <div className="space-y-4">
      {dateLabel ? <p className="text-sm text-[#28231e]/60">Today: {dateLabel}</p> : null}

      {stage2Ready ? (
        <div className="rounded-[20px] bg-white p-5 shadow-sm">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Weekly actions</p>
          <p className="mt-1 font-display text-2xl font-bold">{weekly.completedCount ?? 0} completed</p>
          <p className="text-sm text-[#28231e]/65">
            Little goals checked off this week.
          </p>
          <p className="mt-1 text-xs font-medium text-[#28231e]/55">
            {formatGoalsWeekRange(
              weekly.weekStart,
              weekly.weekEnd,
              weekly.timeZone || workspace.timeZone
            )}
          </p>
        </div>
      ) : null}

      <div className="rounded-[20px] bg-white p-6 shadow-sm">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">My year so far</p>
        <p className="mt-2 font-display text-3xl font-bold">{p.completedCount ?? 0} little goals</p>
        <GoalsYearDots completedCount={p.completedCount} ringPercentage={p.ringPercentage} />
        {featuredRings.some((r) => r.goal) ? (
          <GoalsManualFeaturedRings rings={featuredRings} focusAreas={focusAreas} />
        ) : (
          <GoalsFeaturedRings focusAreas={focusAreas} focusAreaCounts={p.focusAreaCounts || {}} />
        )}
        {stage2Ready ? (
          <Link
            href={`${basePath}/featured`}
            className="mt-3 inline-block text-xs font-semibold text-[#ff4bb1] underline"
          >
            Choose three featured rings
          </Link>
        ) : null}
      </div>

      {stage2Ready ? (
        <div className="rounded-[20px] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Vision board</p>
            <Link href={`${basePath}/vision`} className="text-xs font-semibold text-[#ff4bb1] underline">
              Open
            </Link>
          </div>
          {visionTiles.length === 0 ? (
            <p className="mt-2 text-sm text-[#28231e]/60">Add text tiles for what you want this year.</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {visionTiles.slice(0, 2).map((t) => (
                <li key={t.id} className="text-sm font-medium text-[#28231e]/80">
                  {t.caption}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="text-xs text-[#28231e]/55">
          Stage 2 is waiting on the Goals database update on the server. In Heroku → vehndr-api → Activity, the latest
          deploy must be green on <strong>Release</strong>. Then refresh this page.
        </p>
      )}

      {stage2Ready && context === "admin" ? (
        <GoalsAdminReminders
          context={context}
          items={adminItems}
          basePath={basePath}
          onChange={() => loadStage2Extras(true)}
        />
      ) : null}

      <Link
        href={`${basePath}/today`}
        className="block rounded-full bg-[#ff4bb1] px-6 py-3 text-center text-sm font-semibold text-white"
      >
        Open today&apos;s six
      </Link>
      <Link href={`${basePath}/setup`} className="block text-center text-sm font-semibold text-[#28231e]/70 underline">
        Edit setup
      </Link>
    </div>
  );
}