// WaffleGame Contract ABI - Core functions for backend integration
// Generated from contracts/src/interfaces/IWaffleGame.sol

export const WAFFLE_GAME_ABI = [
  // SETTLER FUNCTIONS
  {
    inputs: [
      { name: "gameId", type: "uint256" },
      { name: "merkleRoot", type: "bytes32" },
    ],
    name: "submitResults",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },

  // ADMIN FUNCTIONS
  {
    inputs: [
      { name: "gameId", type: "uint256" },
      { name: "entryFee", type: "uint256" },
    ],
    name: "createGame",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "gameId", type: "uint256" }],
    name: "endGame",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },

  // PUBLIC FUNCTIONS
  {
    inputs: [
      { name: "gameId", type: "uint256" },
      { name: "amount", type: "uint256" },
    ],
    name: "buyTicket",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { name: "gameId", type: "uint256" },
      { name: "amount", type: "uint256" },
      { name: "proof", type: "bytes32[]" },
    ],
    name: "claimPrize",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },

  // VIEW FUNCTIONS
  {
    inputs: [{ name: "gameId", type: "uint256" }],
    name: "getGame",
    outputs: [
      {
        components: [
          { name: "entryFee", type: "uint256" },
          { name: "ticketCount", type: "uint256" },
          { name: "merkleRoot", type: "bytes32" },
          { name: "settledAt", type: "uint256" },
          { name: "ended", type: "bool" },
        ],
        name: "",
        type: "tuple",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { name: "gameId", type: "uint256" },
      { name: "player", type: "address" },
    ],
    name: "hasTicket",
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { name: "gameId", type: "uint256" },
      { name: "player", type: "address" },
    ],
    name: "hasClaimed",
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "token",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "platformFeeBps",
    outputs: [{ name: "", type: "uint16" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

export type WaffleGameABI = typeof WAFFLE_GAME_ABI;
