import { spawn } from 'node:child_process';
import path from 'node:path';

const WORKSPACE = process.cwd();

const SUITES = [
  { name: 'Prompt 2 – Authentication & Customer Access Control', file: 'tests/suites/prompt2_auth.mjs' },
  { name: 'Prompt 3 – Admin Dashboard & Management APIs', file: 'tests/suites/prompt3_admin.mjs' },
  { name: 'Prompt 4 – Customer Portal & Live Sync', file: 'tests/suites/prompt4_customer.mjs' },
  { name: 'Prompt 5 – Construction Cost Estimator & BOQ Engine', file: 'tests/suites/prompt5_boq.mjs' },
  { name: 'Prompt 6 – Order, Payment, Delivery, Refund & Invoice', file: 'tests/suites/prompt6_orders.mjs' },
  { name: 'Prompt 7 – AI Construction Assistant & Recommender', file: 'tests/suites/prompt7_ai.mjs' },
  { name: 'Prompt 8 – Security, Performance & Database Integrity', file: 'tests/suites/prompt8_integration.mjs' },
];

function runSuite(suite) {
  return new Promise((resolve) => {
    const start = Date.now();
    console.log('\n====================================================================');
    console.log(`RUNNING: ${suite.name}`);
    console.log('====================================================================');

    const child = spawn(process.execPath, [path.join(WORKSPACE, suite.file)], {
      cwd: WORKSPACE,
      env: process.env,
      stdio: 'inherit',
    });

    child.on('exit', (code) => {
      const durationSec = ((Date.now() - start) / 1000).toFixed(2);
      resolve({
        name: suite.name,
        file: suite.file,
        passed: code === 0,
        code: code ?? 1,
        durationSec,
      });
    });
  });
}

async function main() {
  const results = [];
  for (const suite of SUITES) {
    const result = await runSuite(suite);
    results.push(result);
    if (!result.passed) {
      console.error(`\n[ABORTED] ${suite.name} failed with exit code ${result.code}.`);
      break;
    }
  }

  console.log('\n====================================================================');
  console.log("Srii Thulasi Trader's — CONSOLIDATED VERIFICATION SUMMARY");
  console.log('====================================================================');
  for (const r of results) {
    console.log(
      `[${r.passed ? 'PASS' : 'FAIL'}] ${r.name} (${r.durationSec}s)`
    );
  }

  const allPassed = results.length === SUITES.length && results.every((r) => r.passed);
  console.log('--------------------------------------------------------------------');
  console.log(
    `Result: ${results.filter((r) => r.passed).length}/${SUITES.length} suites passed.`
  );

  process.exit(allPassed ? 0 : 1);
}

main().catch((err) => {
  console.error('[RUNNER ERROR]', err);
  process.exit(1);
});
