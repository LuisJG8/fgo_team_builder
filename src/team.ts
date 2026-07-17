import type {
  BasicEquip,
  BasicServant,
  CardType,
  TeamBuild,
  TeamCard,
  TeamSlot,
} from "./types";

const STORAGE_KEY = "fgo-team-builder:v1";
const SHARE_PREFIX = "v1.";

export function createEmptyCard(type: CardType = "unknown"): TeamCard {
  return {
    type,
    commandCodeId: null,
  };
}

export function createEmptySlot(): TeamSlot {
  return {
    servantId: null,
    craftEssenceId: null,
    ascension: "1",
    costumeBattleCharaId: null,
    cards: Array.from({ length: 5 }, () => createEmptyCard()),
    notes: "",
  };
}

export function createDefaultTeam(): TeamBuild {
  return {
    version: 1,
    id: crypto.randomUUID?.() ?? `team-${Date.now()}`,
    name: "Untitled Chaldea Team",
    region: "NA",
    mysticCodeId: null,
    slots: Array.from({ length: 6 }, () => createEmptySlot()),
    allowDuplicateServants: false,
    updatedAt: new Date().toISOString(),
  };
}

export function normalizeCardCode(value: string): CardType {
  if (value === "1") return "arts";
  if (value === "2") return "buster";
  if (value === "3") return "quick";
  if (value === "4") return "extra";
  return "unknown";
}

export function cardsFromServant(cardCodes?: string[]): TeamCard[] {
  const cards = (cardCodes ?? []).slice(0, 5).map((card) => createEmptyCard(normalizeCardCode(card)));
  while (cards.length < 5) cards.push(createEmptyCard());
  return cards;
}

export function calculateTeamCost(
  team: TeamBuild,
  servants: BasicServant[],
  equips: BasicEquip[],
) {
  const servantCostByRarity = new Map([
    [0, 0],
    [1, 3],
    [2, 4],
    [3, 7],
    [4, 12],
    [5, 16],
  ]);
  const servantCosts = new Map(servants.map((servant) => [servant.id, servantCostByRarity.get(servant.rarity) ?? 0]));
  const equipCostByRarity = new Map([
    [0, 0],
    [1, 1],
    [2, 3],
    [3, 5],
    [4, 9],
    [5, 12],
  ]);
  const equipCosts = new Map(equips.map((equip) => [equip.id, equip.cost ?? equipCostByRarity.get(equip.rarity) ?? 0]));

  return team.slots.reduce((total, slot) => {
    const servantCost = slot.servantId ? servantCosts.get(slot.servantId) ?? 0 : 0;
    const equipCost = slot.craftEssenceId ? equipCosts.get(slot.craftEssenceId) ?? 0 : 0;
    return total + servantCost + equipCost;
  }, 0);
}

export function saveTeam(team: TeamBuild) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(team));
}

export function loadSavedTeam(): TeamBuild | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return validateTeam(JSON.parse(raw));
  } catch {
    return null;
  }
}

function toBase64Url(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function fromBase64Url(value: string) {
  const padded = value.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

export function encodeSharePayload(team: TeamBuild) {
  return `${SHARE_PREFIX}${toBase64Url(JSON.stringify(team))}`;
}

export function decodeSharePayload(payload: string): TeamBuild {
  if (!payload.startsWith(SHARE_PREFIX)) {
    throw new Error("Unsupported share link version.");
  }
  return validateTeam(JSON.parse(fromBase64Url(payload.slice(SHARE_PREFIX.length))));
}

export function validateTeam(value: unknown): TeamBuild {
  if (!value || typeof value !== "object") {
    throw new Error("Invalid team payload.");
  }
  const candidate = value as Partial<TeamBuild>;
  if (candidate.version !== 1 || candidate.region !== "NA" || !Array.isArray(candidate.slots)) {
    throw new Error("Invalid team payload.");
  }

  const fallback = createDefaultTeam();
  return {
    ...fallback,
    ...candidate,
    id: typeof candidate.id === "string" ? candidate.id : fallback.id,
    name: typeof candidate.name === "string" ? candidate.name : fallback.name,
    slots: Array.from({ length: 6 }, (_, index) => ({
      ...createEmptySlot(),
      ...(candidate.slots?.[index] ?? {}),
      cards: Array.from({ length: 5 }, (__, cardIndex) => ({
        ...createEmptyCard(),
        ...(candidate.slots?.[index]?.cards?.[cardIndex] ?? {}),
      })),
    })),
    allowDuplicateServants: Boolean(candidate.allowDuplicateServants),
    updatedAt: typeof candidate.updatedAt === "string" ? candidate.updatedAt : fallback.updatedAt,
  };
}
