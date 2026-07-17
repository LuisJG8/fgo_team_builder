export type Region = "NA";

export type AtlasInfo = Record<
  Region,
  {
    hash: string;
    timestamp: number;
  }
>;

export type Trait = {
  id: number;
  name: string;
};

export type BasicServant = {
  id: number;
  collectionNo: number;
  name: string;
  originalName?: string;
  type: string;
  flag: string;
  flags: string[];
  classId: number;
  className: string;
  attribute?: string;
  traits?: Trait[];
  rarity: number;
  atkMax?: number;
  hpMax?: number;
  face?: string;
  costume?: Record<
    string,
    {
      id: number;
      costumeCollectionNo: number;
      battleCharaId: number;
      shortName: string;
    }
  >;
};

export type BasicEquip = {
  id: number;
  collectionNo: number;
  name: string;
  type: string;
  rarity: number;
  cost?: number;
  face?: string;
  atkMax?: number;
  hpMax?: number;
};

export type BasicCommandCode = {
  id: number;
  collectionNo: number;
  name: string;
  rarity: number;
  face?: string;
};

export type BasicMysticCode = {
  id: number;
  name: string;
  shortName?: string;
  detail?: string;
  maxLv?: number;
  item?: {
    male?: string;
    female?: string;
  };
  extraAssets?: {
    item?: {
      male?: string;
      female?: string;
    };
  };
};

export type SkillSummary = {
  id: number;
  name: string;
  detail?: string;
  icon?: string;
};

export type NoblePhantasmSummary = {
  id: number;
  name: string;
  card?: string;
  detail?: string;
  icon?: string;
};

export type RichServant = BasicServant & {
  cards?: string[];
  hitsDistribution?: Record<string, number[]>;
  extraAssets?: {
    faces?: {
      ascension?: Record<string, string>;
      costume?: Record<string, string>;
    };
    charaGraph?: {
      ascension?: Record<string, string>;
      costume?: Record<string, string>;
    };
    narrowFigure?: {
      ascension?: Record<string, string>;
      costume?: Record<string, string>;
    };
  };
  skills?: SkillSummary[];
  classPassive?: SkillSummary[];
  noblePhantasms?: NoblePhantasmSummary[];
};

export type CardType = "quick" | "arts" | "buster" | "extra" | "unknown";

export type TeamCard = {
  type: CardType;
  commandCodeId: number | null;
};

export type TeamSlot = {
  servantId: number | null;
  craftEssenceId: number | null;
  ascension: string;
  costumeBattleCharaId: number | null;
  cards: TeamCard[];
  notes: string;
};

export type TeamBuild = {
  version: 1;
  id: string;
  name: string;
  region: Region;
  mysticCodeId: number | null;
  slots: TeamSlot[];
  allowDuplicateServants: boolean;
  updatedAt: string;
};

export type LoadState = "idle" | "loading" | "ready" | "error";
