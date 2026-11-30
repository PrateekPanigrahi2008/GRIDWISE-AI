"""GRIDWISE AI - Streamlit application (Phase 1).

Run:  streamlit run app.py
"""

from __future__ import annotations

import numpy as np
import pandas as pd
import streamlit as st
import plotly.graph_objects as go

from src.data_generator import load_dataset, FEEDERS, INTERVAL_MIN, feeder_col
from src.forecasting import SolarForecaster, FORECAST_STEPS
from src.cloud_simulator import (simulate_cloud_impact,
                                 simulate_cloud_forecast, peak_solar_index,
                                 available_days, day_timestamps,
                                 dataset_row_index)
from src.feeder_engine import (current_feeder_state, feeder_ramp_series,
                               feeder_snapshot)
from src.intervention import (export_cap_scenario, compare_scenarios,
                              curtailment_profile, export_cap_scenario_stress)
from src.metrics import summarize_metrics
from src import theme

theme.apply_theme()

st.set_page_config(
    page_title="GRIDWISE AI",
    page_icon="🔆",
    layout="wide",
    initial_sidebar_state="expanded",
)

# ---------------------------------------------------------------------------
# Cached data + model
# ---------------------------------------------------------------------------


@st.cache_resource(show_spinner="Training forecasting model...")
def get_forecaster(_df: pd.DataFrame, total_capacity_kw: float,
                   seed: int) -> SolarForecaster:
    fc = SolarForecaster(seed=seed)
    fc.evaluate_holdout(_df, total_capacity_kw)
    return fc


data = load_dataset()
df = data["timeseries"]
inst = data["installations"]
meta = data["meta"]
TOTAL_CAP = meta["total_capacity_kw"]

forecaster = get_forecaster(df, TOTAL_CAP, seed=42)
metrics = forecaster.test_metrics_


# ---------------------------------------------------------------------------
# Sidebar
# ---------------------------------------------------------------------------

st.sidebar.markdown("## 🔆 GRIDWISE AI")
st.sidebar.caption("Cloud-Aware Predictive Distribution Grid Intelligence\n\n"
                   "*Predict the cloud. Forecast the power. Protect the grid.*")
page = st.sidebar.radio("Navigation", ["Overview", "Solar Forecasting",
                                       "Cloud Simulator", "Feeder Monitoring",
                                       "Intervention Replay"])
st.sidebar.divider()
cloud_slider_val = st.sidebar.slider(
    "Simulated cloud cover (global)", 0.0, 1.0, float(df["cloud_cover_sim"].iloc[-1]),
    0.05, help="Drives the Cloud Simulator and Feeder pages. SIMULATED.")
st.sidebar.caption(f"⚠️ {meta['data_label']}")
st.sidebar.caption(f"📍 {meta['location_note']}")

st.sidebar.divider()
st.sidebar.metric("Installed capacity", f"{TOTAL_CAP:,.0f} kW")


# ---------------------------------------------------------------------------
# Reusable chart helpers
# ---------------------------------------------------------------------------


def generation_history_fig(window_hours: int = 48) -> go.Figure:
    w = window_hours * 4
    sub = df.tail(w)
    fig = go.Figure()
    fig.add_trace(go.Scatter(x=sub["timestamp"], y=sub["pv_kw"],
                             name="PV generation (kW)",
                             line=dict(color=theme.SOLAR, width=2)))
    fig.add_trace(go.Scatter(x=sub["timestamp"], y=sub["load_fdr01_kw"],
                             name="Load FDR-01 (kW)",
                             line=dict(color=theme.LOAD, width=1.5,
                                       dash="dot")))
    fig.add_trace(go.Scatter(x=sub["timestamp"], y=sub["load_fdr02_kw"],
                             name="Load FDR-02 (kW)",
                             line=dict(color=theme.GREEN, width=1.5,
                                       dash="dot")))
    fig.add_trace(go.Scatter(x=sub["timestamp"], y=sub["load_fdr03_kw"],
                             name="Load FDR-03 (kW)",
                             line=dict(color=theme.NET, width=1.5,
                                       dash="dot")))
    fig.update_layout(title="Generation & load — last 48 h (simulated)",
                      xaxis_title="Time", yaxis_title="kW")
    return theme.style_fig(fig)


# ---------------------------------------------------------------------------
# Page: Overview
# ---------------------------------------------------------------------------

if page == "Overview":
    st.title("Executive Dashboard")
    st.caption("All figures are outputs of a simulated dataset — "
               "not real Bhubaneswar measurements.")

    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Installed PV capacity", f"{TOTAL_CAP:,.0f} kW")
    current_pv = float(df["pv_kw"].iloc[-1])
    c2.metric("Current generation", f"{current_pv:,.0f} kW",
              f"{100 * current_pv / TOTAL_CAP:.0f}% of capacity")
    fc_next = forecaster.forecast_next(df)
    horizon_kw = float(np.mean(fc_next.predictions_kw))
    c3.metric("Forecast (next 90 min avg)", f"{horizon_kw:,.0f} kW",
              f"{horizon_kw - current_pv:+,.0f} kW vs now")
    c4.metric("Installations", f"{meta['n_installations']}")

    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Monitored feeders", len(FEEDERS))
    snap = current_feeder_state(df, cloud_slider_val)
    n_high = int((snap["Risk class"] == "HIGH").sum())
    n_mod = int((snap["Risk class"] == "MODERATE").sum())
    grid_risk = "HIGH" if n_high else ("MODERATE" if n_mod else "LOW")
    c2.metric("Grid-risk status (screening)", grid_risk)
    c3.metric("Feeders at HIGH risk", n_high)
    c4.metric("Feeders at MODERATE risk", n_mod)

    st.plotly_chart(generation_history_fig(), use_container_width=True)

    left, right = st.columns([1, 2])
    with left:
        st.subheader("Fleet composition")
        comp = inst.groupby("customer_type")["capacity_kw"].agg(
            ["count", "sum"]).reset_index()
        comp.columns = ["Type", "Installations", "Capacity (kW)"]
        st.dataframe(comp, hide_index=True)
        cap_by_feeder = inst.groupby("feeder")["capacity_kw"].sum()
        fig = go.Figure(go.Bar(
            x=list(cap_by_feeder.index),
            y=cap_by_feeder.values,
            marker_color=theme.ACCENT))
        fig.update_layout(title="Installed capacity by feeder (kW)")
        theme.style_fig(fig, height=320)
        st.plotly_chart(fig, use_container_width=True)
    with right:
        st.subheader("Feeder snapshot (current, cloud-adjusted)")
        st.dataframe(snap, hide_index=True, use_container_width=True)
        st.caption("Voltage-risk screening is an illustrative estimate, "
                   "not an actual voltage prediction.")

# ---------------------------------------------------------------------------
# Page: Solar Forecasting
# ---------------------------------------------------------------------------

elif page == "Solar Forecasting":
    st.title("Solar Generation Forecasting")
    st.caption("Model: HistGradientBoosting on simulated weather features. "
               "Assumption: future cloud/weather treated as known "
               "(perfect-NWP). All data simulated.")

    m = metrics
    c1, c2, c3, c4, c5 = st.columns(5)
    c1.metric("MAE (hold-out)", f"{m['mae']:.1f} kW")
    c2.metric("RMSE (hold-out)", f"{m['rmse']:.1f} kW")
    c3.metric("MAPE daylight", f"{m['mape']:.1f}%")
    c4.metric("Skill vs persistence", f"{m['skill_persistence']:+.2f}")
    c5.metric("Train / test rows", f"{m['n_train']:,} / {m['n_test']:,}")

    st.markdown("#### Held-out performance vs baselines")
    base_df = pd.DataFrame({
        "Baseline": list(m["baseline_mae"].keys()),
        "MAE (kW)": [round(v, 1) for v in m["baseline_mae"].values()],
    })
    base_df.loc[len(base_df)] = ["ML model (this system)",
                                 round(m["mae"], 1)]
    st.dataframe(base_df, hide_index=True)

    st.markdown("#### Next 6 intervals (90 min) forecast")
    fc = forecaster.forecast_next(df)
    hist = df.tail(96)
    fig = go.Figure()
    fig.add_trace(go.Scatter(x=hist["timestamp"], y=hist["pv_kw"],
                             name="Actual (simulated)",
                             line=dict(color=theme.SOLAR, width=2)))
    fig.add_trace(go.Scatter(
        x=fc.timestamps, y=fc.predictions_kw, name="Forecast (ML)",
        line=dict(color=theme.GREEN, width=2)))
    fig.add_trace(go.Scatter(
        x=fc.timestamps,
        y=np.roll(hist["pv_kw"].to_numpy(), 0)[-FORECAST_STEPS:],
        name="Persistence (naive)",
        line=dict(color=theme.LOAD, width=2, dash="dot")))
    fig.add_vline(x=hist["timestamp"].iloc[-1],
                  line_color="white", opacity=0.4)
    fig.update_layout(title="Generation: history + 90-min forecast (kW)",
                      yaxis_title="kW")
    theme.style_fig(fig)
    st.plotly_chart(fig, use_container_width=True)

    with st.expander("Evaluation protocol (read before quoting numbers)"):
        st.markdown(
            "- Chronological 80/20 split; metrics are on the final 20% "
            "of the simulated timeline (never seen in training).\n"
            "- 1-step-ahead protocol with actual simulated weather given "
            "to the model (nowcast-quality test).\n"
            "- Persistence baseline: next value = last observed value.\n"
            "- Clear-sky baseline: clear-sky GHI × capacity × 0.75.\n"
            "- MAPE excludes night rows (|P| < 5 kW) to avoid divide-by-"
            "zero inflation; percentages shown only for daylight.")
        st.dataframe(
            summarize_metrics(forecaster.eval_arrays_["y_true"],
                              forecaster.eval_arrays_["y_pred"],
                              forecaster.eval_arrays_["persistence"]),
            hide_index=True)

# ---------------------------------------------------------------------------
# Page: Cloud Simulator
# ---------------------------------------------------------------------------

elif page == "Cloud Simulator":
    st.title("Cloud Event Simulator")
    st.caption("SIMULATED conditions only — nothing here is a real "
               "measurement. Pick a moment in the simulated dataset and "
               "change the sky.")

    # --- Simulation-time selector (defaults to peak-solar daytime) ---
    default_idx = peak_solar_index(df)
    default_day = pd.Timestamp(df["timestamp"].iloc[default_idx]).date()
    day_options = available_days(df)
    sel_day = st.selectbox("Simulation day", day_options,
                           index=day_options.index(default_day))
    day_ts = day_timestamps(df, sel_day)

    # Offer 15-min steps of that day; default to the peak-solar step.
    ts_labels = [t.strftime("%H:%M") for t in day_ts]
    day_idx_map = {t: i for i, t in enumerate(day_ts)}
    sel_time_label = st.select_slider(
        "Simulation time (15-min steps)", ts_labels,
        value=pd.Timestamp(df["timestamp"].iloc[default_idx]).strftime("%H:%M"))
    ts_index = dataset_row_index(
        df, day_ts[ts_labels.index(sel_time_label)])

    if not (df["ghi_clear_wm2"].iloc[ts_index] > 5.0):
        st.warning("Selected time is at night — solar generation is "
                   "physically zero. Pick a daytime step to see the "
                   "cloud response.")

    # --- Cloud slider (page-level) ---
    cloud_val = st.slider(
        "Simulated cloud cover", 0.0, 1.0, cloud_slider_val, 0.05,
        help="0 = clear sky, 1 = overcast. SIMULATED sky condition.")

    impact = simulate_cloud_impact(df, TOTAL_CAP, cloud_val,
                                   ts_index=ts_index)

    st.caption(f"Simulation moment: **{impact['timestamp']:%d %b %Y %H:%M}** "
               f"(simulated dataset step)")

    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Baseline generation", f"{impact['pv_now_kw']:,.0f} kW")
    delta = impact["change_kw"]
    c2.metric("Generation under simulated sky", f"{impact['pv_sim_kw']:,.0f} kW",
              f"{delta:+,.0f} kW" if abs(delta) > 0.5 else "~0")
    c3.metric("Estimated ramp", f"{impact['ramp_kw_per_min']:+.1f} kW/min")
    c4.metric("Simulated GHI", f"{impact['ghi_sim_wm2']:,.0f} W/m²",
              f"clear-sky {impact['ghi_clear_wm2']:,.0f}")

    st.markdown("#### Forecast from selected moment (next 6 × 15 min)")
    fc_cloud, fc_ts = simulate_cloud_forecast(forecaster, df, cloud_val,
                                              ts_index=ts_index)
    fc_base, fc_base_ts = simulate_cloud_forecast(forecaster, df, None,
                                                  ts_index=ts_index)

    hist_start = ts_index - 96
    hist = df.iloc[max(0, hist_start): ts_index + 1]
    fig = go.Figure()
    # History up to the simulation moment
    fig.add_trace(go.Scatter(
        x=hist["timestamp"], y=hist["pv_kw"], name="History (simulated)",
        line=dict(color=theme.SOLAR, width=2)))
    # Forecast traces, clearly distinguished by dash pattern
    fig.add_trace(go.Scatter(
        x=fc_base_ts, y=fc_base, name="Baseline forecast (dataset sky)",
        line=dict(color=theme.LOAD, width=2, dash="dot")))
    fig.add_trace(go.Scatter(
        x=fc_ts, y=fc_cloud, name=f"Cloud-adjusted forecast ({cloud_val:.0%})",
        line=dict(color=theme.GREEN, width=3, dash="dash")))
    fig.add_vline(x=impact["timestamp"], line_color="white", opacity=0.4,
                  annotation_text="simulation moment")
    fig.update_layout(title="Historical generation vs forecasts (kW)",
                      yaxis_title="kW")
    theme.style_fig(fig)
    st.plotly_chart(fig, use_container_width=True)

    st.markdown("#### Feeder risk under simulated cloud")
    snap = current_feeder_state(df, cloud_val)
    color_map = {"LOW": theme.GREEN, "MODERATE": theme.YELLOW,
                 "HIGH": theme.RED}
    for _, row in snap.iterrows():
        with st.container(border=True):
            c1, c2, c3, c4 = st.columns([2, 2, 2, 2])
            c1.markdown(f"**{row['Feeder']}**  \nRisk: :{'green' if row['Risk class']=='LOW' else 'orange' if row['Risk class']=='MODERATE' else 'red'}[{row['Risk class']}]")
            c2.metric("PV (kW)", f"{row['PV generation (kW)']:.0f}")
            c3.metric("Load (kW)", f"{row['Estimated load (kW)']:.0f}")
            c4.metric("Net (kW)", f"{row['Net balance (kW)']:.0f}")
            st.caption(f"Reverse flow: {row['Reverse power flow']} · "
                       f"Voltage screening: {row['Voltage-risk screening']}")

    st.caption("Voltage-risk screening values are illustrative heuristics "
               "based on net export, not real voltage computations. "
               "All generation/GHI values are simulated.")

# ---------------------------------------------------------------------------
# Page: Feeder Monitoring
# ---------------------------------------------------------------------------

elif page == "Feeder Monitoring":
    st.title("Feeder Monitoring")
    st.caption("Per-feeder balance and screening indicators. "
               "SIMULATED data; voltage indicators are illustrative "
               "screening estimates, not actual voltage predictions.")

    snap = current_feeder_state(df, cloud_slider_val)

    st.markdown("#### Current snapshot (cloud-adjusted)")
    st.dataframe(snap, hide_index=True, use_container_width=True)

    st.markdown("#### Net power balance by feeder")
    fig = go.Figure(go.Bar(
        x=snap["Feeder"],
        y=snap["Net balance (kW)"],
        marker_color=[theme.RISK_COLORS[r] for r in snap["Risk class"]],
        text=[f"{v:+.0f}" for v in snap["Net balance (kW)"]],
        textposition="outside"))
    fig.add_hline(y=0, line_color="white")
    fig.update_layout(yaxis_title="Load − PV (kW). Negative = export")
    theme.style_fig(fig)
    st.plotly_chart(fig, use_container_width=True)

    st.markdown("#### 24 h history per feeder")
    tab_f1, tab_f2, tab_f3 = st.tabs(FEEDERS)
    for tab, feeder in zip((tab_f1, tab_f2, tab_f3), FEEDERS):
        with tab:
            w = df.tail(96)
            fig = go.Figure()
            fig.add_trace(go.Scatter(x=w["timestamp"],
                                     y=w[f"pv_{feeder_col(feeder)}_kw"],
                                     name="PV", line=dict(color=theme.SOLAR)))
            fig.add_trace(go.Scatter(x=w["timestamp"],
                                     y=w[f"load_{feeder_col(feeder)}_kw"],
                                     name="Load", line=dict(color=theme.LOAD)))
            ramp = feeder_ramp_series(df, feeder).tail(96)
            fig.add_trace(go.Scatter(x=ramp.index, y=ramp.values,
                                     name="Ramp (kW/min)",
                                     yaxis="y2",
                                     line=dict(color=theme.NET, width=1)))
            fig.update_layout(
                yaxis=dict(title="kW"),
                yaxis2=dict(title="kW/min", overlaying="y", side="right",
                            showgrid=False))
            theme.style_fig(fig)
            st.plotly_chart(fig, use_container_width=True)
            st.caption(f"Max |ramp| last 24 h: "
                       f"{ramp.abs().max():.1f} kW/min (simulated)")

# ---------------------------------------------------------------------------
# Page: Intervention Replay
# ---------------------------------------------------------------------------

else:
    st.title("Counterfactual Intervention Replay")
    st.warning("This page replays SIMULATED history under a hypothetical "
               "export-cap policy. It is a simulation, not a live "
               "grid-control action.")

    feeder_choice = st.selectbox("Feeder", FEEDERS)
    from src.feeder_engine import FEEDER_RATING_KW
    rating = FEEDER_RATING_KW[feeder_choice]
    default_cap = rating * 0.40

    scenario = st.radio(
        "Operating scenario",
        ["Normal operating scenario",
         "High solar penetration stress-test (SIMULATED)"],
        help="The stress-test is a synthetic scenario with ~3x rooftop "
             "capacity and reduced daytime demand, creating measurable "
             "reverse export. All data simulated.")
    is_stress = scenario.startswith("High solar penetration")

    cap_kw = st.slider("Export cap (kW)", 25.0, rating, default_cap, 25.0)

    if is_stress:
        replay = export_cap_scenario_stress(df, feeder_choice,
                                            cap_kw=cap_kw)
        st.caption("⚠️ STRESS-TEST SCENARIO — synthetic data: PV fleet "
                   "scaled ×3, daytime load reduced to 55% of baseline. "
                   "Not a real measurement or forecast.")
    else:
        replay = export_cap_scenario(df, feeder_choice, cap_kw=cap_kw)
    cmp = compare_scenarios(replay)

    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Solar accepted — A (baseline)", f"{cmp['energy_accepted_A_kwh']:,.0f} kWh")
    c2.metric("Solar accepted — B (capped)", f"{cmp['energy_accepted_B_kwh']:,.0f} kWh",
              f"{cmp['solar_utilisation_B_pct']:.0f}% utilisation")
    c3.metric("Curtailed energy", f"{cmp['energy_curtailed_kwh']:,.0f} kWh")
    c4.metric("Export reduction", f"{cmp['export_reduction_pct']:.0f}%",
              f"export {cmp['export_energy_A_kwh']:,.0f} → "
              f"{cmp['export_energy_B_kwh']:,.0f} kWh")

    st.markdown(f"#### Generation accepted by feeder (last 7 days) — "
                f"{'STRESS-TEST (SIMULATED)' if is_stress else 'normal scenario'}")
    w = replay.tail(96 * 7)
    fig = go.Figure()
    fig.add_trace(go.Scatter(x=w["timestamp"], y=w["pv_baseline_kw"],
                             name="Baseline PV", line=dict(color=theme.SOLAR)))
    fig.add_trace(go.Scatter(x=w["timestamp"], y=w["pv_accepted_kw"],
                             name="Accepted (capped)",
                             line=dict(color=theme.GREEN)))
    fig.add_trace(go.Scatter(x=w["timestamp"], y=w["load_kw"],
                             name="Load", line=dict(color=theme.LOAD,
                                                   dash="dot")))
    # True accepted-PV ceiling is load + cap (varies with load), so draw
    # it as a trace rather than a horizontal line.
    fig.add_trace(go.Scatter(
        x=w["timestamp"], y=w["load_kw"] + cap_kw,
        name=f"Accepted ceiling (load + {cap_kw:.0f} kW cap)",
        line=dict(color=theme.RED, width=1, dash="dash"),
        opacity=0.7))
    fig.update_layout(yaxis_title="kW")
    theme.style_fig(fig)
    st.plotly_chart(fig, use_container_width=True)

    st.markdown("#### Daily curtailed energy (simulated)")
    daily = curtailment_profile(replay)
    fig = go.Figure(go.Bar(x=daily["date"],
                           y=daily["pv_curtailed_kw"],
                           marker_color=theme.RED))
    fig.update_layout(yaxis_title="kWh curtailed / day")
    theme.style_fig(fig, height=320)
    st.plotly_chart(fig, use_container_width=True)

    with st.expander("Scenario detail (last 24 h)"):
        st.dataframe(replay.tail(96), hide_index=True,
                     use_container_width=True)
