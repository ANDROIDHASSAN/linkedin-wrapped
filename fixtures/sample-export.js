// A fake LinkedIn Analytics export: same sheets and layout as the real file, made-up values.
// tests.html turns it into a real .xlsx with SheetJS and feeds it to parseExport().
//
// What the real export looks like (Creator analytics → Export, "past 365 days", English UI, Dec 2026):
// - File name: AggregateAnalytics_<Name>_<start>_<end>.xlsx. It covers the last 365 days, not a calendar year.
// - EVERY cell is text, even numbers ("335677") and dates ("12/7/2025", always M/D/YYYY).
// - Sheets (only ENGAGEMENT is required by our parser):
//   DISCOVERY             2 columns: label | value. Row 1 is "Overall Performance" | "<start> - <end>".
//   ENGAGEMENT            header row 1: Date | Impressions | Engagements. One row per day.
//   MOST RECENT POSTS     header row 1: Post URL | Post Publish Date | Post type | Impressions | ... | Reactions | Comments | Reposts | Saves | Sends | ...
//   TOP POSTS             row 1 is a note, row 2 blank, header row 3 holds TWO tables side by side:
//                         A-C Post URL | Post Publish Date | Engagements (top 50 by engagements)
//                         E-G Post URL | Post Publish Date | Impressions (top 50 by impressions)
//   FOLLOWERS             row 1: "Total followers on <date>" | <total>. Row 2 blank. Header row 3: Date | New followers.
//   AUDIENCE DEMOGRAPHICS / CONTENT DEMOGRAPHICS   Top Demographics | Value | Percentage (not used yet)
//
// Hand-worked totals for the year 2026 (what computeStats must return) are in tests.html.

export const SAMPLE_EXPORT = {
  DISCOVERY: [
    ["Overall Performance", "12/7/2025 - 12/6/2026"],
    ["Impressions", "2310"],
    ["Members reached", "900"],
  ],
  ENGAGEMENT: [
    ["Date", "Impressions", "Engagements"],
    ["12/30/2025", "500", "20"], // 2025: must not count for 2026
    ["1/5/2026", "100", "5"],
    ["1/6/2026", "0", "0"],
    ["3/14/2026", "1,200", "60"], // comma number on purpose
    ["3/15/2026", "300", "9"],
    ["11/30/2026", "210", "6"],
  ],
  "MOST RECENT POSTS": [
    ["Post URL", "Post Publish Date", "Post type", "Impressions", "Impressions (in-network)", "Reactions", "Comments"],
    ["https://example.com/post/b", "11/30/2026", "Image", "900", "47%", "40", "6"],
  ],
  "TOP POSTS": [
    ["Maximum of 50 posts available to include in this list"],
    [],
    ["Post URL", "Post Publish Date", "Engagements", "", "Post URL", "Post Publish Date", "Impressions"],
    ["https://example.com/post/a", "3/14/2026", "60", "", "https://example.com/post/old", "12/30/2025", "5000"],
    ["https://example.com/post/b", "11/30/2026", "50", "", "https://example.com/post/a", "3/14/2026", "1100"],
    ["https://example.com/post/old", "12/30/2025", "40", "", "https://example.com/post/b", "11/30/2026", "900"],
  ],
  FOLLOWERS: [
    ["Total followers on 12/6/2026", "2100"],
    [],
    ["Date", "New followers"],
    ["12/30/2025", "10"],
    ["1/5/2026", "3"],
    ["3/14/2026", "40"],
    ["11/30/2026", "7"],
  ],
};

// Builds a File that looks exactly like a download from LinkedIn. Needs SheetJS (window.XLSX).
export function sampleFile(sheets = SAMPLE_EXPORT, name = "AggregateAnalytics_Sample_2025-12-07_2026-12-06.xlsx") {
  const wb = XLSX.utils.book_new();
  for (const [sheet, rows] of Object.entries(sheets)) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), sheet);
  return new File([XLSX.write(wb, { type: "array", bookType: "xlsx" })], name);
}
