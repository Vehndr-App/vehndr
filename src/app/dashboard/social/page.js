"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import AuthGate from "../../../components/AuthGate";
import { useAuth } from "../../../contexts/AuthContext";
import { api } from "../../../services/api";
import PostForm from "../../../components/social-planner/PostForm";
import DailyView from "../../../components/social-planner/DailyView";
import CalendarView from "../../../components/social-planner/CalendarView";
import IdeaLabView from "../../../components/social-planner/IdeaLabView";
import StickyNote from "../../../components/social-planner/StickyNote";
import {
  CLAY_BG,
  DEFAULT_STATUS,
  PLANNER_PAGE_BG,
  cleanLinks,
  emptyForm,
  emptyLinkRow,
  makeLocalPost,
  noteColorOf,
  normalizeStatusId,
  postDateKey,
  postLinks,
  postTimeKey,
  postTitle,
  readLocalPosts,
  sortPosts,
  toLocalDateKey,
  withNormalizedStatus,
  writeLocalPosts,
} from "../../../components/social-planner/constants";

const TABS = [
  { id: "daily", label: "Daily" },
  { id: "calendar", label: "Calendar" },
  { id: "ideas", label: "Idea Lab" },
  { id: "new", label: "New Post" },
];

const SAMPLE_PREVIEW_POST = {
  id: "style-preview",
  title: "Holiday promo",
  caption: "Behind-the-scenes reel",
  plannedTime: "10:00",
  noteColor: "blue",
  status: "ready",
  platforms: ["instagram"],
  links: [],
};

function toRequestBody(fields) {
  return {
    social_post: {
      title: fields.title,
      caption: fields.caption,
      notes: fields.notes,
      planned_on: fields.plannedOn,
      planned_time: fields.plannedTime,
      note_color: fields.noteColor,
      format: fields.format,
      platforms: fields.platforms,
      links: fields.links,
      status: fields.status,
    },
  };
}

export default function SocialPlannerPage() {
  return (
    <AuthGate allowedRoles={["vendor", "coordinator", "admin"]}>
      <SocialPlannerInner />
    </AuthGate>
  );
}

function SocialPlannerInner() {
  const { user } = useAuth();
  const ownerKey = user?.vendorId || user?.id;
  const postsEndpoint = user?.vendorId
    ? `/api/vendors/${user.vendorId}/social_posts`
    : "/api/social_posts";
  const backHref =
    user?.role === "admin"
      ? "/admin"
      : user?.role === "coordinator"
        ? "/coordinator-dashboard"
        : "/dashboard";

  const [tab, setTab] = useState("daily");
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formKey, setFormKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [selectedKey, setSelectedKey] = useState(() => toLocalDateKey(new Date()));
  const [usingLocal, setUsingLocal] = useState(false);
  const [cardStyle, setCardStyle] = useState(() => {
    if (typeof window === "undefined") return "sticky";
    return window.localStorage.getItem("vehndr_social_card_style") === "classic" ? "classic" : "sticky";
  });
  const [showStyleInfo, setShowStyleInfo] = useState(false);
  const styleInfoRef = useRef(null);

  useEffect(() => {
    if (!showStyleInfo) return;
    const onDown = (e) => {
      if (styleInfoRef.current && !styleInfoRef.current.contains(e.target)) {
        setShowStyleInfo(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
    };
  }, [showStyleInfo]);

  const changeCardStyle = (next) => {
    setCardStyle(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("vehndr_social_card_style", next);
    }
  };

  const loadPosts = useCallback(async () => {
    if (!ownerKey) return;
    try {
      setLoading(true);
      setError(null);
      const data = await api(postsEndpoint);
      const serverPosts = (data.posts || []).map(withNormalizedStatus);
      const localOnly = readLocalPosts(ownerKey).filter((p) =>
        String(p.id).startsWith("local-")
      );
      setUsingLocal(false);
      setPosts(sortPosts([...serverPosts, ...localOnly]));
    } catch (err) {
      console.error(err);
      // Server planner unavailable — use this device for now
      setUsingLocal(true);
      setPosts(sortPosts(readLocalPosts(ownerKey)));
      setError(null);
    } finally {
      setLoading(false);
    }
  }, [ownerKey, postsEndpoint]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const newForm = (prefill = {}) => ({
    ...emptyForm(),
    plannedOn: prefill.plannedOn || selectedKey || toLocalDateKey(new Date()),
    plannedTime: "10:00",
    status: prefill.status || DEFAULT_STATUS,
  });

  /** Opens the sticky-note form as a pop-up for a new post. */
  const openCreate = (prefill = {}) => {
    setEditingId(null);
    setForm(newForm(prefill));
    setFormKey((k) => k + 1);
    setShowForm(true);
  };

  const openEdit = (post) => {
    setEditingId(post.id);
    setForm({
      title: post.title || "",
      caption: post.caption || "",
      notes: post.notes || "",
      plannedOn: postDateKey(post),
      plannedTime: postTimeKey(post),
      noteColor: noteColorOf(post).id,
      format: post.format || "",
      platforms: Array.isArray(post.platforms) ? [...post.platforms] : [],
      links:
        postLinks(post).length > 0
          ? postLinks(post).map((l) => ({ label: l.label || "", url: l.url }))
          : [emptyLinkRow()],
      status: normalizeStatusId(post.status),
    });
    setFormKey((k) => k + 1);
    setShowForm(true);
  };

  const startNewPostTab = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(newForm());
    setFormKey((k) => k + 1);
  };

  const switchTab = (id) => {
    if (id === "new") startNewPostTab();
    setTab(id);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm());
  };

  const persistLocal = (nextPosts) => {
    writeLocalPosts(ownerKey, nextPosts);
    setPosts(sortPosts(nextPosts));
    setUsingLocal(true);
  };

  const finishSave = (dateKey) => {
    setSelectedKey(dateKey);
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm());
    if (tab === "new") setTab("daily");
  };

  const savePost = async (e) => {
    e.preventDefault();
    if (!ownerKey || saving) return;
    const title = form.title.trim();
    const caption = form.caption.trim() || title;
    if ((!caption && !title) || !form.plannedOn) return;

    const fields = {
      title: title || null,
      caption,
      notes: (form.notes || "").trim() || null,
      plannedOn: form.plannedOn,
      plannedTime: form.plannedTime || null,
      noteColor: form.noteColor || "blue",
      format: form.format || null,
      platforms: form.platforms,
      links: cleanLinks(form.links),
      status: normalizeStatusId(form.status),
    };
    const body = toRequestBody(fields);

    const saveLocally = () => {
      const next = editingId
        ? posts.map((p) =>
            p.id === editingId ? { ...p, ...fields, updatedAt: new Date().toISOString() } : p
          )
        : [makeLocalPost(fields), ...posts];
      persistLocal(next);
      finishSave(fields.plannedOn);
    };

    try {
      setSaving(true);
      setError(null);

      if (usingLocal || String(editingId || "").startsWith("local-")) {
        saveLocally();
        return;
      }

      try {
        if (editingId) {
          const updated = withNormalizedStatus(
            await api(`${postsEndpoint}/${editingId}`, { method: "PATCH", body })
          );
          setPosts((prev) => sortPosts(prev.map((p) => (p.id === editingId ? updated : p))));
          finishSave(postDateKey(updated) || fields.plannedOn);
        } else {
          const created = withNormalizedStatus(await api(postsEndpoint, { method: "POST", body }));
          setPosts((prev) => sortPosts([created, ...prev]));
          finishSave(postDateKey(created) || fields.plannedOn);
        }
      } catch (apiErr) {
        console.error(apiErr);
        saveLocally();
      }
    } catch (err) {
      console.error(err);
      setError(err?.message || "Could not save post");
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (post, status) => {
    if (!ownerKey) return;
    const applyLocal = () =>
      persistLocal(posts.map((p) => (p.id === post.id ? { ...p, status } : p)));

    if (usingLocal || String(post.id).startsWith("local-")) {
      applyLocal();
      return;
    }

    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, status } : p)));
    try {
      setError(null);
      const updated = withNormalizedStatus(
        await api(`${postsEndpoint}/${post.id}`, {
          method: "PATCH",
          body: { social_post: { status } },
        })
      );
      setPosts((prev) => prev.map((p) => (p.id === post.id ? updated : p)));
    } catch (err) {
      console.error(err);
      applyLocal();
    }
  };

  const updateDate = async (post, plannedOn) => {
    if (!ownerKey || !plannedOn) return;
    const applyLocal = () =>
      persistLocal(posts.map((p) => (p.id === post.id ? { ...p, plannedOn } : p)));

    if (usingLocal || String(post.id).startsWith("local-")) {
      applyLocal();
      return;
    }

    setPosts((prev) => sortPosts(prev.map((p) => (p.id === post.id ? { ...p, plannedOn } : p))));
    try {
      setError(null);
      const updated = withNormalizedStatus(
        await api(`${postsEndpoint}/${post.id}`, {
          method: "PATCH",
          body: { social_post: { planned_on: plannedOn } },
        })
      );
      setPosts((prev) => sortPosts(prev.map((p) => (p.id === post.id ? updated : p))));
    } catch (err) {
      console.error(err);
      applyLocal();
    }
  };

  const deletePost = async (post) => {
    if (!ownerKey || !post?.id) return;
    if (!window.confirm("Delete this post? This can’t be undone.")) return;

    const applyLocal = () => persistLocal(posts.filter((p) => p.id !== post.id));

    if (usingLocal || String(post.id).startsWith("local-")) {
      applyLocal();
      if (editingId === post.id) closeForm();
      return;
    }

    try {
      setError(null);
      await api(`${postsEndpoint}/${post.id}`, { method: "DELETE" });
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
    } catch (err) {
      console.error(err);
      applyLocal();
    }
    if (editingId === post.id) closeForm();
  };

  const duplicatePost = async (post) => {
    if (!ownerKey || !post || saving) return;

    const baseTitle = (post.title || postTitle(post) || "").trim();
    const fields = {
      title: baseTitle ? `${baseTitle} (copy)` : null,
      caption: (post.caption || "").trim() || baseTitle || "Untitled post",
      notes: (post.notes || "").trim() || null,
      plannedOn: postDateKey(post) || selectedKey || toLocalDateKey(new Date()),
      plannedTime: postTimeKey(post) || null,
      noteColor: noteColorOf(post).id,
      format: post.format || null,
      platforms: Array.isArray(post.platforms) ? [...post.platforms] : [],
      links: cleanLinks(postLinks(post)),
      status: normalizeStatusId(post.status),
    };

    const openCopy = (created) => {
      setSelectedKey(postDateKey(created) || fields.plannedOn);
      if (tab === "new") setTab("daily");
      openEdit(created);
    };

    const saveLocally = () => {
      const created = makeLocalPost(fields);
      persistLocal([created, ...posts]);
      openCopy(created);
    };

    try {
      setSaving(true);
      setError(null);

      if (usingLocal || String(post.id).startsWith("local-")) {
        saveLocally();
        return;
      }

      try {
        const created = withNormalizedStatus(
          await api(postsEndpoint, { method: "POST", body: toRequestBody(fields) })
        );
        setPosts((prev) => sortPosts([created, ...prev]));
        openCopy(created);
      } catch (err) {
        console.error(err);
        saveLocally();
      }
    } catch (err) {
      console.error(err);
      setError(err?.message || "Could not copy post");
    } finally {
      setSaving(false);
    }
  };

  const duplicateFromForm = () => {
    const title = form.title.trim();
    const caption = form.caption.trim() || title;
    if ((!caption && !title) || !form.plannedOn) {
      setError("Add a title or caption and a date before copying.");
      return;
    }
    duplicatePost({
      id: editingId || "form-draft",
      title: title || null,
      caption,
      notes: (form.notes || "").trim() || null,
      plannedOn: form.plannedOn,
      plannedTime: form.plannedTime || null,
      noteColor: form.noteColor,
      format: form.format || null,
      platforms: form.platforms,
      links: form.links,
      status: form.status,
    });
  };

  const deleteFromForm = () => {
    const post = posts.find((p) => p.id === editingId);
    if (post) deletePost(post);
  };

  const cardActions = {
    saving,
    cardStyle,
    onEdit: openEdit,
    onCopy: duplicatePost,
    onPublish: (post) => updateStatus(post, "published"),
    onDelete: deletePost,
  };

  if (loading) {
    return (
      <div className={`${CLAY_BG} flex items-center justify-center pb-8`} style={PLANNER_PAGE_BG}>
        <div className="animate-pulse-soft">
          <div className="vehndr-glass-panel relative !w-16 !h-16 !rounded-[22px]" />
        </div>
      </div>
    );
  }

  return (
    <div className={`${CLAY_BG} pb-8`} style={PLANNER_PAGE_BG}>
      <header className="sticky top-0 z-30 border-b border-white/50 bg-white/70 backdrop-blur-xl px-4 pt-12 pb-3 sm:px-6 lg:px-8 safe-area-top">
        <div className="mx-auto flex w-full max-w-[1600px] items-center gap-3">
          <Link
            href={backHref}
            className="clay-btn clay-icon-btn !w-10 !h-10 !rounded-full flex items-center justify-center"
            aria-label="Back to dashboard"
          >
            <svg className="relative z-[1] h-5 w-5 text-[var(--gray-600)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <div className="relative z-[1] min-w-0 flex-1">
            <h1 className="text-h2">Social Planner</h1>
            <p className="mt-0.5 text-xs text-[var(--gray-500)]">Plan captions and post times</p>
          </div>
          <div ref={styleInfoRef} className="relative flex flex-shrink-0 items-center gap-1.5">
            <div
              className="inline-flex rounded-full border border-black/10 bg-white/60 p-0.5 backdrop-blur-md"
              role="group"
              aria-label="Card style"
            >
              {[
                { id: "sticky", label: "Sticky" },
                { id: "classic", label: "Classic" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => changeCardStyle(opt.id)}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition sm:text-[12px] ${
                    cardStyle === opt.id
                      ? "bg-[var(--gray-900)] text-white shadow-sm"
                      : "text-[var(--gray-600)] hover:text-[var(--gray-900)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowStyleInfo((v) => !v)}
              aria-label="About Sticky and Classic card styles"
              title="About Sticky and Classic styles"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-black/10 bg-white/70 text-[12px] font-bold text-[var(--gray-600)] transition hover:bg-white hover:text-[var(--gray-900)]"
            >
              i
            </button>
            {showStyleInfo ? (
              <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-[300px] rounded-[18px] border border-black/10 bg-white p-3.5 shadow-[0_14px_36px_rgba(40,35,30,0.18)] sm:w-[340px]">
                <div className="mb-2.5 flex items-center justify-between">
                  <p className="text-[13px] font-bold text-[var(--gray-900)]">Choose your post style</p>
                  <button
                    type="button"
                    onClick={() => setShowStyleInfo(false)}
                    className="text-[11px] font-semibold text-[var(--gray-500)] hover:text-[var(--gray-900)]"
                  >
                    Close
                  </button>
                </div>
                <p className="mb-3 text-[11px] text-[var(--gray-500)]">
                  Switches how posts look across Daily, Calendar, and Idea Lab. Tap either one to switch.
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      changeCardStyle("sticky");
                      setShowStyleInfo(false);
                    }}
                    className={`flex flex-col items-center rounded-[14px] border p-2.5 text-center transition ${
                      cardStyle === "sticky"
                        ? "border-[var(--gray-900)] bg-black/[0.03]"
                        : "border-black/10 hover:bg-black/[0.02]"
                    }`}
                  >
                    <div className="pointer-events-none flex h-[86px] w-full items-center justify-center">
                      <StickyNote post={SAMPLE_PREVIEW_POST} compact cardStyle="sticky" className="!max-w-[78px]" />
                    </div>
                    <span className="mt-1.5 text-[12px] font-bold text-[var(--gray-900)]">Sticky</span>
                    <span className="mt-0.5 text-[10px] leading-snug text-[var(--gray-500)]">
                      Playful sticky-note artwork
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      changeCardStyle("classic");
                      setShowStyleInfo(false);
                    }}
                    className={`flex flex-col items-center rounded-[14px] border p-2.5 text-center transition ${
                      cardStyle === "classic"
                        ? "border-[var(--gray-900)] bg-black/[0.03]"
                        : "border-black/10 hover:bg-black/[0.02]"
                    }`}
                  >
                    <div className="pointer-events-none flex h-[86px] w-full items-center justify-center px-1">
                      <StickyNote post={SAMPLE_PREVIEW_POST} compact cardStyle="classic" className="w-full !max-w-none" />
                    </div>
                    <span className="mt-1.5 text-[12px] font-bold text-[var(--gray-900)]">Classic</span>
                    <span className="mt-0.5 text-[10px] leading-snug text-[var(--gray-500)]">
                      Clean, simple planner cards
                    </span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
        <div className="mx-auto mt-3 w-full max-w-[1600px]">
          <div
            className="grid grid-cols-4 rounded-full border border-black/10 bg-white/60 p-0.5 backdrop-blur-md"
            role="tablist"
            aria-label="Social Planner sections"
          >
            {TABS.map((t) => {
              const on = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => switchTab(t.id)}
                  className={`rounded-full px-2 py-2 text-[12px] font-semibold transition sm:text-[13px] ${
                    on ? "bg-[var(--gray-900)] text-white shadow-sm" : "text-[var(--gray-600)] hover:text-[var(--gray-900)]"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1600px] space-y-4 px-4 py-5 sm:px-6 lg:px-8">
        {usingLocal ? (
          <div className="vehndr-glass-panel relative !rounded-[20px] px-3.5 py-2.5">
            <p className="relative z-[1] text-center text-[12px] text-[var(--gray-600)]">
              Saving on this device for now (server planner not reachable).
            </p>
          </div>
        ) : null}

        {error ? (
          <div className="vehndr-glass-panel relative !rounded-[20px] px-3 py-2.5">
            <p className="relative z-[1] text-center text-sm text-red-700">{error}</p>
          </div>
        ) : null}

        {tab === "daily" ? (
          <DailyView
            posts={posts}
            selectedKey={selectedKey}
            setSelectedKey={setSelectedKey}
            onCreate={openCreate}
            cardActions={cardActions}
          />
        ) : null}

        {tab === "calendar" ? (
          <CalendarView
            posts={posts}
            selectedKey={selectedKey}
            setSelectedKey={setSelectedKey}
            cardStyle={cardStyle}
            onCreate={openCreate}
            onEdit={openEdit}
            onMoveDate={updateDate}
            cardActions={cardActions}
          />
        ) : null}

        {tab === "ideas" ? (
          <IdeaLabView posts={posts} cardStyle={cardStyle} onCreate={openCreate} onEdit={openEdit} onMoveStatus={updateStatus} />
        ) : null}

        {tab === "new" && !showForm ? (
          <PostForm
            key={`inline-${formKey}`}
            inline
            cardStyle={cardStyle}
            heading="New post"
            form={form}
            setForm={setForm}
            editingId={null}
            saving={saving}
            onSubmit={savePost}
            onClose={startNewPostTab}
            onCopy={duplicateFromForm}
            onError={setError}
          />
        ) : null}
      </div>

      {showForm ? (
        <PostForm
          key={`modal-${formKey}`}
          cardStyle={cardStyle}
          form={form}
          setForm={setForm}
          editingId={editingId}
          saving={saving}
          onSubmit={savePost}
          onClose={closeForm}
          onCopy={duplicateFromForm}
          onDelete={deleteFromForm}
          onError={setError}
        />
      ) : null}
    </div>
  );
}
