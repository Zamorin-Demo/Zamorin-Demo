# Excel demo dataset

The seven `ZAMORIN_*.xlsx` workbooks in this folder are the canonical demo
dataset for Zamorin Café ERP. They describe one operating day
(**2026-10-14**) for *Zamorin Speciality Coffee & Kitchens Pvt. Ltd.*
(Kerala GSTIN `32AAACZ1234K1Z5`) across **Calicut Flagship** and
**Kochi Downtown**.

Runtime files:

| File | Purpose |
| --- | --- |
| `xlsxReader.js` | Dependency-free ZIP + SpreadsheetML reader (no `xlsx` package). |
| `excelSourceLoader.js` | Locates sheets by header tokens and normalizes every record. |
| `seedExcelDataset.js` (`../seedExcelDataset.js`) | Writes the dataset into MongoDB through the production models. |
| `source/*.xlsx` | Copy of the seven root workbooks, kept here so the Docker image can read them at boot. |

## Enabling

`seedInitialData.js` runs the importer when either:

- `SEED_EXCEL_DATASET=true`, or
- `SEED_DEMO_DATA=true` (demo default) unless `SEED_EXCEL_DATASET=false`.

In demo mode the fictional inventory/menu seed is skipped, and the Excel
importer becomes the source of cafés, staff, menu, recipes, inventory, bills,
attendance and till reconciliation.

When the importer runs with `NODE_ENV=production` it also creates the café +
demo-account shell, because the normal production bootstrap is minimal.

## Business-date rebasing

The source day is `SEED_BUSINESS_DATE` when set, otherwise **today in IST**.
Each boot checks for the anchor bill (`ZC-CAL-261014-001`) on the target date:

- present → no-op (idempotent restart),
- absent → the previous importer rows are removed and the day is re-based onto
  the new target date, so today-scoped dashboards are populated.

Set `SEED_EXCEL_REFRESH=true` to force a rebuild for the current date.
Override the workbook directory with `SEED_EXCEL_DIR` if the sources move.

## What is imported

- Company identity (legal name, GSTIN, FSSAI) and the two cafés (`ZC-0001`,
  `ZC-0002`).
- Employees `EMP-102/104/114/201/208` (stored as `EMP-ZC-####` users with the
  workbook code in `customFields.employeeCode`).
- Menu items (SKU kept as `itemCode`; `menuItemId` uses the required
  `MENU-####` form), recipes + food-cost figures, outlet offerings.
- Inventory items, café stock configs, opening movements, lots and expiry data.
- Bills from the audit register, GSTR-1 outward supplies and the multi-branch
  sales sheets (source invoice numbers preserved; line items reconcile to the
  printed total).
- Attendance, shift templates/roster, till reconciliation and cash transactions.
- A finance store-day audit carrying the executive KPI totals for the day.
