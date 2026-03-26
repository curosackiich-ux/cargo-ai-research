#!/bin/bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
INTERVIEWS_DIR="$ROOT_DIR/interviews"
PROMPTS_DIR="$ROOT_DIR/prompts"
ANALYSIS_DIR="$ROOT_DIR/output/analysis"
PATTERNS_DIR="$ROOT_DIR/output/patterns"
PMF_DIR="$ROOT_DIR/output/pmf"

mkdir -p "$ANALYSIS_DIR" "$PATTERNS_DIR" "$PMF_DIR"

echo "Step 1: Analyze interviews into output/analysis"

shopt -s nullglob
interview_files=("$INTERVIEWS_DIR"/*)

if [ ${#interview_files[@]} -eq 0 ]; then
  echo "No interview files found in $INTERVIEWS_DIR"
  exit 1
fi

for interview_path in "${interview_files[@]}"; do
  interview_name="$(basename "$interview_path")"
  interview_stem="${interview_name%.*}"
  output_path="$ANALYSIS_DIR/${interview_stem}_analysis.md"

  echo "  - Processing $interview_name"
  codex run "$PROMPTS_DIR/ajtbd_analysis.md" "$interview_path" > "$output_path"
done

echo "Step 2: Cross interview analysis into output/patterns"

codex run \
  "$PROMPTS_DIR/ajtbd_cross_analysis.md" \
  "$ANALYSIS_DIR"/*.md \
  > "$PATTERNS_DIR/ajtbd_cross_analysis.md"

echo "Step 3: Pattern detection"

codex run \
  "$PROMPTS_DIR/ajtbd_pattern_detection.md" \
  "$ANALYSIS_DIR"/*.md \
  "$PATTERNS_DIR/ajtbd_cross_analysis.md" \
  > "$PATTERNS_DIR/ajtbd_pattern_detection.md"

echo "Step 4: PMF hypotheses"

codex run \
  "$PROMPTS_DIR/pmf_hypothesis.md" \
  "$PATTERNS_DIR/ajtbd_cross_analysis.md" \
  "$PATTERNS_DIR/ajtbd_pattern_detection.md" \
  > "$PMF_DIR/pmf_hypothesis_v1.md"

echo "Step 5: Refresh dashboard data"

if command -v python3 >/dev/null 2>&1; then
  python3 "$ROOT_DIR/scripts/build_dashboard.py"
elif command -v python >/dev/null 2>&1; then
  python "$ROOT_DIR/scripts/build_dashboard.py"
else
  echo "Python not found, dashboard data was not rebuilt"
fi

echo "Pipeline completed"
