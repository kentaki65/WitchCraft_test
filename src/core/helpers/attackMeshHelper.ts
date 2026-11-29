import { setInterval, setTimeout } from "@plugins/helpers";
import {
    type MeshEntityOpts, 
    type MeshEntityType, 
    type MeshEntityPhysicsOpts, 
    type EntityId, 
    type Pos,
    type PlayerId,
    type LifeformId,
    type PlayerAttemptDamageOtherPlayerOpts,
} from "@bloxd";


const degToRad = (deg: number) => deg * (Math.PI / 180);
const calcPos = (pos1: Pos, pos2: Pos, minus?: boolean,): Pos => {
    const sign = minus ? -1 : 1;
    return [
        pos1[0] + pos2[0] * sign,
        pos1[1] + pos2[1] * sign,
        pos1[2] + pos2[2] * sign,
    ];
}

type OtherMeshOpts = {
    meshType: MeshEntityType,
    pos: Pos,
    rotation?: [number,number,number], //use Deg
    name?: string,
    physicsOptions?: MeshEntityPhysicsOpts, 
    initiatorId?: EntityId,
};

export function addAttackMesh (
    initiator: PlayerId,
    meshOpts: MeshEntityOpts[MeshEntityType],
    meshOtherOpts: OtherMeshOpts,
    minOffset: [number,number,number],
    maxOffset: [number,number,number],
    velocity: [number,number,number],
    interval: number,
    lifeTime: number,
    damageOpts?: Partial<PlayerAttemptDamageOtherPlayerOpts>,
    events?: {
        onCreateMesh?: (meshId: EntityId,initiator: PlayerId)=>void,
        onHit?: (meshId: EntityId,target: LifeformId,initiator: PlayerId)=>void,
        onMove?: (meshId: EntityId,initiator: PlayerId)=>void,
        onDelete?: (meshId: EntityId,initiator: PlayerId)=>void,
    }
) {
    const meshId = api.attemptCreateMeshEntity(meshOtherOpts.meshType,meshOpts,meshOtherOpts.name,meshOtherOpts.physicsOptions,meshOtherOpts.initiatorId);

    if(meshId) {
        events?.onCreateMesh?.(meshId,initiator);

        // setup
        api.setPosition(meshId,meshOtherOpts.pos);
        if(meshOtherOpts.rotation) api.setEntityRotation(meshId,degToRad(meshOtherOpts.rotation[0]),degToRad(meshOtherOpts.rotation[1]),degToRad(meshOtherOpts.rotation[2]));

        // move + damage
        const intervalId = setInterval(() => {
            const pos = api.getPosition(meshId);
            api.setPosition(meshId,calcPos(pos,velocity));
            events?.onMove?.(meshId,initiator);

            api.getEntitiesInRect(
                calcPos(pos,minOffset,true),
                calcPos(pos,maxOffset),
            ).forEach(eId=>{
                if(meshId !== eId) {
                    events?.onHit?.(meshId,eId,initiator);
                    try{
                        const defaultDmgOpts = {
                            eId: initiator,
                            hitEId: eId,
                            withItem: "Wood Spear",
                            attemptedDmgAmt: 5,
                            showCritParticles: true,
                            attackDir: calcPos(api.getPosition(eId),pos,true),
                        }
                        api.attemptApplyDamage(Object.assign(defaultDmgOpts,damageOpts ?? {}));
                    }catch(e) {
                    }
                }
            });
        },interval)
    
        // delete
        setTimeout(()=>{
            clearInterval(intervalId);
            api.deleteMeshEntity(meshId);
            events?.onDelete?.(meshId,initiator);
        },lifeTime);

    }else {
        api.log(`Failed to create attack mesh`);
    }
}
