import { PageHeader, PlaceholderPanel } from "../components/PageHeader";
import { Badge } from "../components/ui/Badge";

export default function CloudSimulatorPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Scenario simulation"
        title="Cloud event simulator"
        description="Drag the simulated sky from clear to overcast and watch irradiance, PV output, ramp rate and feeder risk recompute for a chosen 15-minute step."
        actions={<Badge tone="amber">SIMULATED</Badge>}
      />
      <PlaceholderPanel
        module="Module 3.2 · Simulation controls"
        points={[
          "Cloud-cover slider with live generation and ramp figures",
          "Simulation day / time pickers anchored to the dataset",
          "Historical generation vs cloud-adjusted forecast chart",
          "Feeder risk cards reacting to the simulated sky",
        ]}
        endpoints={[{ method: "POST", path: "/api/cloud-simulate" }]}
      />
    </div>
  );
}
