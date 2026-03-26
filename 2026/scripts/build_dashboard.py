from __future__ import annotations

import json
import re
from collections import OrderedDict
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable


CURRENT_YEAR_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = CURRENT_YEAR_ROOT.parent
WEB_DATA_DIR = CURRENT_YEAR_ROOT / "web" / "data"

DOC_RELATIVE_PATHS = {
    "cross_analysis": Path("output/patterns/ajtbd_cross_analysis.md"),
    "pattern_detection": Path("output/patterns/ajtbd_pattern_detection.md"),
    "pmf_hypothesis": Path("output/pmf/pmf_hypothesis_v1.md"),
}

DOC_TITLES = {
    "cross_analysis": "Cross Analysis",
    "pattern_detection": "Pattern Detection",
    "pmf_hypothesis": "PMF Hypothesis",
}

SECTION_RE = re.compile(r"^\*\*(.+?)\*\*\s*$")
ITEM_RE = re.compile(r"^\s*(?:-\s+|(\d+)\.\s+)(.*)$")
QUOTE_RE = re.compile(r'"([^"]+)"')
COUNT_PATTERNS = [
    re.compile(r"(\d+)\s+из\s+(\d+)"),
    re.compile(r"(\d+)\+\s+интервью"),
    re.compile(r"(\d+)\s+интервью"),
    re.compile(r"mentioned in\s+(\d+)"),
]


def maybe_fix_mojibake(text: str) -> str:
    if text.count("Ð") + text.count("Ñ") < 8:
        return text

    for encoding in ("latin1", "cp1252"):
        try:
            repaired = text.encode(encoding).decode("utf-8")
        except (UnicodeEncodeError, UnicodeDecodeError):
            continue
        if repaired.count("Ð") + repaired.count("Ñ") < text.count("Ð") + text.count("Ñ"):
            return repaired
    return text


def read_text(path: Path) -> str:
    return maybe_fix_mojibake(path.read_text(encoding="utf-8"))


def parse_sections(text: str) -> OrderedDict[str, str]:
    sections: OrderedDict[str, str] = OrderedDict()
    current_title: str | None = None
    buffer: list[str] = []

    for raw_line in text.splitlines():
        line = raw_line.rstrip()
        match = SECTION_RE.match(line.strip())
        if match:
            if current_title is not None:
                sections[current_title] = "\n".join(buffer).strip()
            current_title = match.group(1)
            buffer = []
            continue

        if current_title is not None:
            buffer.append(line)

    if current_title is not None:
        sections[current_title] = "\n".join(buffer).strip()

    return sections


def parse_item_blocks(section_text: str) -> list[str]:
    items: list[list[str]] = []
    current: list[str] | None = None

    for line in section_text.splitlines():
        match = ITEM_RE.match(line)
        if match:
            if current:
                items.append(current)
            current = [match.group(2).strip()]
            continue

        if current is not None:
            current.append(line.rstrip())

    if current:
        items.append(current)

    return ["\n".join(block).strip() for block in items if any(part.strip() for part in block)]


def extract_count(text: str) -> dict | None:
    for pattern in COUNT_PATTERNS:
        match = pattern.search(text)
        if not match:
            continue

        groups = match.groups()
        if len(groups) == 2:
            mentions, total = groups
            return {"mentions": int(mentions), "total": int(total), "label": f"{mentions} из {total}"}

        mentions = groups[0]
        return {"mentions": int(mentions), "total": None, "label": mentions}

    return None


def cleanup_line(line: str) -> str:
    line = line.strip()
    line = re.sub(r"^\*\*(.+?)\*\*$", r"\1", line)
    line = re.sub(r"`+", "", line)
    return line.strip()


def build_generic_item(block: str) -> dict:
    lines = [cleanup_line(line) for line in block.splitlines() if cleanup_line(line)]
    title = ""
    for line in lines:
        if line.lower().startswith("цитаты:"):
            continue
        title = re.split(r"\.\s+|Упоминается в|Как часто:|Повторяется", line, maxsplit=1)[0].strip(" .")
        if title:
            break

    quotes = QUOTE_RE.findall(block)
    count = extract_count(block)

    return {
        "title": title or "Без названия",
        "summary": block.strip(),
        "quotes": quotes[:4],
        "count": count,
    }


def parse_simple_bullets(section_text: str) -> list[dict]:
    return [build_generic_item(block) for block in parse_item_blocks(section_text)]


def parse_pmf_hypotheses(section_text: str) -> list[dict]:
    hypotheses = []
    for block in parse_item_blocks(section_text):
        lines = [line.strip() for line in block.splitlines()]
        fields: OrderedDict[str, str] = OrderedDict()
        current_field: str | None = None
        buffer: list[str] = []

        def flush() -> None:
            nonlocal current_field, buffer
            if current_field is not None:
                fields[current_field] = " ".join(part for part in buffer if part).strip()
            buffer = []

        for line in lines:
            field_match = re.match(r"^\*\*(User|Job|Pain|Outcome|Product Value)\*\*$", line)
            if field_match:
                flush()
                current_field = field_match.group(1).lower().replace(" ", "_")
                continue

            if line:
                buffer.append(cleanup_line(line))

        flush()

        title = fields.get("pain") or fields.get("job") or fields.get("user") or "PMF hypothesis"
        hypotheses.append(
            {
                "title": title,
                "user": fields.get("user", ""),
                "job": fields.get("job", ""),
                "pain": fields.get("pain", ""),
                "outcome": fields.get("outcome", ""),
                "product_value": fields.get("product_value", ""),
                "summary": block.strip(),
                "quotes": QUOTE_RE.findall(block)[:4],
                "count": extract_count(block),
            }
        )

    return hypotheses


def parse_named_section(sections: OrderedDict[str, str], *names: str) -> str:
    for name in names:
        if name in sections:
            return sections[name]
    return ""


def sort_by_mentions(items: Iterable[dict]) -> list[dict]:
    def key(item: dict) -> tuple[int, str]:
        count = item.get("count") or {}
        return (count.get("mentions") or 0, item.get("title") or "")

    return sorted(items, key=key, reverse=True)


def section_records(sections: OrderedDict[str, str]) -> list[dict]:
    return [
        {
            "title": title,
            "content": content,
            "items": parse_simple_bullets(content),
        }
        for title, content in sections.items()
    ]


def build_year_snapshot(year_root: Path, year_label: str) -> dict:
    docs = {name: read_text(year_root / rel_path) for name, rel_path in DOC_RELATIVE_PATHS.items()}
    parsed = {name: parse_sections(text) for name, text in docs.items()}

    pattern = parsed["pattern_detection"]
    pmf = parsed["pmf_hypothesis"]

    core_jobs = sort_by_mentions(parse_simple_bullets(parse_named_section(pattern, "RECURRING CORE JOBS")))
    personal_jobs = sort_by_mentions(parse_simple_bullets(parse_named_section(pattern, "RECURRING PERSONAL JOBS")))
    success_criteria = sort_by_mentions(parse_simple_bullets(parse_named_section(pattern, "SUCCESS CRITERIA")))
    pains = sort_by_mentions(parse_simple_bullets(parse_named_section(pattern, "RECURRING PAINS")))
    solutions = parse_simple_bullets(parse_named_section(pattern, "CURRENT SOLUTIONS"))
    workarounds = parse_simple_bullets(parse_named_section(pattern, "WORKAROUNDS"))
    bottlenecks = parse_simple_bullets(parse_named_section(pattern, "TOP BOTTLENECKS"))
    desired_outcomes = parse_simple_bullets(parse_named_section(pattern, "DESIRED OUTCOMES"))
    pmf_signals = parse_simple_bullets(parse_named_section(pmf, "EARLY PMF SIGNALS"))
    hypotheses = parse_pmf_hypotheses(parse_named_section(pmf, "PMF HYPOTHESES"))

    interviews = sorted(path.name for path in (year_root / "interviews").glob("*") if path.is_file())
    analyses = sorted(path.name for path in (year_root / "output" / "analysis").glob("*.md"))

    return {
        "meta": {
            "year": year_label,
            "interviews_count": len(interviews),
            "analysis_count": len(analyses),
            "artifacts": {
                key: str(rel_path).replace("\\", "/") for key, rel_path in DOC_RELATIVE_PATHS.items()
            },
        },
        "highlights": {
            "top_core_jobs": core_jobs[:5],
            "top_personal_jobs": personal_jobs[:5],
            "top_success_criteria": success_criteria[:5],
            "top_pains": pains[:5],
            "top_current_solutions": solutions[:8],
            "top_workarounds": workarounds[:6],
            "top_bottlenecks": bottlenecks[:5],
            "desired_outcomes": desired_outcomes[:6],
            "pmf_signals": pmf_signals[:6],
            "pmf_hypotheses": hypotheses[:5],
        },
        "documents": {
            name: {
                "title": DOC_TITLES[name],
                "sections": section_records(sections),
            }
            for name, sections in parsed.items()
        },
    }


def build_comparison_rows(left_sections: list[dict], right_sections: list[dict]) -> list[dict]:
    left_map = OrderedDict((section["title"], section["content"]) for section in left_sections)
    right_map = OrderedDict((section["title"], section["content"]) for section in right_sections)

    titles: list[str] = list(left_map.keys())
    for title in right_map.keys():
        if title not in left_map:
            titles.append(title)

    return [
        {
            "section": title,
            "left": left_map.get(title, ""),
            "right": right_map.get(title, ""),
        }
        for title in titles
    ]


def build_dashboard() -> dict:
    snapshot_2025 = build_year_snapshot(REPO_ROOT / "2025", "2025")
    snapshot_2026 = build_year_snapshot(REPO_ROOT / "2026", "2026")

    comparison_documents = {
        doc_name: {
            "title": DOC_TITLES[doc_name],
            "rows": build_comparison_rows(
                snapshot_2025["documents"][doc_name]["sections"],
                snapshot_2026["documents"][doc_name]["sections"],
            ),
        }
        for doc_name in DOC_RELATIVE_PATHS
    }

    comparison_summary = {
        "core_jobs": {
            "label": "Recurring Core Jobs",
            "left": snapshot_2025["highlights"]["top_core_jobs"][:3],
            "right": snapshot_2026["highlights"]["top_core_jobs"][:3],
        },
        "success_criteria": {
            "label": "Success Criteria",
            "left": snapshot_2025["highlights"]["top_success_criteria"][:3],
            "right": snapshot_2026["highlights"]["top_success_criteria"][:3],
        },
        "pains": {
            "label": "Recurring Pains",
            "left": snapshot_2025["highlights"]["top_pains"][:3],
            "right": snapshot_2026["highlights"]["top_pains"][:3],
        },
        "bottlenecks": {
            "label": "Top Bottlenecks",
            "left": snapshot_2025["highlights"]["top_bottlenecks"][:3],
            "right": snapshot_2026["highlights"]["top_bottlenecks"][:3],
        },
        "pmf_hypotheses": {
            "label": "PMF Hypotheses",
            "left": snapshot_2025["highlights"]["pmf_hypotheses"][:2],
            "right": snapshot_2026["highlights"]["pmf_hypotheses"][:2],
        },
    }

    return {
        "meta": {
            **snapshot_2026["meta"],
            "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        },
        "highlights": snapshot_2026["highlights"],
        "documents": snapshot_2026["documents"],
        "comparison": {
            "left_year": "2025",
            "right_year": "2026",
            "summary": comparison_summary,
            "documents": comparison_documents,
        },
    }


def main() -> None:
    WEB_DATA_DIR.mkdir(parents=True, exist_ok=True)
    payload = build_dashboard()
    output_path = WEB_DATA_DIR / "dashboard.json"
    output_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(output_path)


if __name__ == "__main__":
    main()
