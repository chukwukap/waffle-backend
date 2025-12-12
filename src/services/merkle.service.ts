import { StandardMerkleTree } from "@openzeppelin/merkle-tree";

interface WinnerData {
  address: string;
  amount: string; // In wei/smallest unit (e.g., USDC has 6 decimals)
}

export class MerkleService {
  /**
   * Generate merkle tree from winners list
   * Returns root and serialized tree for storage
   */
  generateTree(winners: WinnerData[]) {
    // OpenZeppelin expects array of [address, uint256] tuples
    const values = winners.map((w) => [w.address, w.amount]);

    // Create tree with proper ABI encoding
    const tree = StandardMerkleTree.of(values, ["address", "uint256"]);

    return {
      root: tree.root,
      tree: tree.dump(), // Serialized tree for storage
    };
  }

  /**
   * Load tree from serialized data
   */
  loadTree(treeData: any) {
    return StandardMerkleTree.load(treeData);
  }

  /**
   * Generate proof for a specific winner
   */
  getProof(treeData: any, address: string, amount: string): string[] {
    const tree = this.loadTree(treeData);

    // Find the entry matching this address and amount
    for (const [i, v] of tree.entries()) {
      if (v[0].toLowerCase() === address.toLowerCase() && v[1] === amount) {
        return tree.getProof(i);
      }
    }

    throw new Error(
      `No proof found for address ${address} with amount ${amount}`
    );
  }

  /**
   * Verify a proof locally (for testing)
   */
  verify(
    root: string,
    address: string,
    amount: string,
    proof: string[]
  ): boolean {
    return StandardMerkleTree.verify(
      root,
      ["address", "uint256"],
      [address, amount],
      proof
    );
  }

  /**
   * Convert amount to smallest unit (USDC uses 6 decimals)
   */
  toSmallestUnit(amount: number, decimals: number = 6): string {
    return (amount * Math.pow(10, decimals)).toString();
  }

  /**
   * Convert from smallest unit to human readable
   */
  fromSmallestUnit(amount: string, decimals: number = 6): number {
    return Number(amount) / Math.pow(10, decimals);
  }
}
