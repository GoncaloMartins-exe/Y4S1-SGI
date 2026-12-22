import * as THREE from 'three';

const FADE_SPEED = 2;

// a few point lights shared by all the mushroom clusters: the nearest ones to the camera get them
class GlowLights extends THREE.Group {

    constructor({ count = 4, color = 0x5fc8ff, intensity = 9, distance = 8, height = 0.8 } = {}) {
        super();
        this.enabled = true;
        this.intensity = intensity;
        this.height = height;
        this.time = 0;

        this.slots = Array.from({ length: count }, () => {
            const light = new THREE.PointLight(color, 0, distance, 1.6);
            this.add(light);
            return { light, source: null, level: 0 };
        });
    }

    update(sources, camera, delta, animationDelta) {
        this.time += animationDelta;
        camera.getWorldPosition(_camera);

        const nearest = this.enabled ? this.nearestSources(sources) : [];
        const waiting = nearest.filter((source) => !this.slots.some((slot) => slot.source === source));

        this.slots.forEach((slot, i) => {
            const wanted = nearest.includes(slot.source);
            slot.level = THREE.MathUtils.clamp(slot.level + (wanted ? delta : -delta) * FADE_SPEED, 0, 1);
            if (!wanted && slot.level === 0) slot.source = waiting.shift() ?? null;
            if (slot.source) {
                slot.light.position.setFromMatrixPosition(slot.source.matrixWorld);
                slot.light.position.y += this.height;
            }
            slot.light.intensity = this.intensity * slot.level * (0.85 + 0.15 * Math.sin(this.time * 1.3 + i * 2));
        });
    }

    nearestSources(sources) {
        return sources
            .filter((source) => source.visible)
            .map((source) => ({ source, distance: _source.setFromMatrixPosition(source.matrixWorld).distanceToSquared(_camera) }))
            .sort((a, b) => a.distance - b.distance)
            .slice(0, this.slots.length)
            .map(({ source }) => source);
    }

    addGui(gui) {
        const folder = gui.addFolder('Mushroom glow');
        folder.add(this, 'enabled').listen();
        folder.add(this, 'intensity', 0, 30, 0.5);
        folder.close();
    }
}

const _camera = new THREE.Vector3();
const _source = new THREE.Vector3();

export { GlowLights };
