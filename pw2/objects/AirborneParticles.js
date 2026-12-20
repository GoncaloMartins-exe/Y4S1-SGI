import * as THREE from 'three';

const FADE_IN_HEIGHT = 1.5;
const FADE_OUT_HEIGHT = 0.5;

class AirborneParticles extends THREE.Object3D {

    /**
     * luminous pollen that falls slowly from the canopy to the forest floor
     * @param {Object} options
     * @param {number} options.count        number of particles
     * @param {number} options.width        horizontal area width (X axis)
     * @param {number} options.depth        horizontal area depth (Z axis)
     * @param {number} options.height       height above the ground where the particles start to fall
     * @param {Terrain} options.terrain     terrain used as the forest floor
     * @param {number} options.size         particle size
     * @param {string|number} options.color particle color
     * @param {number} options.opacity      particle transparency
     * @param {number} options.minSpeed     slowest fall, in units per second
     * @param {number} options.maxSpeed     fastest fall, in units per second
     * @param {number} options.maxDistance  maximum camera distance at which a particle is visible
     */
    constructor({
        count = 800,
        width = 40,
        depth = 40,
        height = 12,
        terrain = null,
        size = 0.12,
        color = "#ffffff",
        opacity = 0.8,
        minSpeed = 0.2,
        maxSpeed = 0.8,
        maxDistance = Infinity
    } = {}) {
        super();

        this.count = count;
        this.width = width;
        this.depth = depth;
        this.height = height;
        this.terrain = terrain;
        this.minSpeed = minSpeed;
        this.maxSpeed = maxSpeed;
        this.maxDistance = maxDistance;
        this.fallMultiplier = 1;
        this.meander = 1;
        this.time = 0;

        this.pollen = Array.from({ length: count }, () => {
            const particle = { fallen: Math.random() * height };
            this.respawn(particle);
            return particle;
        });

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));

        this.material = new THREE.PointsMaterial({
            color,
            map: createGlowTexture(),
            vertexColors: true,
            size,
            transparent: true,
            opacity,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false
        });

        this.particles = new THREE.Points(geometry, this.material);
        this.particles.frustumCulled = false;
        // Water is rendered at order 2; keep airborne particles above its transparent pass.
        this.particles.renderOrder = 3;
        this.add(this.particles);
    }

    respawn(particle) {
        particle.x = (Math.random() - 0.5) * this.width;
        particle.z = (Math.random() - 0.5) * this.depth;
        particle.speed = THREE.MathUtils.randFloat(this.minSpeed, this.maxSpeed);
        particle.swayWidth = THREE.MathUtils.randFloat(0.2, 1);
        particle.swaySpeed = THREE.MathUtils.randFloat(0.3, 0.9);
        particle.phase = Math.random() * Math.PI * 2;
    }

    /**
     * @param {number} delta seconds since the previous frame (0 when the animations are paused)
     * @param {THREE.Camera} camera
     */
    update(delta, camera) {
        this.time += delta;

        const { position, color } = this.particles.geometry.attributes;

        for (let i = 0; i < this.count; i++) {
            const particle = this.pollen[i];
            particle.fallen += particle.speed * this.fallMultiplier * delta;
            if (particle.fallen >= this.height) {
                particle.fallen %= this.height;
                this.respawn(particle);
            }

            const angle = this.time * particle.swaySpeed + particle.phase;
            const sway = particle.swayWidth * this.meander;
            const x = particle.x + Math.sin(angle) * sway;
            const z = particle.z + Math.cos(angle * 0.7) * sway;
            const heightLeft = this.height - particle.fallen;
            const y = (this.terrain ? this.terrain.getHeightAt(x, z) : 0) + heightLeft;
            position.setXYZ(i, x, y, z);

            const distance = Math.hypot(x - camera.position.x, y - camera.position.y, z - camera.position.z);
            const brightness = Math.min(1, particle.fallen / FADE_IN_HEIGHT, heightLeft / FADE_OUT_HEIGHT)
                * (1 - THREE.MathUtils.smoothstep(distance, this.maxDistance * 0.7, this.maxDistance));
            color.setXYZ(i, brightness, brightness, brightness);
        }

        position.needsUpdate = true;
        color.needsUpdate = true;
    }

    addGui(gui) {
        const folder = gui.addFolder('Falling Pollen');
        folder.add(this, 'visible').name('enabled');
        folder.add(this, 'fallMultiplier', 0, 5, 0.1).name('fall speed');
        folder.add(this, 'meander', 0, 3, 0.1).name('meandering');
    }
}

function createGlowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const context = canvas.getContext('2d');
    const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.4, 'rgba(255, 255, 255, 0.7)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(canvas);
}

export { AirborneParticles };
