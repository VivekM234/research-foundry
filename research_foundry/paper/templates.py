"""LaTeX preambles and layout shells for IEEE, NeurIPS/ICLR, ACM SIGCONF, and Nature/PLOS IMRaD."""

from __future__ import annotations


def get_latex_preamble(venue: str, title: str, authors_line: str, keywords: list[str]) -> tuple[str, str]:
    """Return (document_header, document_footer_before_bib) tailored to target conference venue."""
    kw_str = ", ".join(keywords)
    if venue == "ieee":
        header = rf"""\documentclass[conference]{{IEEEtran}}
\usepackage[utf8]{{inputenc}}
\usepackage[T1]{{fontenc}}
\usepackage{{amsmath,amssymb,amsfonts}}
\usepackage{{booktabs}}
\usepackage{{graphicx}}
\usepackage{{tikz}}
\usetikzlibrary{{positioning,arrows.meta}}
\usepackage{{xcolor}}
\usepackage[hidelinks]{{hyperref}}

\begin{{document}}
\title{{{title}}}
\author{{\IEEEauthorblockN{{{authors_line}}}
\IEEEauthorblockA{{Independent STEM Research Foundry Pipeline}}}}
\maketitle
"""
        footer = r"""\bibliographystyle{IEEEtran}
\bibliography{references}
\end{document}
"""
        return header, footer

    if venue == "acm":
        header = rf"""\makeatletter
\@namedef{{ver@newtxmath.sty}}{{2022/01/16}}
\@namedef{{opt@newtxmath.sty}}{{libertine}}
\makeatother
\documentclass[sigconf,nonacm,10pt]{{acmart}}
\usepackage{{amsmath,amssymb}}
\usepackage{{booktabs}}
\usepackage{{tikz}}
\usetikzlibrary{{positioning,arrows.meta}}

\begin{{document}}
\title{{{title}}}
\author{{{authors_line}}}
\affiliation{{
  \institution{{Research Foundry Automated STEM Pipeline}}
  \country{{USA}}
}}
\keywords{{{kw_str}}}
"""
        footer = r"""\bibliographystyle{ACM-Reference-Format}
\bibliography{references}
\end{document}
"""
        return header, footer

    if venue == "nature_imrad":
        header = rf"""\documentclass[11pt]{{article}}
\usepackage[utf8]{{inputenc}}
\usepackage[T1]{{fontenc}}
\usepackage[margin=1in]{{geometry}}
\usepackage{{amsmath,amssymb,amsfonts}}
\usepackage{{booktabs}}
\usepackage{{graphicx}}
\usepackage[numbers,sort&compress]{{natbib}}
\usepackage{{tikz}}
\usetikzlibrary{{positioning,arrows.meta}}
\usepackage{{xcolor}}
\usepackage{{hyperref}}

\title{{\textbf{{{title}}}}}
\author{{{authors_line}}}
\date{{}}

\begin{{document}}
\maketitle
"""
        footer = r"""\bibliographystyle{unsrtnat}
\bibliography{references}
\end{document}
"""
        return header, footer

    # Default: NeurIPS / ICLR / ICML clean conference layout (5.5in textwidth)
    header = rf"""\documentclass[10pt]{{article}}
\usepackage[utf8]{{inputenc}}
\usepackage[T1]{{fontenc}}
\usepackage[letterpaper,textwidth=5.5in,textheight=9in,centering]{{geometry}}
\usepackage{{amsmath,amssymb,amsfonts}}
\usepackage{{booktabs}}
\usepackage{{graphicx}}
\usepackage[round]{{natbib}}
\usepackage{{tikz}}
\usetikzlibrary{{positioning,arrows.meta}}
\usepackage{{xcolor}}
\usepackage{{hyperref}}

\title{{\textbf{{{title}}}}}
\author{{{authors_line}}}
\date{{}}

\begin{{document}}
\maketitle
"""
    footer = r"""\bibliographystyle{plainnat}
\bibliography{references}
\end{document}
"""
    return header, footer
