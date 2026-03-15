#!/usr/bin/env node

/**
 * Bulk Resident Promotion Script
 * 
 * Purpose: Promote residents with 'pre-approved-pilot' tag to active status
 * Run by: W (Workspace Gemini) from terminal
 * Usage: node scripts/promote-residents.js
 */

const admin = require('firebase-admin');
const readline = require('readline');

// Initialize Firebase Admin (uses service account or local credentials)
if (!admin.apps.length) {
  admin.initializeApp({
    projectId: 'hlomo-8ba54'
  });
}

const db = admin.firestore();

// CLI interface for confirmation
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

async function promoteResidents() {
  try {
    console.log('\n🔍 Searching for residents with "pre-approved-pilot" tag...\n');

    // Query residents collection for pre-approved pilots
    const residentsSnapshot = await db.collection('residents')
      .where('tags', 'array-contains', 'pre-approved-pilot')
      .get();

    if (residentsSnapshot.empty) {
      console.log('❌ No residents found with "pre-approved-pilot" tag.\n');
      rl.close();
      return;
    }

    // Prepare list of residents to promote
    const residents = [];
    residentsSnapshot.forEach(doc => {
      const data = doc.data();
      residents.push({
        id: doc.id,
        name: data.name || 'Unknown',
        email: data.email || 'N/A',
        currentStatus: {
          approved: data.approved || false,
          isActiveResident: data.isActiveResident || false
        }
      });
    });

    // Display residents found
    console.log(`📋 Found ${residents.length} resident(s) to promote:\n`);
    residents.forEach((resident, index) => {
      console.log(`${index + 1}. ${resident.name} (${resident.id})`);
      console.log(`   Email: ${resident.email}`);
      console.log(`   Current: approved=${resident.currentStatus.approved}, isActiveResident=${resident.currentStatus.isActiveResident}`);
      console.log('');
    });

    // Ask for confirmation
    rl.question('⚠️  Proceed with bulk promotion? (yes/no): ', async (answer) => {
      if (answer.toLowerCase() !== 'yes') {
        console.log('\n❌ Promotion cancelled.\n');
        rl.close();
        return;
      }

      console.log('\n🚀 Promoting residents...\n');

      // Batch update
      const batch = db.batch();
      let promotedCount = 0;

      residents.forEach(resident => {
        const docRef = db.collection('residents').doc(resident.id);
        batch.update(docRef, {
          approved: true,
          isActiveResident: true,
          promotedAt: admin.firestore.FieldValue.serverTimestamp(),
          promotedBy: 'bulk-promotion-script',
          tags: admin.firestore.FieldValue.arrayUnion('promoted-pilot')
        });
        promotedCount++;
      });

      // Commit the batch
      await batch.commit();

      console.log(`✅ Successfully promoted ${promotedCount} resident(s)!\n`);
      console.log('📝 Updated fields:');
      console.log('   - approved: true');
      console.log('   - isActiveResident: true');
      console.log('   - promotedAt: [timestamp]');
      console.log('   - tags: added "promoted-pilot"\n');

      console.log('🎉 Next Steps:');
      console.log('   1. These residents will now receive full AI responses from Steward');
      console.log('   2. Their first message will trigger the "First Breath" greeting');
      console.log('   3. Check Firebase Console to verify updates\n');

      rl.close();
    });

  } catch (error) {
    console.error('\n❌ Error during promotion:', error.message);
    console.error(error);
    rl.close();
    process.exit(1);
  }
}

// Run the script
console.log('\n🏛️  HLOMO Bulk Resident Promotion Tool\n');
console.log('This script will promote residents tagged as "pre-approved-pilot"');
console.log('to active resident status (approved: true, isActiveResident: true)\n');

promoteResidents();
