import { Milestone, InventoryItem } from './types.ts';

export const INITIAL_MILESTONES: Milestone[] = [
  {
    id: 1,
    name: 'Makaturing',
    tagline: 'The White 3-Floor Apartment',
    locationName: 'Makaturing Street, San Juan',
    position: [0, 0, 0],
    npcName: 'Ally',
    npcRole: 'Longtime Confidante & Neighbor',
    npcPosition: [0, 0, 6],
    npcRotation: Math.PI,
    unlocked: true,
    completed: false,
    inventoryItem: {
      id: 'key_makaturing',
      name: 'Key of Makaturing',
      description: 'The golden brass key to the 3rd floor apartment where your shared home life first blossomed.',
      icon: '🔑',
    },
    dialogue: {
      speaker: 'Ally',
      lines: [
        'Uy, Arky! Welcome sa Makaturing! Look up sa third-floor balcony oh!',
        "Dito sa white apartment na 'to nag-start lahat—'yung pinaka-first place niyo ni Gelo together under one roof.",
        'Mga 40% ng buong love story niyo dito nabuo eh: unboxing ng gamit together, midnight snacks, chill everyday routines, tapos na-realize niyo na home is a person talaga, not just an address.',
        "Eto na 'yung Key of Makaturing! Dalhin mo 'tong good vibes at memories sa next stop mo!",
      ],
      actionPrompt: "Nakuha mo na ang [Key of Makaturing]! Umiilaw na 'yung path papuntang SM Megamall.",
    },
  },
  {
    id: 2,
    name: 'SM Megamall',
    tagline: 'Where It All Began',
    locationName: 'Mega Fashion Hall Entrance',
    position: [35, 0, 20],
    npcName: 'Kuya Guard',
    npcRole: 'Chief Entrance Officer',
    npcPosition: [35, 0, 26],
    npcRotation: Math.PI,
    unlocked: false,
    completed: false,
    inventoryItem: {
      id: 'megamall_stamp',
      name: 'Digital Passport Stamp',
      description: 'Stamped at SM Megamall entrance where the first shy glance transformed into forever.',
      icon: '🛂',
    },
    dialogue: {
      speaker: 'Kuya Guard',
      lines: [
        'Uy, good day Sir Arky! Pa-check lang ng bag—wait, kilala kita ah!',
        'Dito mismo sa tapat ng Megamall! Sa sobrang dami ng tao, dito unang nag-eye contact kayo ni Gelo diba?',
        "Grabe 'yung kaba at pa-simple na sulyap, tapos 'yung awkward na 'Hi,' hanggang sa bigla na lang nag-click lahat for life.",
        "Out of all the entrances sa city, dito pa talaga kayo pinagtagpo. Solid! Approved na 'yung stamp mo, Sir!",
      ],
      actionPrompt: 'Na-stamp na ang Digital Passport! Gora na papuntang Gongfu Hotpot sa northeast.',
    },
  },
  {
    id: 3,
    name: 'Gongfu Hotpot',
    tagline: 'The Warmth of Togetherness',
    locationName: 'Gongfu Pavilion Sanctuary',
    position: [60, 0, -15],
    npcName: 'Front Desk Receptionist',
    npcRole: 'Sanctuary Host',
    npcPosition: [60, 0, -9],
    npcRotation: Math.PI,
    unlocked: false,
    completed: false,
    inventoryItem: {
      id: 'hotpot_broth_herb',
      name: 'Aromatic Broth Spoon',
      description: 'A symbol of heartwarming talks and shared hotpot broth that washes away all weekday exhaustion.',
      icon: '🍲',
    },
    dialogue: {
      speaker: 'Front Desk Receptionist',
      lines: [
        "Table for two, Sir Arky? Naka-reserve na lagi 'yung favorite spot niyo ni Gelo dito!",
        'Every time na nakaupo kayo sa harap ng mainit na sabaw tapos nagmi-mix ng sarili niyong sauce, parang nawawala lahat ng stress from the whole week.',
        "Hindi lang food trip ang Gongfu—ito 'yung go-to safe space niyo for tawanan, deep talks, at comfort.",
        "Go na, try mo na i-dip 'yung favorite beef mo sa hotpot!",
      ],
      actionPrompt: 'Lumapit sa Hotpot Cauldron para balikan ang mga cozy memories niyo.',
    },
  },
  {
    id: 4,
    name: 'Tatalon',
    tagline: 'Pure Sincerity & Community',
    locationName: 'Tatalon Avenue Flower Lane',
    position: [20, 0, -45],
    npcName: 'Fukerat',
    npcRole: 'Loving Friend & Mentor',
    npcPosition: [20, 0, -39],
    npcRotation: Math.PI,
    unlocked: false,
    completed: false,
    inventoryItem: {
      id: 'golden_blessing',
      name: 'Fukerat’s Golden Blessing',
      description: 'A warm golden aura radiating kindness, pure intentions, and steadfast unconditional love.',
      icon: '✨',
    },
    dialogue: {
      speaker: 'Fukerat',
      lines: [
        'Hoy, Arky! Halika nga rito! Kanina pa kita hinihintay eh.',
        "Alam mo ba kung gaano ka-rare 'yung tulad mo? Sa mundo ngayon na ang bilis ng lahat, sobrang genuine at pure pa rin ng heart mo.",
        "Lalo na kung paano ka makinig, 'yung pagiging totoo mo, at kung gaano ka ka-loving kay Gelo—no filter, all heart.",
        "Wish ko talaga for you: matupad lahat ng dreams mo nang walang takot, hindi mawala 'yung warmth mo, at bumalik sa'yo ten times over lahat ng love na binibigay mo every day.",
      ],
      actionPrompt: "Binigay sa'yo ni Fukerat ang kumikislap niyang golden blessing!",
    },
  },
  {
    id: 5,
    name: 'World Vision',
    tagline: 'The Dedicated Professional',
    locationName: 'World Vision Corporate HQ',
    position: [-25, 0, -35],
    npcName: 'Ate Lei',
    npcRole: 'Manager & Supporter',
    npcPosition: [-25, 0, -29],
    npcRotation: Math.PI,
    unlocked: false,
    completed: false,
    inventoryItem: {
      id: 'excellence_pin',
      name: 'World Vision Star Pin',
      description: 'Proof of dedication, professional excellence, and tireless care for the community.',
      icon: '⭐',
    },
    dialogue: {
      speaker: 'Ate Lei',
      lines: [
        'Arky! Uy, buti naman nakadaan ka!',
        "Gusto ko lang i-remind sa'yo na sobrang appreciated ka namin. Legit isa ka sa pinaka-reliable, masipag, at pinakamagaling na ka-team na nakatrabaho ko.",
        "Lagi mong binibigay 'yung best mo at may puso lahat ng ginagawa mo—nakakabilib talaga.",
        "Be proud sa lahat ng wins mo sa work ha! Sige na, naghihintay na sa QC 'yung favorite person mo!",
      ],
      actionPrompt: 'Nag-thumbs up si Ate Lei! May golden fireworks na sa road papuntang QC.',
    },
  },
  {
    id: 6,
    name: 'Gelo’s House in QC',
    tagline: 'The Grand Finale & Safe Harbor',
    locationName: 'Quezon City Residence',
    position: [-40, 0, 15],
    npcName: 'Gelo',
    npcRole: 'Your Partner & Safe Harbor',
    npcPosition: [-40, 0, 21],
    npcRotation: Math.PI,
    unlocked: false,
    completed: false,
    dialogue: {
      speaker: 'Gelo',
      lines: [
        'Nandito ka na! Na-complete mo na lahat ng special spots natin, Arky.',
        "From day one sa Makaturing habang nag-aayos tayo ng boxes, to our shy first glances sa Megamall, hotpot dates sa Gongfu, at sa sweet words nina Fukerat at Ate Lei na nakikita kung gaano ka ka-amazing.",
        "Ginawa ko 'tong world para ipaalala sa'yo na ikaw ang favorite person ko, biggest blessing ko, at 'yung pinaka-sweet at supportive partner ever.",
        "Ikaw talaga ang safe space ko, pahinga ko, at 'yung reason kung bakit ang dali ngumiti araw-araw.",
        'Kasama sina Negra at Duke, tanggapin mo ’tong flowers galing sa akin—Happy Anniversary, my love! Para sa’yo lahat ng pagmamahal ko, Arky!',
      ],
      actionPrompt: "Binigyan ka ni Gelo ng Bouquet of Forever Flowers! Open mo na 'yung special letter niya.",
    },
  },
];

/**
 * Calculates Euclidean distance between 3D points on X-Z ground plane
 */
export function getDistance2D(
  pos1: [number, number, number] | { x: number; y?: number; z: number },
  pos2: [number, number, number] | { x: number; y?: number; z: number }
): number {
  const x1 = Array.isArray(pos1) ? pos1[0] : pos1.x;
  const z1 = Array.isArray(pos1) ? pos1[2] : pos1.z;
  const x2 = Array.isArray(pos2) ? pos2[0] : pos2.x;
  const z2 = Array.isArray(pos2) ? pos2[2] : pos2.z;
  const dx = x1 - x2;
  const dz = z1 - z2;
  return Math.sqrt(dx * dx + dz * dz);
}

/**
 * Computes bearing angle in radians from source to target on X-Z plane
 */
export function getBearingAngle(
  source: { x: number; z: number },
  target: { x: number; z: number }
): number {
  const dx = target.x - source.x;
  const dz = target.z - source.z;
  return Math.atan2(dx, dz);
}

/**
 * Finds the current active milestone to head towards
 */
export function getActiveMilestone(milestones: Milestone[]): Milestone {
  const next = milestones.find((m) => !m.completed);
  return next || milestones[milestones.length - 1];
}

/**
 * Marks milestone completed and unlocks the next milestone
 */
export function completeMilestone(
  milestones: Milestone[],
  milestoneId: number
): {
  updatedMilestones: Milestone[];
  newInventoryItem?: InventoryItem;
  isGameComplete: boolean;
} {
  let newInventoryItem: InventoryItem | undefined;
  const updated = milestones.map((m, index) => {
    if (m.id === milestoneId) {
      if (m.inventoryItem) {
        newInventoryItem = m.inventoryItem;
      }
      return { ...m, completed: true };
    }
    return m;
  });

  // Unlock next
  const currentIdx = updated.findIndex((m) => m.id === milestoneId);
  if (currentIdx !== -1 && currentIdx + 1 < updated.length) {
    updated[currentIdx + 1] = {
      ...updated[currentIdx + 1],
      unlocked: true,
    };
  }

  const isGameComplete = updated.every((m) => m.completed);
  return { updatedMilestones: updated, newInventoryItem, isGameComplete };
}

/**
 * Verifies that every milestone strictly before milestoneId is already completed.
 */
export function areAllPriorMilestonesCompleted(
  milestones: Milestone[],
  milestoneId: number
): boolean {
  return milestones.filter((m) => m.id < milestoneId).every((m) => m.completed);
}

/**
 * True only when Arky has finished the full journey (1-5) and completed the finale with Gelo (6).
 */
export function canGiftGeloFlowers(milestones: Milestone[]): boolean {
  return milestones.length > 0 && milestones.every((m) => m.completed);
}

/**
 * Creates a state where milestones 1-5 are completed and Milestone 6 (Gelo) is unlocked & ready.
 */
export function createReadyForGeloMilestones(): Milestone[] {
  return INITIAL_MILESTONES.map((m) => ({
    ...m,
    unlocked: true,
    completed: m.id < 6,
  }));
}
