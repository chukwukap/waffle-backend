import { z } from "zod";

// Environment variables for blockchain
const blockchainEnvSchema = z.object({
  // Base network RPC
  BASE_RPC_URL: z.string().url().default("https://mainnet.base.org"),

  // Contract addresses
  GAME_CONTRACT_ADDRESS: z.string().startsWith("0x"),
  USDC_CONTRACT_ADDRESS: z
    .string()
    .startsWith("0x")
    .default("0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"), // Base USDC

  // Optional: Private key for settlement service
  SETTLEMENT_PRIVATE_KEY: z.string().optional(),
});

export const blockchainEnv = blockchainEnvSchema.parse({
  BASE_RPC_URL: process.env.BASE_RPC_URL,
  GAME_CONTRACT_ADDRESS: process.env.GAME_CONTRACT_ADDRESS,
  USDC_CONTRACT_ADDRESS: process.env.USDC_CONTRACT_ADDRESS,
  SETTLEMENT_PRIVATE_KEY: process.env.SETTLEMENT_PRIVATE_KEY,
});
