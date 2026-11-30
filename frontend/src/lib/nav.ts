/** Per-route topbar context (location chip + subtitle). */

export type LocationState = "overview" | "forecasting" | "cloud" | "feeders" | "intervention";

export const LOCATION_LABELS: Record<LocationState, string> = {
  overview: "Executive View",
  forecasting: "ML Forecast",
  cloud: "Scenario Simulation",
  feeders: "Illustrative screening",
  intervention: "Counterfactual",
};
