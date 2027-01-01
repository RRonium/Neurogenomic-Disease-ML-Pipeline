import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
PROCESSED = ROOT / "datasets" / "processed"
OUTPUT = ROOT / "docs" / "data"

REGION_NAMES = {
    "CAU-": "Caudate ",
    "HIP-": "Hippocampus ",
    "NAc-": "Nucleus Accumbens ",
    "PUT-": "Putamen ",
    "THA-": "Thalamus ",
    "aGP": "Anterior Globus Pallidus",
    "pGP": "Posterior Globus Pallidus",
    "lAMY": "Lateral Amygdala",
    "mAMY": "Medial Amygdala",
}


def load_genes():
    scores = pd.read_csv(ROOT / "artifacts" / "parkinsons_gene_scores.csv")
    gwas = pd.read_csv(PROCESSED / "parkinsons_gwas_genes.csv")
    genes = scores.merge(gwas, on="gene", how="left").sort_values("rank")
    return genes[["gene", "rank", "p_value"]]


def load_regions():
    regions = pd.read_csv(PROCESSED / "mel_boggle_d_atlas_info.csv", index_col="id")
    regions["region"] = (
        regions["label"]
        .str.replace(r"^[LR]_|_\d+$", "", regex=True)
        .str.replace("_", " ")
        .replace({f"^{short}": name for short, name in REGION_NAMES.items()}, regex=True)
    )
    return regions[["region", "hemisphere", "structure"]]


def load_expression(genes, region_ids):
    expression = pd.read_csv(PROCESSED / "parkinsons_expression_mb.csv", index_col=0)
    expression = expression.rename(columns={"GBA": "GBA1"})
    percent = (expression.loc[region_ids, genes] * 100).round().astype(int)
    return percent.to_dict(orient="list")


def save_json(data, name):
    (OUTPUT / name).write_text(json.dumps(data, separators=(",", ":")))


def main():
    genes = load_genes()
    regions = load_regions()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    save_json(json.loads(genes.to_json(orient="records", double_precision=15)), "genes.json")
    save_json(regions.to_dict(orient="records"), "regions.json")
    save_json(load_expression(genes["gene"], regions.index), "expression.json")


if __name__ == "__main__":
    main()
