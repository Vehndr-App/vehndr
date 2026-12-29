"use client";

import { useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";
import { CRM_STAGES } from "../../../constants/crm";
import CrmContactCard from "./CrmContactCard";
import { updateCrmContact } from "../../../services/crm";

function DroppableColumn({ stageId, label, count, children, scrollRef }) {
  const { setNodeRef, isOver } = useDroppable({ id: stageId });
  return (
    <div
      ref={(node) => {
        setNodeRef(node);
        if (scrollRef) scrollRef.current = node;
      }}
      className={`flex h-full min-w-[min(85vw,280px)] max-w-[280px] flex-col rounded-[18px] border border-black/8 bg-white/50 p-2 snap-center ${
        isOver ? "ring-2 ring-[var(--gray-900)] ring-offset-2" : ""
      }`}
    >
      <div className="mb-2 flex items-center justify-between px-1">
        <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--gray-700)]">{label}</h3>
        <span className="rounded-full bg-black/5 px-2 py-0.5 text-[11px] font-semibold tabular-nums">{count}</span>
      </div>
      <div className="flex max-h-[calc(100vh-280px)] flex-1 flex-col gap-2 overflow-y-auto">{children}</div>
    </div>
  );
}

function DraggableContact({ contact, pipeline, onMoveStage }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: String(contact.id),
  });
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <div ref={setNodeRef} style={style} className={isDragging ? "opacity-40" : ""}>
      <CrmContactCard
        contact={contact}
        pipeline={pipeline}
        dragHandleProps={{ ...attributes, ...listeners }}
        onMoveStage={onMoveStage}
      />
    </div>
  );
}

export default function CrmKanbanBoard({
  contacts,
  pipeline,
  stageCounts,
  onContactUpdated,
  onRequestMarkLost,
  onStageChangeResult,
}) {
  const [activeId, setActiveId] = useState(null);
  const [busy, setBusy] = useState(false);
  const boardRef = useRef(null);
  const scrollRaf = useRef(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } })
  );

  const byStage = useMemo(() => {
    const map = Object.fromEntries(CRM_STAGES.map((s) => [s.id, []]));
    contacts.forEach((c) => {
      if (map[c.stage]) map[c.stage].push(c);
    });
    return map;
  }, [contacts]);

  const activeContact = contacts.find((c) => String(c.id) === String(activeId));

  async function applyStage(contact, nextStage) {
    if (!contact || contact.stage === nextStage) return;
    if (nextStage === "lost" && !contact.lostReason) {
      onRequestMarkLost?.(contact, nextStage);
      return;
    }
    setBusy(true);
    try {
      const res = await updateCrmContact(contact.id, { stage: nextStage });
      onContactUpdated?.(res.contact);
      onStageChangeResult?.(true, "Stage updated");
    } catch (err) {
      onStageChangeResult?.(false, err?.message || "Could not update stage.");
    } finally {
      setBusy(false);
    }
  }

  function handleDragMove(event) {
    const board = boardRef.current;
    const { activatorEvent, delta } = event;
    if (!board || !activatorEvent || !("clientX" in activatorEvent)) return;
    const rect = board.getBoundingClientRect();
    const x = activatorEvent.clientX + (delta?.x || 0);
    const edge = 56;
    const speed = 14;
    let dx = 0;
    if (x < rect.left + edge) dx = -speed;
    else if (x > rect.right - edge) dx = speed;
    if (!dx) return;
    if (scrollRaf.current) return;
    scrollRaf.current = window.requestAnimationFrame(() => {
      board.scrollLeft += dx;
      scrollRaf.current = null;
    });
  }

  async function handleDragEnd(event) {
    const { active, over } = event;
    setActiveId(null);
    if (!over || busy) return;
    const nextStage = over.id;
    if (!CRM_STAGES.some((s) => s.id === nextStage)) return;
    const contact = contacts.find((c) => String(c.id) === String(active.id));
    await applyStage(contact, nextStage);
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={(e) => setActiveId(e.active.id)}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div ref={boardRef} className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-6 scroll-smooth">
        {CRM_STAGES.map((stage) => (
          <DroppableColumn
            key={stage.id}
            stageId={stage.id}
            label={stage.label}
            count={stageCounts?.[stage.id] ?? byStage[stage.id]?.length ?? 0}
          >
            {(byStage[stage.id] || []).map((contact) => (
              <DraggableContact
                key={contact.id}
                contact={contact}
                pipeline={pipeline}
                onMoveStage={applyStage}
              />
            ))}
          </DroppableColumn>
        ))}
      </div>
      <DragOverlay>
        {activeContact ? (
          <div className="w-[min(85vw,260px)] rotate-2 opacity-95">
            <CrmContactCard contact={activeContact} pipeline={pipeline} onMoveStage={applyStage} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}