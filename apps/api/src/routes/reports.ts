import ExcelJS from "exceljs";
import { Router } from "express";
import PDFDocument from "pdfkit";
import { query } from "../db";
import { asyncHandler } from "../lib/http";
import { authenticate, requireRoles } from "../middleware/auth";

const router = Router();

router.use(authenticate, requireRoles("ADMIN", "SUPERVISOR"));

async function fetchUsageRows() {
  const result = await query(
    `SELECT m.occurred_at,
            m.actor_name,
            m.action,
            m.quantity,
            b.name AS toolbox_name,
            b.location,
            t.name AS tool_name,
            t.sku,
            m.notes
     FROM movements m
     JOIN toolboxes b ON b.id = m.toolbox_id
     JOIN tools t ON t.id = m.tool_id
     ORDER BY m.occurred_at DESC
     LIMIT 5000`
  );
  return result.rows;
}

router.get("/usage.xlsx", asyncHandler(async (_req, res) => {
  const rows = await fetchUsageRows();
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Usage History");

  sheet.columns = [
    { header: "Time", key: "occurred_at", width: 24 },
    { header: "User", key: "actor_name", width: 22 },
    { header: "Action", key: "action", width: 12 },
    { header: "Quantity", key: "quantity", width: 10 },
    { header: "Toolbox", key: "toolbox_name", width: 24 },
    { header: "Location", key: "location", width: 22 },
    { header: "Tool", key: "tool_name", width: 28 },
    { header: "SKU", key: "sku", width: 18 },
    { header: "Notes", key: "notes", width: 32 }
  ];
  sheet.getRow(1).font = { bold: true };
  rows.forEach((row) => sheet.addRow(row));

  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", "attachment; filename=toolbox-usage.xlsx");
  await workbook.xlsx.write(res);
  res.end();
}));

router.get("/usage.pdf", asyncHandler(async (_req, res) => {
  const rows = await fetchUsageRows();
  const doc = new PDFDocument({ margin: 36, size: "A4" });

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", "attachment; filename=toolbox-usage.pdf");
  doc.pipe(res);

  doc.fontSize(18).text("Toolbox Usage Report", { underline: true });
  doc.moveDown();
  doc.fontSize(10).text(`Generated: ${new Date().toISOString()}`);
  doc.moveDown();

  rows.slice(0, 120).forEach((row) => {
    doc
      .fontSize(10)
      .text(`${row.occurred_at.toISOString()} | ${row.action} x${row.quantity} | ${row.tool_name} | ${row.toolbox_name}`)
      .fontSize(8)
      .fillColor("#555")
      .text(`User: ${row.actor_name}${row.location ? ` | Location: ${row.location}` : ""}${row.notes ? ` | Notes: ${row.notes}` : ""}`)
      .fillColor("#000")
      .moveDown(0.5);
  });

  doc.end();
}));

export default router;

