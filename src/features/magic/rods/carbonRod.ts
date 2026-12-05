import { setTimeout } from "@plugins/helpers";
import type { AttemptKillData } from "../../../core/helpers/eventListener";
import type { FontAwesomes, InGameIconName, Vec3 } from "../../../core/types";
import { normalize, subtractVec } from "../../../utils/math";
import { MagicSystem, type PassiveConstructor, type RodSettings } from "../magicSystem";
import { PassiveEffect } from "../PassiveEffect";
import { addAttackMesh } from "../../../core/helpers/attackMeshHelper";
import type { ParticleSystemBlendMode, TimeColorGradient } from "@bloxd";

export enum CarbonRodSkillNames {
  ironHammer = "鉄槌",
  magicArmor = "魔装甲",
  feignedRetreat = "偽装退却"
}

class magicPropagation extends PassiveEffect {
  protected override passiveName: string = "魔力伝播";
  protected override icon: FontAwesomes | InGameIconName = "Protection Enchantment";

  override onActivate(): void {
    const equipmentsMap = {
      "Helmet": "ヘルメット",
      "Chestplate": "チェストプレート",
      "Gauntlets": "ガントレット",
      "Leggings": "レギンス",
      "Boots": "ブーツ",
      "Equipment": "装備"
    } as const;

    for (let i = 45; i <= 50; i++) {
      const item = api.getItemSlot(this.playerId, i);
      if (!item) continue;

      const type = item.name.split(" ").at(-1) ?? "Equipment";
      const equipmentName = Object.prototype.hasOwnProperty.call(equipmentsMap, type)
        ? equipmentsMap[type as keyof typeof equipmentsMap]
        : equipmentsMap.Equipment;

      api.setItemSlot(this.playerId, i, item.name, 1, {
        customDisplayName: `魔鐵の${equipmentName}`,
        customDescription: "魔鐵によりエンチャントされている...",
        customAttributes: {
          //TODO: 杖のレベルによってエンチャントのレベルを変えよう
          ...api.createEnchantmentAttributesForItem(item.name, 100),
        }
      })
    }
  }
}

class ironWill extends PassiveEffect {
  protected override passiveName: string = "鉄の意志";
  protected override icon: FontAwesomes | InGameIconName = "Health Regen Enchantment";

  override onActivate(): void {
    const onAttemptKill = (e: AttemptKillData) => {
      if (this.cooldownManager.isOnCooldown("iron_will")) return;

      setTimeout(() => {
        this.cooldownManager.set("iron_will", 900000);

        api.setHealth(e.killedPlayer, api.getClientOption(e.killedPlayer, "maxHealth"));
        api.applyEffect(e.killedPlayer, "Damage Reduction", 180000, { inbuiltLevel: 10 });
        if (api.checkValid(e.attackingLifeform)) {
          const attakerPos = api.getPosition(e.attackingLifeform);
          const victimPos = api.getPosition(e.killedPlayer);

          const dir = normalize(subtractVec(victimPos, attakerPos));
          if (!dir) return;

          api.applyImpulse(e.attackingLifeform, ...dir as Vec3);
        }
      }, 100, e.killedPlayer);
      e.preventDeath = true;
    }

    this.subscribe("playerAttemptToBeKilledByMob", e => onAttemptKill(e));
    this.subscribe("playerAttemptToBeKilledByPlayer", e => onAttemptKill(e));
  }
}

//### 魔鐵の杖
// パッシブ:魔力伝播　自身の着用している鉄装備にエンチャントが付与される。 
// パッシブ:鉄の意志　HPが0になっても一度だけ30に回復し、100%ダメカットが3秒間付く。クールタイムは15分間。クールタイムはワールドにいる時しか回復しない（ようにできるか？）
// - 鉄鎚　敵の上から大剣を投下する。剣魔のヘルブレード ep.40を参照
// - 魔装甲　自身の攻撃力・防御力強化。

export class CarbonRod extends MagicSystem<CarbonRodSkillNames> {
  protected override itemName: string = "Carbon Rod";
  protected override rodSettings: Record<CarbonRodSkillNames, RodSettings> = {
    [CarbonRodSkillNames.ironHammer]: {
      canCharge: true,
      minCharge: 2000,
      useThirdParsonView: false
    },
    [CarbonRodSkillNames.magicArmor]: {
      canCharge: false,
      useThirdParsonView: false,
    },
    [CarbonRodSkillNames.feignedRetreat]: {
      canCharge: false,
      useThirdParsonView: false,
    }
  };

  protected override skills: readonly CarbonRodSkillNames[] = [
    CarbonRodSkillNames.ironHammer,
    CarbonRodSkillNames.magicArmor,
    CarbonRodSkillNames.feignedRetreat
  ];

  protected override passiveClasses: readonly PassiveConstructor[] = [
    magicPropagation,
    ironWill
  ];

  protected override castSpell(mode: CarbonRodSkillNames, chargeTime: number): void {
    switch (mode) {
      case CarbonRodSkillNames.ironHammer: {
        this.dropIronHummer();
        break;
      }
      case CarbonRodSkillNames.magicArmor: {
        this.castMagicArmor();
        break;
      }
    }
  }


  private castMagicArmor() {
    const multiplier = 1;
    const level = 3 * multiplier;
    const duration = 10000 * multiplier;

    api.applyEffect(this.playerId, "Damage", duration, { inbuiltLevel: level });
    api.applyEffect(this.playerId, "Damage Reduction", duration, { inbuiltLevel: level });
  }

  private dropIronHummer() {
    const { dir, camPos } = api.getPlayerFacingInfo(this.playerId);
    const normalizedDir = normalize(dir);
    if (!normalizedDir) return;

    const [targetId] = this.getMobsInSight(camPos, normalizedDir, 20);
    if (!targetId) return;

    const [tx, ty, tz] = api.getPosition(targetId);

    const offsetY = 10;
    const spawnPos: Vec3 = [tx, ty + offsetY, tz];

    const particleOpts = {
      texture: "glint",
      height: offsetY,
      width: 1.5,
      depth: 1.5,

      emitRate: 100,

      minLifeTime: 0.3,
      maxLifeTime: 0.8,

      minEmitPower: 0.5,
      maxEmitPower: 1.5,

      minSize: 0.2,
      maxSize: 2.5,

      gravity: [0, 2, 0],

      dir1: [-0.3, 0.5, -0.3],
      dir2: [0.3, 1.5, 0.3],

      velocityGradients: [
        {
          timeFraction: 0,
          factor: 1,
          factor2: 1
        },
        {
          timeFraction: 1,
          factor: 0.2,
          factor2: 0.2
        }
      ],

      colorGradients: [
        {
          timeFraction: 0,
          minColor: [255, 240, 120, 255],
          maxColor: [255, 255, 200, 255]
        },
        {
          timeFraction: 0.3,
          minColor: [255, 130, 20, 255],
          maxColor: [255, 190, 40, 255]
        },
        {
          timeFraction: 1,
          minColor: [180, 20, 0, 0],
          maxColor: [255, 60, 0, 0]
        }
      ] as TimeColorGradient[],

      blendMode: 1 as ParticleSystemBlendMode
    }

    addAttackMesh<"BloxdBlock">({
      initiator: this.playerId,
      meshOpts: {
        meshType: "BloxdBlock",
        blockName: "Iron Sword",
        pos: spawnPos,
        rotation: [0, 0, -Math.PI * 5 / 4],
        size: [1, 1, 1]
      },
      step: 2,
      minOffset: [0.5, 0.5, 0.5],
      maxOffset: [0.5, 0.5, 0.5],
      velocity: [0, -1, 0],
      interval: 100,
      lifeTime: 5000,
      events: {
        onHit: (meshId, target, deleteMyself) => {
          const type = api.getEntityType(target);
          if (type === "Mesh") return;

          api.attemptApplyDamage({
            eId: this.playerId,
            hitEId: target,
            attemptedDmgAmt: 40,
            withItem: this.itemName
          })

          const pos = api.getPosition(meshId);
          const fireParticleId = api.attemptCreateMeshEntity("ParticleEmitter", {
            ...particleOpts,
            height: 1,
            width: 5,
            depth: 5,
          })

          if (fireParticleId) {
            api.setPosition(fireParticleId, pos);

            let count = 0;
            const loop = () => {
              if (++count > 5) {
                api.deleteEntity(fireParticleId);
                return;
              }

              const nearMobs = api.getEntitiesInRect(pos.map(n => n - 5), pos.map(n => n + 5));
              for (const mob of nearMobs) {
                const type = api.getEntityType(mob);
                if(type === "Mesh" || type === "Item") continue;
                
                api.applyEffect(target, "Slowness", 1000, { inbuiltLevel: 5});
                api.attemptApplyDamage({
                  eId: this.playerId,
                  hitEId: mob,
                  attemptedDmgAmt: 40,
                  withItem: this.itemName
                })
              }

              setTimeout(loop, 1000);
            }

            loop();
            deleteMyself();
          }
        },
      }
    })

    addAttackMesh<"ParticleEmitter">(
      {
        initiator: this.playerId,
        meshOpts: {
          meshType: "ParticleEmitter",
          pos: spawnPos,
          ...particleOpts
        },
        step: 2,
        velocity: [0, -1, 0],
        interval: 100,
        lifeTime: 5000,
      }
    )
  }
}