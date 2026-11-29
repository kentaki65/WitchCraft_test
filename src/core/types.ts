import type { MobSetting } from "@bloxd";
import type { Biome } from "./worldgen/types";
import type { Lang } from "../utils/translate.ts";

export type PlayerDbKeys = keyof PlayerData;
export type WorldDbKeys = keyof WorldData;

export type FontAwesomes = "angle-down" | "angle-up" | "angles-up" | "arrow-up-right-from-square" | "arrow-up" | "arrows-rotate" | "award" | "backpack" | "bars" | "block-question" | "bolt" | "caret-up" | "cart-shopping" | "check" | "chess-rook" | "circle-info" | "clock-rotate-left" | "coins" | "comment-dots" | "compress" | "cookie" | "copy" | "crosshairs" | "crown" | "cube" | "cubes" | "dice" | "door-closed" | "door-open" | "download" | "ellipsis" | "exclamation" | "expand" | "eye-slash" | "eye" | "face-dizzy" | "feather-pointed" | "file-lines" | "film" | "fire" | "flag" | "folder-image" | "gauge-high" | "gear" | "gem" | "globe" | "hammer" | "hand-fist" | "hand-holding-medical" | "hand-point-left" | "heart" | "icons" | "joystick" | "lightbulb" | "list" | "location-check" | "location-xmark" | "lock-open" | "lock" | "magnifying-glass" | "music" | "palette" | "paste" | "pen-field" | "pen" | "person-arrow-down-to-line" | "person-arrow-up-from-line" | "person-falling-burst" | "person-military-pointing" | "plus" | "power-off" | "right-from-bracket" | "rocket-launch" | "rotate-right" | "shield-halved" | "shield" | "shirt" | "snowflake" | "square-minus" | "star" | "terminal" | "trophy" | "up-from-bracket" | "upload" | "user-group-crown" | "user-group" | "user-plus" | "user-slash" | "user-unlock" | "user" | "video" | "volume-low" | "wrench" | "x" | "youtube" | "shoe";

export type AchievementKeys =
  "Hello_Bloxd" | "mine_stone" | "upgrade_tools" | "smelt_iron" | "obtain_armor" | "iron_tools" | "mine_diamond" | "shiny_gear" | "Get_Moonstone" | "adventure" | "shoot_arrow" | "from_zero" | "TryingAgainAndAgain" | "husbandry" | "plant_seed" | "nightmare" | "beyond_the_nightmare" | "nightmareIsNotOverYet" | "frozenInquisitor" | "melting" | `${Biome}_achv` | "adventure_time";

type SchematicNames = "dungeonEntrance";
export type SchematicPath = `${SchematicNames}.bloxdschem`;

export type RodTypes = "Molten Magma Rod" | "Draugr Rod";
export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

export type ReturnType<T extends (...args: any[]) => any> =
  T extends (...args: any[]) => infer R ? R : any;

export type Parameters<
  T extends (...args: any[]) => any
> = T extends (...args: infer P) => any ? P : never;

export type ReachedBiomes = Biome[];

export interface GeneratedDungeon {
  timestamp: number;
  dungeonId: string;
  position: Vec3;
}

export interface WorldData {
  generatedChunkKeys: Record<string, GeneratedDungeon>;
}

export type CoolDown = Record<string, number>;

export interface MagicInfo {
  maxMagicAmount: number;
}

export interface PlayerData {
  deadPlayer: DeadPlayer;
  playerLevel: number;
  foundDungeons: number;
  reachedBiomes: ReachedBiomes;
  achievement: AchievementSlot;
  language: Lang;
  cooldowns: CoolDown,
  magicInfo: MagicInfo
}

export interface DeadPlayer {
  lastDiedPos: [number, number, number] | null,
  lastDiedTime: string | null;
}

export interface AchievementSlot {
  unlockedAchievements: AchievementKeys[];
  claimedAchievements: AchievementKeys[];
}

export type Achievement = {
  description: string;
  explanation: string;
  parent: AchievementKeys | AchievementKeys[] | null;
  icon: FontAwesomes;
} & (
    | {
      isSecret: false;
      isGoal: boolean;
    }
    | {
      isSecret: true;
      isGoal: false;
    }
  );

export type MobDatas = {
  name: string,
  description: string,
  mobSettings?: Partial<Record<MobSetting, unknown>>,
}