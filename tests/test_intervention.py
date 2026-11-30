"""Regression tests for intervention replay calculations.

Covers the NameError crash (missing numpy import) and verifies the
export-cap counterfactual arithmetic: accepted PV, export and curtailed
energy for Scenario A (baseline) vs Scenario B (capped).
"""

import numpy as np
import pandas as pd
import pytest

from src.data_generator import generate_dataset, feeder_col, FEEDERS
from src.intervention import (export_cap_scenario, compare_scenarios,
                              curtailment_profile, all_feeders_replay,
                              export_cap_scenario_stress,
                              stress_test_scenario,
                              HOURS_PER_INTERVAL)


@pytest.fixture(scope="module")
def dataset():
    return generate_dataset(seed=42)


def _handmade_frame() -> pd.DataFrame:
    """Small synthetic frame with hand-checkable values (kW)."""
    n = 4
    return pd.DataFrame({
        "timestamp": pd.date_range("2026-01-05 11:00", periods=n,
                                   freq="15min"),
        f"pv_{feeder_col('FDR-01')}_kw": [100.0, 150.0, 200.0, 50.0],
        f"load_{feeder_col('FDR-01')}_kw": [120.0, 80.0, 90.0, 30.0],
    })


def test_export_cap_scenario_imports_and_runs(dataset):
    """Regression: module previously crashed with NameError: np not
    defined at `accepted = np.minimum(...)`."""
    replay = export_cap_scenario(dataset["timeseries"], "FDR-01")
    assert len(replay) == len(dataset["timeseries"])
    assert {"pv_baseline_kw", "pv_accepted_kw", "pv_curtailed_kw",
            "load_kw", "export_baseline_kw", "export_capped_kw"} \
        <= set(replay.columns)


def test_export_cap_math_handmade():
    """Verify accepted/export/curtailed arithmetic against hand-computed
    values with cap = 100 kW.

    pv:     100, 150, 200, 50
    load:   120,  80,  90, 30
    accepted = min(pv, load + 100) = 100, 150, 190, 50
    curtailed = pv - accepted      =   0,   0,  10,  0
    export A  = max(0, pv - load)  =   0,  70, 110, 20
    export B  = max(0, acc - load) =   0,  70, 100, 20
    """
    replay = export_cap_scenario(_handmade_frame(), "FDR-01", cap_kw=100.0)
    assert np.allclose(replay["pv_accepted_kw"], [100.0, 150.0, 190.0, 50.0])
    assert np.allclose(replay["pv_curtailed_kw"], [0.0, 0.0, 10.0, 0.0])
    assert np.allclose(replay["export_baseline_kw"], [0.0, 70.0, 110.0, 20.0])
    assert np.allclose(replay["export_capped_kw"], [0.0, 70.0, 100.0, 20.0])


def test_curtailed_energy_consistency(dataset):
    """Summed curtailed energy must equal (A accepted - B accepted), and
    B utilisation must be <= A's, since capping only removes export."""
    replay = export_cap_scenario(dataset["timeseries"], "FDR-02")
    cmp = compare_scenarios(replay)

    accepted_delta = (cmp["energy_accepted_A_kwh"]
                      - cmp["energy_accepted_B_kwh"])
    assert cmp["energy_curtailed_kwh"] == pytest.approx(accepted_delta,
                                                        abs=0.2)
    assert cmp["solar_utilisation_B_pct"] <= cmp["solar_utilisation_A_pct"]
    assert cmp["export_energy_B_kwh"] <= cmp["export_energy_A_kwh"]
    # Export reduction percentage is between 0 and 100
    assert 0.0 <= cmp["export_reduction_pct"] <= 100.0


def test_tighter_cap_curts_more():
    """A tighter cap must curtail more — but only when export actually
    occurs (curtailment requires pv > load + cap). The default dataset's
    feeders never export (PV capacity well below load), so use a
    hand-made export-heavy frame."""
    replay_small = export_cap_scenario(_handmade_frame(), "FDR-01",
                                       cap_kw=5.0)
    replay_large = export_cap_scenario(_handmade_frame(), "FDR-01",
                                       cap_kw=200.0)
    curtailed_small = replay_small["pv_curtailed_kw"].sum()
    curtailed_large = replay_large["pv_curtailed_kw"].sum()
    # Tight cap curtails substantially; loose (200 kW) cap curtails
    # nothing because load + cap always exceeds PV in this frame.
    assert curtailed_small > 0
    assert curtailed_small > curtailed_large
    assert curtailed_large == pytest.approx(0.0)


def test_no_curtailment_when_never_exporting(dataset):
    """If PV never exceeds load (default dataset: max PV 444 kW vs min
    load 323 kW on FDR-01 — but never simultaneously), no cap binding
    means zero curtailment. Verifies no spurious curtailment."""
    replay = export_cap_scenario(dataset["timeseries"], "FDR-01",
                                 cap_kw=5.0)
    assert replay["pv_curtailed_kw"].sum() == pytest.approx(0.0)
    assert replay["export_baseline_kw"].sum() == pytest.approx(0.0)


def test_curtailment_profile_daily(dataset):
    replay = export_cap_scenario(dataset["timeseries"], "FDR-01")
    daily = curtailment_profile(replay)
    # 30 days -> 30 daily buckets; total must match the replay total
    assert len(daily) == 30
    assert daily["pv_curtailed_kw"].sum() == pytest.approx(
        replay["pv_curtailed_kw"].sum() * HOURS_PER_INTERVAL, rel=1e-6)


def test_all_feeders_replay(dataset):
    replays = all_feeders_replay(dataset["timeseries"])
    assert set(replays.keys()) == set(FEEDERS)
    for feeder, replay in replays.items():
        assert len(replay) == len(dataset["timeseries"])
        assert (replay["pv_curtailed_kw"] >= 0).all()


def test_chart_inputs_are_plotly_safe(dataset):
    """Regression: the Intervention Replay chart previously passed a
    pandas Series to fig.add_hline(y=...) -> 'truth value of a Series is
    ambiguous'. These checks pin the chart's underlying data contract:
    every x is a datetime array, every y a numeric ndarray, and the
    accepted-ceiling trace (load + cap) is numeric per-timestep.
    """
    replay = export_cap_scenario(dataset["timeseries"], "FDR-01",
                                 cap_kw=100.0)
    cap_kw = 100.0
    x = pd.to_datetime(replay["timestamp"])
    assert pd.api.types.is_datetime64_any_dtype(x)

    for col in ("pv_baseline_kw", "pv_accepted_kw", "load_kw"):
        y = replay[col].to_numpy(dtype=float)
        assert np.issubdtype(y.dtype, np.floating)
        assert np.isfinite(y).all()

    # Accepted-ceiling trace value: load + cap must be numeric and >=
    # accepted PV everywhere (the cap never cuts below accepted PV).
    ceiling = replay["load_kw"].to_numpy(dtype=float) + cap_kw
    assert np.issubdtype(ceiling.dtype, np.floating)
    assert (ceiling >= replay["pv_accepted_kw"].to_numpy()).all()

    # Daily curtailment profile chart inputs
    daily = curtailment_profile(replay)
    assert np.issubdtype(daily["pv_curtailed_kw"].to_numpy().dtype,
                         np.floating)


# ---------------------------------------------------------------------------
# High-penetration stress-test scenario (SYNTHETIC, labelled)
# ---------------------------------------------------------------------------

def test_stress_scenario_produces_positive_curtailment(dataset):
    """A restrictive cap must cause positive curtailment in the
    stress-test scenario (where PV exceeds load in daylight)."""
    replay = export_cap_scenario_stress(dataset["timeseries"], "FDR-01",
                                        cap_kw=50.0)
    assert replay["pv_curtailed_kw"].sum() > 0
    assert replay["export_baseline_kw"].sum() > 0  # reverse export exists


def test_stress_accepted_never_exceeds_load_plus_cap(dataset):
    """Cap logic invariant: accepted PV <= load + cap at every step."""
    for cap in (25.0, 150.0, 400.0):
        replay = export_cap_scenario_stress(dataset["timeseries"],
                                            "FDR-02", cap_kw=cap)
        excess = (replay["pv_accepted_kw"]
                  - replay["load_kw"] - cap).clip(lower=0)
        # abs tolerance: values are float-rounded (worst case ~1e-12)
        assert excess.sum() == pytest.approx(0.0, abs=1e-6)


def test_stress_increasing_cap_reduces_or_maintains_curtailment(dataset):
    """Monotonicity: larger cap never increases curtailed energy."""
    curtailments = []
    for cap in (25.0, 100.0, 200.0, 400.0, 800.0):
        replay = export_cap_scenario_stress(dataset["timeseries"],
                                            "FDR-03", cap_kw=cap)
        curtailments.append(replay["pv_curtailed_kw"].sum())
    for a, b in zip(curtailments, curtailments[1:]):
        assert b <= a + 1e-6


def test_stress_high_cap_produces_zero_curtailment(dataset):
    """A sufficiently high cap accepts everything the feeder could
    export -> zero curtailment."""
    replay = export_cap_scenario_stress(dataset["timeseries"], "FDR-01",
                                        cap_kw=5000.0)
    assert replay["pv_curtailed_kw"].sum() == pytest.approx(0.0)
    # And export equals the unconstrained baseline export
    assert replay["export_capped_kw"].sum() == pytest.approx(
        replay["export_baseline_kw"].sum())


def test_normal_scenario_unchanged_by_stress_addition(dataset):
    """The normal-scenario function must return identical results to the
    verified pre-stress behavior: no export, no curtailment, same frame
    length, and no 'scenario' column."""
    replay = export_cap_scenario(dataset["timeseries"], "FDR-01",
                                 cap_kw=100.0)
    assert len(replay) == len(dataset["timeseries"])
    assert replay["pv_curtailed_kw"].sum() == pytest.approx(0.0)
    assert replay["export_baseline_kw"].sum() == pytest.approx(0.0)
    assert "scenario" not in replay.columns
    # Hand-check with the handmade export frame still holds
    r2 = export_cap_scenario(_handmade_frame(), "FDR-01", cap_kw=100.0)
    assert np.allclose(r2["pv_accepted_kw"], [100.0, 150.0, 190.0, 50.0])


def test_stress_scenario_is_physically_consistent(dataset):
    """Stress PV/load must preserve shapes: PV scales exactly by the
    penetration factor, load by the load factor, same timestamps."""
    ts = dataset["timeseries"]
    stress = stress_test_scenario(ts, "FDR-01", penetration_factor=3.0,
                                  load_factor=0.55)
    col = feeder_col("FDR-01")
    assert np.allclose(stress[f"pv_{col}_kw"],
                       ts[f"pv_{col}_kw"] * 3.0)
    assert np.allclose(stress[f"load_{col}_kw"],
                       ts[f"load_{col}_kw"] * 0.55)
    assert (stress["timestamp"].to_numpy()
            == ts["timestamp"].to_numpy()).all()
