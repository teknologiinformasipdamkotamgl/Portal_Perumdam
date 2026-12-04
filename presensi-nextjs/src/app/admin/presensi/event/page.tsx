import { getAdminEventRecap } from "@/app/actions/event";
import EventRecapClient from "./EventRecapClient";

export const dynamic = "force-dynamic";

export default async function AdminEventRecapPage() {
  const res = await getAdminEventRecap();
  const today = new Date().toISOString().split("T")[0];

  return (
    <EventRecapClient
      initialDate={res.date || today}
      initialData={res.data || []}
    />
  );
}
