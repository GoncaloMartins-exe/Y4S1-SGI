/**
 * @param {THREE.DirectionalLight} light
 */
function configureMoonShadow(light) {
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.camera.left = -150;
    light.shadow.camera.right = 150;
    light.shadow.camera.top = 150;
    light.shadow.camera.bottom = -150;
    light.shadow.camera.near = 1;
    light.shadow.camera.far = 220;
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.bias = -0.00015;
}

/**
 * @param {GUI} gui
 * @param {THREE.DirectionalLight} light
 */
function addShadowGui(gui, light) {
    const folder = gui.addFolder('Shadows');
    folder.close();
}

export { configureMoonShadow, addShadowGui };
