import type * as Types from "@bloxd";
import { MoltenMagmaRod, MoltenMagmaRodSkillNames } from "./rods/moltenMagmaRod";
import { DraugrRod, DraugrRodSkillNames } from "./rods/draugrRod";
import { CursedRod, CursedRodSkillNames } from "./rods/cursedRod";
import { SpeedRod, SpeedRodSkillNames } from "./rods/speedRod";
import { CustomButtonManager } from "../../core/managers/KeyManager";
import type { IMagicSystem } from "./IMagicSystem";
import { BlackIceRod, BlackIceSkillNames } from "./rods/blackIceRod";
import { RustyRod, RustyRodSkillNames } from "./rods/rustyrod";
import type { PlayerListener } from "../../core/helpers/eventListener";
import { ObisidianRod, ObisidianRodSkillNames } from "./rods/obsidianRod";
import type { ISurvivalAccessor } from "../health/SurvivalManager";
import { CarbonRod, CarbonRodSkillNames } from "./rods/carbonRod";
import { FrostRod, FrostRodSkillNames } from "./rods/frostRod";
import type { CooldownManager } from "../../core/managers/CoolTimeManager";
import { MasterRod, MasterRodSkillNames } from "./rods/masterRod";
import { TangleResistantRod, TangleResistantRodSkillNames } from "./rods/tangleResistantRod";
import { SturdyRod, SturdyRodSkillNames } from "./rods/sturdyRod";
import { JungleRod, JungleRodSkillNames } from "./rods/jungleRod";
import { MythicRod, MythicRodSkillNames } from "./rods/mythicRod";
import { DeepSeaRod, DeepSeaRodSkillNames } from "./rods/deepSeaRod";
import { LuckyRod, LuckyRodSkillNames } from "./rods/luckyRod";

export const magicButtonKeyIds = {
  switchMagic: "switchmagic_X",
} as const;

type magicRodNames = "Black Ice" | "Carbon" | "Cursed" | "Deep Sea" | "Draugr" | "Frost" | ""
export type MagicButtonKeyId = typeof magicButtonKeyIds[keyof typeof magicButtonKeyIds];

export class MagicManager {
  protected readonly playerId: Types.PlayerId;
  protected readonly keyManager: CustomButtonManager;
  protected readonly playerListener: PlayerListener;
  protected readonly survivalAccessor: ISurvivalAccessor;
  protected readonly cooldownManager: CooldownManager; 
  protected magicSystem: IMagicSystem | null;

  constructor(
    playerId: Types.PlayerId, 
    keyManager: CustomButtonManager,
    playerListener: PlayerListener,
    survivalAccessor: ISurvivalAccessor,
    cooldownManager: CooldownManager,
  ) {
    this.playerId = playerId;
    this.keyManager = keyManager;
    this.playerListener = playerListener;
    this.survivalAccessor = survivalAccessor
    this.cooldownManager = cooldownManager;

    this.magicSystem = null;
  }

  onPlayerJoin = (playerId: Types.PlayerId): void => {
    api.setClientOption(playerId, "canFish", false);
    this.updateMagic(playerId);
  }

  onPlayerLeave = (playerId: Types.PlayerId): void => {
    this.magicSystem?.deactivate();
    this.magicSystem = null;
  }

  onPlayerSelectInventorySlot = (
    playerId: Types.PlayerId,
    slot: number
  ) => {
    if (this.magicSystem) this.magicSystem.deactivate()
    this.updateMagic(playerId, slot);
  };

  onPlayerSwapInvenSlots = (playerId: Types.PlayerId, firstSlot: number, secondSlot: number) => {
    this.magicSystem?.deactivate();
    api.setClientOptionToDefault(playerId, "touchscreenActionButton");

    if (firstSlot >= 0 && firstSlot <= 9) {
      api.setSelectedInventorySlotI(playerId, firstSlot);
      this.updateMagic(playerId, secondSlot);
    }
  }

  onPlayerDropItem = (playerId: Types.PlayerId, x: number, y: number, z: number, item: string, amount: number, slot: number): void => {
    const selectedSlot = api.getSelectedInventorySlotI(playerId);

    // 選択中のスロットからアイテムを落とした場合
    if (selectedSlot === slot) {
      this.magicSystem?.deactivate();
      this.magicSystem = null;
      this.cancelRegisteredKeys();

      api.setClientOptionToDefault(
        playerId,
        "touchscreenActionButton"
      );
    }
  }

  onPlayerPickedUpItem = (playerId: Types.PlayerId, itemName: string, itemAmount: number, itemEntityId: Types.EntityId) => {
    this.magicSystem?.onEquip();
  }

  onAttemptKillPlayer = (playerId: Types.PlayerId): void => {
    if (!this.magicSystem) return;
    this.magicSystem?.onPlayerDeath();
  }

  tick = () => {
    this.magicSystem?.tick();
  };

  onPlayerAltAction = (playerId: Types.PlayerId, ...args: any[]) => {
    this.magicSystem?.onPlayerAltAction();
  };

  onPlayerClick = (playerId: Types.PlayerId, wasAltClick: boolean, ...args: any[]) => {
    this.magicSystem?.onPlayerClick(wasAltClick);
  }

  onPlayerClickUp = (playerId: Types.PlayerId, wasAltClick: boolean, ...args: any[]) => {
    this.magicSystem?.onPlayerClickUp(wasAltClick);
  };

  onTouchscreenActionButton = (playerId: Types.PlayerId, touchDown: boolean) => {
    this.magicSystem?.onTouchscreenActionButton(playerId, touchDown)
  };

  onPlayerPressedButton = (playerId: Types.PlayerId, buttonId: string) => {
    this.magicSystem?.onPlayerPressedButton(buttonId);
  }

  private handleRegisterKeys(): void {
    if (!this.magicSystem) return;
    
    //TODO: 改行が使えるということで魔法の紹介も入れちゃいましょう
    this.keyManager.add({
      keycode: "KeyX",
      icon: "arrows-rotate",
      id: magicButtonKeyIds.switchMagic,
      description: `Change spell: ${this.magicSystem?.getNextSpellName()}`
    });
  }

  private cancelRegisteredKeys(): void {
    Object.keys(magicButtonKeyIds).forEach(id => {
      this.keyManager.delete(id);
    })
  }

  private updateMagic(id: Types.PlayerId, slot?: number): void {
    this.cancelRegisteredKeys();

    const item = slot === undefined
      ? api.getHeldItem(id)
      : api.getItemSlot(id, slot);

    let magic: IMagicSystem | undefined;

    const dependencies = [
      this.keyManager,
      this.playerListener,
      this.survivalAccessor,
      this.cooldownManager
    ] as const;

    switch (item?.name) {
      case "Molten Magma Rod":
        magic = new MoltenMagmaRod(
          id, MoltenMagmaRodSkillNames.MagmaBarrage, 
          ...dependencies
        );
        break;
      case "Draugr Rod":
        magic = new DraugrRod(
          id, DraugrRodSkillNames.FrostBurial, 
          ...dependencies
        );
        break;
      case "Cursed Rod":
        magic = new CursedRod(
          id, CursedRodSkillNames.WraithChain, 
          ...dependencies
        );
        break;
      case "Speed Rod":
        magic = new SpeedRod(
          id, SpeedRodSkillNames.Flashstep, 
          ...dependencies
        );
        break;
      case "Black Ice Rod": 
        magic = new BlackIceRod(
          id, BlackIceSkillNames.sacrifice, 
          ...dependencies
        );
        break;
      case "Rusty Rod": 
        magic = new RustyRod(
          id, RustyRodSkillNames.magicAbsorption, 
          ...dependencies
        )
        break;
      case "Obsidian Rod": 
        magic = new ObisidianRod(
          id, ObisidianRodSkillNames.fireball,
         ...dependencies
        );
        break;
      case "Carbon Rod":
        magic = new CarbonRod(
          id, CarbonRodSkillNames.magicArmor,
          ...dependencies
        );
        break;
      case "Frost Rod":
        magic = new FrostRod(
          id, FrostRodSkillNames.iceAquarium,
          ...dependencies
        );
        break;
      case "Master Rod": 
        magic = new MasterRod(
          id, MasterRodSkillNames.eternalAndUntarnished,
          ...dependencies
        );
        break;
      case "Tangle Resistant Rod":
        magic = new TangleResistantRod(
          id, TangleResistantRodSkillNames.airSlash,
          ...dependencies
        );
        break;
      case "Sturdy Rod": 
        magic = new SturdyRod(
          id, SturdyRodSkillNames.crisisAndRest,
          ...dependencies
        );
        break;
      case "Jungle Rod":
        magic = new JungleRod(
          id, JungleRodSkillNames.entanglementToDeath,
          ...dependencies
        );
        break;
      case "Mythic Rod": 
        magic = new MythicRod(
          id, MythicRodSkillNames.divineJudgment,
          ...dependencies
        );
        break;
      case "Deep Sea Rod": 
        magic = new DeepSeaRod(
          id, DeepSeaRodSkillNames.compressedWaterBomb,
          ...dependencies
        );
        break;
      case "Lucky Rod": 
        magic = new LuckyRod(
          id, LuckyRodSkillNames.byMyOwnHand,
          ...dependencies
        );
        break;
    }

    this.magicSystem = magic ?? null;

    if (!magic) {
      api.setClientOptionToDefault(id, "touchscreenActionButton");
      return;
    }

    const nextMagicName = this.magicSystem?.getNextSpellName();
    this.magicSystem?.onMagicUpdated(nextMagicName);
    
    this.handleRegisterKeys();
    magic.initializePassives();
    magic.onEquip();
  }
}