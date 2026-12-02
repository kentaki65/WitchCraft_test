import type { Vec3 } from "@bloxd";
import { world } from "../../../core/helpers/worldGenerator";
import type { FontAwesomes, InGameIconName, Vec2 } from "../../../core/types";
import { createInterval } from "../../../utils/loop";
import { MagicSystem, type PassiveConstructor, type RodSettings } from "../magicSystem";
import { PassiveEffect } from "../PassiveEffect";
import type { Biome } from "../../../core/worldgen/types";
import { randomOnePick } from "../../../utils/random";
import { normalize } from "../../../utils/math";

export enum JungleRodSkillNames {
  entanglementToDeath = "絡まり死に至る",
  masterOfNature = "自然を操るモノ",
  supernaturalBlessing = "超自然的な加護",
  yggdrasil = "ユグドラシル"
}

// ### 世界樹の杖
// パッシブ:自然の頂点　植物系のアイテム（葉っぱ、タネ、苗木、果物など）を勝手に消費して勝手にHPが回復される。
// パッシブ:植物との対話　この杖でタネなどをタップすると骨粉と同じ働きをする。
// - 絡まり死に至る　自身のまわりの地面からツタを発生させ、当たったエンティティに鈍足を付与する
// - 自然を操るモノ　自身の下に葉ブロックが発生する。（これにより空中での機動が行える）発動時、跳躍が付く。葉ブロックは一定秒数後に消える
// - 超自然的な加護　自身に防御とHP回復速度上昇、速度上昇などバフをかける。
// - ユグドラシル　自身のまわり（広範囲）のエンティティ全員に空から光線を降らせる。使用中は動けない。光線は一秒間にエンティティ一体あたり2〜3発降り、7秒程度持続する

class pinnacleOfNature extends PassiveEffect {
  protected override passiveName: string = "自然の頂点";
  protected override icon: FontAwesomes | InGameIconName = "Health Regen";

  private readonly cropsKinds = ["Wheat", "Banana", "Melon", "Watermelon", "Pumpkin", "Cotton", "Beetroot", "Carrot", "Chili Pepper", "Corn"]
  private readonly leavesKinds = ["Maple", "Pine", "Spectral", "Mango", "Jungle", "Aspen", "Cedar", "Plum", "Cherry", "Pear", "Palm"];

  private readonly nameMaps = [
    ...this.cropsKinds,
    ...this.cropsKinds.map(name => `${name} Seeds`),
    ...this.leavesKinds.map(name => `${name} Leaves`),
    ...this.leavesKinds.map(name => `${name} Sapling`),
    "Raw Potato", "Baked Potato"
  ]

  override onActivate(): void { }
  public override tick = createInterval(100, () => {
    for (const itemName of this.nameMaps) {
      if (api.hasItem(this.playerId, itemName)) {
        api.removeItemName(this.playerId, itemName, 1);
        api.applyHealthChange(this.playerId, 5);
      }
    }
  })
}

class communionWithPlants extends PassiveEffect {
  protected override passiveName: string = "植物との対話";
  protected override icon: FontAwesomes | InGameIconName = "Farming Aura Enchantment";

  private desert = ["Cactus", "Dead Bush"];
  private plants = ["Grass", "Tall Grass"];
  private pine = ["Pine Grass", "Pine Fern", "Fallen Pine Cone"];
  private jungle = ["Jungle Tall Grass", "Catnip"];
  private autumn = ["Autumn Fern"];
  private frozen = ["Spectral Grass"];

  private readonly biomeToPlants: Partial<Record<Biome, string[]>> = {
    Desert: this.desert, RedDesert: this.desert, CactusDesert: this.desert,
    Plains: this.plants, MaplePlains: this.plants, SnowyPlains: this.plants, TallGrassPlains: this.plants,
    PineForest: this.pine, SnowyPineForest: this.pine,
    Jungle: this.jungle,
    AutumnForest: this.autumn,
    FrozenBadlandsForest: this.frozen, FrozenBadlandsPlains: this.frozen,
  };

  override onActivate(): void {
    this.subscribe("playerPerformedAltAction", (e) => {
      if (e.x === undefined || e.y === undefined || e.z === undefined) return;
      if(!api.isPlayerCrouching(this.playerId)) return;

      const pos: Vec2 = [e.x, e.z];
      const biome = world.getBiome(...pos);

      world.async.getHeightMap({
        min: pos.map(n => n - 2),
        max: pos.map(n => n + 2)
      }).then((heights) => {
        const minX = pos[0] - 2;
        const minZ = pos[1] - 2;
        const sizeZ = 5;

        const points: Vec3[] = [];

        while (points.length < 8) {
          const x = minX + Math.floor(Math.random() * 5);
          const z = minZ + Math.floor(Math.random() * 5);

          if (points.some(p => p[0] === x && p[2] === z)) continue;

          const index = (x - minX) * sizeZ + (z - minZ);
          const y = heights[index];

          if (y === undefined) continue;

          points.push([x, y, z]);
        }

        for (const [x, y, z] of points) {
          const placePlant = randomOnePick(this.biomeToPlants[biome] ?? this.plants);
          if (!placePlant) continue;

          api.setBlock(x, y + 1, z, placePlant);
        }
      });
    })
  }
}

export class JungleRod extends MagicSystem<JungleRodSkillNames> {
  protected override itemName: string = "Jungle Rod";

  protected override rodSettings: Record<JungleRodSkillNames, RodSettings> = {
    [JungleRodSkillNames.entanglementToDeath]: {
      useThirdParsonView: false,
      canCharge: true,
      minCharge: 100,
    },
    [JungleRodSkillNames.masterOfNature]: {
      useThirdParsonView: false,
      canCharge: false
    },
    [JungleRodSkillNames.supernaturalBlessing]: {
      useThirdParsonView: false,
      canCharge: false
    },
    [JungleRodSkillNames.yggdrasil]: {
      useThirdParsonView: true,
      canCharge: true,
      minCharge: 2000
    }
  };

  override skills: readonly JungleRodSkillNames[] = [
    JungleRodSkillNames.entanglementToDeath,
    JungleRodSkillNames.masterOfNature,
    JungleRodSkillNames.supernaturalBlessing,
    JungleRodSkillNames.yggdrasil
  ];

  protected override passiveClasses: readonly PassiveConstructor[] = [
    pinnacleOfNature,
    communionWithPlants
  ];

  protected override castSpell(mode: JungleRodSkillNames, chargeTime: number): void {

  }

  private entanglementBlocks = new Set<string>();

  private castEntanglementSpell = createInterval(20, () => {
    const pos = api.getPosition(this.playerId);
    const dir = api.getPlayerFacingInfo(this.playerId).dir;

    const normalizedVec = normalize(dir);
    if (!normalizedVec) return;

    const mobs = this.getMobsInSight(pos, normalizedVec, 20);

    const currentBlocks = new Set<string>();

    for (const mobId of mobs) {
      const mobPos = api.getPosition(mobId);
      const block = api.getBlock(mobPos);

      if (block !== "Dangling Vine") {
        const vinePos = [mobPos[0], mobPos[1] + 1, mobPos[2]];

        api.setBlock(vinePos, "Dangling Vine");
        currentBlocks.add(vinePos.join(","));
      } else {
        api.setBlock(mobPos, "Dangling Vine");
        currentBlocks.add(mobPos.join(","));
      }

      api.applyEffect(mobId, "Frozen", 10000, {
        inbuiltLevel: 5
      });
    }

    for (const key of this.entanglementBlocks) {
      if (!currentBlocks.has(key)) {
        const blockPos = key.split(",").map(Number);
        api.setBlock(blockPos, "Air");
      }
    }

    this.entanglementBlocks = currentBlocks;
  });
  protected override onChargeTick(chargeTime: number): void {
    if (this.currentMode === JungleRodSkillNames.entanglementToDeath) this.castEntanglementSpell();
  }
}