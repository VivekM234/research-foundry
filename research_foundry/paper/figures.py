"""Clean TikZ vector figure generator for methodology pipeline and statistical visualization."""

from __future__ import annotations

from pathlib import Path

from research_foundry.paper.bibtex import escape_latex


def generate_pipeline_diagram_tex(
    out_path: Path,
    *,
    niche_label: str,
    gap_class: str,
    phase_count: int = 6,
) -> Path:
    """Write a clean, Tectonic-safe TikZ architecture/methodology diagram."""
    tex = rf"""\begin{{tikzpicture}}[
  node distance=0.45cm and 0.45cm,
  box/.style={{draw=black!75, rounded corners=3pt, fill=blue!5, text width=2.5cm, align=center, font=\scriptsize, inner sep=4pt, minimum height=1.0cm}},
  gate/.style={{draw=black!75, rounded corners=3pt, fill=teal!8, text width=2.5cm, align=center, font=\scriptsize, inner sep=4pt, minimum height=1.0cm}},
  arr/.style={{->, >=stealth, thick, draw=black!70}}
]
\node[box] (p0) {{\textbf{{Phase 0}}\\Big-Open + Niche\\Split Leakage Gate}};
\node[box, right=of p0] (p1) {{\textbf{{Phase 1}}\\Baseline \& Seed\\5-Seed Parity}};
\node[box, right=of p1] (p2) {{\textbf{{Phase 2}}\\Proposed Method\\{escape_latex(gap_class[:22])}}};
\node[gate, below=of p2] (p3) {{\textbf{{Phase 3}}\\OOD Shift \&\\Stress Sweeps}};
\node[gate, left=of p3] (p4) {{\textbf{{Phase 4}}\\Ablation \&\\Negative Control}};
\node[gate, left=of p4] (p5) {{\textbf{{Phase 5}}\\Wilcoxon + Holm\\Paper Artifacts}};

\draw[arr] (p0) -- (p1);
\draw[arr] (p1) -- (p2);
\draw[arr] (p2) -- (p3);
\draw[arr] (p3) -- (p4);
\draw[arr] (p4) -- (p5);
\end{{tikzpicture}}
"""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(tex, encoding="utf-8")
    return out_path
