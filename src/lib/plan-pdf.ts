import jsPDF from "jspdf";
import autoTable, { type CellDef, type CellHookData, type RowInput } from "jspdf-autotable";

import type { PlanData, PlanRow } from "@/lib/editor-model";
import { DEFAULT_LOCALE, getLocaleMessages, type AppLocale } from "@/lib/locale";
import { buildPlanRowBlocks } from "@/lib/plan-row-blocks";
import { formatRestTimeSeconds } from "@/lib/rest-time";

type ExportPlanPdfInput = {
  planTitle: string;
  clientFullName: string;
  planData: PlanData;
  locale?: AppLocale;
};

type LinkCell = CellDef & {
  linkUrl?: string;
};

const PAGE_MARGIN = 40;
const PDF_FONT_FAMILY = "NotoSans";
const PDF_FONT_REGULAR_FILE = "NotoSans-Regular.ttf";
const PDF_FONT_BOLD_FILE = "NotoSans-Bold.ttf";
const PDF_FONT_REGULAR_URL = "/fonts/NotoSans-Regular.ttf";
const PDF_FONT_BOLD_URL = "/fonts/NotoSans-Bold.ttf";

type PdfDocWithFonts = jsPDF & {
  addFileToVFS: (filename: string, content: string) => void;
  addFont: (postScriptName: string, id: string, fontStyle: "normal" | "bold") => void;
  setCharSpace?: (charSpace: number) => void;
};

type LoadedPdfFonts = {
  regularBase64: string;
  boldBase64: string;
};

let loadedPdfFontsPromise: Promise<LoadedPdfFonts> | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length));
    binary += String.fromCharCode(...chunk);
  }

  return btoa(binary);
}

async function loadPdfFonts(): Promise<LoadedPdfFonts> {
  if (!loadedPdfFontsPromise) {
    loadedPdfFontsPromise = (async () => {
      const [regularResponse, boldResponse] = await Promise.all([
        fetch(PDF_FONT_REGULAR_URL, { cache: "force-cache" }),
        fetch(PDF_FONT_BOLD_URL, { cache: "force-cache" }),
      ]);

      if (!regularResponse.ok || !boldResponse.ok) {
        throw new Error("Failed to load PDF font files.");
      }

      const [regularBuffer, boldBuffer] = await Promise.all([
        regularResponse.arrayBuffer(),
        boldResponse.arrayBuffer(),
      ]);

      return {
        regularBase64: arrayBufferToBase64(regularBuffer),
        boldBase64: arrayBufferToBase64(boldBuffer),
      };
    })();
  }

  return loadedPdfFontsPromise;
}

async function configurePdfFont(doc: jsPDF): Promise<void> {
  const { regularBase64, boldBase64 } = await loadPdfFonts();
  const pdfDoc = doc as PdfDocWithFonts;

  pdfDoc.addFileToVFS(PDF_FONT_REGULAR_FILE, regularBase64);
  pdfDoc.addFont(PDF_FONT_REGULAR_FILE, PDF_FONT_FAMILY, "normal");
  pdfDoc.addFileToVFS(PDF_FONT_BOLD_FILE, boldBase64);
  pdfDoc.addFont(PDF_FONT_BOLD_FILE, PDF_FONT_FAMILY, "bold");
  pdfDoc.setFont(PDF_FONT_FAMILY, "normal");
  pdfDoc.setCharSpace?.(0);
}

function sanitizeFileSegment(value: string): string {
  const normalized = value.trim().replace(/\s+/g, " ");
  if (!normalized) {
    return "workout-plan";
  }

  return normalized.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/-+/g, "-");
}

function hasExerciseContent(row: PlanRow): boolean {
  return Boolean(
    row.name.trim() ||
      row.singleSet > 1 ||
      row.reps.trim() ||
      row.additionalInfo.trim() ||
      row.videoUrl.trim() ||
      row.restTimeSeconds > 0,
  );
}

function formatPdfSetCount(value: number): string {
  const normalized = Number.isSafeInteger(value) && value >= 1 ? value : 1;
  return `x${normalized}`;
}

function textOrDash(value: string): string {
  const normalized = value.trim();
  return normalized || "-";
}

function normalizedHttpUrl(value: string): string | null {
  const normalized = value.trim();
  if (!normalized) {
    return null;
  }

  if (!/^https?:\/\//i.test(normalized)) {
    return null;
  }

  return normalized;
}

function createVideoCell(videoUrl: string, linkLabel: string): LinkCell {
  const url = normalizedHttpUrl(videoUrl);
  if (!url) {
    return { content: "-" };
  }

  return {
    content: linkLabel,
    linkUrl: url,
    styles: {
      textColor: [37, 99, 235],
      fontStyle: "normal",
    },
  };
}

function buildWarmupBodyRows(rows: PlanRow[], linkLabel: string): RowInput[] {
  const bodyRows: RowInput[] = [];

  buildPlanRowBlocks(rows).forEach((block) => {
    if (block.isSet) {
      const groupRows = block.rows;
      if (groupRows.length < 2) {
        return;
      }

      const groupHasContent = groupRows.some((row) => hasExerciseContent(row));
      if (!groupHasContent) {
        return;
      }

      const groupedName = groupRows.map((row) => textOrDash(row.name)).join("\n+\n");
      groupRows.forEach((groupRow, index) => {
        if (index === 0) {
          bodyRows.push([
            {
              content: groupedName,
              rowSpan: groupRows.length,
              styles: { valign: "middle" },
            },
            textOrDash(groupRow.reps),
            createVideoCell(groupRow.videoUrl, linkLabel),
          ]);
          return;
        }

        bodyRows.push([textOrDash(groupRow.reps), createVideoCell(groupRow.videoUrl, linkLabel)]);
      });
      return;
    }

    const [row] = block.rows;
    if (!row || !hasExerciseContent(row)) {
      return;
    }

    bodyRows.push([textOrDash(row.name), textOrDash(row.reps), createVideoCell(row.videoUrl, linkLabel)]);
  });

  return bodyRows;
}

function buildWorkoutBodyRows(
  rows: PlanRow[],
  setMeta: PlanData["setMeta"],
  linkLabel: string,
): RowInput[] {
  const bodyRows: RowInput[] = [];

  buildPlanRowBlocks(rows).forEach((block) => {
    if (block.isSet) {
      const groupRows = block.rows;
      if (groupRows.length < 2) {
        return;
      }

      const groupHasContent = groupRows.some((row) => hasExerciseContent(row));
      if (!groupHasContent) {
        return;
      }

      const groupId = groupRows[0]?.groupId;
      if (!groupId) {
        return;
      }

      const groupedName = groupRows.map((row) => textOrDash(row.name)).join("\n+\n");
      const groupSet = setMeta[groupId]?.groupSet ?? 1;
      const sharedRestTimeSeconds =
        setMeta[groupId]?.restTimeSeconds ??
        groupRows.reduce((maxValue, row) => Math.max(maxValue, row.restTimeSeconds), 0);

      groupRows.forEach((groupRow, index) => {
        if (index === 0) {
          bodyRows.push([
            {
              content: groupedName,
              rowSpan: groupRows.length,
              styles: { valign: "middle" },
            },
            textOrDash(groupRow.reps),
            {
              content: formatPdfSetCount(groupSet),
              rowSpan: groupRows.length,
              styles: { valign: "middle" },
            },
            {
              content: formatRestTimeSeconds(sharedRestTimeSeconds),
              rowSpan: groupRows.length,
              styles: { valign: "middle" },
            },
            textOrDash(groupRow.additionalInfo),
            createVideoCell(groupRow.videoUrl, linkLabel),
          ]);
          return;
        }

        bodyRows.push([
          textOrDash(groupRow.reps),
          textOrDash(groupRow.additionalInfo),
          createVideoCell(groupRow.videoUrl, linkLabel),
        ]);
      });
      return;
    }

    const [row] = block.rows;
    if (!row) {
      return;
    }

    if (!hasExerciseContent(row)) {
      return;
    }

    bodyRows.push([
      textOrDash(row.name),
      textOrDash(row.reps),
      formatPdfSetCount(row.singleSet),
      formatRestTimeSeconds(row.restTimeSeconds),
      textOrDash(row.additionalInfo),
      createVideoCell(row.videoUrl, linkLabel),
    ]);
  });

  return bodyRows;
}

function handleLinkDraw(data: CellHookData) {
  const raw = data.cell.raw as LinkCell | string | undefined;
  if (!raw || typeof raw === "string") {
    return;
  }

  const linkUrl = raw.linkUrl;
  if (!linkUrl) {
    return;
  }

  data.doc.link(data.cell.x, data.cell.y, data.cell.width, data.cell.height, {
    url: linkUrl,
  });
}

export async function exportPlanPdf(input: ExportPlanPdfInput): Promise<void> {
  if (typeof window === "undefined") {
    throw new Error("PDF export is only available in the browser.");
  }
  const localeMessages = getLocaleMessages(input.locale ?? DEFAULT_LOCALE).pdf;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
  });

  await configurePdfFont(doc);

  const safePlanTitle = input.planTitle.trim() || localeMessages.fallbackPlanTitle;
  const safeClientName = input.clientFullName.trim() || localeMessages.fallbackClientName;

  doc.setFont(PDF_FONT_FAMILY, "bold");
  doc.setFontSize(18);
  doc.text(safePlanTitle, PAGE_MARGIN, PAGE_MARGIN);

  doc.setFont(PDF_FONT_FAMILY, "normal");
  doc.setFontSize(12);
  doc.text(`${localeMessages.clientLabel}: ${safeClientName}`, PAGE_MARGIN, PAGE_MARGIN + 24);

  const warmupRows = buildWarmupBodyRows(input.planData.warmup, localeMessages.openLink);
  const workoutRows = buildWorkoutBodyRows(
    input.planData.workout,
    input.planData.setMeta,
    localeMessages.openLink,
  );
  const autoTableDoc = doc as jsPDF & { lastAutoTable?: { finalY?: number } };
  let nextSectionY = PAGE_MARGIN + 54;

  if (warmupRows.length > 0) {
    doc.setFont(PDF_FONT_FAMILY, "bold");
    doc.setFontSize(13);
    doc.text(localeMessages.warmupSection, PAGE_MARGIN, nextSectionY);

    autoTable(doc, {
      startY: nextSectionY + 8,
      head: [[localeMessages.columnExerciseName, localeMessages.columnRepsDuration, localeMessages.columnVideoLink]],
      body: warmupRows,
      theme: "grid",
      margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
      styles: {
        font: PDF_FONT_FAMILY,
        fontStyle: "normal",
        fontSize: 10,
        cellPadding: 6,
        overflow: "linebreak",
        valign: "middle",
      },
      headStyles: {
        font: PDF_FONT_FAMILY,
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: "bold",
      },
      didDrawCell: handleLinkDraw,
    });

    nextSectionY = (autoTableDoc.lastAutoTable?.finalY ?? nextSectionY + 120) + 28;
  }

  if (workoutRows.length > 0) {
    doc.setFont(PDF_FONT_FAMILY, "bold");
    doc.setFontSize(13);
    doc.text(localeMessages.workoutSection, PAGE_MARGIN, nextSectionY);

    autoTable(doc, {
      startY: nextSectionY + 8,
      head: [[
        localeMessages.columnExerciseName,
        localeMessages.columnReps,
        localeMessages.columnSets,
        localeMessages.columnRestTime,
        localeMessages.columnAdditionalInfo,
        localeMessages.columnVideoLink,
      ]],
      body: workoutRows,
      theme: "grid",
      margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
      styles: {
        font: PDF_FONT_FAMILY,
        fontStyle: "normal",
        fontSize: 10,
        cellPadding: 6,
        overflow: "linebreak",
        valign: "middle",
      },
      headStyles: {
        font: PDF_FONT_FAMILY,
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: "bold",
      },
      didDrawCell: handleLinkDraw,
    });
  }

  const filename = `${sanitizeFileSegment(safePlanTitle)}.pdf`;
  doc.save(filename);
}
