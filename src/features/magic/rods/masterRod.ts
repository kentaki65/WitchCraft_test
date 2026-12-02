import { setTimeout } from "@plugins/helpers";
import { getPlayerData } from "../../../core/helpers/dbHelper";
import { AbortController, gameEvents, PlayerListener, type AttemptKillData } from "../../../core/helpers/eventListener";
import type { FontAwesomes, InGameIconName, Vec2, Vec3 } from "../../../core/types";
import { createInterval } from "../../../utils/loop";
import { getOffsetPosition, normalize, spreadVector3D } from "../../../utils/math";
import { MagicSystem, type PassiveConstructor, type RodSettings } from "../magicSystem";
import { PassiveEffect } from "../PassiveEffect";
import { world } from "../../../core/helpers/worldGenerator";
import { mobTypes } from "../../../core/constance";

export enum MasterRodSkillNames {
  eternalAndUntarnished = "永遠に輝き、曇らない",
  representativeOfTheSun = "太陽の地上における代理人",
  elDorado = "El Dorado",
}

class Immortality extends PassiveEffect {
  protected override passiveName: string = "不変不朽";
  protected override icon: FontAwesomes | InGameIconName = "HealthShield";

  override onActivate(): void {
    const onAttemptKill = (e: AttemptKillData) => {
      if (this.cooldownManager.isOnCooldown("immortality")) return;

      const amount = api.getInventoryItemAmount(this.playerId, "Gold Bar");
      if (amount <= 100) return;

      //TODO 合わせて魔力も消費させる
      api.removeItemName(this.playerId, "Gold Bar", 100);

      setTimeout(() => {
        this.cooldownManager.set("immortality", 900000);

        api.setHealth(e.killedPlayer, api.getClientOption(e.killedPlayer, "maxHealth"));
      }, 100, e.killedPlayer);
      e.preventDeath = true;
    }

    this.subscribe("playerAttemptToBeKilledByMob", e => onAttemptKill(e));
    this.subscribe("playerAttemptToBeKilledByPlayer", e => onAttemptKill(e));
  }
}

class SacredCoinConversion extends PassiveEffect {
  protected override passiveName: string = "聖銭変換";
  protected override icon: FontAwesomes | InGameIconName = "Health Regen";
  
  override onActivate(): void {
    this.subscribe("playerStoodOnBlock", e => {
      if (e.blockName.includes("Gold")) {
        api.applyEffect(this.playerId, "Health Regen", 1000, { inbuiltLevel: 2 });
        api.applyEffect(this.playerId, "Speed", 1000, { inbuiltLevel: 3 });
        //TODO 魔力回復量上昇を入れる
      }
    })
  };

  private readonly coinConversionTick = createInterval(120, () => {
    //TODO 実際の魔力に合わせる
    const manaPoints = 10;
    const maxMagicAmount = getPlayerData(this.playerId, "magicInfo");
    if (maxMagicAmount === undefined) return;

    //四割以下
    if ((manaPoints / maxMagicAmount.maxMagicAmount) <= 0.25) {
      const coin = api.getInventoryItemAmount(this.playerId, "Gold Coin");
      const bar = api.getInventoryItemAmount(this.playerId, "Gold Bar");

      api.removeItemName(this.playerId, coin > bar ? "Gold Coin" : "Gold Bar", 1);
      //TODO 魔法を回復処理を入れる
    }
  });

  public override tick = (): void => {
    this.coinConversionTick();
  };
}

// ### 聖なる意匠の込められた金の杖
// パッシブ:不変不朽　自分のインベントリにGold barが100個以上ある場合、死亡時に金100個と魔力を消費しHPが満タンになる。
// パッシブ:聖銭変換　魔力が最大量の1/4になった場合、Gold Coin,Gold barを消費して魔力を回復する。gold bar一個当たり魔力1/16回復。また、金ブロックの上にいる場合、HP回復速度増加と移動速度上昇、魔力回復などバフがつく
// - 永遠に輝き,曇らない　前方に金塊をたくさんばら撒く。これは重力に沿って落ちる。当たった場合ダメージ。拡散率高め
// - 太陽の地上における代理人　自身の目の前から金色のビームを放つ。
// - El Dorado　周りのブロックを一時的に金に変換する。また、敵は生成された金ブロックに乗っている間ダメージを定期的に受ける

export class MasterRod extends MagicSystem<MasterRodSkillNames> {
  protected override itemName: string = "Master Rod";
  protected override rodSettings: Record<MasterRodSkillNames, RodSettings> = {
    //仮
    [MasterRodSkillNames.eternalAndUntarnished]: {
      useThirdParsonView: true,
      canCharge: true,
      minCharge: 1000
    },
    //チャージ中ビーム
    [MasterRodSkillNames.representativeOfTheSun]: {
      useThirdParsonView: true,
      canCharge: true,
      minCharge: 500
    },
    //チャージ中段階的に金に変換
    [MasterRodSkillNames.elDorado]: {
      useThirdParsonView: true,
      canCharge: true,
      minCharge: 500
    }
  };

  protected override skills: readonly MasterRodSkillNames[] = [
    MasterRodSkillNames.eternalAndUntarnished,
    MasterRodSkillNames.representativeOfTheSun,
    MasterRodSkillNames.elDorado
  ];

  protected override passiveClasses: readonly PassiveConstructor[] = [
    Immortality,
    SacredCoinConversion
  ];

  protected override castSpell(mode: MasterRodSkillNames, chargeTime: number): void {
    switch (mode) {
      case MasterRodSkillNames.eternalAndUntarnished: {
        this.castSecondSpell();
        break;
      }
      case MasterRodSkillNames.elDorado: {
        this.castThirdSpellEnded();
        break;
      }
      case MasterRodSkillNames.representativeOfTheSun: {
        this.castBeamSpell();
        break;
      }
    }
  }

  private castBeamSpell() {
    const { dir, camPos: [x, y, z] } = api.getPlayerFacingInfo(this.playerId);

    const normalizedDir = normalize(dir);
    if (!normalizedDir) return;

    const beamBox = api.attemptCreateMeshEntity("Box", {
      width: 0.5,
      height: 10,
      depth: 0.5,
      texture: "Block of Gold",
    });
    if (!beamBox) return;

    //TODO 視線ベクトルに合わせる
    const yaw = Math.atan2(normalizedDir[0], normalizedDir[2]);
    const pitch = Math.atan2(
      Math.sqrt(normalizedDir[0] ** 2 + normalizedDir[2] ** 2),
      normalizedDir[1]
    );

    api.setEntityRotation(beamBox, yaw, 0, -pitch);
    api.setPosition(beamBox, getOffsetPosition(normalizedDir, [x, y, z], 5));

    setTimeout(() => {
      try {
        api.deleteEntity(beamBox);
      } catch (e) { }
    }, 500);
  }

  private castSecondSpell() {
    const { dir, camPos: [x, y, z] } = api.getPlayerFacingInfo(this.playerId);

    const normalizedDir = normalize(dir);
    if (!normalizedDir) return;

    api.playSound(this.playerId, "bow", 1, 1);

    const count = 5;
    const multipleDamage = 5;
    const spreadAngle = Math.PI / 18; // 10度

    for (let i = 0; i < count; i++) {
      const direction = spreadVector3D(normalizedDir, spreadAngle);
      const id = api.attemptCreateMeshEntity("BloxdBlock", { blockName: "Gold Bar", size: 0.5 });
      const throwableId = api.attemptCreateThrowable(this.playerId, "Arrow", [x, y + 1.5, z], direction, 1, multipleDamage);
      if (!id || !throwableId) continue;

      try { api.addFollowingEntityToPlayer(throwableId, id) } catch (e) { };

      setTimeout(() => api.deleteEntity(id), 5000);
    }
  }

  //円がだんだん大きくなっていくイメージ
  //半径を少しずつ大きくする
  //円の中か判定する→円の中の座標を取る→ブロック置く
  //heightsで高さを取る

  //チャージ時間の割合からどれくらい進んだか見る
  private readonly maxRadius = 10;
  private heightMapBounds: { min: Vec2, max: Vec2 } | undefined;

  private aroundHeightMaps: Int32Array | undefined;
  private circlePos: Vec2[] | undefined;

  private makeKey = (x: number, z: number) => `${x},${z}`;
  private index = (x: number, z: number) => {
    const bounds = this.heightMapBounds!;
    const sizeZ = bounds.max[1] - bounds.min[1] + 1;

    return (x - bounds.min[0]) * sizeZ + (z - bounds.min[1]);
  };

  private placedBlocks = new Map<string, { pos: Vec3, blockId: number }>();
  private controller = new AbortController();

  private castThirdSpell(chargeTime: number) {
    if (this.currentMode !== MasterRodSkillNames.elDorado) return;
    if (!this.aroundHeightMaps || !this.circlePos) return;

    const ratio = chargeTime / this.maxChargeTime;
    const radius = this.maxRadius * ratio;

    const playerPos = api.getPosition(this.playerId);

    for (const [x, z] of this.circlePos) {
      if (x * x + z * z > radius * radius) continue;

      const worldX = Math.floor(playerPos[0]) + x;
      const worldZ = Math.floor(playerPos[2]) + z;

      const key = this.makeKey(worldX, worldZ);
      if (this.placedBlocks.has(key)) continue;

      const height = this.aroundHeightMaps[this.index(worldX, worldZ)];
      if (height === undefined) continue;

      const pos: Vec3 = [worldX, height, worldZ];
      const blockId = api.getBlockId(...pos);
      this.placedBlocks.set(key, { pos, blockId });

      api.setBlock(worldX, height, worldZ, "Block of Gold");
    }
  }

  private castThirdSpellEnded() {
    if (this.currentMode !== MasterRodSkillNames.elDorado) return;

    api.setClientOptionToDefault(this.playerId, "walkingSpeed");

    setTimeout(() => {
      for (const { pos, blockId } of this.placedBlocks.values()) {
        api.setBlock(pos, blockId);
      }

      this.placedBlocks.clear();
      this.controller.abort();
    }, 10000)
  }

  protected override onChargeStart(): void {
    if (this.currentMode !== MasterRodSkillNames.elDorado) return;

    this.circlePos = [];
    this.placedBlocks.clear();
    this.controller = new AbortController();

    const [x, _, z] = api.getPosition(this.playerId);
    const centerX = Math.floor(x);
    const centerZ = Math.floor(z);

    this.heightMapBounds = {
      min: [centerX - this.maxRadius, centerZ - this.maxRadius],
      max: [centerX + this.maxRadius, centerZ + this.maxRadius],
    }

    for (let x = -this.maxRadius; x <= this.maxRadius; x++) {
      for (let z = -this.maxRadius; z <= this.maxRadius; z++) {
        if (x * x + z * z <= this.maxRadius ** 2) {
          this.circlePos.push([x, z]);
        }
      }
    }

    world.async.getHeightMap({ min: this.heightMapBounds.min, max: this.heightMapBounds.max }).then((height) => {
      this.aroundHeightMaps = height;
    });

    api.setClientOption(this.playerId, "walkingSpeed", 0);
    const nearMobs = api.getEntitiesInRect(this.heightMapBounds.min, this.heightMapBounds.max);

    //TODO いつか修正します；；

    for (const mob of nearMobs) {
      const type = api.getEntityType(mob);
      if (!type) continue;
      if (type !== "Player" && !mobTypes.has(type)) continue;

      if (type === "Player") {
        const listener = new PlayerListener(mob);
        listener.addEventListener("playerStoodOnBlock", createInterval(20, (e) => {
          if (e.blockName !== "Block of Gold") return;

          api.attemptApplyDamage({
            eId: this.playerId,
            hitEId: e.playerId,
            attemptedDmgAmt: 10,
            withItem: this.itemName
          })
        }), { signal: this.controller.signal })
      } else {
        gameEvents.addEventListener("worldTicked", createInterval(20, () => {
          if (!api.checkValid(mob)) return;

          api.log("hello? this is game events listener");
          const [x, y, z] = api.getPosition(mob);
          const standingBlock = api.getBlock(x, y - 1, z);

          if (standingBlock !== "Block of Gold") return;

          api.attemptApplyDamage({
            eId: this.playerId,
            hitEId: mob,
            attemptedDmgAmt: 10,
            withItem: this.itemName
          })
        }), { signal: this.controller.signal });
      }
    }
  }

  protected override onChargeTick(chargeTime: number): void {
    if (this.currentMode !== MasterRodSkillNames.elDorado) return;

    this.castThirdSpell(chargeTime);
  }
}