import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { DepthOfFieldPass } from './DepthOfFieldPass.js';
import { NightVisionPass } from './NightVisionPass.js';
import { ThermalPass } from './ThermalPass.js';
import { LensDirtPass } from './LensDirtPass.js';
import { HudPass } from './HudPass.js';
import { TelescopePass } from './TelescopePass.js';
import { DRONE_FPS, TELESCOPE, isTyping } from '../MyCameras.js';

const MAX_PIXEL_RATIO = 1.5;

class PostProcessing {

    /**
     * @param {THREE.WebGLRenderer} renderer
     * @param {THREE.Scene} scene
     * @param {MyCameras} cameraManager
     */
    constructor(renderer, scene, cameraManager) {
        this.renderer = renderer;
        this.scene = scene;
        this.cameraManager = cameraManager;
        this.size = new THREE.Vector2();
        this.composerSize = new THREE.Vector2();

        this.depthOfField = new DepthOfFieldPass();
        this.nightVision = new NightVisionPass();
        this.thermal = new ThermalPass();
        this.lensDirt = new LensDirtPass();
        this.hud = new HudPass();
        this.telescope = new TelescopePass();

        // what the camera of the drone shows, only one at a time (null: the scene without changes)
        this.visionModes = {
            'normal': null,
            'night vision': this.nightVision,
            'thermal': this.thermal
        };
        this.visionMode = 'night vision';
        this.attachVisionKeys();

        // the thermal camera is the first one, it needs the depth of the scene
        const droneEffects = [this.thermal, this.depthOfField, this.nightVision, this.lensDirt, this.hud];
        this.effects = [...droneEffects, this.telescope];
        this.effectsByCamera = {
            'Perspective': [this.depthOfField],
            [DRONE_FPS]: droneEffects,
            [TELESCOPE]: [this.telescope]
        };

        const target = new THREE.WebGLRenderTarget(1, 1, {
            type: THREE.HalfFloatType,
            depthTexture: new THREE.DepthTexture(1, 1)
        });
        this.composer = new EffectComposer(renderer, target);
        this.renderPass = new RenderPass(scene, cameraManager.activeCamera);
        this.composer.addPass(this.renderPass);
        for (const effect of this.effects) this.composer.addPass(effect);
        this.composer.addPass(new OutputPass());
    }

    /**
     * V: goes to the next vision mode of the drone camera
     * T: switches between the thermal camera and the night vision
     */
    attachVisionKeys() {
        window.addEventListener('keydown', (event) => {
            if (event.repeat || isTyping(event) || this.cameraManager.activeCameraName !== DRONE_FPS) return;

            if (event.code === 'KeyV') {
                const names = Object.keys(this.visionModes);
                this.visionMode = names[(names.indexOf(this.visionMode) + 1) % names.length];
            } else if (event.code === 'KeyT') {
                this.visionMode = this.visionMode === 'thermal' ? 'night vision' : 'thermal';
            }
        });
    }

    render(delta, { drone, terrain, survey, owl, batColonyGroup, flockColonyGroup }) {
        const camera = this.cameraManager.activeCamera;
        const available = this.effectsByCamera[this.cameraManager.activeCameraName] ?? [];
        for (const effect of this.effects) effect.enabled = effect.active && available.includes(effect);
        for (const [name, effect] of Object.entries(this.visionModes)) {
            if (effect && name !== this.visionMode) effect.enabled = false;
        }
        this.thermal.setView(this.scene, camera, [owl, batColonyGroup, flockColonyGroup]);
        this.hud.update(drone, terrain, survey, this.thermal.enabled);

        if (!this.effects.some((effect) => effect.enabled)) {
            this.renderer.render(this.scene, camera);
            return;
        }

        this.updateSize();
        this.renderPass.camera = camera;
        this.depthOfField.setCamera(camera);
        this.composer.render(delta);
    }

    updateSize() {
        this.renderer.getSize(this.size);
        const pixelRatio = this.renderer.getPixelRatio();
        if (this.size.equals(this.composerSize) && pixelRatio === this.composerPixelRatio) return;

        this.composerPixelRatio = pixelRatio;

        this.composerSize.copy(this.size);
        this.composer.setPixelRatio(Math.min(pixelRatio, MAX_PIXEL_RATIO));
        this.composer.setSize(this.size.x, this.size.y);
    }

    addGui(gui) {
        const folder = gui.addFolder('Post-processing');
        for (const effect of this.effects) effect.addGui(folder);
        folder.close();
    }
}

export { PostProcessing };
