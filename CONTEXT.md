# Barril Valida

Validates a TOTVS RM access profile against the VAR functionality catalog, matching each RM functionality line to a VAR entry and letting the user approve or correct the match before exporting an Importa VAR load sheet.

## Language

**RM Functionality**:
One line of raw text pasted or uploaded from the TOTVS RM system, naming a functionality that belongs to a profile.
_Avoid_: input line, raw input.

**VAR Catalog**:
The reference list of TOTVS functionalities (with id, code, and module) that RM functionalities are matched against.
_Avoid_: dictionary, database.

**Comparison Row**:
One RM Functionality paired with its best match (if any) from the VAR Catalog, plus a Status and an Override.
_Avoid_: result, item, entry.

**Comparison Session**:
The current run's full set of Comparison Rows for one Profile, plus the actions that turn one row's Status into `Exato` (see Override). Built fresh from RM input text and the VAR Catalog; independent of how the VAR Catalog itself is loaded.
_Avoid_: validator state, results.

**Status**:
A Comparison Row's current truth: `Exato` (matched, correct), `Divergente` (matched, but the RM text differs from the catalog entry), or `Não Encontrado` (no acceptable match). Always reflects the row as it stands now, and is never shadowed by a separate "what the user did" value.
_Avoid_: state, match status.

**Override**:
Provenance recording how a row reached `Exato` through user action, not a second source of truth to resolve against Status: `aprovado` (the suggested Divergente match was approved as-is) or `manual` (the user searched the VAR Catalog and linked a different entry by hand). A row with no Override reached its Status from matching alone.
_Avoid_: acceptedOverride, approval.

**High-Confidence Divergence**:
A Divergente row whose match confidence clears the threshold for structural certainty (formatting, code-padding or accent differences only, not textual guesswork). A row that shares only the hierarchical code, with different text, is not one. These rows can be approved in one batch action instead of row by row.
_Avoid_: auto-accept, high score.

**Profile**:
The RM access profile being validated, identified by a Profile ID and a Profile Code (its RM name), against a single TOTVS Module.
_Avoid_: role, permission set.

**Importa VAR**:
The load-sheet output (id, perfil, funcionalidade id, funcionalidade) built from a profile's matched Comparison Rows, ready to import into VAR.
_Avoid_: export, analysis sheet.

## Análise SoD

**Profile Report**:
A Vennx Access "Análise de Risco Perfil" export: the profile's functionality table (Perfil / Sistema / Funcionalidade / Status), usually followed by the Report Risk Section.
_Avoid_: PDF, profile file.

**Report Risk Section**:
The "Riscos SoD para perfil" part of a Profile Report: every risk Vennx found for the profile, one row per triggering combination, naming each side's activity and functionality. When present it *is* the analysis result, the same way Barril Dobrado uses it. Present but empty means Vennx found no risk; that is an answer, not a gap.
_Avoid_: risk sheet, matriz de referência.

**Curated Matrix**:
The hand-kept list of which activities, combined, configure each risk (`sod_risk_activities`). Only the fallback for a Profile Report with no Report Risk Section, and that result is shown as partial because most risks aren't curated. It grows by an admin editing a risk, or by "aprender ligações" from a Report Risk Section, which previews the changes and only ever adds.
_Avoid_: the matrix as the source of truth.

**Risk Source**:
Where an analysis took its risks from: `relatorio` (the Report Risk Section) or `matriz` (the Curated Matrix). Always shown on screen and in the exported workbook.
