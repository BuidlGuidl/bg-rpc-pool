const { createPublicClient, http, fallback } = require("viem");
const { base } = require("viem/chains");
const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const alchemyBaseApiKey = process.env.ALCHEMY_BASE_API_KEY;
if (!alchemyBaseApiKey) {
  throw new Error("No Alchemy Base API key found in environment variables");
}

// Alchemy first; the public endpoint only when Alchemy fails. mainnet.base.org alone is
// load-balanced across backends at different heights, which broke receipt waits for bread minting.
const baseTransport = fallback([
  http(`https://base-mainnet.g.alchemy.com/v2/${alchemyBaseApiKey}`),
  http(`https://mainnet.base.org`),
]);

const basePublicClient = createPublicClient({
  chain: base,
  transport: baseTransport,
});

module.exports = { basePublicClient, baseTransport };
