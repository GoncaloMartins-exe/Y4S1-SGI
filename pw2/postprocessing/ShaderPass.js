import * as THREE from 'three';

/** Minimal EffectComposer-compatible base for fullscreen shader passes. */
class ShaderPass {
    constructor(shader, textureID = 'tDiffuse') {
        this.textureID = textureID;
        this.enabled = true;
        this.needsSwap = true;
        this.clear = false;
        this.renderToScreen = false;
        this.uniforms = THREE.UniformsUtils.clone(shader.uniforms);
        this.material = new THREE.ShaderMaterial({
            defines: shader.defines ?? {},
            uniforms: this.uniforms,
            vertexShader: shader.vertexShader,
            fragmentShader: shader.fragmentShader,
            blending: shader.blending ?? THREE.NormalBlending,
            depthTest: false,
            depthWrite: false
        });
        this.scene = new THREE.Scene();
        this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
        this.quad.frustumCulled = false;
        this.scene.add(this.quad);
    }

    render(renderer, writeBuffer, readBuffer) {
        if (this.uniforms[this.textureID]) this.uniforms[this.textureID].value = readBuffer.texture;
        renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
        if (this.clear) renderer.clear();
        renderer.render(this.scene, this.camera);
    }

    setSize() {}

    dispose() {
        this.quad.geometry.dispose();
        this.material.dispose();
    }
}

export { ShaderPass };
