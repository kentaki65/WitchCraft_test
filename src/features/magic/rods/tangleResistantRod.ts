import { setTimeout, type TimeoutId } from "@plugins/helpers";
import type { EntityId } from "@bloxd";
import { addAttackMesh } from "../../../core/helpers/attackMeshHelper";
import type { Vec3 } from "../../../core/types";
import { getOffsetPosition, normalize } from "../../../utils/math";
import { MagicSystem, type RodSettings } from "../magicSystem";

export enum TangleResistantRodSkillNames {
  shockwave = "衝撃波",
  airSlash = "エア・スラッシュ",
  //downforce = "ダウンフォース",
}

// ### 最古の杖職人の杖
// - 衝撃波　全方位に衝撃を放つ。くらった相手は一秒スタンとダメ
// - エア・スラッシュ　前方へ空気でできた大きな刃を放つ。高火力
// - ダウンフォース　前方のエンティティ一体を下方向へ押し付ける。対象はダメージと2ブロック下に埋まる

export class TangleResistantRod extends MagicSystem<TangleResistantRodSkillNames> {
  protected override itemName: string = "Tangle Resistant Rod";
  protected override rodSettings: Record<TangleResistantRodSkillNames, RodSettings> = {
    [TangleResistantRodSkillNames.shockwave]: {
      useThirdParsonView: false,
      canCharge: false
    },
    //押してるときに出す
    [TangleResistantRodSkillNames.airSlash]: {
      useThirdParsonView: true,
      canCharge: true,
      minCharge: 1000
    },
    // [TangleResistantRodSkillNames.downforce]: {
    //   useThirdParsonView: true,
    //   canCharge: true,
    //   minCharge: 500
    // },
  };
  protected override skills: readonly TangleResistantRodSkillNames[] = [
    TangleResistantRodSkillNames.shockwave,
    TangleResistantRodSkillNames.airSlash,
    //TangleResistantRodSkillNames.downforce,
  ];

  protected override castSpell(mode: TangleResistantRodSkillNames, chargeTime: number): void {
    switch (mode) {
      case TangleResistantRodSkillNames.shockwave: {
        this.castFirstSpell(chargeTime);
        break;
      }
      case TangleResistantRodSkillNames.airSlash: {
        this.castSecondSpell(chargeTime);
        break;
      }
    }
  }

  //衝撃波　全方位に衝撃を放つ。くらった相手は一秒スタンとダメ
  private castFirstSpell(chargeTime: number) {
    const pos = api.getPosition(this.playerId);
    const dir = api.getPlayerFacingInfo(this.playerId).dir;

    const normalizedVec = normalize([dir[0], 0, dir[2]]);
    if (!normalizedVec) return;

    const directions: Vec3[] = Array.from({ length: 6 }, (_, i) => {
      const angle = i * Math.PI / 3;

      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      return [
        normalizedVec[0] * cos - normalizedVec[2] * sin,
        0,
        normalizedVec[0] * sin + normalizedVec[2] * cos
      ];
    });

    const lifeTime = chargeTime * 2;
    const interval = 100;

    directions.forEach(vec => {
      //TODO ブーメランを回転させる
      //const eulerZ = Math.atan2(vec[2], vec[0]) + 3 * Math.PI / 4;

      addAttackMesh<"BloxdBlock">({
        initiator: this.playerId,
        meshOpts: {
          meshType: "BloxdBlock",
          blockName: "Iron Boomerang",
          size: 1,
          pos: getOffsetPosition(vec, pos, 1),
          rotation: [90, 0, 0]
        },
        minOffset: [2.5, 1, 2.5],
        maxOffset: [2.5, 1, 2.5],
        velocity: vec,
        interval, lifeTime,
        events: {
          onHit: (meshId, target, deleteMyself) => {
            try {
              api.applyEffect(target, "Slowness", 10000, { inbuiltLevel: 2 });
              api.attemptApplyDamage({ eId: this.playerId, hitEId: target, attemptedDmgAmt: 10, withItem: this.itemName });
              deleteMyself();
            } catch (e: any) { }
          }
        }
      })
    })
  }

  //エア・スラッシュ　前方へ空気でできた大きな刃を放つ。高火力
  //TODO: 演出を仕上げたい
  private castSecondSpell(chargeTime: number) {
    const pos = api.getPosition(this.playerId);
    const dir = api.getPlayerFacingInfo(this.playerId).dir;

    const normalizeVec = normalize(dir);
    if (!normalizeVec) return;

    addAttackMesh({
      initiator: this.playerId,
      meshOpts: {
        meshType: "BloxdBlock",
        blockName: "Diamond Boomerang",
        pos: getOffsetPosition(normalizeVec, pos, 1),
        rotation: [90, 0, 0],
        size: 1,
      },
      minOffset: [2.5, 1, 2.5],
      maxOffset: [2.5, 1, 2.5],
      velocity: normalizeVec, 
      interval: 100,
      lifeTime: chargeTime * 2,
      events: {
        onHit: (_, target, deleteMyself) => {
          try {
            api.attemptApplyDamage({ eId: this.playerId, hitEId: target, attemptedDmgAmt: 20, withItem: this.itemName });
            deleteMyself();
          } catch (e: any) { }
        }        
      }
    })
  }
}