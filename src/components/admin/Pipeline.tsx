import { useState } from "react";
import { Link } from "react-router-dom";
import { DndContext, DragOverlay, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import { daysSince, LEAD_STEPS, type BaseLead } from "@/lib/adminBase";

const keyOf = (lead: BaseLead) => `${lead.source}:${lead.id}`;
type Move = (lead: BaseLead, status: string) => void;

function LeadCard({ lead, busy, onMove, floating }: { lead: BaseLead; busy: boolean; onMove: Move; floating?: boolean }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: floating ? "overlay" : keyOf(lead), disabled: busy || floating });
  const who = lead.company || lead.name, days = daysSince(lead.created_at);
  return <div ref={floating ? undefined : setNodeRef} className={`ab-lead ${isDragging ? "ab-lead-away" : ""} ${floating ? "ab-lead-held" : ""}`}>
    <div className="ab-lead-top"><Link to={`/admin/leads?lead=${lead.id}`}>{who}</Link>
      {/* Pointer only. The menu below does the same thing for keyboards and screen readers. */}
      <span className="ab-grip" aria-hidden="true" title="Dra till ett annat steg" {...listeners}><GripVertical size={18} /></span></div>
    <span className="ab-muted">Kom {days === 0 ? "i dag" : days === 1 ? "i går" : `för ${days} dagar sedan`}</span>
    <select aria-label={`Steg för ${who}`} value={lead.status} disabled={busy} onChange={event => onMove(lead, event.target.value)}>{LEAD_STEPS.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>
  </div>;
}

function Step({ status, label, leads, saving, onMove }: { status: string; label: string; leads: BaseLead[]; saving: string; onMove: Move }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return <div ref={setNodeRef} className={`ab-step ab-step-${status} ${isOver ? "ab-step-over" : ""}`}>
    <h3><span>{label}</span><span>{leads.length}</span></h3>
    <div className="ab-step-body">
      {leads.slice(0, 8).map(lead => <LeadCard key={keyOf(lead)} lead={lead} busy={saving === lead.id} onMove={onMove} />)}
      {leads.length > 8 && <Link to="/admin/leads" className="ab-muted">Visa {leads.length - 8} till</Link>}
      {!leads.length && <p className="ab-muted">Släpp en kund här.</p>}
    </div>
  </div>;
}

export default function Pipeline({ leads, saving, onMove }: { leads: BaseLead[]; saving: string; onMove: Move }) {
  const [held, setHeld] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const lead = leads.find(item => keyOf(item) === held);
  return <DndContext sensors={sensors} collisionDetection={pointerWithin}
    onDragStart={event => setHeld(String(event.active.id))} onDragCancel={() => setHeld(null)}
    onDragEnd={event => { setHeld(null); const target = event.over?.id; if (lead && target && target !== lead.status) onMove(lead, String(target)); }}>
    <div className="ab-steps" tabIndex={0} role="region" aria-label="Kundresan">{LEAD_STEPS.map(([status, label]) => <Step key={status} status={status} label={label} leads={leads.filter(item => item.status === status)} saving={saving} onMove={onMove} />)}</div>
    <DragOverlay dropAnimation={null}>{lead && <LeadCard lead={lead} busy={false} onMove={onMove} floating />}</DragOverlay>
  </DndContext>;
}
