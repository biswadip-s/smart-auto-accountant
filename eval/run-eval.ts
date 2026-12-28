import "dotenv/config";
import Decimal from "decimal.js";
import { extractWithMock } from "../src/lib/extractors/mock";
import { canAutoApprove, validateExtraction } from "../src/lib/validator";

interface EvalCase {
  filename: string;
  expectedVendor: string;
  expectedTotal: string;
  expectedCurrency: string;
  expectedAutoApprove: boolean;
}

const EVAL_CASES: EvalCase[] = [
  {
    filename: "aws-cloud-invoice.pdf",
    expectedVendor: "Amazon Web Services",
    expectedTotal: "64.00",
    expectedCurrency: "USD",
    expectedAutoApprove: true,
  },
  {
    filename: "team-lunch-receipt.png",
    expectedVendor: "Corner Bistro & Cafe",
    expectedTotal: "34.74",
    expectedCurrency: "USD",
    expectedAutoApprove: true,
  },
  {
    filename: "hardware-mismatch.jpg",
    expectedVendor: "Apex Hardware Supply",
    expectedTotal: "134.60",
    expectedCurrency: "USD",
    expectedAutoApprove: false,
  },
];

async function run() {
  let vendorMatches = 0;
  let totalMatches = 0;
  let currencyMatches = 0;
  let gateMatches = 0;
  const latencies: number[] = [];

  for (const c of EVAL_CASES) {
    const start = performance.now();
    const extracted = extractWithMock(c.filename);
    const issues = validateExtraction(extracted);
    const autoApproved = canAutoApprove(issues);
    latencies.push(performance.now() - start);

    if (extracted.vendorName === c.expectedVendor) vendorMatches++;
    if (
      extracted.totalAmount &&
      new Decimal(extracted.totalAmount).equals(new Decimal(c.expectedTotal))
    ) {
      totalMatches++;
    }
    if (extracted.currency === c.expectedCurrency) currencyMatches++;
    if (autoApproved === c.expectedAutoApprove) gateMatches++;
  }

  const n = EVAL_CASES.length;
  const avgMs = (latencies.reduce((a, b) => a + b, 0) / n).toFixed(2);

  console.log("\n### LedgerFlow Extraction & Validation Benchmark (Mock)\n");
  console.log("| Metric | Result |");
  console.log("| --- | --- |");
  console.log(`| Samples Evaluated | ${n} |`);
  console.log(`| Vendor Exact Match | ${vendorMatches}/${n} (${Math.round((vendorMatches / n) * 100)}%) |`);
  console.log(`| Total Exact Match | ${totalMatches}/${n} (${Math.round((totalMatches / n) * 100)}%) |`);
  console.log(`| Currency Exact Match | ${currencyMatches}/${n} (${Math.round((currencyMatches / n) * 100)}%) |`);
  console.log(`| Deterministic Gate Accuracy | ${gateMatches}/${n} (${Math.round((gateMatches / n) * 100)}%) |`);
  console.log(`| Avg Pipeline Latency | ${avgMs} ms |\n`);
}

run();
