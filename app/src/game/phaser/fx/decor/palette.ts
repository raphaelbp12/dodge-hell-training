/**
 * Every colour the entity decoration draws. Dark ink reads on the coral body,
 * the player's white and every telegraph colour; translucent layers are
 * listed with their alpha so the test can check their blend over the floor
 * and the honey against the reserved colours.
 */
export const decorColours = {
  shadow: 0x0a070e,
  ink: 0x241a2c,
  gold: 0xb8862a,
  goldDark: 0x7a5418,
  royalCape: 0x4a2a6a,
  comb: 0x5a3a20,
  crystalCore: 0x5fd0d8,
  crystalLine: 0x2e5a6a,
  lilac: 0x8c7bd0,
  miasma: 0x4e8a5a,
  portalRed: 0x8e2a3a,
  thread: 0x9a9bb0,
  shadeGlow: 0x9c9ce0,
  wingQueen: 0xc8d8e8,
  wingBlue: 0x8cb8e8,
  wingRed: 0x6a2e3e,
  wingYellow: 0xe8d070,
  // Plan V59 Orrery: brass #B08D4A and pale gold #F3DFA2, each nudged one step off the shot colours they equal.
  brass: 0xb08d4b,
  paleGold: 0xf3dfa3,
  // Plan V60 Foundry: copper #B4633A, iron #4A4540 and soot #17120F, each nudged one step. Copper and soot equal shot colours; iron did in the first draft.
  // Heat #F0A04B is moved to #F0C04C: any heat tint over the floor, with red above 200 and green below 160, is counted as an enemy.
  copper: 0xb4633b,
  heat: 0xf0c04c,
  iron: 0x4a4541,
  soot: 0x16120e,
  // Plan V61 Switchyard: steel #6C7785, pale steel #DCE6EE and lamp amber #FFD27A. Pale steel and amber equal shot colours, so each is nudged one step.
  steel: 0x6c7785,
  paleSteel: 0xdce6ef,
  lampAmber: 0xffd27b,
  // DC-V59-24: the survive zone's disk, edge, particles and player glow.
  zoneGreen: 0x6fd08c,
  // A lighter tint of the zone green, so the icons and the player's glow stand out on the disk.
  zoneGlow: 0xb7e7c5,
  moonBlue: 0x9bbbea,
  nightBlue: 0x3f5a96,
  // Leucoryx counter (docs/leucoryx-encounter.md v7): authored steel colour placeholder.
  leucoryxSteel: 0x6f9aa8,
  crimson: 0xa83232,
  // The player's Carapace: body, wing cases and their ridges.
  carapaceBody: 0x16222a,
  carapace: 0x2f7c80,
  carapaceRidge: 0x5fb3b0,
} as const;

export type DecorColour = (typeof decorColours)[keyof typeof decorColours];

/** Alphas of the translucent layers drawn under the bodies. */
export const decorAlphas = {
  shadow: 0.38,
  wing: 0.45,
  aura: 0.22,
  wisp: 0.4,
  thread: 0.7,
} as const;
