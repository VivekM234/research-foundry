# Full Research Methodology: Breaking Stationarity & Independence Assumptions in Biomolecules via Stress-Tested Diffusion

- **Project Slug**: `20261210_233901_ai_ml_breaking-stationarity-independence-a`
- **STEM Niche**: AI, Machine Learning & Data Science (`ai_ml`)
- **Target Venue Format**: IEEE Conference Proceedings (Two-Column) (`ieee`)
- **Gap Archetype**: `ASSUMPTION_VIOLATION`
- **Estimated Compute & Execution Horizon**: 1-3 days
- **Anti-Cliché Novelty Audit**: PASSED (Score: 1.0)

---

## 1. Executive Problem Statement & Falsifiable Hypotheses

### 1.1 Empirical Gap Diagnosis
Across 20 retrieved studies in AI, Machine Learning & Data Science, dominant molecular dynamics formulations implicitly assume stationary, clean, and non-confounded sampling, causing uncalibrated collapse under real niche shift.

### 1.2 Why Existing Approaches Fail
Existing pipelines optimize average in-distribution proxy objectives and suffer from: naive X+Y architectural mashup without isolating which inductive bias drives improvement.

### 1.3 Seed Paper & Literature Grounding
- `yu2025unisim`: **UniSim: A Unified Simulator for Time-Coarsened Dynamics of Biomolecules** (2025, arXiv, citations=0) — https://arxiv.org/abs/2506.03157v4
- `baptista2021photosensitization`: **Photosensitization Reactions of Biomolecules: Definition, Targets and Mechanisms** (2021, Photochemistry and Photobiology, citations=233) — https://doi.org/10.1111/php.13470
- `peñajuárez2021transdermal`: **Transdermal Delivery Systems for Biomolecules** (2021, Journal of Pharmaceutical Innovation, citations=116) — https://doi.org/10.1007/s12247-020-09525-2
- `fischer2020harnessing`: **Harnessing biomolecules for bioinspired dental biomaterials** (2020, Journal of Materials Chemistry B, citations=70) — https://doi.org/10.1039/d0tb01456g
- `fukuzawa2021fragment`: **Fragment molecular orbital calculations for biomolecules** (2021, Current Opinion in Structural Biology, citations=68) — https://doi.org/10.1016/j.sbi.2021.08.010

### 1.4 Pre-Registered Hypotheses
- **Primary Hypothesis ($H_1$)**: Enforcing explicit structural invariance + calibrated uncertainty over molecular dynamics reduces out-of-regime error and Expected Calibration Error (ECE) by >=15% relative to standard baselines without hurting in-distribution utility.
- **Null Hypothesis ($H_0$)**: Explicit structural invariance + calibration yields no statistically significant improvement (p >= 0.05) over compute-matched molecular dynamics baselines under grouped OOD splits.

---

## 2. Formal Mathematical Formulation & Algorithmic Architecture

### 2.1 Core Methodological Concept
A dual-objective structural decomposition combining molecular dynamics with residual confounder/shift regularization and finite-sample conformal calibration across big-open and niche datasets.

### 2.2 Optimization Objective
$$
\min_{\theta, \phi, \psi} \; \mathbb{E}_{e \in \mathcal{E}_{\text{train}}} [\mathcal{L}_{\text{task}}(f_\theta(g_\phi(x)), y)] + \lambda_{\text{inv}} \,\mathcal{D}_{\text{inv}}(\{P_e(g_\phi(X)|Y)\}) + \lambda_{\text{risk}} \,\mathcal{L}_{\text{cal}}(h_\psi(g_\phi(x)), y)
$$

### 2.3 Formal Symbol & Variable Glossary
| Symbol | Definition & Role |
| :--- | :--- |
| `$(x_i, y_i) \sim P_e$` | Input-target pair sampled from environment/regime $e \in \mathcal{E}$ |
| `$z_i = g_\phi(x_i)$` | Deconfounded structural latent representation capturing causal/invariant features |
| `$u_i = h_\psi(z_i)$` | Predictive uncertainty & conformal nonconformity score |
| `$\mathcal{E}_{\text{test}} \cap \mathcal{E}_{\text{train}} = \emptyset$` | Disjoint external/OOD validation regimes (unseen shifts, sites, or parameters) |
| `$\mathcal{C}_{1-\alpha}(x)$` | Distribution-free finite-sample prediction set with target coverage $1 - \alpha$ |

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

**Mitigation Mandate**: Strictly prohibits single-split accuracy reporting or naive X+Y concatenation; mandates 5-seed paired testing, grouped split verification, and OOD intensity sweeps.

This methodology explicitly neutralizes the following domain-specific pitfalls:
- **Avoided Pitfall**: Naive X+Y architectural mashup without isolating which inductive bias drives improvement
- **Avoided Pitfall**: Single-split or 3-seed evaluation on one saturated benchmark (e.g., CIFAR/MNIST/WikiText) with no OOD or scaling stress test
- **Avoided Pitfall**: Reporting only point accuracy/F1 while ignoring calibration, tail failure modes, and compute parity
- **Avoided Pitfall**: Hyperparameter tuning on the test split or undisclosed target leakage across augmented/deduplicated splits
- **Avoided Pitfall**: Comparing a heavily tuned proposed model against default/under-tuned baselines

---

## 4. Multi-Tier Data Acquisition, Request-Access Governance & Leakage Controls

### 4.1 Selected Big-Open, Niche-Open & Request-Access Corpora
| Dataset / Repository | Tier | Access Model | Source | URL / Identifier |
| :--- | :--- | :--- | :--- | :--- |
| toward Chemical-Group-Independent
pK<sub>a</sub> Estimation  | `big_open` | `instant_download` | figshare | https://acs.figshare.com/articles/dataset/toward_Chemical-Group-Independent_pK_sub_a_sub_Estimation_for_Pharmaceutical_Ingredients_and_Biomolecules/35058591 |
| OpenNeuro (BIDS Brain & Neurophysiology Archive) | `niche_open` | `instant_download` | curated_registry | https://openneuro.org/ |
| PDAC classical and basal-like subtype inputs: a curated regi | `request_access` | `free_registration` | zenodo | https://zenodo.org/records/24961258 |
| Raw data for Ion mobility mass spectrometry imaging for in s | `big_open` | `instant_download` | zenodo | https://zenodo.org/records/19191037 |

### 4.2 Credentialed / Request-Access (DUA/IRB) Protocol & Open Proxies
- **PDAC classical and basal-like subtype inputs: a curated registry** (`free_registration` — )
  - Request Procedure: Request restricted record access via Zenodo custodian form.
  - Open Proxy for Unblocked Pilot (Phases 0–2): Open-tier pilot cohort for Phases 0-2 verification.

### 4.3 Mandatory Leakage Prevention & Splitting Guards
- Group-aware train/val/test partitioning by patient/entity/site/cluster/temporal boundary (never uniform random row split).
- Automated pre-run SHA-256 fingerprint intersection check asserting zero entity/sequence overlap across splits.
- Fit all scalers, imputers, PCA/batch-correction transforms, and conformal thresholds strictly on training/calibration folds only.
- Mandatory negative-control label/confounder permutation test verifying model drops to chance when true signal is permuted.

---

## 5. Comparative Baseline Matrix (Compute & Tuning Parity)

| ID | Baseline Method | Experimental Role | Tuning Parity | Seed Policy |
| :--- | :--- | :--- | :--- | :--- |
| `BASE-01` | Standard empirical risk / classical baseline (diffusion) | Primary Literature Anchor | Identical HPO budget (max 20 Optuna/grid trials on validation split only) | Evaluated over identical 5 random seeds as proposed method |
| `BASE-02` | Published SOTA molecular dynamics baseline (reproduced with matched compute) | Compute-Matched SOTA Competitor | Identical HPO budget (max 20 Optuna/grid trials on validation split only) | Evaluated over identical 5 random seeds as proposed method |
| `BASE-03` | Domain-adapted / post-hoc temperature-scaled baseline | Mechanism/Calibration Baseline | Identical HPO budget (max 20 Optuna/grid trials on validation split only) | Evaluated over identical 5 random seeds as proposed method |
| `BASE-04` | Ablated variant removing structural invariance penalty | Mechanism/Calibration Baseline | Identical HPO budget (max 20 Optuna/grid trials on validation split only) | Evaluated over identical 5 random seeds as proposed method |

---

## 6. Multi-Day / Multi-Week Experimental Protocol (Phases 0–5)

### PHASE-0: Data Acquisition, DUA Submission & Leakage-Proof Ingestion (Days 1-2 (plus async DUA approval if request-access datasets apply))
- **Objective**: Download big-open & niche-open corpora (toward Chemical-Group-Independent
pK<sub>a</sub>..., OpenNeuro (BIDS Brain & Neurophysiology Archive), PDAC classical and basal-like subtype inputs: a...), submit any credentialed request-access DUA applications in parallel using open proxies for immediate smoke tests, and pass deterministic leakage gates.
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
- **Objective**: Implement and verify Standard empirical risk / classical baseline..., Published SOTA molecular dynamics baseline..., Domain-adapted / post-hoc temperature-scaled... on identical grouped splits and matched hyperparameter budgets across all 5 seeds.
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
- **Objective**: Implement the proposed ASSUMPTION_VIOLATION architecture (A dual-objective structural decomposition combining molecular dynamics with residual confounder/shif...) with checkpoint/resume support and bounded HPO strictly matching baseline tuning budgets.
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
  - Primary Task Metric (AUROC/F1/Accuracy/RMSE)
  - Calibration (ECE, Brier Score)
  - OOD / Shift Degradation
  - Compute Cost (FLOPs / Wall-Clock GPU-hrs)
  - Variance Across >=5 Seeds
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

- [ ] Explicit problem/system/threat model with notation table
- [ ] Reproducible hardware, OS, seed, and hyperparameter table
- [ ] Baseline parity & tail/overhead metrics reported
- [ ] Verified BibTeX entries with zero unresolved citations
