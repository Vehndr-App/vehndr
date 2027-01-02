"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import DailyLittleGoalsManager from "./DailyLittleGoalsManager";
import GoalsAdminReminders from "./GoalsAdminReminders";
import GoalsManualFeaturedRings from "./GoalsManualFeaturedRings";
import GoalsYearRingHero from "./GoalsYearRingHero";
import { colorForFocusArea, normalizeGoalsColor } from "./goalsPalette";
import { splitProgressDisplay } from "./goalsBigGoalUnits";
import {
  formatGoalsDate,
  formatGoalsWeekRange,
  getFeaturedRings,
  getGoalsBalance,
  getGoalsWorkspace,
  listAdminGoalItems,
  listDailyLittleGoals,
  listFocusAreas,
  listGoals,
  listHabits,
  listVisionBoardTiles,
} from "../../services/goals";

function progressPct(goal) {
  const t = Number(goal?.targetValue) || 0;
  const c = Number(goal?.currentValue) || 0;
  if (t <= 0) return 0;
  return Math.min(100, Math.round((c / t) * 100));
}

export default function GoalsHome({ context, basePath }) {
  const [workspace, setWorkspace] = useState(null);
  const [focusAreas, setFocusAreas] = useState([]);
  const [todayItems, setTodayItems] = useState([]);
  const [todayLoading, setTodayLoading] = useState(true);
  const [featuredRings, setFeaturedRings] = useState([]);
  const [bigGoals, setBigGoals] = useState([]);
  const [visionTiles, setVisionTiles] = useState([]);
  const [habits, setHabits] = useState([]);
  const [balance, setBalance] = useState(null);
  const [adminItems, setAdminItems] = useState([]);
  const [error, setError] = useState("");
  const refreshWorkspace = useCallback(() => {
    getGoalsWorkspace(context).then(setWorkspace).catch(() => {});
  }, [context]);

  const loadToday = useCallback(() => {
    setTodayLoading(true);
    return listDailyLittleGoals(context)
      .then((res) => setTodayItems(res.dailyLittleGoals || []))
      .finally(() => setTodayLoading(false));
  }, [context]);

  const loadStage2Extras = useCallback(
    (stage2Ready) => {
      if (!stage2Ready) return;
      getFeaturedRings(context)
        .then((res) => setFeaturedRings((res.featuredRings || []).filter((r) => r.goal?.id)))
        .catch(() => setFeaturedRings([]));
      listVisionBoardTiles(context)
        .then((res) => setVisionTiles(res.tiles || []))
        .catch(() => setVisionTiles([]));
      listGoals(context)
        .then((res) => setBigGoals((res.goals || []).slice(0, 4)))
        .catch(() => setBigGoals([]));
      listHabits(context)
        .then((res) => setHabits((res.habits || []).slice(0, 4)))
        .catch(() => setHabits([]));
      getGoalsBalance(context)
        .then((res) => setBalance(res))
        .catch(() => setBalance(null));
      if (context === "admin") {
        listAdminGoalItems(context)
          .then((res) => setAdminItems(res.adminItems || []))
          .catch(() => setAdminItems([]));
      }
    },
    [context]
  );

  useEffect(() => {
    getGoalsWorkspace(context)
      .then((ws) => {
        setWorkspace(ws);
        if (ws.setupCompleted) {
          loadStage2Extras(ws.stage2Ready);
          loadToday();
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
  }, [context, loadStage2Extras, loadToday]);

  function onYearProgress(yp) {
    if (yp) {
      setWorkspace((ws) =>
        ws
          ? {
              ...ws,
              yearProgress: {
                ...(ws.yearProgress || {}),
                completedCount: yp.completedCount ?? ws.yearProgress?.completedCount,
                ringPercentage: yp.ringPercentage ?? ws.yearProgress?.ringPercentage,
                focusAreaCounts: yp.focusAreaCounts ?? ws.yearProgress?.focusAreaCounts,
              },
            }
          : ws
      );
    }
    refreshWorkspace();
  }

  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (!workspace) return <p className="text-sm text-[#28231e]/60">Loading goals…</p>;

  const dbPending = workspace.schemaPending === true;
  const dateLabel = formatGoalsDate(workspace.today, workspace.timeZone);
  const weekly = workspace.weeklyActions || {};
  const stage2Ready = workspace.stage2Ready === true;
  const p = workspace.yearProgress || {};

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
        <div className="rounded-[22px] bg-white p-6 shadow-[0_8px_30px_rgba(40,35,30,0.06)]">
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

  const photoTiles = visionTiles.filter((t) => t.tileType === "photo" && t.imageUrl);
  const hasFeatured = featuredRings.some((r) => r.goal);

  return (
    <div className="space-y-5 pb-10">
      <header className="space-y-1">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Goals</p>
        <h1 className="font-display text-2xl font-bold leading-tight sm:text-3xl">
          My year, <span className="text-[#ff4bb1]">one little goal</span> at a time
        </h1>
        {dateLabel ? <p className="text-sm text-[#28231e]/60">{dateLabel}</p> : null}
      </header>

      {stage2Ready ? (
        <div className="rounded-[18px] border border-[#ffe3f2] bg-white px-4 py-3 shadow-sm">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Weekly actions</p>
          <p className="font-display text-xl font-bold">{weekly.completedCount ?? 0} little goals this week</p>
          <p className="text-xs text-[#28231e]/55">
            {formatGoalsWeekRange(weekly.weekStart, weekly.weekEnd, weekly.timeZone || workspace.timeZone)}
          </p>
        </div>
      ) : null}

      <section className="rounded-[22px] bg-white p-4 shadow-[0_8px_30px_rgba(40,35,30,0.06)] sm:p-6">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">My year so far</p>
        <GoalsYearRingHero
          completedCount={p.completedCount}
          ringPercentage={p.ringPercentage}
          focusAreas={focusAreas}
          focusAreaCounts={p.focusAreaCounts || {}}
        />
      </section>

      <section>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Today, without the rush</p>
        <DailyLittleGoalsManager
          context={context}
          items={todayItems}
          setItems={setTodayItems}
          focusAreas={focusAreas}
          plannedDate={workspace.today}
          todayDate={workspace.today}
          timeZone={workspace.timeZone}
          loading={todayLoading}
          mode="home"
          onYearProgress={onYearProgress}
        />
        <Link href={`${basePath}/today`} className="mt-2 inline-block text-xs font-semibold text-[#ff4bb1] underline">
          Full today view
        </Link>
      </section>

      {stage2Ready && hasFeatured ? (
        <section className="rounded-[22px] bg-white p-4 shadow-[0_8px_30px_rgba(40,35,30,0.06)]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Featured goals</p>
            <Link href={`${basePath}/featured`} className="text-xs font-semibold text-[#ff4bb1] underline">
              Edit
            </Link>
          </div>
          <GoalsManualFeaturedRings rings={featuredRings} focusAreas={focusAreas} />
        </section>
      ) : null}

      {stage2Ready && bigGoals.length > 0 ? (
        <section className="rounded-[22px] bg-white p-4 shadow-[0_8px_30px_rgba(40,35,30,0.06)]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Big goals</p>
            <Link href={`${basePath}/big-goals`} className="text-xs font-semibold text-[#ff4bb1] underline">
              All
            </Link>
          </div>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {bigGoals.map((g) => {
              const area = focusAreas.find((a) => a.id === g.focusAreaId);
              const { numbers, unit } = splitProgressDisplay(g.currentValue, g.targetValue, g.metricKey);
              return (
                <li key={g.id} className="rounded-2xl border border-black/5 bg-[#fffdf8] p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold">{g.title}</p>
                    <span className="text-xs font-semibold text-[#28231e]/55">{progressPct(g)}%</span>
                  </div>
                  <p className="text-xs text-[#28231e]/60">
                    {numbers} {unit}
                  </p>
                  {area ? (
                    <span
                      className="mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold"
                      style={{ backgroundColor: `${colorForFocusArea(area)}22` }}
                    >
                      {area.name}
                    </span>
                  ) : null}
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/5">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${progressPct(g)}%`, backgroundColor: colorForFocusArea(area) }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {stage2Ready ? (
        <section className="rounded-[22px] bg-white p-4 shadow-[0_8px_30px_rgba(40,35,30,0.06)]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Vision board</p>
            <Link href={`${basePath}/vision`} className="text-xs font-semibold text-[#ff4bb1] underline">
              Open board
            </Link>
          </div>
          {visionTiles.length === 0 ? (
            <p className="mt-2 text-sm text-[#28231e]/60">Add photos and words for what you want this year.</p>
          ) : (
            <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto pb-1">
              {(photoTiles.length ? photoTiles : visionTiles).slice(0, 6).map((t) => (
                <div
                  key={t.id}
                  className="w-36 shrink-0 overflow-hidden rounded-2xl border border-black/5 bg-[#fffdf8] shadow-sm"
                >
                  {t.tileType === "photo" && t.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={t.imageUrl} alt={t.imageAltText || t.caption || ""} className="aspect-[4/3] w-full object-cover" />
                  ) : (
                    <div
                      className="flex aspect-[4/3] items-center p-2 text-xs font-semibold"
                      style={{ backgroundColor: t.backgroundColor || "#ffe3f2" }}
                    >
                      {t.caption}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {stage2Ready ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            href={`${basePath}/habits`}
            className="rounded-[22px] bg-white p-4 shadow-[0_8px_30px_rgba(40,35,30,0.06)]"
          >
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Habits</p>
            <p className="mt-1 text-sm text-[#28231e]/70">Gentle pearl check-ins</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {habits.map((h) => (
                <li
                  key={h.id}
                  className="h-3 w-3 rounded-full border-2"
                  style={{
                    borderColor: h.checkedInToday ? "#ff4bb1" : "#d6ccc2",
                    backgroundColor: h.checkedInToday ? "#ff4bb1" : "transparent",
                  }}
                  title={h.title}
                />
              ))}
            </ul>
          </Link>
          <Link
            href={`${basePath}/balance`}
            className="rounded-[22px] bg-white p-4 shadow-[0_8px_30px_rgba(40,35,30,0.06)]"
          >
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Balance</p>
            <p className="mt-1 text-sm text-[#28231e]/70">Where your energy went this month</p>
            {balance?.areas?.length ? (
              <div className="mt-2 flex h-8 items-end gap-1">
                {balance.areas.slice(0, 6).map((a) => {
                  const max =
                    Math.max(
                      1,
                      ...balance.areas.map((x) => (x.littleGoalCompletions || 0) + (x.habitCheckIns || 0))
                    ) || 1;
                  const val = (a.littleGoalCompletions || 0) + (a.habitCheckIns || 0);
                  const h = Math.max(8, Math.round((val / max) * 40));
                  return (
                    <span
                      key={a.focusAreaId}
                      className="w-2 rounded-t-sm"
                      style={{ height: h, backgroundColor: normalizeGoalsColor(a.color, a.name) }}
                    />
                  );
                })}
              </div>
            ) : null}
          </Link>
        </div>
      ) : null}

      {stage2Ready && context === "admin" ? (
        <GoalsAdminReminders
          context={context}
          items={adminItems}
          basePath={basePath}
          onChange={() => loadStage2Extras(true)}
        />
      ) : null}

    </div>
  );
}