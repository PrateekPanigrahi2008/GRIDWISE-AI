import { PageHeader, PlaceholderPanel } from "../components/PageHeader";
import { Badge } from "../components/ui/Badge";

export default function ForecastingPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Machine learning"
        title="Solar generation forecasting"
        description="A gradient-boosted model predicts the next 90 minutes of fleet generation, benchmarked against persistence and clear-sky baselines on a chronological hold-out split."
        actions={<Badge tone="sky">Perfect-NWP assumption</Badge>}
      />
      <PlaceholderPanel
        module="Module 3.2 · Forecast visualisation"
        points={[
          "Hold-out MAE / RMSE / MAPE and skill-vs-persistence tiles",
          "History + 6-interval forecast chart with baseline overlays",
          "Baseline comparison table (ML vs persistence vs clear-sky)",
          "Evaluation protocol notes shown alongside the numbers",
        ]}
        endpoints={[{ method: "GET", path: "/api/forecast" }]}
      />
    </div>
  );
}
