const { TransactionReceiptNotFoundError, WaitForTransactionReceiptTimeoutError } = require('viem');
const { confirmTransaction } = require('../utils/confirmTransaction');

const hash = '0x37c3d744b3d530196bc7103b744e72e93057de6f133a888aec3c99a0e4bb0366';
const receipt = { status: 'success', transactionHash: hash };
const opts = { pollInterval: 0, pollAttempts: 3, sleep: async () => {} };

function client({ waitError, pollResults = [] }) {
  return {
    waitForTransactionReceipt: jest.fn(async () => { if (waitError) throw waitError; return receipt; }),
    getTransactionReceipt: jest.fn(async () => {
      const next = pollResults.shift();
      if (next instanceof Error) throw next;
      return next;
    }),
  };
}

describe('confirmTransaction', () => {
  beforeEach(() => jest.spyOn(console, 'log').mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  test('returns the receipt when the wait succeeds', async () => {
    const c = client({});
    await expect(confirmTransaction(c, hash, opts)).resolves.toBe(receipt);
    expect(c.getTransactionReceipt).not.toHaveBeenCalled();
  });

  test('lagging backend: wait throws receipt-not-found, a later poll finds it', async () => {
    const c = client({
      waitError: new TransactionReceiptNotFoundError({ hash }),
      pollResults: [new TransactionReceiptNotFoundError({ hash }), receipt],
    });
    await expect(confirmTransaction(c, hash, opts)).resolves.toBe(receipt);
    expect(c.getTransactionReceipt).toHaveBeenCalledTimes(2);
  });

  test('wait timeout also falls back to polling', async () => {
    const c = client({ waitError: new WaitForTransactionReceiptTimeoutError({ hash }), pollResults: [receipt] });
    await expect(confirmTransaction(c, hash, opts)).resolves.toBe(receipt);
  });

  test('rethrows the original error when polling never finds the receipt', async () => {
    const waitError = new TransactionReceiptNotFoundError({ hash });
    const c = client({ waitError, pollResults: [new Error('network'), waitError, waitError] });
    await expect(confirmTransaction(c, hash, opts)).rejects.toBe(waitError);
    expect(c.getTransactionReceipt).toHaveBeenCalledTimes(3);
  });

  test('other errors are not retried', async () => {
    const c = client({ waitError: new Error('boom') });
    await expect(confirmTransaction(c, hash, opts)).rejects.toThrow('boom');
    expect(c.getTransactionReceipt).not.toHaveBeenCalled();
  });
});
