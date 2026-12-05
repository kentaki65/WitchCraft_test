import {
    setInterval, clearInterval, type IntervalId,
    setTimeout, clearTimeout, type TimeoutId,
} from "@plugins/helpers";
import type {
    MeshEntityType, MeshEntityOpts, MeshEntityPhysicsOpts,
    EntityId, PlayerId, LifeformId,
    Pos
} from "@bloxd";
import type { Vec3 } from "../types";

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
    name?: string,
    physicsOptions?: MeshEntityPhysicsOpts,
    initiatorId?: EntityId,
};

export class AttackMesh {
    mesh: EntityId
    moveIntervalId: IntervalId
    deleteTimeout: TimeoutId    

    constructor(
        readonly initiator: PlayerId,
        meshOpts: MeshEntityOpts[MeshEntityType] & OtherMeshOpts,
        public minOffset: Vec3,
        public maxOffset: Vec3,
        pos: Pos,
        public velocity: Vec3,
        rotation?: [number, number, number], //use radian
        lifeTime: number =2000,
        interval: number =100,
    ) {
        // create
        const mesh = api.attemptCreateMeshEntity(meshOpts.meshType, meshOpts, meshOpts.name, meshOpts.physicsOptions, meshOpts.initiatorId);
        
        if(mesh) {
            this.mesh = mesh;

            // set pos, rotation
            api.setPosition(this.mesh, pos);
            if(rotation) api.setEntityRotation(this.mesh, ...rotation);

            // register loop, delete
            this.moveIntervalId = setInterval(()=>{this.loop()},interval);
            this.deleteTimeout = setTimeout(()=>{this.delete()},lifeTime);
        }else {
            api.log(`Failed to create attack mesh`);
        }
    }

    delete() {
        clearInterval(this.moveIntervalId);
        clearTimeout(this.deleteTimeout);
        api.deleteMeshEntity(this.mesh);
        this.onDeleted(this);
    }

    loop() {
        // move
        const beforePos = api.getPosition(this.mesh);
        const newPos = calcPos(beforePos, this.velocity);
        api.setPosition(this.mesh, newPos);
        this.onMoved(beforePos, newPos, this);

        // attack
        const range: [Vec3, Vec3] = [
            calcPos(beforePos, this.minOffset, true),
            calcPos(beforePos, this.maxOffset),
        ]
        const hitLifeforms = api.getEntitiesInRect(...range);
        hitLifeforms.forEach(hitLifeform => {
            if(hitLifeform !== this.mesh) this.hit(hitLifeform, this)
        });
    }

    hit(hitLifeformId: LifeformId, self: AttackMesh): void {
    }

    onMoved(beforePos: Pos, newPos: Pos, self: AttackMesh): void {
    }

    onDeleted(self: AttackMesh): void {
    }
}