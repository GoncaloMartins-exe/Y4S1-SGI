import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { DepthOfFieldPass } from './DepthOfFieldPass.js';
import { NightVisionPass } from './NightVisionPass.js';
import { LensDirtPass } from './LensDirtPass.js';
import { HudPass } from './HudPass.js';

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
        this.lensDirt = new LensDirtPass();
        this.hud = new HudPass();

        this.effects = [this.depthOfField, this.nightVision, this.lensDirt, this.hud];
        this.effectsByCamera = {
            'Perspective': [this.depthOfField],
            'Drone FPS': this.effects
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

    render(delta, { drone, terrain }) {
        const camera = this.cameraManager.activeCamera;
        const available = this.effectsByCamera[this.cameraManager.activeCameraName] ?? [];
        for (const effect of this.effects) effect.enabled = effect.active && available.includes(effect);
        this.hud.update(drone, terrain);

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
        if (this.size.equals(this.composerSize)) return;

        this.composerSize.copy(this.size);
        this.composer.setPixelRatio(Math.min(this.renderer.getPixelRatio(), MAX_PIXEL_RATIO));
        this.composer.setSize(this.size.x, this.size.y);
    }

    addGui(gui) {
        const folder = gui.addFolder('Post-processing');
        for (const effect of this.effects) effect.addGui(folder);
        folder.close();
    }
}

export { PostProcessing };
