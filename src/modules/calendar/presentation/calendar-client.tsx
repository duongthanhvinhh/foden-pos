"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

// FullCalendar is browser-only and heavy: load it lazily on this route.
export const CalendarClient = dynamic(() => import("./calendar-view"), {
  ssr: false,
  loading: () => <Skeleton className="h-[640px]" />,
});
