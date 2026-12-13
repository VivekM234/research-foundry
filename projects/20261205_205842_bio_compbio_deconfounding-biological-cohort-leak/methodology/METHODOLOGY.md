# Full Research Methodology: Deconfounding Biological & Cohort Leakage in Conformal Uncertainty Clinical Ehr Drift via Multi-Site & Request-Access Validation

- **Project Slug**: `20261205_205842_bio_compbio_deconfounding-biological-cohort-leak`
- **STEM Niche**: Bioinformatics, Computational Biology & Healthcare (`bio_compbio`)
- **Target Venue Format**: Nature Methods / PLOS CompBio / Biomedical IMRaD (`nature_imrad`)
- **Gap Archetype**: `CONFOUNDER_AND_LEAKAGE_COLLAPSE`
- **Estimated Compute & Execution Horizon**: 7-14 days
- **Anti-Cliché Novelty Audit**: PASSED (Score: 1.0)

---

## 1. Executive Problem Statement & Falsifiable Hypotheses

### 1.1 Empirical Gap Diagnosis
Random sample splitting and unmodeled batch/site/demographic covariates inflate apparent predictive signal in biomedical/omics pipelines while collapsing on independent hospital or GEO cohorts.

### 1.2 Why Existing Approaches Fail
Standard validation treats correlated artifacts as valid predictors and lacks negative-control confound checks.

### 1.3 Seed Paper & Literature Grounding
- `changaris2026humancentered`: **Human-centered AI in healthcare teams: integrating clinical oversight, EHR auditability, and reimbursement pathways for responsible adoption** (2026, Frontiers in Digital Health, citations=2) — https://doi.org/10.3389/fdgth.2026.1761009
- `lu2026refit`: **ReFIT: Federated Transfer Learning for Sequential Prediction and Uncertainty Quantification Using Streaming EHR Data** (2026, Statistics in Biosciences, citations=1) — https://doi.org/10.1007/s12561-026-09525-9
- `a2026trustworthy`: **Trustworthy multimodal biosensing in cardiovascular health: integrating uncertainty, causality, and signal integrity for clinical reliability.** (2026, Preprint, citations=0) — https://europepmc.org/article/MED/43122011
- `i2026sentiment`: **From Sentiment to Signal: Narrative-Physiology Discordance as a Testable Target for Artificial Intelligence in Critical Care.** (2026, Preprint, citations=0) — https://europepmc.org/article/MED/42783468
- `sreenivasan2025conformal`: **Conformal prediction enables disease course prediction and allows individualized diagnostic uncertainty in multiple sclerosis** (2025, npj Digital Medicine, citations=35) — https://doi.org/10.1038/s41746-025-01616-z

### 1.4 Pre-Registered Hypotheses
- **Primary Hypothesis ($H_1$)**: Explicitly auditing and removing spurious/confounder pathways preserves >=95% of true task signal under interventional/adaptive stress while exposing >=25% collapse in naive SOTA baselines.
- **Null Hypothesis ($H_0$)**: Confounder-invariant modeling shows no robustness advantage over standard SOTA under interventional stress tests.

---

## 2. Formal Mathematical Formulation & Algorithmic Architecture

### 2.1 Core Methodological Concept
Counterfactual/residualized invariance training combined with automated leakage-audit gates, negative-control permutation baselines, and multi-tier open + request-access confirmatory validation.

### 2.2 Optimization Objective
$$
\min_{\theta, \phi} \; \max_{e \in \mathcal{E}_{\text{train}}} \mathbb{E}_{(x,y,c)\sim P_e}[\ell(f_\theta(z_\phi(x)), y)] + \lambda_{\text{inv}} \,\mathcal{I}(z_\phi(X); C \mid Y) + \lambda_{\text{cal}} \,\text{ECE}_{\alpha}(f_\theta)
$$

### 2.3 Formal Symbol & Variable Glossary
| Symbol | Definition & Role |
| :--- | :--- |
| `$x_i \in \mathbb{R}^d$` | Input clinical/omics/molecular representation for subject or sample i |
| `$g_i \in \mathcal{G}$` | Grouping key (patient ID, clinical site, sequence homology cluster) enforcing zero split leakage |
| `$c_i \in \mathcal{C}$` | Measured nuisance/batch/demographic confounders (site, age, assay batch) |
| `$y_i \in \mathcal{Y}$` | Primary biological or clinical endpoint label |
| `$\mathcal{L}_{\text{task}} + \lambda_{\text{inv}}\mathcal{L}_{\text{inv}} + \lambda_{\text{cal}}\mathcal{L}_{\text{cal}}$` | Joint risk, cross-cohort invariance, and calibration objective |

### 2.4 Algorithmic Execution Pseudocode
```text
Input: Big-open pretraining corpus D_open, niche/external corpus D_niche, grouped split map G, seeds S={1..5}.
Step 1 (Leakage Gate): Verify hash(G_train) disjoint from hash(G_val) and hash(G_test); abort if non-empty.
Step 2 (Representation Anchor): Train deconfounded encoder g_phi + task head f_theta under regime-invariance penalty.
Step 3 (Adaptive Calibration): Fit finite-sample conformal/temperature calibrator h_psi on held-out calibration split.
Step 4 (Stress & Perturbation Sweep): Evaluate across shift intensity alpha in [0.0, 0.25, 0.5, 0.75, 1.0] and missingness/adversarial budget.
Step 5 (Statistical Audit): Compute 5-seed mean, stratified bootstrap 95% CI, paired Wilcoxon p-value vs compute-matched baselines, and Holm-Bonferroni correction.
```

---

## 3. Embedded Scientific Integrity & Anti-Replication Audit

**Mitigation Mandate**: Explicitly embeds a negative-control confounding check and grouped/temporal split invariant.

This methodology explicitly neutralizes the following domain-specific pitfalls:
- **Avoided Pitfall**: Random sample-level splitting on patient, cell-line, or sequence-homologous data causing severe biological leakage
- **Avoided Pitfall**: Single-cohort retrospective training (e.g., one hospital or GEO series) without batch-effect correction or external validation
- **Avoided Pitfall**: Confounder exploitation (predicting site, instrument, hospital coding artifact, or survival time proxy instead of biology)
- **Avoided Pitfall**: Reporting AUROC alone on severely imbalanced clinical phenotypes without AUPRC, calibration, or clinical utility thresholds
- **Avoided Pitfall**: Ignoring sequence identity clustering (MMseqs2/CD-HIT) or scaffold splitting in molecular/protein benchmarks

---

## 4. Multi-Tier Data Acquisition, Request-Access Governance & Leakage Controls

### 4.1 Selected Big-Open, Niche-Open & Request-Access Corpora
| Dataset / Repository | Tier | Access Model | Source | URL / Identifier |
| :--- | :--- | :--- | :--- | :--- |
| HuggingFace Hub (Open & Gated Datasets) | `big_open` | `api_free` | curated_registry | https://huggingface.co/datasets |
| OpenNeuro (BIDS Brain & Neurophysiology Archive) | `niche_open` | `instant_download` | curated_registry | https://openneuro.org/ |
| PhysioNet MIMIC-IV & MIMIC-IV-ED / Waveform | `request_access` | `credentialed_dua` | curated_registry | https://physionet.org/content/mimiciv/ |
| NCI Genomic Data Commons (TCGA / TARGET) Controlled & Open A | `request_access` | `irb_controlled` | curated_registry | https://portal.gdc.cancer.gov/ |

### 4.2 Credentialed / Request-Access (DUA/IRB) Protocol & Open Proxies
- **PhysioNet MIMIC-IV & MIMIC-IV-ED / Waveform** (`credentialed_dua` — 3-10 business days)
  - Request Procedure: Create free PhysioNet account -> complete CITI 'Data or Specimens Only Research' training -> submit credentialing verification -> sign PhysioNet Data Use Agreement (DUA).
  - Open Proxy for Unblocked Pilot (Phases 0–2): PhysioNet Open Demos (MIMIC-IV Clinical Database Demo, eICU Demo) or OpenML/HuggingFace clinical tabular benchmarks for Phase 0-1 pipeline verification.
- **NCI Genomic Data Commons (TCGA / TARGET) Controlled & Open Access** (`irb_controlled` — Instant (Open Tier); 2-4 weeks (dbGaP Controlled Tier))
  - Request Procedure: Open-tier gene expression, somatic aggregate counts, and clinical metadata are instant-access via GDC API. Raw germline BAM/FASTQ requires dbGaP Authorized Access + eRA Commons + IRB/SO sign-off.
  - Open Proxy for Unblocked Pilot (Phases 0–2): GDC Open-Access RNA-seq count matrices + NCBI GEO expression cohorts.

### 4.3 Mandatory Leakage Prevention & Splitting Guards
- Group-aware train/val/test partitioning by patient/entity/site/cluster/temporal boundary (never uniform random row split).
- Automated pre-run SHA-256 fingerprint intersection check asserting zero entity/sequence overlap across splits.
- Fit all scalers, imputers, PCA/batch-correction transforms, and conformal thresholds strictly on training/calibration folds only.
- Mandatory negative-control label/confounder permutation test verifying model drops to chance when true signal is permuted.

---

## 5. Comparative Baseline Matrix (Compute & Tuning Parity)

| ID | Baseline Method | Experimental Role | Tuning Parity | Seed Policy |
| :--- | :--- | :--- | :--- | :--- |
| `BASE-01` | Leakage-prone standard random-split reproduction (diagnostic baseline) | Primary Literature Anchor | Identical HPO budget (max 20 Optuna/grid trials on validation split only) | Evaluated over identical 5 random seeds as proposed method |
| `BASE-02` | Grouped-split unadjusted SOTA model | Compute-Matched SOTA Competitor | Identical HPO budget (max 20 Optuna/grid trials on validation split only) | Evaluated over identical 5 random seeds as proposed method |
| `BASE-03` | Propensity / linear residual deconfounding baseline | Mechanism/Calibration Baseline | Identical HPO budget (max 20 Optuna/grid trials on validation split only) | Evaluated over identical 5 random seeds as proposed method |
| `BASE-04` | Domain-adversarial baseline | Mechanism/Calibration Baseline | Identical HPO budget (max 20 Optuna/grid trials on validation split only) | Evaluated over identical 5 random seeds as proposed method |

---

## 6. Multi-Day / Multi-Week Experimental Protocol (Phases 0–5)

### PHASE-0: Data Acquisition, DUA Submission & Leakage-Proof Ingestion (Days 1-2 (plus async DUA approval if request-access datasets apply))
- **Objective**: Download big-open & niche-open corpora (HuggingFace Hub (Open & Gated Datasets), OpenNeuro (BIDS Brain & Neurophysiology Archi, PhysioNet MIMIC-IV & MIMIC-IV-ED / Waveform), submit any credentialed request-access DUA applications in parallel using open proxies for immediate smoke tests, and pass deterministic leakage gates.
- **Prerequisites**: Clean Python 3.13 environment, Disk budget verified, Seed & niche config locked
- **Detailed Steps**:
  1. Fetch open datasets via official APIs/scripts into `datasets/raw/` with SHA-256 manifest logging.
  1. If request-access datasets are included, initiate DUA/registration immediately and wire open proxy path so Phases 1-2 never block.
  1. Implement grouped/temporal/sequence-clustered split generator ensuring zero entity overlap across train/val/test.
  1. Run `python experiments/run_phase.py --phase 0` to verify split checksums, missingness statistics, and class/group balance.
- **Commands / Entrypoints**:
  - `python experiments/run_phase.py --phase 0 --project-dir .`
- **Acceptance Gate**: Zero entity overlap across splits (assert len(train_groups & test_groups) == 0) + manifest JSON written.
- **Expected Artifacts**: `datasets/manifest.json`, `datasets/splits/split_audit.json`
- **Failure Recovery**: If primary request-access approval is pending, execute Phases 1-2 on documented open proxy cohort and log pending external transfer.

### PHASE-1: Faithful Baseline & Seed Paper Reproduction (Days 2-4)
- **Objective**: Implement and verify Leakage-prone standard random-split repr, Grouped-split unadjusted SOTA model, Propensity / linear residual deconfoundi on identical grouped splits and matched hyperparameter budgets across all 5 seeds.
- **Prerequisites**: PHASE-0 passed
- **Detailed Steps**:
  1. Implement classical/domain baseline + SOTA/seed baseline inside `experiments/baselines/`.
  1. Verify seed baseline reproduces expected ballpark performance on in-distribution validation split.
  1. Log compute time (wall-clock, peak RAM/VRAM), point metrics, ECE calibration, and multi-seed variance.
- **Commands / Entrypoints**:
  - `python experiments/run_phase.py --phase 1 --seeds 11 23 37 53 71`
- **Acceptance Gate**: All baseline runs complete across 5 seeds with reproducible metrics JSON and zero NaN/diverged runs.
- **Expected Artifacts**: `results/phase1_baselines.json`, `results/checkpoints/phase1/`
- **Failure Recovery**: Reduce batch size / enable gradient accumulation or mixed precision; tune LR on validation fold only.

### PHASE-2: Core Proposed Method Implementation & Compute-Matched Tuning (Days 4-7)
- **Objective**: Implement the proposed CONFOUNDER_AND_LEAKAGE_COLLAPSE architecture (Counterfactual/residualized invariance training combined with automated leakage-audit gates, negativ...) with checkpoint/resume support and bounded HPO strictly matching baseline tuning budgets.
- **Prerequisites**: PHASE-1 passed
- **Detailed Steps**:
  1. Implement modular structural encoder, invariance/deconfounding objective, and conformal calibration head.
  1. Execute bounded validation-only hyperparameter sweep (<=20 trials) for invariance and calibration weights.
  1. Train full 5-seed ensemble with periodic checkpoints so multi-day runs survive interruptions cleanly.
- **Commands / Entrypoints**:
  - `python experiments/run_phase.py --phase 2 --seeds 11 23 37 53 71`
- **Acceptance Gate**: Training converges deterministically; negative-control leakage probe collapses as expected; checkpoints verified.
- **Expected Artifacts**: `results/phase2_proposed.json`, `results/checkpoints/phase2/`
- **Failure Recovery**: Inspect loss component magnitudes; apply gradient clipping and cosine warmup if invariance term destabilizes.

### PHASE-3: Multi-Regime OOD, Niche Cohort & Adaptive Stress Sweeps (Days 7-10)
- **Objective**: Evaluate generalization across unseen niche datasets, external/request-access cohorts, and progressive perturbation / missing-modality / adaptive-adversary stress sweeps.
- **Prerequisites**: PHASE-2 passed
- **Detailed Steps**:
  1. Run zero-shot and few-shot transfer evaluation on niche_open / request_access external cohorts.
  1. Execute stress intensity sweep alpha in {0.0, 0.25, 0.50, 0.75, 1.0} (distribution shift, noise, dropout, or adaptive attack).
  1. Profile Pareto frontier (task performance vs p99 latency / memory / FLOPs / sample size).
- **Commands / Entrypoints**:
  - `python experiments/run_phase.py --phase 3`
- **Acceptance Gate**: Full stress-curve & external-cohort JSON tables generated for all baselines and proposed method.
- **Expected Artifacts**: `results/phase3_stress_ood.json`, `paper/figures/ood_stress_curve.csv`
- **Failure Recovery**: If external DUA access is still pending, execute leave-one-subset-out + synthetic structural shift and tag DUA pending.

### PHASE-4: Component-Wise Ablation & Mechanistic Error Decomposition (Days 10-12)
- **Objective**: Execute all 5 ablation variants and mechanistic diagnostics to prove causal attribution of gains.
- **Prerequisites**: PHASE-3 passed
- **Detailed Steps**:
  1. Run ABL-01 through ABL-05 across identical seeds and splits.
  1. Perform subgroup error decomposition (worst-decile failure buckets, calibration reliability bins).
  1. Verify negative-control ABL-05 does not retain spurious predictive accuracy.
- **Commands / Entrypoints**:
  - `python experiments/run_phase.py --phase 4`
- **Acceptance Gate**: Every architectural/loss component's marginal delta (with 95% CI) recorded cleanly.
- **Expected Artifacts**: `results/phase4_ablations.json`, `paper/figures/ablation_table.csv`
- **Failure Recovery**: If any component yields neutral/negative delta, simplify architecture or document honest null effect.

### PHASE-5: Statistical Significance, Artifact Packaging & Conference Paper Compilation (Days 12-14)
- **Objective**: Run Holm-Bonferroni & Wilcoxon statistical evaluation, synthesize publication tables/figures, draft paper, and compile PDF via Tectonic.
- **Prerequisites**: PHASE-4 passed
- **Detailed Steps**:
  1. Run `python experiments/stats_eval.py` to compute paired Wilcoxon p-values, Holm-Bonferroni adjusted q-values, Cliff's delta, and bootstrap CIs.
  1. Update `results/metrics.json` as the single source of truth for all paper numbers.
  1. Generate conference paper (`research_foundry draft-paper`) and compile to verified PDF via Tectonic.
- **Commands / Entrypoints**:
  - `python experiments/stats_eval.py --results-dir results --out results/statistical_summary.json`
  - `python -m research_foundry draft-paper --project-dir . --compile`
- **Acceptance Gate**: Zero unresolved LaTeX citations, 100% metrics trace back to `results/statistical_summary.json`, and `paper/main.pdf` compiles cleanly.
- **Expected Artifacts**: `results/statistical_summary.json`, `paper/main.tex`, `paper/references.bib`, `paper/main.pdf`
- **Failure Recovery**: Run `research_foundry compile --project-dir .` to inspect Tectonic diagnostics and citation linter.

---

## 7. Component-Wise Ablation & Mechanistic Attribution Matrix

| Ablation ID | Variant | Component Removed / Modified | Scientific Hypothesis Tested |
| :--- | :--- | :--- | :--- |
| `ABL-01` | Full Proposed Method | None (reference configuration) | Full joint mechanism achieves target primary + calibration + OOD gains |
| `ABL-02` | w/o Structural Invariance Penalty (lambda_inv = 0) | Removes deconfounding / environment invariance regularizer | Isolates causal invariance contribution vs raw backbone capacity under OOD/cross-cohort shift |
| `ABL-03` | w/o Uncertainty / Conformal Calibration Head | Replaces calibrated uncertainty wrapper with uncalibrated point logits | Quantifies ECE, Brier, and decision-curve utility gains |
| `ABL-04` | w/o Niche External/Multi-Tier Training Data (Big-Open Only) | Restricts training strictly to big-open corpus | Measures marginal value of niche/request-access domain grounding |
| `ABL-05` | Negative Control (Permuted Primary Targets / Confounder-Only) | Retains confounder covariates while permuting true signal | Falsifies shortcut learning or split leakage (must collapse near random baseline) |

---

## 8. Pre-Registered Statistical Analysis Plan

- **Fixed Evaluation Seeds**: `[11, 23, 37, 53, 71]`
- **Confidence Intervals**: Stratified non-parametric bootstrap (B = 2,000 resamples, 95% two-sided CI)
- **Primary & Secondary Evaluation Metrics**:
  - AUPRC & AUROC (stratified by prevalence)
  - Calibration / Decision-Curve Net Benefit
  - External Cohort / Cross-Site Generalization
  - Subgroup Equity (Age/Sex/Ancestry)
  - Biological Enrichment / Pathway Validity
- **Inference & Multiple-Testing Correction**:
  - Two-sided paired Wilcoxon signed-rank test across paired folds/seeds (proposed vs strongest baseline)
  - Holm-Bonferroni step-down correction across all pairwise baseline & dataset comparisons (family-wise alpha = 0.05)
  - Effect size reporting: Cliff's delta + relative error reduction (%) alongside raw p-values
- **Negative-Result & Boundary Protocol**: If null hypothesis H0 is not rejected (corrected p >= 0.05) on external/niche regimes, report exact failure regimes, diagnostic error buckets, and boundary conditions transparently rather than cherry-picking subsets.

---

## 9. Threats to Validity & Operational Risk Mitigation

| Risk | Severity | Control / Mitigation |
| :--- | :--- | :--- |
| Implicit data or entity leakage inflates baseline/proposed scores | Critical | Enforce Phase-0 SHA-256 group overlap assertions and ABL-05 negative-control permutation probe. |
| Request-access (DUA/IRB) dataset approval delays execution timeline | High | Dual-tier design: submit DUA in Phase 0 while developing/validating full pipeline on open proxy cohorts. |
| Unfair hyperparameter tuning favoring proposed method over baselines | High | Lock identical max HPO trial count and validation-only selection criteria across all models. |
| Null result where H0 cannot be rejected under strict OOD shift | Medium | Pre-registered failure analysis protocol converts negative results into rigorous boundary-characterization findings. |

---

## 10. Venue Reproducibility Checklist

- [ ] Cohort inclusion/exclusion flow and grouped/patient-level split verification
- [ ] Batch-effect, confounder, and subgroup fairness diagnostics included
- [ ] Open vs credentialed/request-access (DUA/IRB) dataset provenance documented
- [ ] Statistical test names, exact sample sizes, correction for multiple testing, and CIs stated
