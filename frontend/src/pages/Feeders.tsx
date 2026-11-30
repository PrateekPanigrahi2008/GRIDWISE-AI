import { PageHeader, PlaceholderPanel } from "../components/PageHeader";
import { Badge } from "../components/ui/Badge";

export default function FeedersPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Grid monitoring"
        title="Feeder monitoring"
        description="Per-feeder PV, load, net balance and reverse-power-flow screening across three distribution feeders, with 24-hour ramp history."
        actions={<Badge tone="amber">Illustrative screening</Badge>}
      />
      <PlaceholderPanel
        module="Module 3.2 · Feeder tables & charts"
        points={[
          "Snapshot table with PV / load / net balance and risk class",
          "Net-balance bar chart (negative = export)",
          "Per-feeder 24-hour history with ramp overlay",
          "Voltage-risk screening disclaimers inline",
        ]}
        endpoints={[{ method: "GET", path: "/api/feeders" }]}
      />
    </div>
  );
}
