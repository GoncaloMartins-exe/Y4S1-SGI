import * as THREE from 'three';
import { LOG_HIGH_SEGMENTS, LOG_MID_SEGMENTS } from '../MyConstants.js';

class Log extends THREE.Object3D {
    constructor({ radius = 0.2, length = 2, color = "#664507" } = {}) {
        super();

        this.radius = radius;
        this.length = length;
        this.color = color;

        this.material = new THREE.MeshPhongMaterial({ color: this.color });

        const geometry = createLogGeometry(this.radius, this.length, LOG_HIGH_SEGMENTS);
        this.mesh = new THREE.Mesh(geometry, this.material);
        this.mesh.rotation.z = Math.PI / 2;
        this.mesh.position.y = this.radius;
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;

        this.add(this.mesh);
    }
}

class LogMidPoly extends THREE.Object3D {
    constructor({ radius = 0.2, length = 2, color = "#664507" } = {}) {
        super();

        this.radius = radius;
        this.length = length;
        this.color = color;

        this.material = new THREE.MeshLambertMaterial({ 
            color: this.color, 
            flatShading: true 
        });

        const geometry = createLogGeometry(this.radius, this.length, LOG_MID_SEGMENTS);
        this.mesh = new THREE.Mesh(geometry, this.material);
        this.mesh.rotation.z = Math.PI / 2;
        this.mesh.position.y = this.radius;
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;

        this.add(this.mesh);
    }
}

function createLogGeometry(radius, length, segments) {
    const geometry = new THREE.CylinderGeometry(radius, radius, length, segments);
    const uv = geometry.attributes.uv;
    const zoom = 0.85;

    // Keep the cap's circular UV layout centered while cropping its outer edge.
    for (const group of geometry.groups) {
        if (group.materialIndex === 0) continue;

        for (let vertex = group.start; vertex < group.start + group.count; vertex++) {
            const u = uv.getX(vertex);
            const v = uv.getY(vertex);
            uv.setXY(vertex, 0.5 + (u - 0.5) * zoom, 0.5 + (v - 0.5) * zoom);
        }
    }

    uv.needsUpdate = true;
    return geometry;
}

class LogLowPoly extends THREE.Object3D {
    constructor({ radius = 0.2, length = 2, color = "#664507" } = {}) {
        super();

        this.radius = radius;
        this.length = length;
        this.color = color;

        this.material = new THREE.MeshLambertMaterial({ color: this.color });

        const geometry = new THREE.BoxGeometry(this.radius * 2, this.length, this.radius * 2);
        this.mesh = new THREE.Mesh(geometry, this.material);
        this.mesh.rotation.z = Math.PI / 2;
        this.mesh.position.y = this.radius;
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;

        this.add(this.mesh);
    }
}

export { Log, LogMidPoly, LogLowPoly };
