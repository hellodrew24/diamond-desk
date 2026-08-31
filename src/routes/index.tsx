import { createFileRoute } from "@tanstack/react-router";
import { Desk } from "@/components/desk";
import { Providers } from "@/components/providers";
import { mlbTodayISO } from "@/lib/mlb/dates";
import { getSlate } from "@/lib/mlb/get-slate";

export const Route = createFileRoute("/")({
  loader: async () => getSlate({ data: { date: mlbTodayISO() } }),
  component: Home,
});

function Home() {
  const initialSlate = Route.useLoaderData();
  return (
    <Providers>
      <Desk initialSlate={initialSlate} />
    </Providers>
  );
}
