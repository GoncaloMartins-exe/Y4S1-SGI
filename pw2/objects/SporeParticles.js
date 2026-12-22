import * as THREE from 'three';
import { objectFade } from '../lighting/DistanceFade.js';

const _camera = new THREE.Vector3();
let sharedSporeTexture = null;
const SPORE_OPACITY = 0.95;

/** A small, camera-culled cloud of spores emitted by one mushroom. */
class SporeParticles extends THREE.Object3D {
    /**
     * @param {THREE.Vector3} sourcePosition Local position above the mushroom cap.
     * @param {Object} options
     * @param {number} options.count Number of spores in this emitter.
     * @param {number} options.maxDistance Maximum visible distance from the camera.
     */
    constructor(sourcePosition, { count = 15, maxDistance = 48, maxHeight = 3, fadeStart = 2.3 } = {}) {
        super();
        this.count = count;
        this.maxDistance = maxDistance;
        this.maxHeight = maxHeight;
        this.fadeStart = Math.min(fadeStart, maxHeight);
        this.position.copy(sourcePosition);
        this.worldPosition = new THREE.Vector3();

        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        this.velocities = new Float32Array(count * 3);

        for (let i = 0; i < count; i++) this.resetSpore(i, true, positions, colors);

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 1.2);

        this.material = new THREE.PointsMaterial({
            color: 0xffffff,
            vertexColors: true,
            map: getSporeTexture(),
            size: 0.08,
            sizeAttenuation: true,
            transparent: true,
            opacity: SPORE_OPACITY,
            alphaTest: 0.02,
            depthTest: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        this.points = new THREE.Points(geometry, this.material);
        this.points.frustumCulled = false;
        // Water is rendered at order 2; retain the depth test but draw spores after it.
        this.points.renderOrder = 3;
        this.add(this.points);
    }

    resetSpore(index, stagger = false, positions = this.points?.geometry.attributes.position.array,
        colors = this.points?.geometry.attributes.color.array) {
        const i3 = index * 3;
        const vx = (Math.random() - 0.5) * 0.1;
        const vy = 0.1 + Math.random() * 0.08;
        const vz = (Math.random() - 0.5) * 0.1;
        const y = stagger ? Math.random() * this.maxHeight * 0.55 : 0.02;

        this.velocities[i3] = vx;
        this.velocities[i3 + 1] = vy;
        this.velocities[i3 + 2] = vz;
        positions[i3] = (Math.random() - 0.5) * 0.08;
        positions[i3 + 1] = y;
        positions[i3 + 2] = (Math.random() - 0.5) * 0.08;
        const fade = this.getHeightFade(y);
        colors[i3] = colors[i3 + 1] = colors[i3 + 2] = fade;
    }

    /** Advances spores by delta seconds and skips simulation when the source is distant. */
    update(delta, camera) {
        if (camera) {
            this.getWorldPosition(this.worldPosition);
            camera.getWorldPosition(_camera);
            const distance = this.worldPosition.distanceTo(_camera);
            if (distance > this.maxDistance) {
                this.visible = false;
                return;
            }
            // far away the spores fade out together with the mushroom (each emitter has its own material)
            this.material.opacity = SPORE_OPACITY * objectFade(distance);
        }

        this.visible = true;
        const step = Math.min(Math.max(delta, 0), 0.1);
        if (step === 0) return;
        const positions = this.points.geometry.attributes.position.array;
        const colors = this.points.geometry.attributes.color.array;
        for (let i = 0; i < this.count; i++) {
            const i3 = i * 3;
            positions[i3] += this.velocities[i3] * step;
            positions[i3 + 1] += this.velocities[i3 + 1] * step;
            positions[i3 + 2] += this.velocities[i3 + 2] * step;

            if (positions[i3 + 1] >= this.maxHeight) {
                this.resetSpore(i, false, positions, colors);
                continue;
            }

            const fade = this.getHeightFade(positions[i3 + 1]);
            colors[i3] = colors[i3 + 1] = colors[i3 + 2] = fade;
        }
        this.points.geometry.attributes.position.needsUpdate = true;
        this.points.geometry.attributes.color.needsUpdate = true;
    }

    getHeightFade(height) {
        const progress = THREE.MathUtils.clamp(
            (height - this.fadeStart) / (this.maxHeight - this.fadeStart),
            0,
            1
        );
        return 1 - progress * progress * (3 - 2 * progress);
    }
}

function getSporeTexture() {
    if (sharedSporeTexture) return sharedSporeTexture;

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const context = canvas.getContext('2d');
    const gradient = context.createRadialGradient(16, 16, 1, 16, 16, 15);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.35, 'rgba(240,255,220,0.95)');
    gradient.addColorStop(0.75, 'rgba(200,255,180,0.28)');
    gradient.addColorStop(1, 'rgba(200,255,180,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 32, 32);

    sharedSporeTexture = new THREE.CanvasTexture(canvas);
    sharedSporeTexture.colorSpace = THREE.SRGBColorSpace;
    sharedSporeTexture.needsUpdate = true;
    return sharedSporeTexture;
}

export { SporeParticles };
