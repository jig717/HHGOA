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

  // "Loadout" — three light, original flavour items for the Builder ID
  // card footer. Not tied to any specific product's list.
  const LOADOUT = [
    "Chai on tap", "Dark mode only", "Lo-fi beats", "Cold brew IV drip",
    "Rubber duck co-pilot", "Vim motions", "37 open tabs", "Mechanical keys",
    "Ocean breeze breaks", "Second monitor, always", "3am commits", "Sticky notes everywhere",
    "One good playlist", "Terminal on dark glass", "Emergency snacks", "Wifi > sleep"
  ];
  function randomLoadout(count) {
    const pool = LOADOUT.slice();
    const picked = [];
    const n = Math.min(count || 3, pool.length);
    for (let i = 0; i < n; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }
    return picked;
  }

  // Short decorative builder ID code, e.g. "HHGOA-7F3K9". Cosmetic only.
  function randomBuilderCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return `HHGOA-${code}`;
  }

  global.BuilderTitles = { randomTitle, randomLoadout, randomBuilderCode };
})(window);
