import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');
const rulesText = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
const blueprint = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase-blueprint.json'), 'utf8'));
const specText = fs.readFileSync(path.join(ROOT, 'security_spec.md'), 'utf8');
const appletConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase-applet-config.json'), 'utf8'));

test('firestore.rules enforces global default-deny catch-all', () => {
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('every blueprint collection path has a matching security rule block', () => {
  const blueprintPaths = Object.keys(blueprint.firestore);
  assert.equal(blueprintPaths.length, 82);

  const expectedSegments = [
    'match /test/{docId}',
    'match /users/{userId}',
    'match /preferences/{prefId}',
    'match /devices/{deviceId}',
    'match /memberships/{businessId}',
    'match /admins/{adminId}',
    'match /businessInvites/{tokenHash}',
    'match /businesses/{businessId}',
    'match /members/{memberId}',
    'match /profile/{docId}',
    'match /customers/{customerId}',
    'match /suppliers/{supplierId}',
    'match /accounts/{accountId}',
    'match /transactions/{transactionId}',
    'match /ledgerEntries/{entryId}',
    'match /invoices/{invoiceId}',
    'match /expenses/{expenseId}',
    'match /creditRecords/{recordId}',
    'match /documents/{documentId}',
    'match /fundingApplications/{appId}',
    'match /lifecyclePlans/{docId}',
    'match /notifications/{notificationId}',
    'match /activityLogs/{activityId}',
    'match /settings/{settingId}',
    'match /publicAnnouncements/{announcementId}',
    'match /publicResources/{resourceId}',
    'match /publicEnquiries/{enquiryId}',
    'match /systemConfiguration/{documentId}',
    'match /publicFundingOpportunities/{oppId}',
    'match /publicDirectoryProfiles/{profileId}',
    'match /networkListings/{listingId}',
    'match /networkEnquiries/{enquiryId}',
    'match /networkConnections/{connectionId}',
    'match /publicMentors/{mentorId}',
    'match /mentorshipBookings/{bookingId}',
    'match /networkIndividualProfiles/{userId}',
    'match /networkBusinessProfiles/{businessId}',
    'match /networkConnectionRequests/{requestId}',
    'match /networkBlocks/{blockId}',
    'match /networkRelationshipNotes/{noteId}',
    'match /networkConversations/{conversationId}',
    'match /messages/{messageId}',
    'match /networkTradeListings/{listingId}',
    'match /networkCollaborations/{opportunityId}',
    'match /networkReports/{reportId}',
    'match /networkVerificationRecords/{recordId}',
    'match /networkAuditLogs/{auditId}',
    'match /mentorshipMentorProfiles/{mentorId}',
    'match /mentorshipMenteeProfiles/{menteeId}',
    'match /mentorshipVerificationRecords/{recordId}',
    'match /mentorshipRequests/{requestId}',
    'match /mentorshipRelationships/{relationshipId}',
    'match /mentorshipSessions/{sessionId}',
    'match /mentorshipActionPlans/{planId}',
    'match /items/{itemId}',
    'match /mentorshipProgrammes/{programmeId}',
    'match /mentorshipProgrammeApplications/{applicationId}',
    'match /mentorshipFeedback/{feedbackId}',
    'match /mentorshipReports/{reportId}',
    'match /mentorshipPrivateNotes/{noteId}',
    'match /mentorshipSharedDocuments/{docId}',
    'match /mentorshipAuditLogs/{auditId}',
    'match /complianceProfiles/{profileId}',
    'match /complianceRequirements/{requirementId}',
    'match /compliancePortals/{portalId}',
    'match /complianceAssessments/{assessmentId}',
    'match /complianceChecklists/{checklistId}',
    'match /complianceDocuments/{docId}',
    'match /versions/{versionId}',
    'match /accessLogs/{accessId}',
    'match /complianceUploadSessions/{sessionId}',
    'match /complianceStorageReconciliation/{jobId}',
    'match /complianceRenewals/{renewalId}',
    'match /complianceFilings/{filingId}',
    'match /complianceDeadlines/{deadlineId}',
    'match /complianceRegulatoryChanges/{changeId}',
    'match /complianceAuditLogs/{auditId}',
    'match /complianceProfileVersions/{versionId}',
    'match /complianceChangeReviews/{reviewId}',
    'match /complianceNotifications/{notificationId}',
    'match /complianceReferrals/{referralId}',
  ];

  for (const segment of expectedSegments) {
    assert.ok(rulesText.includes(segment), `Missing security rule block: ${segment}`);
  }
});

test('firestore.rules prevents privilege escalation, user listing, and immutable ledger tampering', () => {
  assert.match(rulesText, /match \/admins\/\{adminId\}[\s\S]*?allow list, create, update, delete: if false;/);
  assert.match(rulesText, /match \/users\/\{userId\}[\s\S]*?allow list: if false;/);
  assert.match(rulesText, /match \/ledgerEntries\/\{entryId\}[\s\S]*?allow update, delete: if false;/);
  assert.match(rulesText, /match \/activityLogs\/\{activityId\}[\s\S]*?allow update, delete: if false;/);
  assert.match(rulesText, /match \/notifications\/\{notificationId\}[\s\S]*?allow create, delete: if false;/);
  assert.doesNotMatch(rulesText, /allow\s+(read|list|write)\s*:\s*if\s+(true|isSignedIn\(\))\s*;/);
});

test('publicEnquiries denies anonymous reads and requires NEW + consentGiven == true + server timestamps on create', () => {
  const enquiryMatch = rulesText.match(/match \/publicEnquiries\/\{enquiryId\}[\s\S]*?\n    \}/);
  assert.ok(enquiryMatch, 'publicEnquiries match block missing');
  const block = enquiryMatch[0];
  assert.match(block, /allow get: if isValidEnquiryId\(enquiryId\) && isAdminRole\(\['SUPER_ADMIN', 'ENQUIRY_MANAGER'\]\)/);
  assert.match(block, /allow list: if isAdminRole\(\['SUPER_ADMIN', 'ENQUIRY_MANAGER'\]\)/);
  assert.match(block, /incoming\(\)\.consentGiven == true/);
  assert.match(block, /incoming\(\)\.status == 'NEW'/);
  assert.match(block, /incoming\(\)\.createdAt == request\.time/);
});

test('double-entry transactions enforce totalCreditPaise == totalDebitPaise > 0 and prohibit deletes', () => {
  assert.match(rulesText, /data\.totalDebitPaise > 0/);
  assert.match(rulesText, /data\.totalCreditPaise == data\.totalDebitPaise/);
  assert.match(rulesText, /match \/transactions\/\{transactionId\}[\s\S]*?allow delete: if false;/);
});

test('security_spec.md documents all 12 Dirty Dozen adversarial payloads', () => {
  for (let i = 1; i <= 12; i++) {
    assert.match(specText, new RegExp(`\\|\\s*${i}\\s*\\|`), `Missing Dirty Dozen row #${i}`);
  }
});

test('client Firebase initialization explicitly uses named firestoreDatabaseId', () => {
  assert.ok(appletConfig.firestoreDatabaseId && appletConfig.firestoreDatabaseId !== '(default)');
  const clientSource = fs.readFileSync(
    path.join(ROOT, 'apps/web/src/lib/firebase/client.ts'),
    'utf8',
  );
  assert.match(clientSource, /getFirestore\(app,\s*cfg\.firestoreDatabaseId\)/);
});

test('Phase 3 hardening: ledger accounts bind balance mutations to balanced POSTED transactions', () => {
  const accountsBlock = rulesText.match(/match \/accounts\/\{accountId\}[\s\S]*?\n      \}/);
  assert.ok(accountsBlock, 'accounts rule block missing');
  const block = accountsBlock[0];
  assert.match(block, /incoming\(\)\.currentBalancePaise == incoming\(\)\.openingBalancePaise/);
  assert.match(block, /lastTransactionId/);
  assert.match(block, /existsAfter\(\/databases\/\$\(database\)\/documents\/businesses\/\$\(businessId\)\/transactions\/\$\(incoming\(\)\.lastTransactionId\)\)/);
  assert.match(block, /getAfter\([\s\S]*?\)\.data\.status == 'POSTED'/);
  assert.match(rulesText, /function isValidLedgerAccount\(data, businessId, accountId\)[\s\S]*?data\.code == accountId/);
});

test('Phase 3 hardening: issued/paid invoices and expenses freeze financial fields and lock terminal statuses', () => {
  for (const colName of ['invoices', 'expenses']) {
    const m = rulesText.match(new RegExp(`match \\/${colName}\\/\\{[a-zA-Z]+\\}[\\s\\S]*?\\n      \\}`));
    assert.ok(m, `${colName} rule block missing`);
    const block = m[0];
    assert.match(block, /allow create:/);
    assert.match(block, /allow update:/);
    assert.match(block, /existing\(\)\.status == 'ISSUED'[\s\S]*?affectedKeys\(\)\.hasOnly\(\['status', 'updatedAt'\]\)/);
  }
});

test('Phase 3 hardening: CMS editors cannot downgrade or mutate already PUBLISHED items', () => {
  for (const colName of ['publicAnnouncements', 'publicResources']) {
    const m = rulesText.match(new RegExp(`match \\/${colName}\\/\\{[a-zA-Z]+\\}[\\s\\S]*?\\n    \\}`));
    assert.ok(m, `${colName} rule block missing`);
    assert.match(m[0], /CONTENT_EDITOR[\s\S]*?existing\(\)\.status in \['DRAFT', 'IN_REVIEW'\]/);
    assert.match(m[0], /existing\(\)\.status != 'PUBLISHED' \|\| incoming\(\)\.slug == existing\(\)\.slug/);
  }
});

test('Phase 3 hardening: suspended users cannot delete self or mutate prefs/devices, businesses deny hard delete, and fiscal HARD_LOCKED is terminal', () => {
  const usersBlock = rulesText.match(/match \/users\/\{userId\}[\s\S]*?\n    \}/);
  assert.ok(usersBlock);
  assert.match(usersBlock[0], /allow delete:[\s\S]*?existing\(\)\.accountStatus != 'SUSPENDED'/);
  assert.match(usersBlock[0], /isUserNotSuspended\(userId\)/);

  assert.match(rulesText, /match \/businesses\/\{businessId\}[\s\S]*?allow delete: if false;/);
  assert.match(rulesText, /match \/settings\/\{settingId\}[\s\S]*?existing\(\)\.periodStatus != 'HARD_LOCKED'/);
  assert.match(rulesText, /match \/systemConfiguration\/\{documentId\}[\s\S]*?documentId == 'public_features' \|\| isAdmin\(\)/);
  assert.match(rulesText, /data\.outstandingPaise <= data\.principalPaise/);
  assert.match(rulesText, /data\.status != 'SETTLED' \|\| data\.outstandingPaise == 0/);
});

test('Phase 4 hardening: accounts block stale lastTransactionId replays and ledgerEntries require atomic tx header commit', () => {
  const accountsBlock = rulesText.match(/match \/accounts\/\{accountId\}[\s\S]*?\n      \}/);
  assert.ok(accountsBlock);
  assert.match(accountsBlock[0], /incoming\(\)\.lastTransactionId != existing\(\)\.lastTransactionId/);
  assert.match(accountsBlock[0], /\.data\.updatedAt == request\.time/);
  assert.match(accountsBlock[0], /ledgerEntries\/\$\(incoming\(\)\.lastTransactionId \+ '_0'\)/);
  assert.match(accountsBlock[0], /ledgerEntries\/\$\(incoming\(\)\.lastTransactionId \+ '_1'\)/);

  const ledgerBlock = rulesText.match(/match \/ledgerEntries\/\{entryId\}[\s\S]*?\n      \}/);
  assert.ok(ledgerBlock);
  assert.match(ledgerBlock[0], /existsAfter\(\/databases\/\$\(database\)\/documents\/businesses\/\$\(businessId\)\/transactions\/\$\(incoming\(\)\.transactionId\)\)/);
  assert.match(ledgerBlock[0], /\.data\.updatedAt == request\.time/);
  assert.match(ledgerBlock[0], /\.data\.entryDate == incoming\(\)\.entryDate/);
});

test('Stage 18C hardening: activityLogs allows atomic invite-join logs bound to accepted invites without opening standalone writes', () => {
  const activityBlock = rulesText.match(/match \/activityLogs\/\{activityId\}[\s\S]*?\n      \}/);
  assert.ok(activityBlock, 'activityLogs rule block missing');
  assert.match(activityBlock[0], /isActiveBusinessMember\(businessId\)/);
  assert.match(activityBlock[0], /isValidMemberAfterBootstrap\(/);
  assert.match(activityBlock[0], /allow update, delete: if false;/);
  assert.match(rulesText, /function isValidInviteJoinActivity\(businessId, data, memberData\)[\s\S]*?data\.action == 'MEMBER_JOINED'/);
  assert.match(rulesText, /function isAcceptedInviteForJoin\(businessId, inviteData\)[\s\S]*?inviteData\.status == 'ACCEPTED'/);
});

test('Phase 11 remediation: complianceDocuments, accessLogs, uploadSessions, and reconciliation enforce strict tenant isolation and membership parity', () => {
  // Active user + operational business membership helper
  assert.match(rulesText, /function cmpUserActive\(\)[\s\S]*?accountStatus == 'ACTIVE'/);
  assert.match(
    rulesText,
    /function cmpCanReadDoc\(d\)[\s\S]*?isVerifiedUser\(\) && cmpUserActive\(\)[\s\S]*?d\.visibility == 'BUSINESS_MEMBERS'[\s\S]*?isBusinessOperational\(d\.get\('businessId', ''\)\)[\s\S]*?isActiveBusinessMember\(d\.get\('businessId', ''\)\)/,
  );

  // accessLogs must bind to an existing parent document, match parent.ownerUid, authorize reader, and restrict non-owner actions
  const accessLogsBlock = rulesText.match(/match \/accessLogs\/\{accessId\}[\s\S]*?\n      \}/);
  assert.ok(accessLogsBlock, 'accessLogs rule block missing');
  const block = accessLogsBlock[0];
  assert.match(block, /exists\(\/databases\/\$\(database\)\/documents\/complianceDocuments\/\$\(docId\)\)/);
  assert.match(block, /incoming\(\)\.ownerUid == get\(\/databases\/\$\(database\)\/documents\/complianceDocuments\/\$\(docId\)\)\.data\.ownerUid/);
  assert.match(block, /cmpCanReadDoc\(get\(\/databases\/\$\(database\)\/documents\/complianceDocuments\/\$\(docId\)\)\.data\)/);
  assert.match(block, /incoming\(\)\.action in \['DOWNLOAD', 'PREVIEW', 'ISSUE_TICKET'\]/);
  assert.match(block, /allow update, delete: if false;/);

  // complianceUploadSessions & complianceStorageReconciliation enforce owner-only access and disallow hard deletes
  const sessionsBlock = rulesText.match(/match \/complianceUploadSessions\/\{sessionId\}[\s\S]*?\n    \}/);
  assert.ok(sessionsBlock, 'complianceUploadSessions rule block missing');
  assert.match(sessionsBlock[0], /incoming\(\)\.status == 'PENDING'/);
  assert.match(sessionsBlock[0], /existing\(\)\.status == 'PENDING'/);
  assert.match(sessionsBlock[0], /allow delete: if false;/);

  const reconBlock = rulesText.match(/match \/complianceStorageReconciliation\/\{jobId\}[\s\S]*?\n    \}/);
  assert.ok(reconBlock, 'complianceStorageReconciliation rule block missing');
  assert.match(reconBlock[0], /incoming\(\)\.status == 'PENDING_CLEANUP'/);
  assert.match(reconBlock[0], /incoming\(\)\.status == 'RESOLVED'/);
  assert.match(reconBlock[0], /allow delete: if false;/);

  // Backblaze B2 migration compatibility: immutable versions allow BACKBLAZE_B2_S3 and legacy FIREBASE_STORAGE_REST
  const versionsBlock = rulesText.match(/match \/versions\/\{versionId\}[\s\S]*?\n      \}/);
  assert.ok(versionsBlock, 'versions rule block missing');
  assert.match(
    versionsBlock[0],
    /incoming\(\)\.storageProvider in \['BACKBLAZE_B2_S3', 'FIREBASE_STORAGE_REST'\]/,
  );
  assert.match(versionsBlock[0], /allow update, delete: if false;/);
  assert.deepEqual(blueprint.entities.ComplianceDocument.properties.storageProvider.enum, [
    'BACKBLAZE_B2_S3',
    'FIREBASE_STORAGE_REST',
    'METADATA_ONLY',
  ]);
  assert.deepEqual(blueprint.entities.ComplianceDocumentVersion.properties.storageProvider.enum, [
    'BACKBLAZE_B2_S3',
    'FIREBASE_STORAGE_REST',
  ]);
});


