# -*- coding: utf-8 -*-
import re
from docx import Document
from docx.shared import Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH

SRC = "결과보고서_수정본.md"
OUT = "AI TRPG 웹 게임 개발 프로젝트 결과 보고서.docx"

doc = Document()

# 기본 폰트 (한글)
style = doc.styles["Normal"]
style.font.name = "맑은 고딕"
style.font.size = Pt(10.5)
try:
    from docx.oxml.ns import qn
    style.element.rPr.rFonts.set(qn("w:eastAsia"), "맑은 고딕")
except Exception:
    pass


def add_runs_with_inline(paragraph, text):
    """**bold** 와 `code` 인라인 서식 처리"""
    parts = re.split(r"(\*\*.+?\*\*|`.+?`)", text)
    for part in parts:
        if not part:
            continue
        if part.startswith("**") and part.endswith("**"):
            r = paragraph.add_run(part[2:-2])
            r.bold = True
        elif part.startswith("`") and part.endswith("`"):
            r = paragraph.add_run(part[1:-1])
            r.font.name = "Consolas"
            r.font.size = Pt(9.5)
            r.font.color.rgb = RGBColor(0xB0, 0x30, 0x30)
        else:
            paragraph.add_run(part)


def add_code_block(lines):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Pt(12)
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(8)
    run = p.add_run("\n".join(lines))
    run.font.name = "Consolas"
    run.font.size = Pt(9)
    run.font.color.rgb = RGBColor(0x20, 0x20, 0x20)


def add_table(rows):
    cols = len(rows[0])
    t = doc.add_table(rows=0, cols=cols)
    t.style = "Light Grid Accent 1"
    for i, row in enumerate(rows):
        cells = t.add_row().cells
        for j in range(cols):
            cells[j].text = ""
            cell_p = cells[j].paragraphs[0]
            txt = row[j] if j < len(row) else ""
            add_runs_with_inline(cell_p, txt)
            for run in cell_p.runs:
                run.font.size = Pt(9.5)
                if i == 0:
                    run.bold = True


with open(SRC, encoding="utf-8") as f:
    raw = f.read().split("\n")

i = 0
table_buf = []


def flush_table():
    global table_buf
    if table_buf:
        # 구분선 행(---) 제거
        cleaned = [r for r in table_buf if not all(set(c.strip()) <= set("-: ") for c in r)]
        if cleaned:
            add_table(cleaned)
        table_buf = []


while i < len(raw):
    line = raw[i]

    # 코드블록
    if line.strip().startswith("```"):
        flush_table()
        block = []
        i += 1
        while i < len(raw) and not raw[i].strip().startswith("```"):
            block.append(raw[i])
            i += 1
        add_code_block(block)
        i += 1
        continue

    # 표
    if line.strip().startswith("|") and line.strip().endswith("|"):
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        table_buf.append(cells)
        i += 1
        continue
    else:
        flush_table()

    stripped = line.strip()

    if not stripped:
        i += 1
        continue

    # 수평선
    if stripped == "---":
        i += 1
        continue

    # 제목
    if stripped.startswith("### "):
        doc.add_heading(stripped[4:], level=3)
    elif stripped.startswith("## "):
        doc.add_heading(stripped[3:], level=2)
    elif stripped.startswith("# "):
        h = doc.add_heading(stripped[2:], level=0)
        h.alignment = WD_ALIGN_PARAGRAPH.CENTER
    # 인용구
    elif stripped.startswith(">"):
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Pt(12)
        text = stripped.lstrip(">").strip()
        run_p = p
        add_runs_with_inline(run_p, text)
        for r in run_p.runs:
            r.italic = True
            r.font.color.rgb = RGBColor(0x55, 0x55, 0x55)
    # 글머리표
    elif re.match(r"^[-*]\s+", stripped):
        p = doc.add_paragraph(style="List Bullet")
        add_runs_with_inline(p, re.sub(r"^[-*]\s+", "", stripped))
    # 번호 목록
    elif re.match(r"^\d+\.\s+", stripped):
        p = doc.add_paragraph(style="List Number")
        add_runs_with_inline(p, re.sub(r"^\d+\.\s+", "", stripped))
    else:
        p = doc.add_paragraph()
        add_runs_with_inline(p, stripped)

    i += 1

flush_table()
doc.save(OUT)
print("저장 완료:", OUT)
