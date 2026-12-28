import type { Metadata } from "next";
import { CalendarManager } from "@/features/admin/components/calendar-manager";

export const metadata: Metadata = { title: "Schedule & calendar" };

export default function AdminCalendarPage() {
  return <CalendarManager />;
}
