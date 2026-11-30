import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "./AppLayout";
import OverviewPage from "./pages/Overview";
import ForecastingPage from "./pages/Forecasting";
import CloudSimulatorPage from "./pages/CloudSimulator";
import FeedersPage from "./pages/Feeders";
import InterventionPage from "./pages/Intervention";
import SettingsPage from "./pages/Settings";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<OverviewPage />} />
          <Route path="forecasting" element={<ForecastingPage />} />
          <Route path="cloud-simulator" element={<CloudSimulatorPage />} />
          <Route path="feeders" element={<FeedersPage />} />
          <Route path="intervention" element={<InterventionPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
