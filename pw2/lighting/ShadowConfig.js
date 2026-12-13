import * as THREE from 'three';

/**
 * shadows of the moon (directional light)
 *
 * the shadow map has a fixed number of texels, so the smaller the area it covers the sharper the shadows.
 * by default the area is a square around the active camera (it follows the camera), so near shadows are
 * sharp and the map is not wasted on parts of the forest that are far away. it can also cover the whole terrain.
 * the frustum is fitted again before each render of the shadow map, so it also works if the moon moves
 */

// whole terrain (200 x 200) with the height of the displacement and of the canopy
const SCENE_BOX = new THREE.Box3(new THREE.Vector3(-100, -5, -100), new THREE.Vector3(100, 80, 100));

const shadowSettings = {
    mapSize: 2048,
    // half of the side of the square with shadows (when it follows the camera)
    frustumSize: 45,
    followCamera: true,
    showHelper: false
};

const _corner = new THREE.Vector3();
const _target = new THREE.Vector3();
const _focus = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _direction = new THREE.Vector3();
const _offset = new THREE.Vector3();
const _box = new THREE.Box3();
const _matrix = new THREE.Matrix4();
// frustum of the shadow camera in the last frame
const shadowFrustum = new THREE.Frustum();

/**
 * @param {THREE.DirectionalLight} light
 */
function configureMoonShadow(light) {
    light.castShadow = true;
    light.shadow.mapSize.set(shadowSettings.mapSize, shadowSettings.mapSize);
    // bias against shadow acne on the terrain, normalBias so the bias does not detach the shadows of small objects
    light.shadow.bias = -0.0004;
    light.shadow.normalBias = 0.03;

    // center of the square with shadows (on the ground, in front of the camera)
    light.userData.shadowFocus = new THREE.Vector3();
    light.userData.shadowHelper = null;

    // three.js places the shadow camera on the light before each render of the shadow map,
    // the frustum is fitted right before that
    const updateMatrices = light.shadow.updateMatrices.bind(light.shadow);
    light.shadow.updateMatrices = (shadowLight) => {
        fitMoonShadow(shadowLight);
        updateMatrices(shadowLight);
    };
}

/**
 * left, right, top, bottom, near and far of the shadow camera
 * @param {THREE.DirectionalLight} light
 */
function fitMoonShadow(light) {
    const camera = light.shadow.camera;
    camera.position.setFromMatrixPosition(light.matrixWorld);
    _target.setFromMatrixPosition(light.target.matrixWorld);
    camera.lookAt(_target);
    camera.updateMatrixWorld();

    // box of the terrain in the space of the light: near and far always include the whole terrain,
    // so tall objects outside the square still cast their shadows into it
    _box.makeEmpty();
    for (let i = 0; i < 8; i++) {
        _corner.set(
            i & 1 ? SCENE_BOX.max.x : SCENE_BOX.min.x,
            i & 2 ? SCENE_BOX.max.y : SCENE_BOX.min.y,
            i & 4 ? SCENE_BOX.max.z : SCENE_BOX.min.z
        ).applyMatrix4(camera.matrixWorldInverse);
        _box.expandByPoint(_corner);
    }
    camera.near = -_box.max.z - 1;
    camera.far = -_box.min.z + 1;

    if (shadowSettings.followCamera) {
        const size = shadowSettings.frustumSize;
        _focus.copy(light.userData.shadowFocus).applyMatrix4(camera.matrixWorldInverse);
        // the center moves in steps of one texel, so the shadows do not shimmer when the camera moves
        const texel = 2 * size / shadowSettings.mapSize;
        const x = Math.round(_focus.x / texel) * texel;
        const y = Math.round(_focus.y / texel) * texel;
        camera.left = x - size;
        camera.right = x + size;
        camera.bottom = y - size;
        camera.top = y + size;
    } else {
        camera.left = _box.min.x;
        camera.right = _box.max.x;
        camera.bottom = _box.min.y;
        camera.top = _box.max.y;
    }
    camera.updateProjectionMatrix();
    if (light.userData.shadowHelper) light.userData.shadowHelper.update();
}

/**
 * moves the square with shadows to the ground in front of the camera (called once per frame)
 * @param {THREE.DirectionalLight} light
 * @param {THREE.Camera} camera
 * @param {Terrain} terrain
 */
function setMoonShadowFocus(light, camera, terrain) {
    const focus = light.userData.shadowFocus;
    if (!focus) return;

    camera.getWorldPosition(focus);
    camera.getWorldDirection(_forward);
    _forward.y = 0;
    // a bit ahead of the camera, since what is behind it is not seen
    if (_forward.lengthSq() > 1e-6) focus.addScaledVector(_forward.normalize(), shadowSettings.frustumSize * 0.4);
    focus.y = terrain ? terrain.getHeightAt(focus.x, focus.z) : 0;

    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
    fitMoonShadow(light);

    // where an object can cast a shadow into the shadow map
    const shadowCamera = light.shadow.camera;
    _matrix.multiplyMatrices(shadowCamera.projectionMatrix, shadowCamera.matrixWorldInverse);
    shadowFrustum.setFromProjectionMatrix(_matrix);
}

/**
 * checks if an object can cast a shadow that is seen: it has to be inside the shadow frustum,
 * and the object or its shadow on the ground has to be inside the view frustum
 * (a tree behind the camera can still cast its shadow in front of it)
 * @param {THREE.Box3} box world box of the object
 * @param {THREE.DirectionalLight} light
 * @param {THREE.Frustum} viewFrustum
 */
function castsVisibleShadow(box, light, viewFrustum) {
    if (!shadowFrustum.intersectsBox(box)) return false;
    if (viewFrustum.intersectsBox(box)) return true;

    // the shadow goes from the object to the ground, in the direction of the light
    _direction.setFromMatrixPosition(light.matrixWorld)
        .sub(_target.setFromMatrixPosition(light.target.matrixWorld)).normalize();
    if (_direction.y < 0.05) return false;
    _offset.copy(_direction).multiplyScalar(-(box.max.y - box.min.y) / _direction.y);
    _box.copy(box).translate(_offset).union(box);
    return viewFrustum.intersectsBox(_box);
}

/**
 * @param {GUI} gui
 * @param {THREE.DirectionalLight} light
 */
function addShadowGui(gui, light) {
    const folder = gui.addFolder('Shadows');

    folder.add(shadowSettings, 'mapSize', [512, 1024, 2048, 4096])
        .name('Shadow Map Resolution')
        .onChange((value) => {
            light.shadow.mapSize.set(value, value);
            // the map is created again with the new size
            if (light.shadow.map) {
                light.shadow.map.dispose();
                light.shadow.map = null;
            }
        });
    folder.add(shadowSettings, 'followCamera')
        .name('Follow Camera (off: whole terrain)');
    folder.add(shadowSettings, 'frustumSize', 15, 120, 1)
        .name('Frustum Size');
    folder.add(light.shadow, 'bias', -0.003, 0, 0.0001)
        .name('Bias');
    folder.add(light.shadow, 'normalBias', 0, 0.2, 0.005)
        .name('Normal Bias');
    folder.add(shadowSettings, 'showHelper')
        .name('Show Shadow Camera')
        .onChange((value) => {
            if (!light.userData.shadowHelper) {
                light.userData.shadowHelper = new THREE.CameraHelper(light.shadow.camera);
                light.parent.add(light.userData.shadowHelper);
            }
            light.userData.shadowHelper.visible = value;
        });
    folder.close();
}

export { configureMoonShadow, setMoonShadowFocus, castsVisibleShadow, addShadowGui };
