
// ADMIN_URL: High-security. Handles sync_community, sync_admins, audit_community (x-api-key required)
const ADMIN_URL = 'https://us-central1-hlomo-8ba54.cloudfunctions.net/updateEstateAdmins';
// WHATSAPP_URL: Operational. Handles launch and sovreign_key_delivery (no x-api-key required)
const WHATSAPP_URL = 'https://us-central1-hlomo-8ba54.cloudfunctions.net/whatsappwebhook';
// Insert your actual 32-character SYNC_TOKEN below after pasting into GAS:
const SYNC_TOKEN = '5f8a2b9c3d1e4f7a6b0c9d8e7f6a5b4c';

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('🏰 hlomo OS')
    .addItem('🚀 Send Sovereign Handshake', 'startHandshakeProcess')
    .addItem('🔑 Issue Sovereign Key', 'startKeyDeliveryProcess')
    .addSeparator()
    .addItem('🛡️ Sync Master Communities', 'syncMasterCommunities')
    .addItem('👥 Sync Admins', 'syncAdmins')
    .addSeparator()
    .addItem('🔍 Audit Sovereign Sync', 'auditSovereignSync')
    .addToUi();
}

/**
 * THE GHOST-KILLER: Forces Google to see your current selection.
 */
function getResidentTrifecta() {
  SpreadsheetApp.flush();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('CONTACTS MASTER');
  const row = sheet.getActiveRange().getRow();
  
  if (row < 2) throw new Error('⚠️ Please select a resident row (Row 2 or below).');

  return {
    row: row,
    estateId: sheet.getRange(row, 1).getDisplayValue().toLowerCase().trim(),
    phone: sheet.getRange(row, 2).getDisplayValue().replace(/\D/g, ''),
    code: sheet.getRange(row, 3).getDisplayValue().trim(),
    name: sheet.getRange(row, 4).getDisplayValue().trim() || "Resident"
  };
}

function startHandshakeProcess() {
  try {
    const res = getResidentTrifecta();
    const payload = { "action": "launch", "phoneNumber": res.phone, "estateID": res.estateId, "inviteCode": res.code };
    callWhatsAppAirlock(payload);
    logPulse("Handshake", "Success", "Launch initiated for " + res.name);
    SpreadsheetApp.getUi().alert('🚀 Signal Transmitted! Steward is welcoming ' + res.name);
  } catch (e) {
    SpreadsheetApp.getUi().alert('❌ Handshake Error: ' + e.message);
  }
}

function startKeyDeliveryProcess() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getActiveSheet();
  const row = sheet.getActiveCell().getRow();
  
  // 1. DATA EXTRACTION
  const estateId = sheet.getRange(row, 1).getValue(); // Column A
  const phone = sheet.getRange(row, 2).getValue();    // Column B
  const claimCode = sheet.getRange(row, 3).getValue(); // Column C

  // 2. PAYLOAD (Sovereign Standard)
  const payload = {
    "action": "sovereign_key_delivery", // Corrected spelling
    "estate_id": estateId,
    "phone": phone,
    "claim_code": claimCode
  };

  // 3. EXECUTION (The Shield)
  try {
    const options = {
      "method": "post",
      "contentType": "application/json",
      "headers": {
        "Authorization": "Bearer " + SYNC_TOKEN // Verified variable name
      },
      "payload": JSON.stringify(payload),
      "muteHttpExceptions": true // Allows us to see the error in the logger
    };

    const response = UrlFetchApp.fetch(WHATSAPP_URL, options);
    const responseText = response.getContentText();
    
    Logger.log("Silo Alpha Response: " + responseText);
    
    if (response.getResponseCode() == 200) {
      Browser.msgBox("Success: Key Issued for " + estateId);
    } else {
      Browser.msgBox("❌ Key Error: " + responseText);
    }
  } catch (e) {
    Logger.log("Critical Signal Failure: " + e.toString());
    Browser.msgBox("Critical Signal Failure. Check Logs.");
  }
}

function auditSovereignSync() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getActiveSheet();
    const row = sheet.getActiveRange().getRow();
    let id = (sheet.getName() === 'CONTACTS MASTER') ? sheet.getRange(row, 1).getDisplayValue() : sheet.getRange(row, 2).getDisplayValue();
    id = id.toLowerCase().trim();
    
    const response = callAdminAirlock({ action: 'audit_community', estateID: id });
    const report = "🏛️ AUDIT: " + id + "\nFormal: " + (response.formalName || "Synced") + "\nPersona: Steward\n✅ SIGNAL RECEIVED";
    SpreadsheetApp.getUi().alert(report);
  } catch (e) {
    SpreadsheetApp.getUi().alert('❌ Audit Failure: ' + e.message);
  }
}

// --- CORE SYSTEM FUNCTIONS ---

function syncMasterCommunities() {
  const data = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('MASTER_COMMUNITIES').getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    const payload = { "action": "sync_community", "estateID": data[i][1].toString().toLowerCase().trim(), "formalName": data[i][0], "residentAlias": data[i][2], "claimCodes": data[i][3].toString().split(',').map(s => s.trim()) };
    if (payload.estateID) callAdminAirlock(payload);
  }
  SpreadsheetApp.getUi().alert('🏰 Ledger Synced.');
}

function syncAdmins() {
  const data = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Admins').getDataRange().getValues();
  let admins = [];
  for (let i = 1; i < data.length; i++) { if (data[i][0]) admins.push({ email: data[i][0].toLowerCase().trim(), estates: data[i][1].split(',').map(s => s.trim().toLowerCase()) }); }
  callAdminAirlock({ "action": "sync_admins", "admins": admins });
  SpreadsheetApp.getUi().alert('👥 Admins Synced.');
}

function callAdminAirlock(payload) {
  payload.adminEmail = Session.getActiveUser().getEmail();
  const options = { "method": "post", "contentType": "application/json", "headers": { "x-api-key": SYNC_TOKEN }, "payload": JSON.stringify(payload), "muteHttpExceptions": true };
  const resp = UrlFetchApp.fetch(ADMIN_URL, options);
  if (resp.getResponseCode() !== 200) throw new Error(resp.getContentText());
  return JSON.parse(resp.getContentText());
}

function callWhatsAppAirlock(payload) {
  const options = { "method": "post", "contentType": "application/json", "payload": JSON.stringify(payload), "muteHttpExceptions": true };
  const resp = UrlFetchApp.fetch(WHATSAPP_URL, options);
  if (resp.getResponseCode() !== 200) throw new Error(resp.getContentText());
  return JSON.parse(resp.getContentText());
}

function logPulse(action, status, detail) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("PULSE_LOG") || SpreadsheetApp.getActiveSpreadsheet().insertSheet("PULSE_LOG");
  sheet.appendRow([new Date(), action, status, detail]);
}
/**
 * THE HARD-WIRED META CHALLENGE
 */
function doGet(e) {
  // We are bypassing Script Properties. 
  // Type your exact token inside the quotes below. No spaces.
  var expectedToken = "hlomo_webhook_verify_token"; 

  if (e.parameter['hub.mode'] === 'subscribe' && e.parameter['hub.verify_token'] === expectedToken) {
    return ContentService.createTextOutput(e.parameter['hub.challenge']);
  }
  
  return ContentService.createTextOutput("Sovereign Airlock: Access Denied.");
}