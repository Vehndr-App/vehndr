"use client";

import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";
import { CRM_STAGES } from "../../../constants/crm";
import CrmContactCard from "./CrmContactCard";
import { updateCrmContact } from "../../../services/crm";

function DroppableColumn({ stageId, label, count, children }) {
  const { setNodeRef, isOver } = useDroppable({ id: stageId });
  return (
    <div
      ref={setNodeRef}
      className={`flex h-full min-w-[260px] max-w-[280px] flex-col rounded-[18px] border border-black/8 bg-white/50 p-2 ${
        isOver ? "ring-2 ring-[var(--gray-900)] ring-offset-2" : ""
      }`}
    >
      <div className="mb-2 flex items-center justify-between px-1">
        <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--gray-700)]">{label}</h3>
        <span className="rounded-full bg-black/5 px-2 py-0.5 text-[11px] font-semibold tabular-nums">{count}</span>
      </div>
      <div className="flex flex-1 flex-col gap-2 overflow-y-auto max-h-[calc(100vh-280px)]">{children}</div>
    </div>
  );
}

function DraggableContact({ contact, pipeline }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: String(contact.id),
  });
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={isDragging ? "opacity-40" : ""}
      {...attributes}
      {...listeners}
    >
      <CrmContactCard contact={contact} pipeline={pipeline} />
    </div>
  );
}

export default function CrmKanbanBoard({ contacts, pipeline, stageCounts, onContactUpdated }) {
  const [activeId, setActiveId] = useState(null);
  const [busy, setBusy] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  const byStage = useMemo(() => {
    const map = Object.fromEntries(CRM_STAGES.map((s) => [s.id, []]));
    contacts.forEach((c) => {
      if (map[c.stage]) map[c.stage].push(c);
    });
    return map;
  }, [contacts]);

  const activeContact = contacts.find((c) => String(c.id) === String(activeId));

  async function handleDragEnd(event) {
    const { active, over } = event;
    setActiveId(null);
    if (!over || busy) return;
    const nextStage = over.id;
    if (!CRM_STAGES.some((s) => s.id === nextStage)) return;

    const contact = contacts.find((c) => String(c.id) === String(active.id));
    if (!contact || contact.stage === nextStage) return;

    if (nextStage === "lost" && !contact.lostReason) {
      const go = window.confirm(
        "This lead needs a lost reason. Open the record to mark lost, or OK to move and add a reason on the detail page."
      );
      if (!go) return;
    }

    setBusy(true);
    try {
      const res = await updateCrmContact(contact.id, { stage: nextStage });
      onContactUpdated?.(res.contact);
    } catch (err) {
      window.alert(err?.message || "Could not update stage.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={(e) => setActiveId(e.active.id)}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div className="flex gap-3 overflow-x-auto pb-4">
        {CRM_STAGES.map((stage) => (
          <DroppableColumn
            key={stage.id}
            stageId={stage.id}
            label={stage.label}
            count={stageCounts?.[stage.id] ?? byStage[stage.id]?.length ?? 0}
          >
            {(byStage[stage.id] || []).map((contact) => (
              <DraggableContact key={contact.id} contact={contact} pipeline={pipeline} />
            ))}
          </DroppableColumn>
        ))}
      </div>
      <DragOverlay>
        {activeContact ? (
          <div className="w-[260px] rotate-2 opacity-95">
            <CrmContactCard contact={activeContact} pipeline={pipeline} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}