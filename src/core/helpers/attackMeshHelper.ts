import { setInterval, setTimeout, clearInterval, type IntervalId } from "@plugins/helpers";
import type {
    MeshEntityOpts,
    MeshEntityType,
    MeshEntityPhysicsOpts,
    EntityId, PlayerId, LifeformId,
    //PlayerAttemptDamageOtherPlayerOpts,
} from "@bloxd";
import type { Vec3 } from "../types";
import { multiplyVec } from "../../utils/math";

//const degToRad = (deg: number) => deg * (Math.PI / 180);
const calcPos = (pos1: Vec3, pos2: Vec3, minus?: boolean): Vec3 => {
    const sign = minus ? -1 : 1;
    return [
        pos1[0] + pos2[0] * sign,
        pos1[1] + pos2[1] * sign,
        pos1[2] + pos2[2] * sign,
    ];
}

type OtherMeshOpts = {
    meshType: MeshEntityType,
    pos: Vec3,
    rotation?: [number, number, number], //use radian
    name?: string,
    physicsOptions?: MeshEntityPhysicsOpts,
    initiatorId?: EntityId,
};

export interface AddAttackMeshOptions<T extends MeshEntityType> {
    initiator: PlayerId;
    meshOpts: MeshEntityOpts[T] & OtherMeshOpts;

    step?: number;
    minOffset?: Vec3;
    maxOffset?: Vec3;
    velocity: Vec3;

    interval: number;
    lifeTime: number;

    events?: Partial<{
        onCreateMesh: (
            meshId: EntityId,
            deleteMyself: () => void
        ) => void;

        onHit: (
            meshId: EntityId,
            target: LifeformId,
            deleteMyself: () => void
        ) => void;

        onMove: (
            meshId: EntityId,
            deleteMyself: () => void
        ) => void;

        onDelete: (
            meshId: EntityId,
        ) => void;
    }>;
}

export function addAttackMesh<T extends MeshEntityType>(
    options: AddAttackMeshOptions<T>
) {
    const { meshOpts, step, minOffset = [0, 0, 0], maxOffset = [0, 0, 0], velocity, interval, lifeTime, events } = options;

    const meshId = api.attemptCreateMeshEntity(meshOpts.meshType, meshOpts, meshOpts.name, meshOpts.physicsOptions, meshOpts.initiatorId);
    if (meshId) {
        let deleted = false;
        let intervalId: IntervalId;

        const deleteMyself = () => {
            if (deleted) return;
            deleted = true;

            clearInterval(intervalId);
            api.deleteMeshEntity(meshId);
            events?.onDelete?.(meshId);
        };

        events?.onCreateMesh?.(meshId, deleteMyself);

        // setup
        api.setPosition(meshId, meshOpts.pos);
        if (meshOpts.rotation) {
            api.setEntityRotation(meshId, ...meshOpts.rotation);

            //api.setEntityRotation(meshId,                 
            // degToRad(meshOpts.rotation[0]), 
            // degToRad(meshOpts.rotation[1]), 
            // degToRad(meshOpts.rotation[2])
            //)
        };

        // move + damage
        intervalId = setInterval(() => {
            const pos = api.getPosition(meshId);
            let moveVelocity = velocity;

            if (step !== undefined) {
                const distance = Math.sqrt(velocity.map(n => n ** 2).reduce((a, b) => a + b));

                if (distance > step && distance > 0) {
                    const ratio = step / distance;
                    moveVelocity = multiplyVec(velocity, ratio)
                }
            }

            const nextPos = calcPos(pos, moveVelocity);

            api.setPosition(meshId, nextPos);
            events?.onMove?.(meshId, deleteMyself);

            const range: [Vec3, Vec3] = [
                calcPos(nextPos, minOffset, true),
                calcPos(nextPos, maxOffset),
            ]
            
            const mobs = api.getEntitiesInRect(...range);

            mobs.forEach(eId => {
                if (meshId !== eId) {
                    events?.onHit?.(meshId, eId, deleteMyself);
                    // try {
                    //     const defaultDmgOpts = {
                    //         eId: initiator,
                    //         hitEId: eId,
                    //         withItem: "Wood Spear",
                    //         attemptedDmgAmt: 5,
                    //         showCritParticles: true,
                    //         attackDir: calcPos(api.getPosition(eId), pos, true),
                    //     }
                    //     api.attemptApplyDamage(Object.assign(defaultDmgOpts, damageOpts ?? {}));
                    // } catch (e) {}
                }
            });
        }, interval)

        // delete
        setTimeout(() => {
            clearInterval(intervalId);
            if (!deleted) {
                api.deleteMeshEntity(meshId);
                events?.onDelete?.(meshId);
            }
        }, lifeTime);

    } else {
        api.log(`Failed to create attack mesh`);
    }
}
