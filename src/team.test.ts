import { describe, expect, it } from "vitest";
import { calculateTeamCost, cardsFromServant, createDefaultTeam, decodeSharePayload, encodeSharePayload } from "./team";

describe("team helpers", () => {
  it("maps servant command cards into readable card types", () => {
    expect(cardsFromServant(["3", "1", "1", "2", "2"]).map((card) => card.type)).toEqual([
      "quick",
      "arts",
      "arts",
      "buster",
      "buster",
    ]);
  });

  it("calculates servant and craft essence party cost", () => {
    const team = createDefaultTeam();
    team.slots[0].servantId = 100100;
    team.slots[0].craftEssenceId = 9400010;
    team.slots[1].servantId = 200100;

    expect(
      calculateTeamCost(
        team,
        [
          { id: 100100, collectionNo: 2, name: "Altria", type: "normal", flag: "normal", flags: [], classId: 1, className: "saber", rarity: 5 },
          { id: 200100, collectionNo: 10, name: "Archer", type: "normal", flag: "normal", flags: [], classId: 2, className: "archer", rarity: 4 },
        ],
        [{ id: 9400010, collectionNo: 1, name: "CE", type: "equip", rarity: 5, cost: 12 }],
      ),
    ).toBe(40);
  });

  it("round-trips share payloads", () => {
    const team = createDefaultTeam();
    team.name = "Arts Loop";
    team.slots[0].notes = "Use plugsuit turn 2";

    expect(decodeSharePayload(encodeSharePayload(team)).name).toBe("Arts Loop");
    expect(decodeSharePayload(encodeSharePayload(team)).slots[0].notes).toBe("Use plugsuit turn 2");
  });
});
