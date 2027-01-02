"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getGoalsWorkspace } from "../../services/goals";

export default function GoalsHome({ context, basePath }) {
  const [workspace, setWorkspace] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getGoalsWorkspace(context)
      .then(setWorkspace)
      .catch((err) => {
        const msg = err?.message || "";
        if (err?.status === 500 || msg.includes("500")) {
          setError("Goals is still updating on the server. Wait a few minutes and refresh.");
        } else {
          setError(msg || "Could not load goals.");
        }
      });
  }, [context]);

  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (!workspace) return <p className="text-sm text-[#28231e]/60">Loading goals…</p>;

  const dbPending = workspace.goalsReady === false;

  if (!workspace.setupCompleted) {
    return (
      <div className="space-y-4">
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
      <div className="rounded-[20px] bg-white p-6 shadow-sm">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">My year so far</p>
        <p className="mt-2 font-display text-3xl font-bold">{p.completedCount ?? 0} little goals</p>
        <p className="text-sm text-[#28231e]/70">{p.ringPercentage ?? 0}% of 365 dots</p>
        <p className="sr-only">
          Year progress {p.completedCount} of 365 little goals completed, {p.ringPercentage} percent
        </p>
      </div>
      <Link
        href={`${basePath}/today`}
        className="block rounded-full bg-[#ff4bb1] px-6 py-3 text-center text-sm font-semibold text-white"
      >
        Open today&apos;s six
      </Link>
    </div>
  );
}