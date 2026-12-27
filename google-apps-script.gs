// Google Sheet > Extensions > Apps Script. Paste, then Deploy > Web app
// (Execute as: Me, Access: Anyone). Keep the URL private and paste it in the extension Settings.
function doPost(e) {
  const { name, rows } = JSON.parse(e.postData.contents);
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.insertSheet(name + " " + new Date().toISOString().replace(/[:.]/g, "-"));
  const width = Math.max(...rows.map(r => r.length));
  const range = sheet.getRange(1, 1, rows.length, width);
  range.setNumberFormat("@");
  range.setValues(rows.map(r => [...r, ...Array(width - r.length).fill("")]));
  return ContentService.createTextOutput("ok");
}
