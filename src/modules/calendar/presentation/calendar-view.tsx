"use client";

import type { DateSelectArg, EventClickArg, EventDropArg } from "@fullcalendar/core";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin, { type EventResizeDoneArg } from "@fullcalendar/interaction";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import { Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/shared/action-button";
import { ActionForm } from "@/components/shared/form-dialog";
import { useCommitWatchdog } from "@/components/shared/use-commit-watchdog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { CalendarEvent, EventCategory } from "../domain/event";
import { deleteEvent, moveEvent, saveEvent } from "./actions";
import { EventFormFields, type EventDraft } from "./event-form";

export const categoryColors: Record<EventCategory, string> = {
  work: "#0ea5e9",
  study: "#22c55e",
  sport: "#f59e0b",
  personal: "#a855f7",
  health: "#ef4444",
  social: "#ec4899",
  other: "#64748b",
};

type Editing = { id?: string; draft: EventDraft } | null;

export default function CalendarView({ events }: { events: CalendarEvent[] }) {
  const t = useTranslations("calendar");
  const c = useTranslations("common");
  const locale = useLocale();
  const [editing, setEditing] = useState<Editing>(null);
  const [compact, setCompact] = useState(false);
  const [pending, start] = useTransition();
  const arm = useCommitWatchdog(pending);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    setCompact(mq.matches);
    const listener = (e: MediaQueryListEvent) => setCompact(e.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  function persistMove(arg: EventDropArg | EventResizeDoneArg) {
    const { event } = arg;
    if (!event.start) return;
    const end = event.end ?? new Date(event.start.getTime() + 60 * 60 * 1000);
    start(async () => {
      const state = await moveEvent({ id: event.id, startAt: event.start!.toISOString(), endAt: end.toISOString() });
      if (state.status === "error") {
        toast.error(state.message);
        arg.revert();
      } else arm();
    });
  }

  function onSelect(arg: DateSelectArg) {
    const end = arg.allDay ? new Date(arg.end.getTime() - 1) : arg.end;
    setEditing({ draft: { startAt: arg.start.toISOString(), endAt: end.toISOString(), allDay: arg.allDay } });
  }

  function onEventClick(arg: EventClickArg) {
    const e = events.find((x) => x.id === arg.event.id);
    if (e) setEditing({ id: e.id, draft: e });
  }

  return (
    <>
      <div className="rounded-xl border bg-card p-3 sm:p-4">
        <FullCalendar
          key={compact ? "compact" : "full"}
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView={compact ? "timeGridDay" : "dayGridMonth"}
          headerToolbar={compact ? { left: "prev,next", center: "title", right: "today" } : { left: "prev,next today", center: "title", right: "dayGridMonth,timeGridWeek,timeGridDay" }}
          footerToolbar={compact ? { center: "dayGridMonth,timeGridWeek,timeGridDay" } : undefined}
          locale={locale}
          firstDay={1}
          height="auto"
          nowIndicator
          selectable
          editable
          dayMaxEvents={3}
          events={events.map((e) => ({
            id: e.id,
            title: e.title,
            start: e.startAt,
            end: e.endAt,
            allDay: e.allDay,
            backgroundColor: categoryColors[e.category],
            borderColor: categoryColors[e.category],
          }))}
          select={onSelect}
          eventClick={onEventClick}
          eventDrop={persistMove}
          eventResize={persistMove}
        />
      </div>
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? t("edit") : t("new")}</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto p-5">
            {editing ? (
              <ActionForm key={editing.id ?? editing.draft.startAt} action={saveEvent} hidden={{ id: editing.id }} onSuccess={() => setEditing(null)}>
                <EventFormFields draft={editing.draft} />
              </ActionForm>
            ) : null}
            {editing?.id ? (
              <ConfirmButton
                variant="ghost"
                className="mt-2 text-destructive"
                action={async () => {
                  const state = await deleteEvent(editing.id!);
                  if (state.status === "success") setEditing(null);
                  return state;
                }}
              >
                <Trash2 /> {c("delete")}
              </ConfirmButton>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
