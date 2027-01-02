"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import DailyLittleGoalsManager from "./DailyLittleGoalsManager";
import GoalsAdminReminders from "./GoalsAdminReminders";
import GoalsManualFeaturedRings from "./GoalsManualFeaturedRings";
import GoalsHabitPearlRow from "./GoalsHabitPearlRow";
import GoalsYearRingHero from "./GoalsYearRingHero";
import { colorForFocusArea, normalizeGoalsColor } from "./goalsPalette";
import { splitProgressDisplay } from "./goalsBigGoalUnits";
import { formatLittleGoalsCount } from "./goalsPhrases";
import {
  formatGoalsDate,
  formatGoalsWeekRange,
  getFeaturedRings,
  getGoalsBalance,
  getGoalsYearInsights,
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
  const [ringFocusAreaIds, setRingFocusAreaIds] = useState([]);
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
        .then((res) => setFeaturedRings(res.featuredRings || []))
        .catch(() => setFeaturedRings([]));
      getGoalsYearInsights(context)
        .then((res) => setRingFocusAreaIds(res.ringFocusAreaIds || []))
        .catch(() => setRingFocusAreaIds([]));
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
          setRingFocusAreaIds(ws.yearProgress?.ringFocusAreaIds || []);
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
    if (yp && typeof yp === "object") {
      setWorkspace((ws) =>
        ws
          ? {
              ...ws,
              yearProgress: {
                ...(ws.yearProgress || {}),
                completedCount: yp.completedCount ?? ws.yearProgress?.completedCount,
                ringPercentage: yp.ringPercentage ?? ws.yearProgress?.ringPercentage,
                focusAreaCounts: yp.focusAreaCounts ?? ws.yearProgress?.focusAreaCounts,
                ringFocusAreaIds: yp.ringFocusAreaIds ?? ws.yearProgress?.ringFocusAreaIds,
              },
            }
          : ws
      );
      if (yp.ringFocusAreaIds) setRingFocusAreaIds(yp.ringFocusAreaIds);
    }
    refreshWorkspace();
    getGoalsYearInsights(context)
      .then((res) => setRingFocusAreaIds(res.ringFocusAreaIds || []))
      .catch(() => {});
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

  const visionPreviewTiles = [...visionTiles].sort((a, b) => {
    const ap = a.tileType === "photo" && a.imageUrl ? 0 : 1;
    const bp = b.tileType === "photo" && b.imageUrl ? 0 : 1;
    return ap - bp;
  });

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
          <p className="font-display text-xl font-bold">
            {formatLittleGoalsCount(weekly.completedCount ?? 0)} this week
          </p>
          <p className="text-xs text-[#28231e]/55">
            {formatGoalsWeekRange(weekly.weekStart, weekly.weekEnd, weekly.timeZone || workspace.timeZone)}
          </p>
        </div>
      ) : null}

      <section className="rounded-[22px] bg-white p-4 shadow-[0_8px_30px_rgba(40,35,30,0.06)] sm:p-5">
        <div className="grid gap-5 min-[720px]:grid-cols-2 min-[720px]:items-start min-[720px]:gap-6">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">My year so far</p>
            <GoalsYearRingHero
              completedCount={p.completedCount}
              ringPercentage={p.ringPercentage}
              focusAreas={focusAreas}
              focusAreaCounts={p.focusAreaCounts || {}}
              ringFocusAreaIds={ringFocusAreaIds.length ? ringFocusAreaIds : p.ringFocusAreaIds || []}
            />
          </div>
          <div className="min-w-0">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">
              Today, without the rush
            </p>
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
            <Link
              href={`${basePath}/today`}
              className="mt-2 inline-block text-xs font-semibold text-[#ff4bb1] underline"
            >
              Full today view
            </Link>
          </div>
        </div>
      </section>

      {stage2Ready ? (
        <section className="rounded-[22px] bg-white p-4 shadow-[0_8px_30px_rgba(40,35,30,0.06)]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Featured goals</p>
            <Link href={`${basePath}/featured`} className="text-xs font-semibold text-[#ff4bb1] underline">
              Edit rings
            </Link>
          </div>
          <GoalsManualFeaturedRings rings={featuredRings} focusAreas={focusAreas} alwaysShow />
        </section>
      ) : null}

      {stage2Ready ? (
        <section className="rounded-[22px] bg-white p-4 shadow-[0_8px_30px_rgba(40,35,30,0.06)]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Big goals</p>
            <Link href={`${basePath}/big-goals`} className="text-xs font-semibold text-[#ff4bb1] underline">
              All
            </Link>
          </div>
          {bigGoals.length === 0 ? (
            <p className="mt-2 text-sm text-[#28231e]/60">
              No big goals yet.{" "}
              <Link href={`${basePath}/big-goals`} className="font-semibold text-[#ff4bb1] underline">
                Add one
              </Link>
            </p>
          ) : (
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
          )}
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
            <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
              {["#ffe3f2", "#fff8eb", "#e8f4ff"].map((bg) => (
                <div
                  key={bg}
                  className="flex aspect-[4/3] w-36 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-black/10 p-3 text-center"
                  style={{ backgroundColor: bg }}
                >
                  <span className="text-2xl leading-none text-[#28231e]/25">+</span>
                  <span className="mt-1 text-[10px] font-semibold text-[#28231e]/45">Photo or word</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="-mx-1 mt-3 flex gap-3 overflow-x-auto pb-2">
              {visionPreviewTiles.slice(0, 8).map((t) => (
                <div
                  key={t.id}
                  className="w-40 shrink-0 overflow-hidden rounded-2xl border border-black/5 bg-[#fffdf8] shadow-[0_4px_16px_rgba(40,35,30,0.06)]"
                >
                  {t.tileType === "photo" && t.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={t.imageUrl} alt={t.imageAltText || t.caption || ""} className="aspect-[4/3] w-full object-cover" />
                  ) : (
                    <div
                      className="flex aspect-[4/3] items-center justify-center p-3 text-center text-xs font-semibold leading-snug"
                      style={{ backgroundColor: t.backgroundColor || "#ffe3f2" }}
                    >
                      {t.caption}
                    </div>
                  )}
                  {t.caption && t.tileType === "photo" ? (
                    <p className="truncate px-2 py-1.5 text-[10px] font-medium text-[#28231e]/65">{t.caption}</p>
                  ) : null}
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
            <p className="mt-1 text-sm text-[#28231e]/70">Last four weeks · tap for more</p>
            {habits.length === 0 ? (
              <div className="mt-3 space-y-2 rounded-2xl border border-dashed border-black/10 bg-[#fffdf8] p-3">
                <p className="text-xs font-semibold text-[#28231e]/55">Example habit</p>
                <GoalsHabitPearlRow recentCheckInDates={[]} today={workspace.today} color="#d6ccc2" compact />
                <p className="text-[10px] text-[#28231e]/45">Pearls fill in when you check in.</p>
              </div>
            ) : (
              <ul className="mt-3 space-y-3">
                {habits.map((h) => {
                  const area = focusAreas.find((a) => a.id === h.focusAreaId);
                  const color = h.color || colorForFocusArea(area);
                  return (
                    <li key={h.id}>
                      <p className="text-xs font-semibold">{h.title}</p>
                      <GoalsHabitPearlRow
                        recentCheckInDates={h.recentCheckInDates || []}
                        today={workspace.today}
                        color={color}
                        compact
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </Link>
          <Link
            href={`${basePath}/balance`}
            className="rounded-[22px] bg-white p-4 shadow-[0_8px_30px_rgba(40,35,30,0.06)]"
          >
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Balance</p>
            <p className="mt-1 text-sm text-[#28231e]/70">Where your energy went this month</p>
            <ul className="mt-3 space-y-2">
              {(balance?.areas?.length ? balance.areas : focusAreas).slice(0, 6).map((a) => {
                const areaId = a.focusAreaId ?? a.id;
                const name = a.name || a.focusAreaName || "Area";
                const val =
                  (a.littleGoalCompletions || 0) + (a.habitCheckIns || 0) + (balance?.areas ? 0 : 0);
                const max =
                  Math.max(
                    1,
                    ...(balance?.areas || []).map((x) => (x.littleGoalCompletions || 0) + (x.habitCheckIns || 0)),
                    1
                  ) || 1;
                const pct = Math.round((val / max) * 100);
                const color = normalizeGoalsColor(a.color, name);
                return (
                  <li key={areaId} className="flex items-center gap-2 text-[10px]">
                    <span className="w-14 truncate font-semibold text-[#28231e]/65">{name}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/5">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
                    </div>
                  </li>
                );
              })}
            </ul>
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