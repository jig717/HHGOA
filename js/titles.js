// Builder title generator — two word banks combined for Hacker House Goa flavour.
(function (global) {
  const PREFIX = [
    "Protocol", "ZK", "Mainnet", "Testnet", "Gas", "Byte", "Cracked",
    "Onchain", "Latent", "Recursive", "Quantum", "Async", "Feral",
    "Rogue", "Chai-fueled", "Salt-air", "MEV", "Merkle", "Nocturnal",
    "Sunburnt", "Tokenomics", "Regenerative", "Decentralized", "Vibe"
  ];
  const SUFFIX = [
    "Poet", "Wrangler", "Mystic", "Alchemist", "Whisperer", "Shipper",
    "Gremlin", "Sorcerer", "Architect", "Nomad", "Oracle", "Tinkerer",
    "Surfer", "Monk", "Pirate", "Cartographer", "Whale", "Whittler",
    "Duelist", "Whistler", "Custodian", "Whackamole-r", "Whisk(e)y-er"
  ];

  function randomTitle() {
    const p = PREFIX[Math.floor(Math.random() * PREFIX.length)];
    const s = SUFFIX[Math.floor(Math.random() * SUFFIX.length)];
    return `${p} ${s}`;
  }

  global.BuilderTitles = { randomTitle };
})(window);
