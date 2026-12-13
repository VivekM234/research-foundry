# Full Research Methodology: Breaking Stationarity & Independence Assumptions in Adversarial Robustness In Edge Robotics via Stress-Tested Foundation Model

- **Project Slug**: `20261206_145649_systems_sec_robotics_breaking-stationarity-independence-a`
- **STEM Niche**: Systems, Security, Robotics & Engineering (`systems_sec_robotics`)
- **Target Venue Format**: IEEE Conference Proceedings (Two-Column) (`ieee`)
- **Gap Archetype**: `ASSUMPTION_VIOLATION`
- **Estimated Compute & Execution Horizon**: 7-14 days
- **Anti-Cliché Novelty Audit**: PASSED (Score: 1.0)

---

## 1. Executive Problem Statement & Falsifiable Hypotheses

### 1.1 Empirical Gap Diagnosis
Across 23 retrieved studies in Systems, Security, Robotics & Engineering, dominant reinforcement learning formulations implicitly assume stationary, clean, and non-confounded sampling, causing uncalibrated collapse under real niche shift.

### 1.2 Why Existing Approaches Fail
Existing pipelines optimize average in-distribution proxy objectives; Security evaluation against static or non-adaptive attackers that ignore the proposed defense.

### 1.3 Seed Paper & Literature Grounding
- `hou2026robust`: **Robust Fall Recovery for Armless Bipedal-Wheeled Robots Via Force-Guided Learning** (2026, IEEE Robotics and Automation Letters, 2026, citations=0) — https://arxiv.org/abs/2606.14270v1
- `kobayashi2024lira`: **LiRA: Light-Robust Adversary for Model-based Reinforcement Learning in Real World** (2024, Robotics and Autonomous Systems, 2025, citations=0) — https://arxiv.org/abs/2409.19617v2
- `zhao2023evaluating`: **On Evaluating Adversarial Robustness of Large Vision-Language Models** (2023, neural information processing systems, citations=614) — https://doi.org/10.52202/075280-2355
- `zhang2022adversarial`: **On Adversarial Robustness of Trajectory Prediction for Autonomous Vehicles** (2022, IEEE Computer Society Conference on Computer Vision and Pattern Recognition/Proceedings - IEEE Computer Society Conference on Computer Vision and Pattern Recognition/Proceedings, citations=253) — https://doi.org/10.1109/cvpr52688.2022.01473
- `wu2025dissecting`: **Dissecting Adversarial Robustness of Multimodal LM Agents** (2025, International Conference on Learning Representations, citations=195) — https://proceedings.iclr.cc/paper_files/paper/2025/hash/460a1d8eac34125dad453b28d6d64446-Abstract-Conference.html

### 1.4 Pre-Registered Hypotheses
- **Primary Hypothesis ($H_1$)**: Enforcing explicit structural invariance + calibrated uncertainty over reinforcement learning reduces out-of-regime error and Expected Calibration Error (ECE) by >=15% relative to standard baselines without hurting in-distribution utility.
- **Null Hypothesis ($H_0$)**: Explicit structural invariance + calibration yields no statistically significant improvement (p >= 0.05) over compute-matched reinforcement learning baselines under grouped OOD splits.

---

## 2. Formal Mathematical Formulation & Algorithmic Architecture

### 2.1 Core Methodological Concept
A dual-objective structural decomposition combining reinforcement learning with residual confounder/shift regularization and finite-sample conformal calibration across big-open and niche datasets.

### 2.2 Optimization Objective
$$
\min_{\theta} \; \mathbb{E}_{\tau \sim \mathcal{D}} \left[ \max_{\delta \in \mathcal{A}(\epsilon, B)} \ell(f_\theta(\tau \oplus \delta), y_\tau) \right] + \lambda_{\text{lat}} \max(0, L_{p99}(\theta) - \tau_{\max}) + \lambda_{\text{mem}} \,\text{Overhead}(\theta)
$$

### 2.3 Formal Symbol & Variable Glossary
| Symbol | Definition & Role |
| :--- | :--- |
| `$\tau = (s_t, a_t)_{t=0}^T$` | System execution trace, control trajectory, or adversarial interaction episode |
| `$\mathcal{A}(\epsilon, B)$` | Adaptive adversary or fault-injection budget bounded by perturbation radius \epsilon and cost B |
| `$L_{p99}(\theta)$` | 99th-percentile tail latency or recovery settling time under contention |
| `$R_{\text{rob}}(\theta)$` | Worst-case adversarial/fault risk over adaptive perturbations \delta \in \mathcal{A} |
| `$\mathcal{J}(\theta)$` | Lagrangian tradeoff between worst-case safety/accuracy and tail resource overhead |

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
- **Avoided Pitfall**: Security evaluation against static or non-adaptive attackers that ignore the proposed defense
- **Avoided Pitfall**: Reporting only mean throughput/latency on tiny microbenchmarks while hiding p99 tail spikes and memory bloat
- **Avoided Pitfall**: Simulation-only control/robotics validation with fixed physics parameters and no domain randomization or perturbation sweeps
- **Avoided Pitfall**: Toy synthetic packet/log workloads instead of realistic CVE, trace, or hardware-in-the-loop stress regimes
- **Avoided Pitfall**: Missing threat model, trust boundary assumptions, or deployment overhead parity

---

## 4. Multi-Tier Data Acquisition, Request-Access Governance & Leakage Controls

### 4.1 Selected Big-Open, Niche-Open & Request-Access Corpora
| Dataset / Repository | Tier | Access Model | Source | URL / Identifier |
| :--- | :--- | :--- | :--- | :--- |
| RobustBench/robustbench | `big_open` | `instant_download` | github | https://github.com/RobustBench/robustbench |
| NIST National Vulnerability Database (NVD) & CISA KEV | `niche_open` | `api_free` | curated_registry | https://nvd.nist.gov/developers/vulnerabilities |
| IEEE DataPort (Open & Request/Competition Datasets) | `request_access` | `free_registration` | curated_registry | https://ieee-dataport.org/ |
| Wwangb/AdvT-shirt-1K | `big_open` | `instant_download` | github | https://github.com/Wwangb/AdvT-shirt-1K |

### 4.2 Credentialed / Request-Access (DUA/IRB) Protocol & Open Proxies
- **IEEE DataPort (Open & Request/Competition Datasets)** (`free_registration` — Instant (Open) to 5 business days (Custodian-approved))
  - Request Procedure: Open-access datasets download free with IEEE DataPort account; restricted datasets require submitting dataset access request to the dataset custodian.
  - Open Proxy for Unblocked Pilot (Phases 0–2): Zenodo / Harvard Dataverse robotics & communications traces.

### 4.3 Mandatory Leakage Prevention & Splitting Guards
- Group-aware train/val/test partitioning by patient/entity/site/cluster/temporal boundary (never uniform random row split).
- Automated pre-run SHA-256 fingerprint intersection check asserting zero entity/sequence overlap across splits.
- Fit all scalers, imputers, PCA/batch-correction transforms, and conformal thresholds strictly on training/calibration folds only.
- Mandatory negative-control label/confounder permutation test verifying model drops to chance when true signal is permuted.

---

## 5. Comparative Baseline Matrix (Compute & Tuning Parity)

| ID | Baseline Method | Experimental Role | Tuning Parity | Seed Policy |
| :--- | :--- | :--- | :--- | :--- |
| `BASE-01` | Standard empirical risk / classical baseline (foundation model) | Primary Literature Anchor | Identical HPO budget (max 20 Optuna/grid trials on validation split only) | Evaluated over identical 5 random seeds as proposed method |
| `BASE-02` | Published SOTA reinforcement learning baseline (reproduced with matched compute) | Compute-Matched SOTA Competitor | Identical HPO budget (max 20 Optuna/grid trials on validation split only) | Evaluated over identical 5 random seeds as proposed method |
| `BASE-03` | Domain-adapted / post-hoc temperature-scaled baseline | Mechanism/Calibration Baseline | Identical HPO budget (max 20 Optuna/grid trials on validation split only) | Evaluated over identical 5 random seeds as proposed method |
| `BASE-04` | Ablated variant removing structural invariance penalty | Mechanism/Calibration Baseline | Identical HPO budget (max 20 Optuna/grid trials on validation split only) | Evaluated over identical 5 random seeds as proposed method |

---

## 6. Multi-Day / Multi-Week Experimental Protocol (Phases 0–5)

### PHASE-0: Data Acquisition, DUA Submission & Leakage-Proof Ingestion (Days 1-2 (plus async DUA approval if request-access datasets apply))
- **Objective**: Download big-open & niche-open corpora (RobustBench/robustbench, NIST National Vulnerability Database (NVD) & , IEEE DataPort (Open & Request/Competition Dat), submit any credentialed request-access DUA applications in parallel using open proxies for immediate smoke tests, and pass deterministic leakage gates.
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
- **Objective**: Implement and verify Standard empirical risk / classical base, Published SOTA reinforcement learning ba, Domain-adapted / post-hoc temperature-sc on identical grouped splits and matched hyperparameter budgets across all 5 seeds.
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
- **Objective**: Implement the proposed ASSUMPTION_VIOLATION architecture (A dual-objective structural decomposition combining reinforcement learning with residual confounder/...) with checkpoint/resume support and bounded HPO strictly matching baseline tuning budgets.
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
  - Tail Latency (p50/p95/p99/p99.9)
  - Throughput & Memory/Energy Overhead
  - Attack Success Rate under Adaptive Adversary
  - False Positive Rate at Fixed Recall
  - Sim-to-Real / Fault-Injection Recovery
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
