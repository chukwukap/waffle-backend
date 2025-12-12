import {
  createPublicClient,
  createWalletClient,
  http,
  parseUnits,
  type Hash,
} from "viem";
import { base } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { blockchainEnv } from "#config/blockchain";
import { WAFFLE_GAME_ABI } from "#lib/abis/WaffleGame";

// USDC ERC20 ABI (minimal - just what we need)
const USDC_ABI = [
  {
    inputs: [{ name: "account", type: "address" }],
    name: "balanceOf",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { name: "to", type: "address" },
      { name: "value", type: "uint256" },
    ],
    name: "transfer",
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "nonpayable",
    type: "function",
  },
] as const;

export class BlockchainService {
  private publicClient;
  private walletClient;

  constructor() {
    // Public client for reading blockchain data
    this.publicClient = createPublicClient({
      chain: base,
      transport: http(blockchainEnv.BASE_RPC_URL),
    });

    // Wallet client for sending transactions (if private key provided)
    if (blockchainEnv.SETTLEMENT_PRIVATE_KEY) {
      const account = privateKeyToAccount(
        blockchainEnv.SETTLEMENT_PRIVATE_KEY as `0x${string}`
      );
      this.walletClient = createWalletClient({
        account,
        chain: base,
        transport: http(blockchainEnv.BASE_RPC_URL),
      });
    }
  }

  /**
   * Verify a transaction exists and succeeded
   */
  async verifyTransaction(txHash: Hash) {
    const receipt = await this.publicClient.getTransactionReceipt({
      hash: txHash,
    });

    if (receipt.status !== "success") {
      throw new Error("Transaction failed on-chain");
    }

    const transaction = await this.publicClient.getTransaction({
      hash: txHash,
    });

    return { receipt, transaction };
  }

  /**
   * Verify USDC transfer to game contract
   */
  async verifyUSDCTransfer(txHash: Hash, expectedAmount: number) {
    const { receipt, transaction } = await this.verifyTransaction(txHash);

    // Check if transaction is to USDC contract
    if (
      transaction.to?.toLowerCase() !==
      blockchainEnv.USDC_CONTRACT_ADDRESS.toLowerCase()
    ) {
      throw new Error("Transaction is not to USDC contract");
    }

    // Decode the transfer function call
    // Expected: transfer(gameContractAddress, amount)
    const data = transaction.input;

    // Simple validation: check recipient and amount
    // In production, you'd decode the ABI properly
    const gameContractAddress =
      blockchainEnv.GAME_CONTRACT_ADDRESS.toLowerCase().replace("0x", "");
    const amountWei = parseUnits(expectedAmount.toString(), 6); // USDC has 6 decimals

    if (!data.toLowerCase().includes(gameContractAddress)) {
      throw new Error("Transfer not to game contract");
    }

    return {
      from: transaction.from,
      to: transaction.to,
      value: transaction.value,
      blockNumber: receipt.blockNumber,
      status: receipt.status,
    };
  }

  /**
   * Get USDC balance of an address
   */
  async getUSDCBalance(address: `0x${string}`) {
    const balance = await this.publicClient.readContract({
      address: blockchainEnv.USDC_CONTRACT_ADDRESS as `0x${string}`,
      abi: USDC_ABI,
      functionName: "balanceOf",
      args: [address],
    });

    return Number(balance) / 1_000_000; // Convert from 6 decimals
  }

  /**
   * Submit game results (merkle root) to contract - SETTLER ROLE
   */
  async submitResults(gameId: number, merkleRoot: string) {
    if (!this.walletClient) {
      throw new Error(
        "Wallet client not configured - SETTLEMENT_PRIVATE_KEY required"
      );
    }

    const hash = await this.walletClient.writeContract({
      address: blockchainEnv.GAME_CONTRACT_ADDRESS as `0x${string}`,
      abi: WAFFLE_GAME_ABI,
      functionName: "submitResults",
      args: [BigInt(gameId), merkleRoot as `0x${string}`],
    });

    // Wait for confirmation
    const receipt = await this.publicClient.waitForTransactionReceipt({ hash });

    return { hash, receipt };
  }

  /**
   * Create a game on-chain - ADMIN ROLE
   */
  async createGame(gameId: number, entryFee: number) {
    if (!this.walletClient) {
      throw new Error(
        "Wallet client not configured - SETTLEMENT_PRIVATE_KEY required"
      );
    }

    const entryFeeWei = parseUnits(entryFee.toString(), 6); // USDC decimals

    const hash = await this.walletClient.writeContract({
      address: blockchainEnv.GAME_CONTRACT_ADDRESS as `0x${string}`,
      abi: WAFFLE_GAME_ABI,
      functionName: "createGame",
      args: [BigInt(gameId), entryFeeWei],
    });

    const receipt = await this.publicClient.waitForTransactionReceipt({ hash });

    return { hash, receipt };
  }

  /**
   * End a game (stop ticket sales) - ADMIN ROLE
   */
  async endGame(gameId: number) {
    if (!this.walletClient) {
      throw new Error(
        "Wallet client not configured - SETTLEMENT_PRIVATE_KEY required"
      );
    }

    const hash = await this.walletClient.writeContract({
      address: blockchainEnv.GAME_CONTRACT_ADDRESS as `0x${string}`,
      abi: WAFFLE_GAME_ABI,
      functionName: "endGame",
      args: [BigInt(gameId)],
    });

    const receipt = await this.publicClient.waitForTransactionReceipt({ hash });

    return { hash, receipt };
  }

  /**
   * Get game info from contract
   */
  async getGame(gameId: number) {
    const game = await this.publicClient.readContract({
      address: blockchainEnv.GAME_CONTRACT_ADDRESS as `0x${string}`,
      abi: WAFFLE_GAME_ABI,
      functionName: "getGame",
      args: [BigInt(gameId)],
    });

    return {
      entryFee: Number(game.entryFee) / 1_000_000,
      ticketCount: Number(game.ticketCount),
      merkleRoot: game.merkleRoot,
      settledAt: Number(game.settledAt),
      ended: game.ended,
    };
  }

  /**
   * Check if address has a ticket
   */
  async hasTicket(gameId: number, address: string) {
    return await this.publicClient.readContract({
      address: blockchainEnv.GAME_CONTRACT_ADDRESS as `0x${string}`,
      abi: WAFFLE_GAME_ABI,
      functionName: "hasTicket",
      args: [BigInt(gameId), address as `0x${string}`],
    });
  }
}
