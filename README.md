<div align="center">

<img src="assets/pipeline.svg" alt="Pipeline overview: GWAS risk genes and Allen Human Brain Atlas expression are combined into regional enrichment z-scores" width="100%">

# Neurogenomic Disease ML Pipeline

**Does regional gene expression explain why neurodegenerative diseases attack specific brain regions?**

A computational test of the selective vulnerability hypothesis using public GWAS and brain expression data.

![Status](https://img.shields.io/badge/status-in%20development-f59e0b?style=for-the-badge&labelColor=0f172a)
![Python](https://img.shields.io/badge/python-3.10%20%7C%203.13-38bdf8?style=for-the-badge&labelColor=0f172a&logo=python&logoColor=white)
![Jupyter](https://img.shields.io/badge/notebooks-jupyter-a78bfa?style=for-the-badge&labelColor=0f172a&logo=jupyter&logoColor=white)
<br>
![GWAS Catalog](https://img.shields.io/badge/data-GWAS%20Catalog-34d399?style=for-the-badge&labelColor=0f172a)
![Allen Human Brain Atlas](https://img.shields.io/badge/data-Allen%20Human%20Brain%20Atlas-f472b6?style=for-the-badge&labelColor=0f172a)

</div>

---

## Background

Neurodegenerative diseases do not damage the brain uniformly. Each has a characteristic region where cell loss begins:

| Disease | Region primarily affected |
|---|---|
| Parkinson's disease | Substantia nigra |
| Huntington's disease | Striatum |
| Alzheimer's disease | Hippocampus and association cortex |

Why a given disease targets a given region is not fully understood.

## Hypothesis

Regional selective vulnerability is partly explained by regional gene expression: a region degenerates in part because the genes that raise risk for the disease are unusually highly expressed there.

This project tests that hypothesis computationally, using only public data. Parkinson's disease is the validation case. The method is then extended to roughly 15 diseases to measure how often it recovers the known vulnerable region.

## Method

```mermaid
flowchart LR
    A["GWAS Catalog<br/>genome-wide significant loci"] --> B["Risk gene set<br/>weighted by -log10(p)"]
    C["Allen Human Brain Atlas<br/>regional expression via abagen"] --> D["Expression matrix<br/>regions x genes"]
    B --> E["Weighted mean expression<br/>per region"]
    D --> E
    E --> F["Permutation null<br/>1000 random gene sets"]
    F --> G["Z-score per region<br/>ranked enrichment"]
```

| Step | Description |
|---|---|
| 1. Risk genes | Retrieve genome-wide significant (p < 5e-8) associations for the disease from the GWAS Catalog REST API, restrict to the core diagnosis trait, map each association to its reported genes, and keep the lowest p-value per gene. |
| 2. Expression | Retrieve regional expression from the Allen Human Brain Atlas (6 donors) using `abagen`, parcellated by a brain atlas. |
| 3. Scoring | For each region, compute the mean expression of the risk genes weighted by -log10(p-value). |
| 4. Significance | Compare each region's score with a null distribution from 1000 random gene sets of equal size, and report a z-score per region. |
| 5. Visualization | Map regional z-scores onto a 3D brain surface. |
| 6. Validation | Check the rank of the known vulnerable region (substantia nigra for Parkinson's disease). |
| 7. Scale | Repeat across diseases and report the hit-rate. A learned model over the hand-built score is a planned extension. |

The core output per region is a continuous enrichment score. This is a ranking problem wrapped in a hypothesis test, not a classification task.

## Outputs

For each disease:

1. A ranked table of brain regions with enrichment z-scores.
2. A 3D brain map of the scores.
3. The rank of the known vulnerable region.

The study-level metric is the hit-rate: the fraction of diseases whose known vulnerable region ranks at or near the top. A negative result is informative too, since it would mean expression of risk genes alone does not account for regional vulnerability.

## Data sources

- [GWAS Catalog](https://www.ebi.ac.uk/gwas/): curated genome-wide association studies, accessed through its REST API.
- [Allen Human Brain Atlas](https://human.brain-map.org/): microarray expression from about 3,700 tissue samples across 6 donor brains, accessed through [`abagen`](https://github.com/rmarkello/abagen).
- Brain parcellation: Desikan-Killiany (used for the first pass) and Mel-Boggle-D, which combines cortical and subcortical parcels including the substantia nigra and subthalamic nucleus (NeuroVault collection 11255).

## Project status

| Stage | Status |
|---|---|
| Parkinson's risk gene retrieval and filtering | Complete |
| Expression retrieval with the Desikan-Killiany atlas | Complete |
| Regional scoring with a permutation null | First version complete |
| Atlas with subcortical coverage (Mel-Boggle-D) | In progress |
| 3D visualization | Planned |
| Validation on the substantia nigra | Planned |
| Multi-disease scaling and learned models | Planned |

## Limitations

- GWAS identifies statistical association, not causation. Genes are mapped to the loci they sit near, and the mapped gene is not always the causal one.
- Expression is measured in healthy adult brains from 6 donors, not in diseased tissue.
- Small regions such as the substantia nigra contain few tissue samples, so their estimates are less precise.
- Gene symbols differ between resources, so some risk genes cannot be matched to the expression data and are excluded.

## Repository structure

```text
neuro-disease-ml-pipeline
├── assets/                    README graphics
├── datasets/
│   ├── raw/                   Allen donor data and atlas files (not tracked)
│   └── processed/             expression matrices, atlas information, gene lists
├── notebooks/
│   ├── main_parkinson.ipynb   main analysis (Python 3.13)
│   └── fetch_allen_data.ipynb Allen data retrieval via abagen (Python 3.10 environment)
├── src/                       reusable code (planned)
└── artifacts/                 figures and results (planned)
```

`abagen` is unmaintained and incompatible with current numpy and pandas, so it runs in an isolated Python 3.10 environment that only exports CSV files for the main notebook.
