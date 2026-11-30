import { PageHeader, PlaceholderPanel } from "../components/PageHeader";
import { Badge } from "../components/ui/Badge";

export default function InterventionPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Counterfactual analysis"
        title="Intervention replay"
        description="Replay a feeder's history under a hypothetical export-cap policy, comparing accepted solar, curtailed energy and export reduction against the uncapped baseline."
        actions={<Badge tone="rose">Simulated policy</Badge>}
      />
      <PlaceholderPanel
        module="Module 3.2 · Scenario replay"
        points={[
          "Feeder selector and export-cap slider",
          "Normal vs high-penetration stress-test toggle",
          "Accepted-generation time series with dynamic ceiling",
          "Daily curtailed-energy profile and comparison tiles",
        ]}
        endpoints={[{ method: "POST", path: "/api/intervention" }]}
      />
    </div>
  );
}
