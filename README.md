# Smart Excel Student Cleaner

**100% Client-Side, Privacy-First Excel Student Duplicate Detector & Cleaner**

Smart Excel Student Cleaner lets you upload any `.xlsx`, `.xls`, or `.csv` student spreadsheet, automatically detects required columns regardless of their column position, groups duplicates by **University Roll Number + Department**, retains the **latest valid timestamp**, lets you inspect and manually override conflicts, and exports clean formatted Excel files — all entirely inside your browser.

## Privacy & Security Architecture

- **100% Client-Side Processing**: All file parsing (`SheetJS`), duplicate detection (Web Worker), and Excel generation (`ExcelJS`) happen in browser memory.
- **Zero Server Uploads**: No backend APIs, no databases, and no external endpoints receive student data.
- **Zero Persistence**: Student records are never stored in `localStorage`, `IndexedDB`, `sessionStorage`, or cookies.
- **Automatic Cleanup**: Blob URLs are revoked and in-memory student records, parsed rows, and Web Workers are cleared after downloading `Clean_Student_Records.xlsx` (or via **CLEAR ALL DATA**).

## Tech Stack

- React 19 + Vite
- Tailwind CSS v4
- Lucide React
- SheetJS (`xlsx`) & ExcelJS (`exceljs`)
- Web Workers + `vite-plugin-pwa`

## Local Development

```bash
npm install
npm run dev
```

## Running Tests

```bash
npm test
```

## Production Build & Vercel Deployment

```bash
npm run build
```

1. Push this repository to GitHub/GitLab/Bitbucket (or run `npx vercel`).
2. In Vercel, set **Framework Preset** to `Vite`, **Build Command** to `npm run build`, and **Output Directory** to `dist`.
3. `vercel.json` is preconfigured with SPA rewrites and strict Content-Security-Policy (`connect-src 'self'`).
