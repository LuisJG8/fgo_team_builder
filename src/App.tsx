import {
  AlertCircle,
  Check,
  Database,
  Filter,
  RefreshCw,
  Save,
  Search,
  Share2,
  Sparkles,
  Swords,
  X,
  ZoomIn,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ImgHTMLAttributes } from "react";
import commandArtsImage from "./assets/command-arts.webp";
import commandBusterImage from "./assets/command-buster.webp";
import commandQuickImage from "./assets/command-quick.webp";
import {
  getAtlasInfo,
  getBasicCommandCodes,
  getBasicEquips,
  getBasicMysticCodes,
  getBasicServants,
  getRichServant,
  getServantClassIconUrl,
  getServantOutfits,
} from "./data/atlas";
import {
  calculateTeamCost,
  cardsFromServant,
  createDefaultTeam,
  decodeSharePayload,
  encodeSharePayload,
  loadSavedTeam,
  saveTeam,
} from "./team";
import type {
  AtlasInfo,
  BasicCommandCode,
  BasicEquip,
  BasicMysticCode,
  BasicServant,
  CardType,
  LoadState,
  RichServant,
  TeamBuild,
} from "./types";

type LibraryTab = "servants" | "equips" | "codes";
type RarityFilter = "all" | "5" | "4" | "3" | "2" | "1";
type OptimizedImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src?: string | null;
};

const CLASS_OPTIONS = [
  "all",
  "saber",
  "archer",
  "lancer",
  "rider",
  "caster",
  "assassin",
  "berserker",
  "ruler",
  "avenger",
  "moonCancer",
  "alterEgo",
  "foreigner",
  "pretender",
  "beast",
];

const CARD_NAME: Record<CardType, string> = {
  quick: "Quick",
  arts: "Arts",
  buster: "Buster",
  extra: "Extra",
  unknown: "Card",
};

const CARD_IMAGE: Record<CardType, string> = {
  quick: commandQuickImage,
  arts: commandArtsImage,
  buster: commandBusterImage,
  extra: commandBusterImage,
  unknown: commandArtsImage,
};

const TRANSPARENT_WEBP = "data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==";

function App() {
  const [team, setTeam] = useState<TeamBuild>(() => {
    const shareParam = new URLSearchParams(window.location.search).get("build");
    if (shareParam) {
      try {
        return decodeSharePayload(shareParam);
      } catch {
        return loadSavedTeam() ?? createDefaultTeam();
      }
    }
    return loadSavedTeam() ?? createDefaultTeam();
  });
  const [invalidShare, setInvalidShare] = useState(false);
  const [activeSlot, setActiveSlot] = useState(0);
  const [libraryTab, setLibraryTab] = useState<LibraryTab>("servants");
  const [query, setQuery] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>("all");
  const [status, setStatus] = useState<LoadState>("idle");
  const [error, setError] = useState("");
  const [info, setInfo] = useState<AtlasInfo | null>(null);
  const [servants, setServants] = useState<BasicServant[]>([]);
  const [equips, setEquips] = useState<BasicEquip[]>([]);
  const [codes, setCodes] = useState<BasicCommandCode[]>([]);
  const [mysticCodes, setMysticCodes] = useState<BasicMysticCode[]>([]);
  const [richServants, setRichServants] = useState<Record<number, RichServant>>({});
  const [shareCopied, setShareCopied] = useState(false);
  const [toast, setToast] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    const shareParam = new URLSearchParams(window.location.search).get("build");
    if (!shareParam) return;
    try {
      decodeSharePayload(shareParam);
    } catch {
      setInvalidShare(true);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    Promise.all([
      getAtlasInfo(controller.signal),
      getBasicServants("NA", controller.signal),
      getBasicEquips("NA", controller.signal),
      getBasicCommandCodes("NA", controller.signal),
      getBasicMysticCodes("NA", controller.signal),
    ])
      .then(([atlasInfo, servantData, equipData, codeData, mysticCodeData]) => {
        setInfo(atlasInfo);
        setServants(servantData);
        setEquips(equipData.filter((equip) => equip.type === "equip" || equip.type === "servantEquip"));
        setCodes(codeData);
        setMysticCodes(mysticCodeData);
        setStatus("ready");
      })
      .catch((loadError: Error) => {
        if (controller.signal.aborted) return;
        setError(loadError.message);
        setStatus("error");
      });
    return () => controller.abort();
  }, []);

  const activeServantId = team.slots[activeSlot]?.servantId;

  useEffect(() => {
    if (!activeServantId || richServants[activeServantId]) return;
    const controller = new AbortController();
    getRichServant("NA", activeServantId, controller.signal)
      .then((servant) => {
        setRichServants((current) => ({ ...current, [servant.id]: servant }));
        setTeam((current) => {
          const slotIndex = current.slots.findIndex((slot) => slot.servantId === servant.id);
          if (slotIndex < 0) return current;
          const next = cloneTeam(current);
          next.slots[slotIndex].cards = cardsFromServant(servant.cards);
          next.updatedAt = new Date().toISOString();
          return next;
        });
      })
      .catch((detailError: Error) => {
        if (controller.signal.aborted || detailError.name === "AbortError") return;
        setToast("Could not load rich servant details.");
      });
    return () => controller.abort();
  }, [activeServantId, richServants]);

  const servantById = useMemo(() => new Map(servants.map((servant) => [servant.id, servant])), [servants]);
  const equipById = useMemo(() => new Map(equips.map((equip) => [equip.id, equip])), [equips]);
  const codeById = useMemo(() => new Map(codes.map((code) => [code.id, code])), [codes]);
  const selectedServantIds = useMemo(
    () => new Set(team.slots.map((slot) => slot.servantId).filter(Boolean) as number[]),
    [team.slots],
  );
  const filteredServants = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return servants
      .filter((servant) => (classFilter === "all" ? true : servant.className === classFilter))
      .filter((servant) => (rarityFilter === "all" ? true : servant.rarity === Number(rarityFilter)))
      .filter((servant) => {
        if (!needle) return true;
        const traitText = servant.traits?.map((trait) => trait.name).join(" ") ?? "";
        return `${servant.name} ${servant.originalName ?? ""} ${servant.className} ${traitText}`
          .toLowerCase()
          .includes(needle);
      });
  }, [classFilter, query, rarityFilter, servants]);

  const filteredEquips = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return equips
      .filter((equip) => (rarityFilter === "all" ? true : equip.rarity === Number(rarityFilter)))
      .filter((equip) => (needle ? equip.name.toLowerCase().includes(needle) : true))
      .slice(0, 120);
  }, [equips, query, rarityFilter]);

  const filteredLibraryCommandCodes = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return codes
      .filter((code) => (rarityFilter === "all" ? true : code.rarity === Number(rarityFilter)))
      .filter((code) => (needle ? code.name.toLowerCase().includes(needle) : true));
  }, [codes, query, rarityFilter]);

  const activeSlotData = team.slots[activeSlot];
  const activeServant = activeSlotData?.servantId ? servantById.get(activeSlotData.servantId) : null;
  const activeOutfits = useMemo(() => getServantOutfits(activeServant), [activeServant]);
  const activeRichServant = activeSlotData?.servantId ? richServants[activeSlotData.servantId] : null;
  const activeEquip = activeSlotData?.craftEssenceId ? equipById.get(activeSlotData.craftEssenceId) : null;
  const teamCost = calculateTeamCost(team, servants, equips);
  const dataTimestamp = info?.NA ? new Date(info.NA.timestamp * 1000).toLocaleString() : "Loading";
  const activeDisplayImage = activeServant
    ? getServantDisplayImage(activeSlotData.ascension, activeSlotData.costumeBattleCharaId, activeRichServant)
    : null;
  const activeFullImage = activeServant
    ? getServantFullImage(activeSlotData.ascension, activeSlotData.costumeBattleCharaId, activeRichServant)
    : null;

  useEffect(() => {
    const selectedOutfitId = activeSlotData?.costumeBattleCharaId;
    if (!activeServant || !selectedOutfitId) return;
    if (activeOutfits.some((outfit) => outfit.battleCharaId === selectedOutfitId)) return;

    setTeam((current) => {
      if (current.slots[activeSlot]?.costumeBattleCharaId !== selectedOutfitId) return current;
      const next = cloneTeam(current);
      next.slots[activeSlot].costumeBattleCharaId = null;
      next.updatedAt = new Date().toISOString();
      return next;
    });
  }, [activeOutfits, activeServant, activeSlot, activeSlotData?.costumeBattleCharaId]);

  useEffect(() => {
    if (!previewOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setPreviewOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [previewOpen]);

  function updateTeam(updater: (draft: TeamBuild) => void) {
    setTeam((current) => {
      const next = cloneTeam(current);
      updater(next);
      next.updatedAt = new Date().toISOString();
      return next;
    });
  }

  function assignServant(servant: BasicServant) {
    if (!team.allowDuplicateServants && selectedServantIds.has(servant.id) && team.slots[activeSlot].servantId !== servant.id) {
      setToast("Duplicate servants are blocked. Enable duplicates to use support-style teams.");
      return;
    }
    updateTeam((draft) => {
      draft.slots[activeSlot].servantId = servant.id;
      draft.slots[activeSlot].ascension = "1";
      draft.slots[activeSlot].costumeBattleCharaId = null;
      draft.slots[activeSlot].cards = cardsFromServant(richServants[servant.id]?.cards);
    });
  }

  function assignEquip(equip: BasicEquip) {
    updateTeam((draft) => {
      draft.slots[activeSlot].craftEssenceId = equip.id;
    });
  }

  function persistTeam() {
    saveTeam(team);
    setToast("Team saved locally.");
  }

  async function shareTeam() {
    const payload = encodeSharePayload(team);
    const url = `${window.location.origin}${window.location.pathname}?build=${payload}`;
    window.history.replaceState(null, "", `?build=${payload}`);
    await navigator.clipboard?.writeText(url).catch(() => undefined);
    setShareCopied(true);
    setToast("Share link copied.");
    window.setTimeout(() => setShareCopied(false), 1600);
  }

  return (
    <main className="app-shell">
      <svg className="image-filters" aria-hidden="true">
        <filter id="slot-image-sharpen" colorInterpolationFilters="sRGB">
          <feConvolveMatrix
            order="3"
            kernelMatrix="0 -0.08 0 -0.08 1.32 -0.08 0 -0.08 0"
            edgeMode="duplicate"
            preserveAlpha="true"
          />
        </filter>
      </svg>
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <Swords size={19} />
          </div>
          <div>
            <h1>Chaldea Team Builder</h1>
          </div>
        </div>
        <div className="team-actions">
          <label className="team-name">
            <span>Team</span>
            <input
              value={team.name}
              onChange={(event) => updateTeam((draft) => void (draft.name = event.target.value))}
              aria-label="Team name"
            />
          </label>
          <button className="ghost-button" onClick={persistTeam}>
            <Save size={16} />
            Save
          </button>
          <button className="primary-button" onClick={shareTeam}>
            {shareCopied ? <Check size={16} /> : <Share2 size={16} />}
            Share
          </button>
        </div>
      </header>

      {invalidShare && (
        <div className="banner warning">
          <AlertCircle size={16} />
          Invalid share link. Loaded the latest local team instead.
          <button onClick={() => setInvalidShare(false)} aria-label="Dismiss invalid share warning">
            <X size={14} />
          </button>
        </div>
      )}

      {status === "error" && (
        <div className="banner error">
          <AlertCircle size={16} />
          {error || "Could not load Atlas Academy data."}
          <button onClick={() => window.location.reload()}>
            <RefreshCw size={14} />
            Retry
          </button>
        </div>
      )}

      {toast && (
        <div className="toast" onAnimationEnd={() => setToast("")}>
          {toast}
        </div>
      )}

      <section className="planner-grid">
        <aside className="library-panel" aria-label="Game data library">
          <div className="panel-heading">
            <div>
              <h2>Servants</h2>
              <p>
                {status === "loading"
                  ? "Loading Atlas indexes"
                  : `${servants.length} servants, ${equips.length} equips`}
              </p>
            </div>
            <Database size={18} />
          </div>

          <div className="tabs" role="tablist" aria-label="Library type">
            <button className={libraryTab === "servants" ? "active" : ""} onClick={() => setLibraryTab("servants")}>
              Servants
            </button>
            <button className={libraryTab === "equips" ? "active" : ""} onClick={() => setLibraryTab("equips")}>
              Craft Essence
            </button>
            <button className={libraryTab === "codes" ? "active" : ""} onClick={() => setLibraryTab("codes")}>
              Command Codes
            </button>
          </div>

          <label className="search-box">
            <Search size={16} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={libraryTab === "codes" ? "Search Command Codes" : "Search name, class, trait"}
            />
          </label>

          <div className="filter-row">
            {libraryTab === "servants" && (
              <label>
                <Filter size={14} />
                <select value={classFilter} onChange={(event) => setClassFilter(event.target.value)}>
                  {CLASS_OPTIONS.map((option) => (
                    <option value={option} key={option}>
                      {option === "all" ? "All classes" : option}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              <Sparkles size={14} />
              <select value={rarityFilter} onChange={(event) => setRarityFilter(event.target.value as RarityFilter)}>
                <option value="all">All rarity</option>
                <option value="5">5 star</option>
                <option value="4">4 star</option>
                <option value="3">3 star</option>
                <option value="2">2 star</option>
                <option value="1">1 star</option>
              </select>
            </label>
          </div>

          <div className="result-list">
            {status === "loading" && <SkeletonRows />}
            {status === "ready" && libraryTab === "servants" && filteredServants.length === 0 && <EmptyState label="No servants match." />}
            {status === "ready" &&
              libraryTab === "servants" &&
              filteredServants.map((servant) => (
                <button
                  className={`result-row ${activeSlotData.servantId === servant.id ? "selected" : ""}`}
                  key={servant.id}
                  onClick={() => assignServant(servant)}
                >
                  <OptimizedImage src={servant.face} alt="" loading="lazy" />
                  <span>
                    <strong>{servant.name}</strong>
                    <small>
                      No. {servant.collectionNo} / {servant.className} / {stars(servant.rarity)}
                    </small>
                  </span>
                </button>
              ))}

            {status === "ready" && libraryTab === "equips" && filteredEquips.length === 0 && <EmptyState label="No Craft Essences match." />}
            {status === "ready" &&
              libraryTab === "equips" &&
              filteredEquips.map((equip) => (
                <button
                  className={`result-row ${activeSlotData.craftEssenceId === equip.id ? "selected" : ""}`}
                  key={equip.id}
                  onClick={() => assignEquip(equip)}
                >
                  <OptimizedImage src={equip.face} alt="" loading="lazy" />
                  <span>
                    <strong>{equip.name}</strong>
                    <small>
                      Cost {equip.cost ?? 0} / {stars(equip.rarity)}
                    </small>
                  </span>
                </button>
              ))}

            {status === "ready" && libraryTab === "codes" && filteredLibraryCommandCodes.length === 0 && (
              <EmptyState label="No Command Codes match." />
            )}
            {status === "ready" &&
              libraryTab === "codes" &&
              filteredLibraryCommandCodes.map((code) => (
                <article className="result-row" key={code.id}>
                  <OptimizedImage src={code.face} alt="" loading="lazy" />
                  <span>
                    <strong>{code.name}</strong>
                    <small>No. {code.collectionNo} / {stars(code.rarity)}</small>
                  </span>
                </article>
              ))}
          </div>
        </aside>

        <section className="team-panel" aria-label="Team planner">
          <div className="summary-strip">
            <div className="cost-readout">
              <span>Cost</span>
              <strong>{teamCost}</strong>
            </div>
            <label className="mystic-select-field">
              Mystic Code
              <select
                value={team.mysticCodeId ?? ""}
                onChange={(event) =>
                  updateTeam((draft) => {
                    draft.mysticCodeId = event.target.value ? Number(event.target.value) : null;
                  })
                }
                aria-label="Mystic Code"
              >
                <option value="">Select Mystic Code</option>
                {mysticCodes.map((mysticCode) => (
                  <option value={mysticCode.id} key={mysticCode.id}>
                    {mysticCode.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <FormationSection
            title="Frontline"
            start={0}
            activeSlot={activeSlot}
            team={team}
            servantById={servantById}
            richServants={richServants}
            equipById={equipById}
            onSelectSlot={setActiveSlot}
          />
          <FormationSection
            title="Backline"
            start={3}
            activeSlot={activeSlot}
            team={team}
            servantById={servantById}
            richServants={richServants}
            equipById={equipById}
            onSelectSlot={setActiveSlot}
          />
        </section>

        <aside className="inspector-panel" aria-label="Selected slot inspector">
          <div className="panel-heading">
            <div>
              <h2>Slot {activeSlot + 1}</h2>
              <p>{activeServant ? activeServant.name : "No servant selected"}</p>
            </div>
          </div>

          <div className="portrait-frame">
            {activeServant && activeDisplayImage ? (
              <button className="portrait-button" onClick={() => setPreviewOpen(true)} aria-label={`Open full image of ${activeServant.name}`}>
                <OptimizedImage className="portrait-backdrop" src={activeDisplayImage} alt="" aria-hidden="true" />
                <OptimizedImage className="portrait-main" src={activeDisplayImage} alt="" fetchPriority="high" />
                <span>
                  <ZoomIn size={15} />
                  View full image
                </span>
              </button>
            ) : activeServant ? (
              <div className="empty-portrait">
                <Swords size={28} />
                <span>Loading high-quality art</span>
              </div>
            ) : (
              <div className="empty-portrait">
                <Swords size={28} />
                <span>Select a servant</span>
              </div>
            )}
          </div>

          <div className="field-grid">
            <label>
              Craft Essence
              <button className="select-display" onClick={() => setLibraryTab("equips")}>
                {activeEquip?.name ?? "Choose from library"}
              </button>
            </label>
            <label>
              Ascension
              <select
                value={activeSlotData.ascension}
                onChange={(event) => updateTeam((draft) => void (draft.slots[activeSlot].ascension = event.target.value))}
              >
                {["1", "2", "3", "4"].map((ascension) => (
                  <option value={ascension} key={ascension}>
                    Ascension {ascension}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Outfit
              {activeOutfits.length > 0 ? (
                <select
                  value={activeSlotData.costumeBattleCharaId ?? ""}
                  onChange={(event) =>
                    updateTeam((draft) => {
                      draft.slots[activeSlot].costumeBattleCharaId = event.target.value ? Number(event.target.value) : null;
                    })
                  }
                >
                  <option value="">Default appearance</option>
                  {activeOutfits.map((outfit) => (
                    <option value={outfit.battleCharaId} key={outfit.battleCharaId}>
                      {outfit.shortName}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="select-display unavailable" aria-label={activeServant ? "No outfits available" : "Select a servant first"}>
                  {activeServant ? "No outfits available" : "Select a servant first"}
                </span>
              )}
            </label>
          </div>

          <section className="inspector-section">
            <h3>Cards</h3>
            <div className="card-row">
              {activeSlotData.cards.map((card, index) => (
                <div
                  key={index}
                  className={`command-card ${card.type}`}
                  aria-label={`${CARD_NAME[card.type]} card ${index + 1}`}
                >
                  <OptimizedImage src={CARD_IMAGE[card.type]} alt="" loading="lazy" />
                  {card.commandCodeId && <small>{codeById.get(card.commandCodeId)?.name ?? "Code"}</small>}
                </div>
              ))}
            </div>
          </section>

          <section className="inspector-section">
            <h3>Servant Details</h3>
            {activeServant ? (
              <div className="detail-stack">
                <p>
                  {activeServant.className} / {stars(activeServant.rarity)} / ATK {activeServant.atkMax ?? "-"} / HP{" "}
                  {activeServant.hpMax ?? "-"}
                </p>
                {activeRichServant?.noblePhantasms?.[0] && (
                  <p>
                    <strong>NP:</strong> {activeRichServant.noblePhantasms[0].name}
                  </p>
                )}
                {activeRichServant?.skills?.slice(0, 3).map((skill) => (
                  <p key={skill.id}>
                    <strong>{skill.name}:</strong> {skill.detail}
                  </p>
                ))}
                {!activeRichServant && <p>Rich servant details load after selection.</p>}
              </div>
            ) : (
              <EmptyState label="Select a servant to inspect cards, outfits, skills, and NP." />
            )}
          </section>

        </aside>
      </section>

      <footer className="status-footer">
        <span>
          Atlas NA hash <strong>{info?.NA?.hash ?? "loading"}</strong> / {dataTimestamp}
        </span>
        <span>
          Data and assets from <a href="https://api.atlasacademy.io/docs">Atlas Academy</a>. Fate/Grand Order assets belong to
          their rights holders.
        </span>
      </footer>

      {previewOpen && activeServant && (activeFullImage || activeDisplayImage) && (
        <div className="image-modal" role="dialog" aria-modal="true" aria-label={`${activeServant.name} full image`}>
          <button className="modal-backdrop" onClick={() => setPreviewOpen(false)} aria-label="Close full image preview" />
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <h2>{activeServant.name}</h2>
                <p>
                  Ascension {activeSlotData.ascension}
                  {activeSlotData.costumeBattleCharaId ? " / Costume" : ""}
                </p>
              </div>
              <button className="modal-close" onClick={() => setPreviewOpen(false)} aria-label="Close full image preview">
                <X size={20} />
              </button>
            </div>
            <div className="modal-image-frame">
              <OptimizedImage src={activeFullImage ?? activeDisplayImage ?? ""} alt="" fetchPriority="high" />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function FormationSection({
  title,
  start,
  activeSlot,
  team,
  servantById,
  richServants,
  equipById,
  onSelectSlot,
}: {
  title: string;
  start: number;
  activeSlot: number;
  team: TeamBuild;
  servantById: Map<number, BasicServant>;
  richServants: Record<number, RichServant>;
  equipById: Map<number, BasicEquip>;
  onSelectSlot: (slot: number) => void;
}) {
  return (
    <section className="formation-section">
      <h2>{title}</h2>
      <div className="slot-grid">
        {team.slots.slice(start, start + 3).map((slot, offset) => {
          const index = start + offset;
          const servant = slot.servantId ? servantById.get(slot.servantId) : null;
          const richServant = slot.servantId ? richServants[slot.servantId] : null;
          const equip = slot.craftEssenceId ? equipById.get(slot.craftEssenceId) : null;
          const slotImage = servant
            ? getServantSlotImage(slot.ascension, slot.costumeBattleCharaId, richServant, servant)
            : null;
          const hpTotal = (servant?.hpMax ?? 0) + (equip?.hpMax ?? 0);
          const atkTotal = (servant?.atkMax ?? 0) + (equip?.atkMax ?? 0);
          const className = servant?.className ?? "empty";
          const classIconUrl = getServantClassIconUrl(servant);
          return (
            <article
              key={index}
              className={`team-slot class-${className} ${activeSlot === index ? "active" : ""}`}
              onClick={() => onSelectSlot(index)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelectSlot(index);
                }
              }}
              role="button"
              tabIndex={0}
              aria-label={`Team slot ${index + 1}${servant ? `: ${servant.name}` : ": Empty servant"}`}
            >
              <div className="slot-ribbon">
                <span>{slotRankLabel(index)}</span>
              </div>
              <div className="slot-class-mark">
                {classIconUrl ? <OptimizedImage src={classIconUrl} alt="" /> : <Swords size={15} />}
                <span>{shortClassName(className)}</span>
              </div>
              <div className="slot-servant-art">
                {slotImage ? (
                  <OptimizedImage
                    src={slotImage}
                    alt=""
                    loading={index < 3 ? "eager" : "lazy"}
                    fetchPriority={activeSlot === index ? "high" : "auto"}
                  />
                ) : (
                  <Swords size={34} />
                )}
              </div>
              <div className="slot-equip-art">
                {equip?.face ? (
                  <>
                    <OptimizedImage
                      className="slot-equip-backdrop"
                      src={equip.face}
                      alt=""
                      aria-hidden="true"
                      loading={index < 3 ? "eager" : "lazy"}
                    />
                    <OptimizedImage
                      className="slot-equip-main"
                      src={equip.face}
                      alt=""
                      loading={index < 3 ? "eager" : "lazy"}
                    />
                  </>
                ) : (
                  <span>No CE</span>
                )}
              </div>
              <div className="slot-info">
                <div className="slot-level-row">
                  <strong>Lv.{servant ? defaultLevel(servant.rarity) : "--"}</strong>
                  <span>{servant ? starString(servant.rarity) : "------"}</span>
                </div>
                <dl>
                  <div>
                    <dt>HP</dt>
                    <dd>{servant ? numberLabel(hpTotal) : "-"}</dd>
                  </div>
                  <div>
                    <dt>ATK</dt>
                    <dd>{servant ? numberLabel(atkTotal) : "-"}</dd>
                  </div>
                  <div>
                    <dt>COST</dt>
                    <dd>{servant ? `${getServantCost(servant)}+${equip?.cost ?? 0}` : "-"}</dd>
                  </div>
                </dl>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function OptimizedImage({ src, decoding = "async", onError, ...props }: OptimizedImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const resolvedSrc = src && failedSrc !== src ? src : TRANSPARENT_WEBP;

  return (
    <img
      {...props}
      src={resolvedSrc}
      decoding={decoding}
      onError={(event) => {
        if (src) setFailedSrc(src);
        onError?.(event);
      }}
    />
  );
}

function EmptyState({ label }: { label: string }) {
  return <div className="empty-state">{label}</div>;
}

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 8 }, (_, index) => (
        <div className="skeleton-row" key={index} />
      ))}
    </>
  );
}

function cloneTeam(team: TeamBuild): TeamBuild {
  return {
    ...team,
    slots: team.slots.map((slot) => ({
      ...slot,
      cards: slot.cards.map((card) => ({ ...card })),
    })),
  };
}

function stars(rarity: number) {
  return `${rarity} star`;
}

function starString(rarity: number) {
  return "★".repeat(Math.max(1, rarity));
}

function defaultLevel(rarity: number) {
  if (rarity >= 5) return 90;
  if (rarity === 4) return 80;
  if (rarity === 3) return 70;
  if (rarity === 2) return 65;
  return 60;
}

function getServantCost(servant: BasicServant | null | undefined) {
  if (!servant) return 0;
  return new Map([
    [0, 0],
    [1, 3],
    [2, 4],
    [3, 7],
    [4, 12],
    [5, 16],
  ]).get(servant.rarity) ?? 0;
}

function getSlotCost(servant: BasicServant | null | undefined, equip: BasicEquip | null | undefined) {
  return getServantCost(servant) + (equip?.cost ?? 0);
}

function numberLabel(value: number) {
  return value ? value.toLocaleString() : "-";
}

function slotRankLabel(index: number) {
  if (index === 0) return "LEADER";
  return ["2nd", "3rd", "4th", "5th", "6th"][index - 1] ?? `${index + 1}th`;
}

function shortClassName(className: string) {
  if (className === "moonCancer") return "MOON";
  if (className === "alterEgo") return "EGO";
  return className.slice(0, 8).toUpperCase();
}

function getServantDisplayImage(
  ascension: string,
  costumeBattleCharaId: number | null,
  richServant: RichServant | null | undefined,
) {
  if (costumeBattleCharaId) {
    const costumeKey = String(costumeBattleCharaId);
    return (
      richServant?.extraAssets?.charaGraph?.costume?.[costumeKey] ??
      richServant?.extraAssets?.narrowFigure?.costume?.[costumeKey] ??
      richServant?.extraAssets?.faces?.costume?.[costumeKey]
    );
  }
  return (
    richServant?.extraAssets?.charaGraph?.ascension?.[ascension] ??
    richServant?.extraAssets?.narrowFigure?.ascension?.[ascension] ??
    richServant?.extraAssets?.faces?.ascension?.[ascension]
  );
}

function getServantFullImage(
  ascension: string,
  costumeBattleCharaId: number | null,
  richServant: RichServant | null | undefined,
) {
  if (costumeBattleCharaId) {
    const costumeKey = String(costumeBattleCharaId);
    return (
      richServant?.extraAssets?.charaGraph?.costume?.[costumeKey] ??
      richServant?.extraAssets?.narrowFigure?.costume?.[costumeKey] ??
      richServant?.extraAssets?.faces?.costume?.[costumeKey]
    );
  }
  return (
    richServant?.extraAssets?.charaGraph?.ascension?.[ascension] ??
    richServant?.extraAssets?.narrowFigure?.ascension?.[ascension] ??
    richServant?.extraAssets?.faces?.ascension?.[ascension]
  );
}

function getServantSlotImage(
  ascension: string,
  costumeBattleCharaId: number | null,
  richServant: RichServant | null | undefined,
  basicServant: BasicServant,
) {
  if (costumeBattleCharaId) {
    const costumeKey = String(costumeBattleCharaId);
    return (
      richServant?.extraAssets?.faces?.costume?.[costumeKey] ??
      richServant?.extraAssets?.narrowFigure?.costume?.[costumeKey] ??
      basicServant.face
    );
  }
  return (
    richServant?.extraAssets?.faces?.ascension?.[ascension] ??
    richServant?.extraAssets?.narrowFigure?.ascension?.[ascension] ??
    basicServant.face
  );
}

export default App;
