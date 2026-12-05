import { MagicSystem, type PassiveConstructor, type RodSettings } from "../magicSystem";
import { setTimeout, setInterval, clearInterval, type IntervalId } from "@plugins/helpers";

export enum LuckyRodSkillNames {
  magicOverload = "魔力微暴走",
  plantOfResentment = "怨嗟の植物",
  byMyOwnHand = "自らの手で"
}

export class LuckyRod extends MagicSystem<LuckyRodSkillNames> {
  protected override itemName: string = "Lucky Rod";

  protected override rodSettings: Record<LuckyRodSkillNames, RodSettings> = {
    [LuckyRodSkillNames.magicOverload]: {
      useThirdParsonView: false,
      canCharge: false,
    },
    [LuckyRodSkillNames.plantOfResentment]: {
      useThirdParsonView: true,
      canCharge: true, minCharge: 1000
    },
    [LuckyRodSkillNames.byMyOwnHand]: {
      canCharge: false,
      useThirdParsonView: false,
    }
  };

  protected override skills: readonly LuckyRodSkillNames[] = [
    LuckyRodSkillNames.magicOverload,
    LuckyRodSkillNames.plantOfResentment,
    LuckyRodSkillNames.byMyOwnHand
  ];

  protected override passiveClasses: readonly PassiveConstructor[] = [];
  protected override castSpell(mode: LuckyRodSkillNames, chargeTime: number): void {
    switch (mode) {
      case LuckyRodSkillNames.magicOverload:
        this.castFirstSpell(chargeTime);
        break;
      case LuckyRodSkillNames.plantOfResentment:
        //処理
        break;
      case LuckyRodSkillNames.byMyOwnHand:
        this.castThirdSpell();
        break;
    }
  }

  //魔力微暴走　効果時間は短いが、かなりのスピード上昇と攻撃力上昇をもたらす。効果が切れた後、鈍足とダメージを受ける
  private castFirstSpell(chargeTime: number) {
    // TODO レベルに応じて動的に変える
    const duration = 10000;
    const damage = 20;
    const level = 4;

    api.applyEffect(this.playerId, "Speed", duration, { inbuiltLevel: level });
    api.applyEffect(this.playerId, "Damage", duration, { inbuiltLevel: level });

    const check = () => {
      const effects = api.getEffects(this.playerId);
      if (effects.includes("Damage") || effects.includes("Speed")) {
        setTimeout(check, 100, this.playerId);
        return;
      }

      api.applyEffect(this.playerId, "Slowness", duration, { inbuiltLevel: level });

      api.attemptApplyDamage({
        eId: this.playerId,
        hitEId: this.playerId,
        attemptedDmgAmt: damage,
        withItem: this.itemName
      });
    };

    setTimeout(check, duration, this.playerId);
  }

  //怨嗟の植物　前方の広い範囲が対象。下から木の枝が発生し突き上げる
  private castSecondSpell(chargeTime: number) {

  }

  //杖が剣になり、杖自体の攻撃力が上がる。
  //違うスペルに切り替えるまでこの効果は継続する。使用時、HPと魔力（あるのか知らんけど）を消費し続ける。魔力が切れた場合、HPの減りが二倍になる。

  private isSwordMode = false;
  private effectIntervalId: IntervalId | undefined;

  private readonly swordMetadata = {
    damage: 20,
    displayName: "侵蝕の魔剣",
    description: "違うスペルに切り替えるまでこの効果は継続する。使用時、HPと魔力を消費し続ける"
  };

  private castThirdSpell() {
    // 既に剣モードなら何もしない
    if (this.isSwordMode) return;

    this.isSwordMode = true;

    api.setItemStat(this.playerId, this.itemName, "damage", this.swordMetadata.damage);
    api.setItemStat(this.playerId, this.itemName, "displayName", this.swordMetadata.displayName);
    api.setItemStat(this.playerId, this.itemName, "description", this.swordMetadata.description);

    const applySwordEffect = () => {
      if (!this.isSwordMode) return;

      api.applyEffect(this.playerId, "Damage", 5000, { inbuiltLevel: 4 });

      // TODO 魔力を減らす
      // TODO HPを消費する
      // TODO 攻撃命中時の演出
    };

    applySwordEffect();
    this.effectIntervalId = setInterval(applySwordEffect, 5000);
  }

  override onMagicUpdated(): void {
    this.isSwordMode = false;

    try {
      if (this.effectIntervalId !== undefined) {
        api.log("clearinterval", this.effectIntervalId);
        clearInterval(this.effectIntervalId);
        this.effectIntervalId = undefined;
      }

      const initial = api.getInitialItemMetadata(this.itemName);

      api.setItemStat(this.playerId, this.itemName, "damage", initial.damage);
      api.setItemStat(this.playerId, this.itemName, "displayName", initial.displayName);
      api.setItemStat(this.playerId, this.itemName, "description", initial.description);
    } catch (e: unknown) {
      api.log(e instanceof Error ? e.message : String(e));
    }
  }

  override tick(): void {
    if (!this.isSwordMode) super.tick();
  }

  override onPlayerClick(wasAltClick: boolean): void {
    if (!this.isSwordMode) super.onPlayerClick(wasAltClick);
  }

  override onPlayerClickUp(): void {
    if (!this.isSwordMode) super.onPlayerClickUp();
  }
}