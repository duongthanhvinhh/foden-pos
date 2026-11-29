"use client";

import type { DateSelectArg, DatesSetArg, EventClickArg, EventContentArg, EventDropArg } from "@fullcalendar/core";
import viLocale from "@fullcalendar/core/locales/vi";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin, { type EventResizeDoneArg } from "@fullcalendar/interaction";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import { Repeat, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/shared/action-button";
import { ActionForm } from "@/components/shared/form-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { CalendarItem, EditScope, EventCategory } from "../domain/event";
import { deleteEvent, moveEvent, saveEvent } from "./actions";
import { EventFormFields, ScopePicker, type EventDraft } from "./event-form";

export const categoryColors: Record<EventCategory, string> = {
  work: "#0ea5e9",
  study: "#22c55e",
  sport: "#f59e0b",
  personal: "#a855f7",
  health: "#ef4444",
  social: "#ec4899",
  other: "#64748b",
};

const COMPACT_QUERY = "(max-width: 640px)";
function subscribeCompact(onChange: () => void) {
  const mq = window.matchMedia(COMPACT_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

const VIEW_KEY = "calendar.view";
const VIEWS = ["dayGridMonth", "timeGridWeek", "timeGridDay"];
/** Last view the owner used on a wide screen; the week time grid is the planning default. */
function storedView(): string {
  try {
    const v = window.localStorage.getItem(VIEW_KEY);
    return v && VIEWS.includes(v) ? v : "timeGridWeek";
  } catch {
    return "timeGridWeek";
  }
}

type Editing = { item?: CalendarItem; draft: EventDraft } | null;
/** A change to a repeating event waiting for "this / following / all". */
type Pending = { kind: "move"; item: CalendarItem; arg: EventDropArg | EventResizeDoneArg } | { kind: "delete"; item: CalendarItem } | null;

const isRepeating = (item: CalendarItem | undefined) => Boolean(item?.seriesId);
const target = (item: CalendarItem) => ({ id: item.id, occurrenceStart: item.occurrenceStart ?? undefined });

function EventContent({ arg }: { arg: EventContentArg }) {
  const repeating = Boolean(arg.event.extendedProps.repeating);
  return (
    <div className="flex min-w-0 items-center gap-1 overflow-hidden px-0.5 text-[11px] leading-tight">
      {/* Title first: narrow week columns would otherwise show only the time, which the grid already shows. */}
      <span className="min-w-0 truncate font-medium">{arg.event.title}</span>
      {repeating ? <Repeat className="size-3 shrink-0 opacity-90" aria-hidden /> : null}
      {arg.timeText ? <span className="min-w-0 truncate opacity-80">{arg.timeText}</span> : null}
    </div>
  );
}

export default function CalendarView({ events }: { events: CalendarItem[] }) {
  const t = useTranslations("calendar");
  const c = useTranslations("common");
  const locale = useLocale();
  const [editing, setEditing] = useState<Editing>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [scope, setScope] = useState<EditScope>("this");
  const compact = useSyncExternalStore(subscribeCompact, () => window.matchMedia(COMPACT_QUERY).matches, () => false);
  const [initialView] = useState(storedView);
  const [viewType, setViewType] = useState(initialView);
  const [busy, start] = useTransition();
  const byKey = new Map(events.map((e) => [e.key, e]));

  function runMove(item: CalendarItem, arg: EventDropArg | EventResizeDoneArg, chosen?: EditScope) {
    const { event } = arg;
    if (!event.start) return;
    const end = event.end ?? new Date(event.start.getTime() + 60 * 60 * 1000);
    start(async () => {
      const state = await moveEvent({ ...target(item), scope: chosen, startAt: event.start!.toISOString(), endAt: end.toISOString() });
      if (state.status === "error") {
        toast.error(state.message);
        arg.revert();
      }
    });
  }

  function onMove(arg: EventDropArg | EventResizeDoneArg) {
    const item = byKey.get(arg.event.id);
    if (!item) return arg.revert();
    if (isRepeating(item)) {
      setScope("this");
      setPending({ kind: "move", item, arg });
    } else runMove(item, arg);
  }

  function confirmPending() {
    if (!pending) return;
    if (pending.kind === "move") runMove(pending.item, pending.arg, scope);
    else {
      const item = pending.item;
      start(async () => {
        const state = await deleteEvent({ ...target(item), scope });
        if (state.status === "error") toast.error(state.message);
        else setEditing(null);
      });
    }
    setPending(null);
  }

  function cancelPending() {
    if (pending?.kind === "move") pending.arg.revert();
    setPending(null);
  }

  function onSelect(arg: DateSelectArg) {
    const end = arg.allDay ? new Date(arg.end.getTime() - 1) : arg.end;
    setEditing({ draft: { startAt: arg.start.toISOString(), endAt: end.toISOString(), allDay: arg.allDay } });
  }

  function onEventClick(arg: EventClickArg) {
    const item = byKey.get(arg.event.id);
    if (item) setEditing({ item, draft: item });
  }

  function onDatesSet(arg: DatesSetArg) {
    setViewType(arg.view.type);
    if (compact) return;
    try {
      window.localStorage.setItem(VIEW_KEY, arg.view.type);
    } catch {
      // Storage unavailable (private mode): the default view is fine.
    }
  }

  const item = editing?.item;
  return (
    <>
      <div className="rounded-xl border bg-card p-3 sm:p-4">
        <FullCalendar
          key={compact ? "compact" : "full"}
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView={compact ? "timeGridDay" : initialView}
          headerToolbar={compact ? { left: "prev,next", center: "title", right: "today" } : { left: "prev,next today", center: "title", right: "dayGridMonth,timeGridWeek,timeGridDay" }}
          footerToolbar={compact ? { center: "dayGridMonth,timeGridWeek,timeGridDay" } : undefined}
          locales={[viLocale]}
          locale={locale}
          firstDay={1}
          // Month grows with its rows; time grids get a fixed height so they open scrolled to the morning.
          height={viewType.startsWith("timeGrid") ? (compact ? 640 : 760) : "auto"}
          nowIndicator
          selectable
          selectMirror
          editable
          dayMaxEvents={3}
          scrollTime="06:00:00"
          slotDuration="00:30:00"
          allDayText={t("allDay")}
          events={events.map((e) => ({
            id: e.key,
            title: e.title,
            start: e.startAt,
            end: e.endAt,
            allDay: e.allDay,
            backgroundColor: categoryColors[e.category],
            borderColor: categoryColors[e.category],
            extendedProps: { repeating: isRepeating(e) },
          }))}
          eventContent={(arg) => <EventContent arg={arg} />}
          select={onSelect}
          eventClick={onEventClick}
          eventDrop={onMove}
          eventResize={onMove}
          datesSet={onDatesSet}
        />
      </div>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{item ? (isRepeating(item) ? t("editRepeating") : t("edit")) : t("new")}</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto p-5">
            {editing ? (
              <ActionForm key={item?.key ?? editing.draft.startAt} action={saveEvent} hidden={{ id: item?.id, occurrenceStart: item?.occurrenceStart }} onSuccess={() => setEditing(null)}>
                <EventFormFields draft={editing.draft} repeating={isRepeating(item)} />
              </ActionForm>
            ) : null}
            {item && isRepeating(item) ? (
              <Button
                variant="ghost"
                className="mt-2 text-destructive"
                disabled={busy}
                onClick={() => {
                  setScope("this");
                  setPending({ kind: "delete", item });
                }}
              >
                <Trash2 /> {c("delete")}
              </Button>
            ) : item ? (
              <ConfirmButton
                variant="ghost"
                className="mt-2 text-destructive"
                action={async () => {
                  const state = await deleteEvent({ id: item.id });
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

      <Dialog open={pending !== null} onOpenChange={(o) => !o && cancelPending()}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{pending?.kind === "delete" ? t("deleteRepeating") : t("moveRepeating")}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 p-5">
            <ScopePicker value={scope} onChange={setScope} name="pending-scope" showHint={pending?.kind === "move"} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={cancelPending}>
                {c("cancel")}
              </Button>
              <Button variant={pending?.kind === "delete" ? "destructive" : "default"} onClick={confirmPending}>
                {pending?.kind === "delete" ? c("delete") : t("ok")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
