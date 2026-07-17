import type {
  AtlasInfo,
  BasicCommandCode,
  BasicEquip,
  BasicMysticCode,
  BasicServant,
  Region,
  RichServant,
} from "../types";

const API_ROOT = "https://api.atlasacademy.io";
const STATIC_ROOT = "https://static.atlasacademy.io";

const CLASS_ICON_ID: Record<string, number> = {
  saber: 1,
  archer: 2,
  lancer: 3,
  rider: 4,
  caster: 5,
  assassin: 6,
  berserker: 7,
  shielder: 8,
  ruler: 9,
  alterEgo: 10,
  avenger: 11,
  loreGrandCaster: 5,
  beastI: 21,
  beastII: 20,
  beastIIIL: 24,
  beastIIIR: 24,
  moonCancer: 23,
  foreigner: 25,
  pretender: 28,
  beastIV: 29,
  beast: 33,
  beastEresh: 33,
  uOlgaMarieFlareCollection: 31,
  uOlgaMarieAquaCollection: 31,
};

const CLASS_ICON_RARITY: Record<number, number> = {
  0: 0,
  1: 1,
  2: 1,
  3: 2,
  4: 3,
  5: 3,
};

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${API_ROOT}${path}`, { signal });
  if (!response.ok) {
    throw new Error(`Atlas request failed (${response.status}) for ${path}`);
  }
  return response.json() as Promise<T>;
}

export function getAtlasInfo(signal?: AbortSignal) {
  return getJson<AtlasInfo>("/info", signal);
}

export function getBasicServants(region: Region, signal?: AbortSignal) {
  return getJson<BasicServant[]>(`/export/${region}/basic_servant.json`, signal);
}

export function getBasicEquips(region: Region, signal?: AbortSignal) {
  return getJson<BasicEquip[]>(`/export/${region}/basic_equip.json`, signal);
}

export function getBasicCommandCodes(region: Region, signal?: AbortSignal) {
  return getJson<BasicCommandCode[]>(
    `/export/${region}/basic_command_code.json`,
    signal,
  );
}

export function getBasicMysticCodes(region: Region, signal?: AbortSignal) {
  return getJson<BasicMysticCode[]>(
    `/export/${region}/basic_mystic_code.json`,
    signal,
  );
}

export function getServantOutfits(servant?: Pick<BasicServant, "costume"> | null) {
  return Object.values(servant?.costume ?? {}).filter(
    (costume) => costume.costumeCollectionNo > 0 && costume.shortName.trim().length > 0,
  );
}

export function getServantClassIconUrl(
  servant?: Pick<BasicServant, "classId" | "className" | "rarity"> | null,
) {
  if (!servant) return null;
  const classIconId = CLASS_ICON_ID[servant.className] ?? servant.classId;
  const iconRarity = CLASS_ICON_RARITY[servant.rarity] ?? 3;
  return `${STATIC_ROOT}/JP/ClassIcons/class${iconRarity}_${classIconId}.png`;
}

export function getRichServant(region: Region, servantId: number, signal?: AbortSignal) {
  return getJson<RichServant>(`/nice/${region}/servant/${servantId}`, signal);
}
