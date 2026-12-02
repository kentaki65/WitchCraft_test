import { setInterval, setTimeout, clearInterval } from "@plugins/helpers";
import type {
    MeshEntityOpts,
    MeshEntityType,
    MeshEntityPhysicsOpts,
    EntityId, PlayerId, LifeformId,
    //PlayerAttemptDamageOtherPlayerOpts,
} from "@bloxd";
import type { Vec3 } from "../types";

//const degToRad = (deg: number) => deg * (Math.PI / 180);
const calcPos = (pos1: Vec3, pos2: Vec3, minus?: boolean,): Vec3 => {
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

export function addAttackMesh(
    initiator: PlayerId,
    meshOpts: MeshEntityOpts[MeshEntityType] & OtherMeshOpts,
    minOffset: Vec3,
    maxOffset: Vec3,
    velocity: Vec3,
    interval: number,
    lifeTime: number,
    //damageOpts?: Partial<PlayerAttemptDamageOtherPlayerOpts>,
    events?: {
        onCreateMesh?: (meshId: EntityId, initiator: PlayerId) => void,
        onHit?: (meshId: EntityId, target: LifeformId, initiator: PlayerId) => void,
        onMove?: (meshId: EntityId, initiator: PlayerId) => void,
        onDelete?: (meshId: EntityId, initiator: PlayerId) => void,
    }
) {
    const meshId = api.attemptCreateMeshEntity(meshOpts.meshType, meshOpts, meshOpts.name, meshOpts.physicsOptions, meshOpts.initiatorId);
    if (meshId) {
        events?.onCreateMesh?.(meshId, initiator);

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
        const intervalId = setInterval(() => {
            const pos = api.getPosition(meshId);
            api.setPosition(meshId, calcPos(pos, velocity));
            events?.onMove?.(meshId, initiator);

            const range: [Vec3, Vec3] = [
                calcPos(pos, minOffset, true),
                calcPos(pos, maxOffset),
            ]

            const mobs = api.getEntitiesInRect(...range);

            mobs.forEach(eId => {
                if (meshId !== eId) {
                    events?.onHit?.(meshId, eId, initiator);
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
            api.deleteMeshEntity(meshId);
            events?.onDelete?.(meshId, initiator);
        }, lifeTime);

    } else {
        api.log(`Failed to create attack mesh`);
    }
}
