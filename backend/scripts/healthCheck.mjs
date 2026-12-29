import mongoose from 'mongoose';
import { connectDatabase, getDatabaseStatus } from '../src/config/db.js';
import { runDatabaseIntegrityAudit } from '../src/utils/integrityAudit.js';
import User from '../src/models/User.js';

async function main() {
  const dbConn = await connectDatabase();
  if (!dbConn.connected) {
    console.error('[HEALTH] MongoDB connection failed:', dbConn.error);
    process.exit(1);
  }

  const dbStatus = await getDatabaseStatus();
  const [adminCount, customerCount, audit] = await Promise.all([
    User.countDocuments({ role: 'admin', status: 'Active' }),
    User.countDocuments({ role: 'customer' }),
    runDatabaseIntegrityAudit(),
  ]);

  console.log('====================================================');
  console.log("  Srii Thulasi Trader's — Platform Health Check");
  console.log('====================================================');
  console.log(`MongoDB Host     : ${dbStatus.host}/${dbStatus.database}`);
  console.log(`Ping Latency     : ${dbStatus.latencyMs} ms`);
  console.log(`Active Admins    : ${adminCount}`);
  console.log(`Customer Accounts: ${customerCount}`);
  console.log(`Critical Issues  : ${audit.criticalIssues.length}`);
  console.log(`Audit Warnings   : ${audit.warnings.length}`);

  await mongoose.disconnect();

  if (!dbStatus.pingOk || !audit.healthy) {
    process.exit(1);
  }
  console.log('[HEALTH] Platform health check PASSED.');
}

main().catch((err) => {
  console.error('[HEALTH] Error:', err.message);
  process.exit(1);
});
