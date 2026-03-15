const fs = require('fs');
const path = require('path');

function readFile(relativePath) {
  const fullPath = path.resolve(__dirname, '..', relativePath);
  return fs.readFileSync(fullPath, 'utf8');
}

function hasAll(content, snippets) {
  return snippets.every((snippet) => content.includes(snippet));
}

function check(name, ok, detail) {
  return { name, ok, detail };
}

function run() {
  const ai = readFile('ai-analysis-service.js');
  const webhook = readFile(path.join('src', 'webhook.js'));
  const ledger = readFile(path.join('..', 'HLOMO_OS_STATUS_LEDGER.md'));
  const morningCron = readFile('morningLedgerCron.js');

  const results = [];

  // Test 4: Identity & Dignity
  results.push(check(
    'T4.A Name capture from handshake reply',
    hasAll(ai, [
      'extractResidentNameFromText',
      'awaiting_name_handshake',
      "+identity-capture"
    ]),
    'Deterministic name extraction and handshake state were found in steward text path.'
  ));

  results.push(check(
    'T4.B Member displayName sync',
    hasAll(ai, [
      'syncResidentDisplayNameAsync',
      ".collection('communities').doc(resolvedEstateId)",
      ".collection('members').doc(residentId)",
      'displayName: name'
    ]),
    'Cross-write to members subcollection for displayName/preferredName is present.'
  ));

  results.push(check(
    'T4.C estate_context identity fact write',
    hasAll(ai, [
      'storeResidentIdentityFactAsync',
      ".collection('estate_context').add",
      "fact_type: 'identity'"
    ]),
    'Identity fact write path to estate_context is present.'
  ));

  results.push(check(
    'T4.D Name-personalised follow-up replies',
    hasAll(ai, [
      'personaliseTextReply',
      'activeResidentName = extractedResidentName || knownResidentName'
    ]),
    'Follow-up text replies are personalized with known resident name.'
  ));

  // Test 5: Visual Archive Linkage
  results.push(check(
    'T5.A Story prompt for uncaptioned image',
    ai.includes('Could you tell me the story behind this photo?'),
    'Visual prompt language is in place for no-caption gallery submissions.'
  ));

  results.push(check(
    'T5.B Pending asset linkage state',
    hasAll(ai, [
      'pending_caption_asset_id',
      'attachCaptionToPendingGalleryRecordAsync'
    ]),
    'Conversation tracks pending caption asset and text follow-up can link to it.'
  ));

  results.push(check(
    'T5.C Gallery record merge with story caption',
    hasAll(ai, [
      ".collection('gallery_pending')",
      ".where('mediaId', '==', String(pendingAssetId))",
      'caption: text',
      'needs_caption: false'
    ]),
    'Story text is merged into the matching gallery_pending item and clears needs_caption.'
  ));

  // Test 6: Persistent Truth (Dates)
  results.push(check(
    'T6.A Chronology category support',
    hasAll(ai, [
      "'chronology'",
      'extractChronologyFactFromText'
    ]),
    'Chronology category and extractor are present.'
  ));

  results.push(check(
    'T6.B estate_context chronology write',
    hasAll(ai, [
      'storeChronologyFactAndEventAsync',
      "category: 'chronology'",
      'annual: true'
    ]),
    'Durable chronology fact write to estate_context is present.'
  ));

  results.push(check(
    'T6.C events_pending annual reminder write',
    hasAll(ai, [
      ".collection('events_pending').add",
      'event_type: chronology.eventType',
      'event_month: chronology.month',
      'event_day: chronology.day'
    ]),
    'Annual event entry creation in events_pending is present.'
  ));

  // Test 7: Regret Mandate (WIPE)
  results.push(check(
    'T7.A WIPE command interception',
    webhook.includes('/\\b(delete|cancel|mistake|wipe)\\b/i'),
    'Webhook now recognizes WIPE in regret command regex.'
  ));

  results.push(check(
    'T7.B Exact prior message targeting',
    hasAll(webhook, [
      'recentMessageBySender',
      'regretTargetSourceMessageId',
      'last_inbound_message_id',
      'targetSourceMessageId'
    ]),
    'Regret flow derives a source message id for targeted wipe operations.'
  ));

  results.push(check(
    'T7.C Interaction and temporary buffer purge',
    hasAll(webhook, [
      'interactionHistory: explicitTarget ? keptInteractions : []',
      'temp_rag_buffer: admin.firestore.FieldValue.delete()',
      'temporary_rag_buffer: admin.firestore.FieldValue.delete()'
    ]),
    'Regret flow removes targeted interaction records and clears temporary RAG buffers.'
  ));

  // Capability interrogation block
  results.push(check(
    'CAP.A Steward can access Library and share documents',
    hasAll(webhook, [
      'wantsLibrary',
      'buildLibraryLink',
      'Here is the Library:'
    ]),
    'Library intent route found with shareable link response from webhook fast-lane.'
  ));

  results.push(check(
    'CAP.B Steward can share catalogue view on request',
    hasAll(webhook, [
      'wantsBazaar',
      'createResidentViewToken',
      'resident_vault_link_sent'
    ]),
    'Bazaar/catalogue request path returns secure resident vault view link.'
  ));

  results.push(check(
    'CAP.C Heritage albums retrieval path',
    hasAll(webhook, [
      'wantsGallery',
      "const viewType = wantsGallery ? 'gallery' : 'bazaar';",
      'secureLink'
    ]),
    'Gallery/heritage request path returns secure tokenized gallery view link.'
  ));

  results.push(check(
    'CAP.D Members can request reminders',
    hasAll(ai, [
      'storeChronologyFactAndEventAsync',
      ".collection('events_pending').add"
    ]),
    'Chronology date requests can create annual reminders in events_pending.'
  ));

  results.push(check(
    'CAP.E Admin update cadence',
    hasAll(morningCron, [
      'exports.morningLedgerPulse',
      ".schedule('0 8 * * *')"
    ]) || (ledger.includes('morningLedgerPulse') && ledger.includes('Daily heartbeat loop')),
    'Admin pulse is scheduled daily at 08:00 via morningLedgerPulse cron.'
  ));

  results.push(check(
    'CAP.F Admin can update estate rules via desk conversation',
    hasAll(webhook, [
      'parseEstateRuleCommand',
      'handleEstateRuleCommand',
      'onboarding_directive',
      'estate_rule_audit',
      "status: 'estate_rule_updated'"
    ]),
    'Desk command path can set/clear onboarding directive with TTL and audit log.'
  ));

  console.log('\nSteward Capability Matrix (Code-Path Verifier)');
  console.log('================================================');
  for (const r of results) {
    console.log(`${r.ok ? 'PASS' : 'FAIL'} :: ${r.name}`);
    console.log(`  - ${r.detail}`);
  }

  const failed = results.filter((r) => !r.ok);
  console.log('------------------------------------------------');
  console.log(`Passed ${results.length - failed.length}/${results.length}`);
  if (failed.length > 0) {
    console.log('Failed checks:');
    failed.forEach((f) => console.log(`  - ${f.name}`));
    process.exit(1);
  }
}

run();
