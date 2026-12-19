import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { BokehShader } from 'three/addons/shaders/BokehShader.js';

const APERTURE_SCALE = 0.0001;

class DepthOfFieldPass extends ShaderPass {
    constructor({ aperture = 2, focus = 15, maxBlur = 0.01 } = {}) {
        super({ ...BokehShader, defines: { DEPTH_PACKING: 0, PERSPECTIVE_CAMERA: 1 } }, 'tColor');

        this.active = true;
        this.aperture = aperture;
        this.uniforms.focus.value = focus;
        this.uniforms.maxblur.value = maxBlur;
    }

    setCamera(camera) {
        this.uniforms.aspect.value = camera.aspect;
        this.uniforms.nearClip.value = camera.near;
        this.uniforms.farClip.value = camera.far;
    }

    render(renderer, writeBuffer, readBuffer, delta, maskActive) {
        this.uniforms.aperture.value = this.aperture * APERTURE_SCALE;
        this.uniforms.tDepth.value = readBuffer.depthTexture;
        super.render(renderer, writeBuffer, readBuffer, delta, maskActive);
    }

    addGui(gui) {
        const folder = gui.addFolder('Depth of Field');
        folder.add(this, 'active').name('enabled');
        folder.add(this, 'aperture', 0, 10, 0.1).name('aperture');
        folder.add(this.uniforms.focus, 'value', 1, 60, 0.5).name('focus distance');
        folder.add(this.uniforms.maxblur, 'value', 0, 0.03, 0.001).name('max blur');
    }
}

export { DepthOfFieldPass };
