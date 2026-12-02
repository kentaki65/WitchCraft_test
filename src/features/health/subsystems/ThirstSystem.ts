import type * as Types from "@bloxd";
import { PlayerStates } from "../PlayerStates";
import type { ITickable } from "../SurvivalManager";
import { createInterval } from "../../../utils/loop";
import { getOffsetPosition, normalize } from "../../../utils/math";
import { Modifiable } from "../../../core/managers/Modifiable";

export interface ThirstModifier {
  isWaterDecreasing?: boolean;
}

export class ThirstSystem implements ITickable {
  private readonly playerId: Types.PlayerId;
  private readonly playerState: PlayerStates;
  private readonly modifiers = new Modifiable<ThirstModifier>();

  private readonly reach = 10;
  private readonly decreaseThirstHot: () => void;
  private readonly decreaseThirst: () => void;

  constructor(playerId: Types.PlayerId, playerState: PlayerStates) {
    this.playerId = playerId;
    this.playerState = playerState;

    this.decreaseThirst = createInterval(1200, () => this._decreaseThirst());
    this.decreaseThirstHot = createInterval(100, () => this._decreaseThirstHot());
  }

  public addModifier = (modifier: ThirstModifier): string => this.modifiers.addModifier(modifier) 
  public removeModifier =(id: string): void => this.modifiers.removeModifier(id)
  private isWaterDecreasing = (): boolean => [...this.modifiers.getModifiers()].some(n => n.isWaterDecreasing);

  private _decreaseThirst() {
    if(!this.isWaterDecreasing()) return;

    if (Math.random() < 0.5) {
      this.playerState.update("thirst", -1);
    }
  }

  //喉が早く渇き始める
  private _decreaseThirstHot() {
    if(!this.isWaterDecreasing()) return;
    if (this.playerState.get("temp") > 42 && Math.random() < 0.5) {
      this.playerState.update("thirst", -2);
    }
  }

  onPlayerAltAction() {
    const thirst = this.playerState.get("thirst");
    if (thirst >= 8) return;

    const { camPos, dir } = api.getPlayerFacingInfo(this.playerId);
    const lookDir = normalize(dir);
    if (!lookDir) return;

    for (let i = 1; i <= this.reach; i++) {
      const pos = getOffsetPosition(lookDir, camPos, i);
      const blockName = api.getBlock(pos);

      if (blockName === "Water" && !api.getBlockSolidity(pos)) {
        this.playerState.update("thirst", 1);
        api.playSound(this.playerId, "bucketFill3", 1, 1);
        break;
      }
    }
  }

  tick() {
    this.decreaseThirst();
    this.decreaseThirstHot();
  }
}