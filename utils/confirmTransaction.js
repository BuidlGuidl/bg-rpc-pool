const {
  TransactionReceiptNotFoundError,
  WaitForTransactionReceiptTimeoutError,
} = require("viem");

// Waits for a transaction's receipt. viem's waitForTransactionReceipt can reject even though the
// transaction is mined: it sees the transaction in a block, then asks for the receipt, and a
// load-balanced RPC answers from a backend that is a few blocks behind (TransactionReceiptNotFoundError
// from waitForTransactionReceipt.js, the "replaced transaction" path). The bread mints of
// 2026-12-06 and 2026-12-09 hit this, so their amounts were never subtracted and the next mint
// paid them again. On that error (or the wait timing out) this polls getTransactionReceipt
// itself before giving up.
async function confirmTransaction(client, hash, {
  timeout = 300_000,
  pollInterval = 5_000,
  pollAttempts = 24,
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
} = {}) {
  try {
    return await client.waitForTransactionReceipt({ hash, timeout });
  } catch (error) {
    if (!(error instanceof TransactionReceiptNotFoundError ||
          error instanceof WaitForTransactionReceiptTimeoutError)) {
      throw error;
    }
    console.log(`⚠️ waitForTransactionReceipt failed for ${hash} (${error.name}); polling for the receipt`);
    for (let attempt = 1; attempt <= pollAttempts; attempt++) {
      await sleep(pollInterval);
      try {
        const receipt = await client.getTransactionReceipt({ hash });
        console.log(`✅ Receipt for ${hash} found on poll ${attempt}`);
        return receipt;
      } catch (pollError) {
        if (!(pollError instanceof TransactionReceiptNotFoundError)) {
          console.log(`Receipt poll ${attempt} for ${hash} failed: ${pollError.message}`);
        }
      }
    }
    throw error;
  }
}

module.exports = { confirmTransaction };
