import warnings
warnings.filterwarnings("ignore", category=UserWarning)
warnings.filterwarnings("ignore", category=RuntimeWarning)

from src.config import RAW_DIR, PROCESSED_DIR, CHARTS_DIR
from src.validation import run_validation
from src.loader import load_as_dataframe
from src.analysis import run_full_analysis
from src.transfer_sizes import process_transfer_sizes
from src.bundle_analysis import process_bundle_analysis
from src.charts import (
    create_network_impact_charts,
    create_transfer_size_chart,
    create_rendering_timeline_chart,
    create_bundle_comparison_chart,
    create_isr_states_chart,
)
from src.isr_states import process_isr_states
from src.comparison import AnalysisResults
from src.models import AggregatedResult, PairwiseComparison, Statistics


def main() -> None:
    print("\n[1/7] Validating raw data...")
    if not run_validation(RAW_DIR):
        print("\nValidation failed. Please fix errors before continuing.")
        return

    print("\n[2/7] Loading measurements...")
    df = load_as_dataframe(RAW_DIR)

    print("\n[3/7] Running statistical analysis...")
    results, pairwise = run_full_analysis(df)

    print("\n[4/7] Exporting CSVs...")
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    results_path = PROCESSED_DIR / "results.csv"
    pairwise_path = PROCESSED_DIR / "pairwise.csv"
    results.write_csv(results_path)
    pairwise.write_csv(pairwise_path)
    print(f"  -> {results_path}")
    print(f"  -> {pairwise_path}")

    print("\n[5/7] Processing transfer sizes...")
    process_transfer_sizes(RAW_DIR, PROCESSED_DIR)

    print("\n[6/7] Processing bundle analysis...")
    process_bundle_analysis(output_dir=PROCESSED_DIR)

    print("\n[7/7] Generating charts...")
    CHARTS_DIR.mkdir(parents=True, exist_ok=True)

    aggregated_models = []
    for row in results.iter_rows(named=True):
        stats = Statistics(
            mean=row["mean"],
            median=row["median"],
            stdDev=row["stdDev"],
            min=row["min"],
            max=row["max"],
            ciLow=row["ciLow"],
            ciHigh=row["ciHigh"],
            p25=row["p25"],
            p75=row["p75"],
            p95=row["p95"],
            count=row["count"],
        )
        agg = AggregatedResult(
            networkProfile=row["networkProfile"],
            variant=row["variant"],
            metric=row["metric"],
            stats=stats,
            pValue=row.get("pValue"),
            pValueAdjusted=row.get("pValueAdjusted"),
            significant=row.get("significant"),
            normalityPValue=row.get("normalityPValue"),
            kruskalWallisH=row.get("kruskalWallisH"),
            kruskalWallisPValue=row.get("kruskalWallisPValue"),
        )
        aggregated_models.append(agg)

    pairwise_models = []
    for row in pairwise.iter_rows(named=True):
        pw = PairwiseComparison(
            networkProfile=row["networkProfile"],
            metric=row["metric"],
            group1=row["group1"],
            group2=row["group2"],
            statistic=row["statistic"],
            pValue=row["pValue"],
            pValueAdjusted=row["pValueAdjusted"],
            significant=row["significant"],
        )
        pairwise_models.append(pw)

    analysis_results = AnalysisResults(aggregated_models, pairwise_models, df)

    charts_created = []

    charts_created.extend(create_network_impact_charts(analysis_results, CHARTS_DIR))

    ts_chart = create_transfer_size_chart(RAW_DIR, CHARTS_DIR)
    if ts_chart:
        charts_created.append(ts_chart)

    for network_profile in ["desktop", "mobile-4g", "mobile-3g"]:
        charts_created.append(create_rendering_timeline_chart(network_profile, CHARTS_DIR))

    bundle_comparison = create_bundle_comparison_chart(PROCESSED_DIR, CHARTS_DIR)
    if bundle_comparison:
        charts_created.append(bundle_comparison)

    isr_files = list(RAW_DIR.glob("isr-state-*-run-*.json"))
    if isr_files:
        process_isr_states(RAW_DIR, PROCESSED_DIR)
        isr_chart = create_isr_states_chart(RAW_DIR, CHARTS_DIR)
        if isr_chart:
            charts_created.append(isr_chart)


if __name__ == "__main__":
    main()
