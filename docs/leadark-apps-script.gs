/**
 * Modtager leads fra landingssiden og skriver dem i en fane i leadarket.
 * Kun hvis vi vælger leadarket frem for LeadConnector.
 *
 * Opsætning
 * 1. Åbn leadarket, vælg Udvidelser, Apps Script, og indsæt denne fil.
 * 2. Under Projektindstillinger, Scriptegenskaber, tilføj KEY med en lang tilfældig værdi.
 * 3. Implementér som webapp. Kør som dig selv. Adgang for alle.
 * 4. Sæt LEAD_WEBHOOK_URL i hostingen til webappens URL med ?key=<samme værdi> bagpå.
 *
 * Fanen "Landingsside" oprettes selv. Sælgerne skal kunne se den, eller leadet skal
 * flyttes videre til sælgerens fane efter postnummer. Det er ikke afgjort endnu.
 */
var SHEET_NAME = "Landingsside";
var COLUMNS = [
  "tidspunkt", "kilde", "side", "navn", "telefon", "postnummer",
  "hvornaar", "hvem", "delbetaling",
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
  "samtykke_marketing", "event_id", "side_url", "status"
];

function doPost(e) {
  var key = PropertiesService.getScriptProperties().getProperty("KEY");
  if (!key || !e || !e.parameter || e.parameter.key !== key) {
    return json_({ ok: false, error: "unauthorized" });
  }

  var lead;
  try {
    lead = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: "bad_json" });
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sheet.getLastRow() === 0) sheet.appendRow(COLUMNS);
    lead.status = "ny";
    sheet.appendRow(COLUMNS.map(function (c) { return lead[c] == null ? "" : String(lead[c]); }));
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
