import type * as Types from "@bloxd";

import { clearInterval, type TimeoutId, clearTimeout, type IntervalId } from "@plugins/helpers";
import { asyncAnimate } from "../../core/helpers/animateHelper";
import { CustomButtonManager } from "../../core/managers/KeyManager";
import { magicButtonKeyIds } from "./magicManager";
import { type IMagicSystem } from "./IMagicSystem";
import { dot, subtractVec, type NormalizedVec3 } from "../../utils/math";
import type { Vec3 } from "../../core/types";
import type { PlayerListener } from "../../core/helpers/eventListener";
import type { PassiveEffect } from "./PassiveEffect";
import type { ISurvivalAccessor } from "../health/SurvivalManager";
import type { CooldownManager } from "../../core/managers/CoolTimeManager";

//子が絶対持ってるものは abstractで
//持ってるやつと持ってないやつがあるのは空実装にしてoverrideする

type Colors = ["white", "white", "lime", "lime", "yellow", "yellow", "orange", "orange", "red"];

export type PassiveConstructor = new (
  listener: PlayerListener,
  survival: ISurvivalAccessor,
  cooldownManager: CooldownManager,
  playerId: Types.PlayerId
) => PassiveEffect;

export type RodSettings =
  | {
    useThirdParsonView: boolean;
    canCharge: false;
    minCharge?: number;
  }
  | {
    useThirdParsonView: boolean;
    canCharge: true;
    minCharge: number;
  };

export abstract class MagicSystem<
  TSkill extends string | number | symbol = number
> implements IMagicSystem {
  protected playerId: Types.PlayerId;

  public timeoutId: TimeoutId | undefined = undefined;
  public intervalId: IntervalId | undefined = undefined;

  protected abstract readonly itemName: string;
  protected abstract readonly rodSettings: Record<TSkill, RodSettings>;
  protected abstract readonly skills: readonly TSkill[];

  protected readonly passiveClasses: readonly PassiveConstructor[] = [];
  protected passives: PassiveEffect[] = [];

  //各杖のコンストラクタ内で絶対に呼ぶ!
  public initializePassives(): void {
    this.passives = this.passiveClasses.map(
      Passive => new Passive(this.playerListener, this.survivalAccessor, this.cooldownManager, this.playerId)
    );
  }

  protected slot = 0;
  protected charging = false;
  protected chargeStart = 0;
  protected cooldown = 0;
  protected maxChargeTime = 5000;
  protected currentMode: TSkill;

  protected keyManager: CustomButtonManager;
  protected playerListener: PlayerListener;
  protected survivalAccessor: ISurvivalAccessor;
  protected cooldownManager: CooldownManager;
  protected summonedMobs: Set<Types.MobId>;

  constructor(
    playerId: Types.PlayerId,
    initialMode: TSkill,
    keyManager: CustomButtonManager,
    playerListener: PlayerListener,
    survivalAccessor: ISurvivalAccessor,
    cooldownManager: CooldownManager,
  ) {
    this.currentMode = initialMode;
    this.playerId = playerId;
    this.keyManager = keyManager;
    this.playerListener = playerListener;
    this.survivalAccessor = survivalAccessor;
    this.cooldownManager = cooldownManager;
    
    this.summonedMobs = new Set();
  }

  public deactivate(): void {
    this.cancelCharging();
    api.animateEntity(this.playerId, {
      loop: false,
      animationDurationMs: 1,
      nodeAnimations: {
        ArmRightMesh: {
          timeline: [
            {
              timeFraction: 0,
              rotation: {
                lerpMode: "catmull-rom-spline",
                point: [0, 0, 0]
              }
            },
          ]
        }
      }
    });
    this.clearTimers();

    for (const passive of this.passives) {
      passive?.deactivate()
    }
  }

  protected switchMode(): void {
    const index = this.skills.indexOf(this.currentMode);
    const nextIndex = (index + 1) % this.skills.length;
    const nextMode = this.skills[nextIndex];

    if (nextMode === undefined) return;

    this.currentMode = nextMode;

    const currentName = this.currentMode as string;

    this.keyManager.edit(
      magicButtonKeyIds.switchMagic,
      "description",
      `Change spell ${currentName}`
    );

    this.onMagicUpdated();
  }

  calcPoint(chargeTime: number): number {
    const point = Math.min(20, Math.floor(chargeTime / 250));
    return point;
  }

  calcDamage(chargeTime: number): number {
    const damage = Math.min(100, 10 + Math.floor(chargeTime / 1000) * 5);
    return damage;
  }

  protected getChargeColor(chargeTime: number): string {
    const level = Math.min(8, Math.floor(chargeTime / 500));
    const color = ["white", "white", "lime", "lime", "yellow", "yellow", "orange", "orange", "red"][level] ?? "white";
    return color ?? "white";
  }

  protected startCharging(): void {
    const rodSetting = this.rodSettings[this.currentMode];
    if (this.charging) return;

    if (!rodSetting.canCharge) {
      this.finishChargingAnimation();
      this.castSpell(this.currentMode, 0);
      return;
    }

    this.charging = true;
    this.chargeStart = api.now();
    this.onChargeStart();
    this.startChargingAnimation(rodSetting.useThirdParsonView);

    api.initiateMiddleScreenBar(this.playerId, 5000, true, 0);
    api.setClientOption(this.playerId, "runningSpeed", 2);
    api.setClientOption(this.playerId, "walkingSpeed", 2);
  }

  protected resetMovement(): void {
    api.setClientOption(this.playerId, "runningSpeed", 7);
    api.setClientOption(this.playerId, "walkingSpeed", 4);
  }

  protected startChargingAnimation(useThirdParsonView: boolean) {
    if (useThirdParsonView) {
      api.setCameraZoom(this.playerId, 1);
      api.setClientOption(this.playerId, "cameraPositionOffset", [0, 1, 0]);
    }

    asyncAnimate(this.playerId, {
      loop: false,
      animationDurationMs: 800,
      nodeAnimations: {
        ArmRightMesh: {
          timeline: [
            {
              timeFraction: 0,
              rotation: {
                lerpMode: "catmull-rom-spline",
                point: [0, 0, 0]
              }
            },
            {
              timeFraction: 0.6,
              rotation: {
                lerpMode: "catmull-rom-spline",
                point: [-0.8, 0.5, -0.3]
              }
            },
            {
              timeFraction: 1,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 甲を合わせる
                point: [-1.2, 0.8, -0.5]
              }
            }
          ]
        },

        ArmLeftMesh: {
          timeline: [
            {
              timeFraction: 0,
              rotation: {
                lerpMode: "catmull-rom-spline",
                point: [0, 0, 0]
              }
            },
            {
              timeFraction: 0.6,
              rotation: {
                lerpMode: "catmull-rom-spline",
                point: [-0.8, -0.5, 0.3]
              }
            },
            {
              timeFraction: 1,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 甲を合わせる
                point: [-1.2, -0.8, 0.5]
              }
            }
          ]
        }
      }
    }).then(() => {
      this.duringChargeAnimation()
    })
  }

  protected duringChargeAnimation() {
    api.animateEntity(this.playerId, {
      loop: true,
      animationDurationMs: 1200,
      nodeAnimations: {
        ArmRightMesh: {
          timeline: [
            {
              timeFraction: 0,
              rotation: {
                lerpMode: "catmull-rom-spline",
                point: [-1.2, 0.8, -0.5]
              }
            },
            {
              timeFraction: 0.25,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 右手：上
                point: [-1.0, 0.8, -0.5]
              }
            },
            {
              timeFraction: 0.5,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 右手：下
                point: [-1.4, 0.8, -0.5]
              }
            },
            {
              timeFraction: 0.75,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 右手：上
                point: [-1.0, 0.8, -0.5]
              }
            },
            {
              timeFraction: 1,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 右手：下
                point: [-1.4, 0.8, -0.5]
              }
            }
          ]
        },

        ArmLeftMesh: {
          timeline: [
            {
              timeFraction: 0,
              rotation: {
                lerpMode: "catmull-rom-spline",
                point: [-1.2, -0.8, 0.5]
              }
            },
            {
              timeFraction: 0.25,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 左手：下
                point: [-1.4, -0.8, 0.5]
              }
            },
            {
              timeFraction: 0.5,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 左手：上
                point: [-1.0, -0.8, 0.5]
              }
            },
            {
              timeFraction: 0.75,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 左手：下
                point: [-1.4, -0.8, 0.5]
              }
            },
            {
              timeFraction: 1,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 左手：上
                point: [-1.0, -0.8, 0.5]
              }
            }
          ]
        }
      }
    });
  }

  protected finishChargingAnimation() {
    asyncAnimate(this.playerId, {
      loop: false,
      animationDurationMs: 1200,
      nodeAnimations: {
        ArmRightMesh: {
          timeline: [
            {
              timeFraction: 0,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 溜めた状態
                point: [-1.3, 0.8, -0.5]
              }
            },
            {
              timeFraction: 0.25,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 一瞬引いて力を溜める
                point: [-1.6, 0.9, -0.6]
              }
            },
            {
              timeFraction: 0.5,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 一気に前へ振り出す
                point: [-2.4, 0.2, -0.7]
              }
            },
            {
              timeFraction: 0.7,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 魔法を撃ち出した状態
                point: [-2.8, 0.0, -0.8]
              }
            },
            {
              timeFraction: 1,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 反動で少し戻す
                point: [-2.5, 0.1, -0.7]
              }
            }
          ]
        },

        ArmLeftMesh: {
          timeline: [
            {
              timeFraction: 0,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 溜めた状態
                point: [-1.3, -0.8, 0.5]
              }
            },
            {
              timeFraction: 0.25,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 一瞬引いて力を溜める
                point: [-1.6, -0.9, 0.6]
              }
            },
            {
              timeFraction: 0.5,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 一気に前へ振り出す
                point: [-2.4, -0.2, 0.7]
              }
            },
            {
              timeFraction: 0.7,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 魔法を撃ち出した状態
                point: [-2.8, 0.0, 0.8]
              }
            },
            {
              timeFraction: 1,
              rotation: {
                lerpMode: "catmull-rom-spline",
                // 反動で少し戻す
                point: [-2.5, -0.1, 0.7]
              }
            }
          ]
        }
      }
    }).then(() => {
      if (this.rodSettings[this.currentMode].useThirdParsonView) {
        api.setCameraZoom(this.playerId, 0);
        api.setClientOptionToDefault(this.playerId, "cameraPositionOffset");
      }
    })
  }

  protected diffCharging(): number {
    return api.now() - this.chargeStart;
  }

  protected clearTimers(): void {
    if (this.timeoutId) clearTimeout(this.timeoutId);
    if (this.intervalId) clearInterval(this.intervalId);
  }

  protected stopCharging(): number | undefined {
    if (!this.charging) return undefined;

    this.charging = false;
    this.resetMovement();
    this.finishChargingAnimation();
    return this.diffCharging();
  }

  public cancelCharging(): void {
    if (!this.charging) return;

    this.charging = false;
    api.removeMiddleScreenBar(this.playerId);
    this.resetMovement();
  }

  public onEquip(): void {
    api.setClientOption(
      this.playerId,
      "touchscreenActionButton",
      [{ icon: this.itemName }]
    );

    for (const passive of this.passives) {
      passive?.activate()
    }
  }

  public getNextSpellName(): string {
    const index = this.skills.indexOf(this.currentMode);
    const nextIndex = (index + 1) % this.skills.length;

    return this.skills[nextIndex] as string;
  }

  public getMobsInSight(
    playerPos: Vec3,
    dir: NormalizedVec3,
    maxDistance: number,
    maxDetectionRadius: number = 2,
    exclude: Set<Types.MobId> | null = this.summonedMobs,
  ): Types.MobId[] {

    const entities = api.getEntitiesInRect(
      playerPos.map(n => n - maxDistance),
      playerPos.map(n => n + maxDistance)
    );

    return entities.filter(id => {
      if (id === this.playerId) return false;

      const mobPos = api.getPosition(id);
      const toMob = subtractVec(mobPos, playerPos);
      const forwardDist = dot(toMob, dir);

      if (forwardDist < 0 || forwardDist > maxDistance) return false;

      const projected = dir.map(n => n * forwardDist) as Vec3;
      const lateral = subtractVec(toMob, projected);
      const lateralDist = Math.sqrt(dot(lateral, lateral));

      return lateralDist <= maxDetectionRadius;
    }).filter(id => !exclude || !exclude.has(id));
  }

  public onPlayerDeath(): void {
    this.cancelCharging();
    this.clearTimers();
    this.cooldown = api.now();
  }

  onMagicUpdated(): void { };

  onPlayerPressedButton(buttonId: string): void {
    if (buttonId === magicButtonKeyIds.switchMagic) this.switchMode();
  }

  onPlayerClick(wasAltClick: boolean): void {
    this.startCharging();
  }

  onPlayerClickUp(): void {
    const chargeTime = this.stopCharging();
    if (chargeTime === undefined || chargeTime < (this.rodSettings[this.currentMode]?.minCharge || 0)) return;

    this.castSpell(this.currentMode, chargeTime);
  }

  onPlayerAltAction(): void {
    this.startCharging();
  }

  onTouchscreenActionButton(playerId: Types.PlayerId, touchDown: boolean): void {
    if (touchDown) {
      this.startCharging();
    } else {
      const chargeTime = this.stopCharging();
      if (chargeTime === undefined || chargeTime < (this.rodSettings[this.currentMode]?.minCharge || 0)) return;

      this.castSpell(this.currentMode, chargeTime);
    }
  }

  tick(): void {
    this.passives.forEach(passive => passive.tick());
    
    if (!this.charging) return;
    if (!this.rodSettings[this.currentMode].canCharge) return;

    const chargeTime = this.diffCharging();
    const color = this.getChargeColor(chargeTime);

    this.onChargeTick(chargeTime);

    api.shakePlayerCamera(this.playerId, chargeTime / 1e5, 50);
    api.sendFlyingMiddleMessage(this.playerId, [
      { icon: `fa-solid fa-crosshairs`, style: { color, opacity: 0.3 } },
      { str: `\n`.repeat(3) }
    ], 0, 100)

    if (chargeTime > this.maxChargeTime) {
      this.castSpell(this.currentMode, chargeTime);

      this.chargeStart = api.now();
      api.initiateMiddleScreenBar(this.playerId, this.maxChargeTime, true, 0)
      api.setClientOption(this.playerId, `runningSpeed`, 2);
      api.setClientOption(this.playerId, `walkingSpeed`, 2);
    }
  }

  //Hooks
  protected onChargeStart(): void {}
  protected onChargeTick(chargeTime: number): void {}

  protected abstract castSpell(mode: TSkill, chargeTime: number): void;
}