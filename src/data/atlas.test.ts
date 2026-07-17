import { describe, expect, it } from "vitest";
import { getServantClassIconUrl, getServantOutfits } from "./atlas";
import type { BasicServant } from "../types";

function servantWithCostumes(costume: NonNullable<BasicServant["costume"]>): BasicServant {
  return {
    id: 1,
    collectionNo: 1,
    name: "Test Servant",
    type: "normal",
    flag: "normal",
    flags: [],
    classId: 1,
    className: "saber",
    rarity: 5,
    costume,
  };
}

describe("getServantOutfits", () => {
  it("excludes unnamed battle-character and ascension variants", () => {
    const servant = servantWithCostumes({
      "105100": { id: 0, costumeCollectionNo: 0, battleCharaId: 105100, shortName: "" },
      "105110": { id: 1, costumeCollectionNo: 0, battleCharaId: 105110, shortName: "" },
      "105120": { id: 3, costumeCollectionNo: 0, battleCharaId: 105120, shortName: "" },
    });

    expect(getServantOutfits(servant)).toEqual([]);
  });

  it("returns only named, collectible outfits", () => {
    const realOutfit = {
      id: 11,
      costumeCollectionNo: 41,
      battleCharaId: 100130,
      shortName: "Invisible Air",
    };
    const servant = servantWithCostumes({
      "100100": { id: 0, costumeCollectionNo: 0, battleCharaId: 100100, shortName: "" },
      "100130": realOutfit,
    });

    expect(getServantOutfits(servant)).toEqual([realOutfit]);
  });

  it("handles servants without costume data", () => {
    expect(getServantOutfits(null)).toEqual([]);
  });
});

describe("getServantClassIconUrl", () => {
  it("uses the servant's class and rarity for standard class emblems", () => {
    expect(getServantClassIconUrl({ classId: 7, className: "berserker", rarity: 5 })).toBe(
      "https://static.atlasacademy.io/JP/ClassIcons/class3_7.png",
    );
  });

  it("maps special classes to their canonical emblems", () => {
    expect(getServantClassIconUrl({ classId: 38, className: "beastEresh", rarity: 5 })).toBe(
      "https://static.atlasacademy.io/JP/ClassIcons/class3_33.png",
    );
    expect(getServantClassIconUrl({ classId: 9001, className: "uOlgaMarieFlareCollection", rarity: 5 })).toBe(
      "https://static.atlasacademy.io/JP/ClassIcons/class3_31.png",
    );
  });
});
