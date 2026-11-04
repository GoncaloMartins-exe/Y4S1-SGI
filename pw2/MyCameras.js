import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

class MyCameras {
    constructor() {
        this.activeCamera = null;
        this.activeCameraName = null;
        this.lastCameraName = null;
        this.cameras = {};
        this.controls = null;
        this.clock = new THREE.Clock();
        this.freeFlyKeys = new Set();
        this.freeFlyYaw = 0;
        this.freeFlyPitch = 0;
        this.freeFlySpeed = 8;
        this.freeFlyMouseSensitivity = 0.002;
        this.inputElement = null;
        this.terrain = null;
        this.terrainClearance = 1.5;
        this.initialLookAt = new THREE.Vector3(0, 10, 0);
    }

    init() {
        const aspect = window.innerWidth / window.innerHeight;

        const perspective = new THREE.PerspectiveCamera(75, aspect, 0.1, 1000);
        perspective.position.set(10, 15, 3);
        perspective.lookAt(this.initialLookAt);
        this.cameras['Perspective'] = perspective;

        const freeFly = new THREE.PerspectiveCamera(75, aspect, 0.1, 1000);
        freeFly.position.copy(perspective.position);
        freeFly.rotation.order = 'YXZ';
        freeFly.lookAt(this.initialLookAt);
        this.cameras['Free Fly'] = freeFly;
        this.freeFlyYaw = freeFly.rotation.y;
        this.freeFlyPitch = freeFly.rotation.x;
    }

    setActiveCamera(cameraName) {
        this.activeCameraName = cameraName;
        this.activeCamera = this.cameras[this.activeCameraName];
    }

    setTerrain(terrain) {
        this.terrain = terrain;
    }

    update(renderer) {
        this.updateCameraIfRequired(renderer);
        const delta = this.clock.getDelta();

        if (this.activeCameraName === 'Free Fly') {
            this.updateFreeFlyMovement(delta);
            this.keepFreeFlyAboveTerrain();
        } else if (this.controls !== null) {
            this.controls.update();
        }
    }

    keepFreeFlyAboveTerrain() {
        if (!this.terrain || !this.activeCamera) return;

        const minimumHeight = this.terrain.getHeightAt(
            this.activeCamera.position.x,
            this.activeCamera.position.z
        ) + this.terrainClearance;

        if (this.activeCamera.position.y < minimumHeight) {
            this.activeCamera.position.y = minimumHeight;
        }
    }

    updateCameraIfRequired(renderer) {
        if (this.lastCameraName !== this.activeCameraName) {
            this.lastCameraName = this.activeCameraName;
            this.activeCamera = this.cameras[this.activeCameraName];
            document.getElementById('camera').innerHTML = this.activeCameraName;

            this.onResize(renderer);

            if (this.activeCameraName === 'Free Fly') {
                if (this.controls !== null) {
                    this.controls.enabled = false;
                }
                this.attachFreeFlyInput(renderer.domElement);
            } else {
                if (document.pointerLockElement === renderer.domElement) {
                    document.exitPointerLock();
                }
                if (this.controls === null) {
                    this.controls = new OrbitControls(this.activeCamera, renderer.domElement);
                    this.controls.enableZoom = true;
                    this.controls.target.copy(this.initialLookAt);
                } else {
                    this.controls.object = this.activeCamera;
                    this.controls.enabled = true;
                }
                this.controls.update();
            }
        }
    }

    attachFreeFlyInput(element) {
        if (this.inputElement === element) {
            return;
        }

        this.inputElement = element;
        element.addEventListener('pointerdown', (event) => {
            if (this.activeCameraName !== 'Free Fly' || event.button !== 0) {
                return;
            }
            if (document.pointerLockElement !== element) {
                element.requestPointerLock()?.catch((error) => {
                    console.error('Could not lock the pointer for the Free Fly camera:', error);
                });
            }
        });
        document.addEventListener('mousemove', (event) => {
            if (document.pointerLockElement !== element || this.activeCameraName !== 'Free Fly') {
                return;
            }

            this.freeFlyYaw -= event.movementX * this.freeFlyMouseSensitivity;
            this.freeFlyPitch -= event.movementY * this.freeFlyMouseSensitivity;
            this.freeFlyPitch = THREE.MathUtils.clamp(
                this.freeFlyPitch,
                -Math.PI / 2 + 0.01,
                Math.PI / 2 - 0.01
            );
            this.applyFreeFlyRotation();
        });

        window.addEventListener('keydown', (event) => {
            if (this.activeCameraName === 'Free Fly') {
                this.freeFlyKeys.add(event.code);
            }
        });
        window.addEventListener('keyup', (event) => {
            this.freeFlyKeys.delete(event.code);
        });
        window.addEventListener('blur', () => {
            this.freeFlyKeys.clear();
        });
    }

    updateFreeFlyMovement(delta) {
        const forward = new THREE.Vector3();
        this.activeCamera.getWorldDirection(forward);
        const right = new THREE.Vector3().crossVectors(forward, this.activeCamera.up).normalize();
        const movement = new THREE.Vector3();

        if (this.freeFlyKeys.has('KeyW')) movement.add(forward);
        if (this.freeFlyKeys.has('KeyS')) movement.sub(forward);
        if (this.freeFlyKeys.has('KeyD')) movement.add(right);
        if (this.freeFlyKeys.has('KeyA')) movement.sub(right);
        if (this.freeFlyKeys.has('KeyR')) movement.y += 1;
        if (this.freeFlyKeys.has('KeyF')) movement.y -= 1;

        if (movement.lengthSq() > 0) {
            movement.normalize();

            const speed = this.freeFlyKeys.has('ShiftLeft') ||
                        this.freeFlyKeys.has('ShiftRight')
                ? this.freeFlySpeed * 1.5
                : this.freeFlySpeed;

            this.activeCamera.position.addScaledVector(movement, speed * delta);
        }
    }

    applyFreeFlyRotation() {
        this.cameras['Free Fly'].rotation.set(this.freeFlyPitch, this.freeFlyYaw, 0, 'YXZ');
    }

    onResize(renderer) {
        if (this.activeCamera !== null) {
            this.activeCamera.aspect = window.innerWidth / window.innerHeight;
            this.activeCamera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        }
    }
}

export { MyCameras };
