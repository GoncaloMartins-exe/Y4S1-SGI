import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DRONE_CAMERA_CONSTANTS, TELESCOPE_CONSTANTS, FOG_CONSTANTS } from './MyConstants.js';

// third person camera of the drone (it follows the drone piloted with W/S, A/D, I/J)
const DRONE_TPS = 'Drone TPS';
// first person camera of the drone (it sees what the gimbal camera under the nose of the drone sees)
const DRONE_FPS = 'Drone FPS';
// view through the telescope on the watchtower
const TELESCOPE = 'Telescope';
// the gimbal keeps the first person camera level and looking a little down (radians)
const DRONE_FPS_TILT = THREE.MathUtils.degToRad(-8);

class MyCameras {
    constructor() {
        this.activeCamera = null;
        this.activeCameraName = null;
        this.lastCameraName = null;
        this.cameras = {};
        this.controls = null;
        this.inputElement = null;
        this.terrain = null;
        this.drone = null;
        this.telescope = null;
        this.telescopeZoom = TELESCOPE_CONSTANTS.MIN_ZOOM;
        this.telescopeElement = null;
        this.droneCameraDistance = DRONE_CAMERA_CONSTANTS.DISTANCE;
        this.initialLookAt = new THREE.Vector3(0, 10, 0);
    }

    init() {
        const aspect = window.innerWidth / window.innerHeight;

        const perspective = new THREE.PerspectiveCamera(75, aspect, 0.1, FOG_CONSTANTS.CAMERA_FAR);
        perspective.layers.enable(1);
        perspective.position.set(10, 15, 3);
        perspective.lookAt(this.initialLookAt);
        this.cameras['Perspective'] = perspective;

        // placed behind the drone when it becomes active
        this.cameras[DRONE_TPS] = new THREE.PerspectiveCamera(75, aspect, 0.1, FOG_CONSTANTS.CAMERA_FAR);
        this.cameras[DRONE_TPS].layers.enable(1);

        // placed at the lens of the drone in every frame
        this.cameras[DRONE_FPS] = new THREE.PerspectiveCamera(75, aspect, 0.1, FOG_CONSTANTS.CAMERA_FAR);

        // placed at the lens of the telescope in every frame
        this.cameras[TELESCOPE] = new THREE.PerspectiveCamera(
            TELESCOPE_CONSTANTS.FIELD_OF_VIEW, aspect, 0.1, FOG_CONSTANTS.CAMERA_FAR
        );
        this.cameras[TELESCOPE].layers.enable(1);

        this.attachCameraKey();
    }

    /**
     * C: goes to the next camera (after the last one it goes back to the first)
     * the gui dropdown has listen(), so it shows the new camera by itself
     */
    attachCameraKey() {
        window.addEventListener('keydown', (event) => {
            if (event.code !== 'KeyC' || event.repeat || isTyping(event)) return;

            const names = Object.keys(this.cameras);
            const next = (names.indexOf(this.activeCameraName) + 1) % names.length;
            this.setActiveCamera(names[next]);
        });
    }

    /**
     * @returns {boolean} true if the camera is attached to an object (so the orbit controls are off)
     */
    isAttachedCamera(cameraName) {
        return cameraName === DRONE_TPS || cameraName === DRONE_FPS || cameraName === TELESCOPE;
    }

    setActiveCamera(cameraName) {
        this.activeCameraName = cameraName;
        this.activeCamera = this.cameras[this.activeCameraName];
    }

    setTerrain(terrain) {
        this.terrain = terrain;
    }

    /**
     * @param {THREE.Object3D} drone the object followed by the third person camera (its front is +X)
     */
    setDrone(drone) {
        this.drone = drone;
    }

    setTelescope(telescope) {
        this.telescope = telescope;
    }

    /**
     * called after the contents are updated, so the drone camera uses where the drone is in this frame
     */
    update(renderer, delta) {
        this.updateCameraIfRequired(renderer);

        if (this.activeCameraName === DRONE_TPS) {
            this.followDrone(delta);
        } else if (this.activeCameraName === DRONE_FPS) {
            this.lookFromDrone();
        } else if (this.activeCameraName === TELESCOPE) {
            this.lookFromTelescope(delta);
        } else if (this.controls !== null) {
            this.controls.update();
        }
    }

    updateCameraIfRequired(renderer) {
        if (this.lastCameraName !== this.activeCameraName) {
            this.lastCameraName = this.activeCameraName;
            this.activeCamera = this.cameras[this.activeCameraName];
            document.getElementById('camera').innerHTML = this.activeCameraName;

            this.onResize(renderer);

            if (this.isAttachedCamera(this.activeCameraName)) {
                if (this.controls !== null) {
                    this.controls.enabled = false;
                }
                if (this.activeCameraName === DRONE_TPS) {
                    this.attachDroneCameraInput(renderer.domElement);
                    this.followDrone(0, true);
                } else if (this.activeCameraName === TELESCOPE) {
                    this.attachTelescopeInput(renderer.domElement);
                    this.lookFromTelescope(0);
                } else {
                    this.lookFromDrone();
                }
            } else {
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

    /**
     * mouse wheel: the drone camera gets closer to / further from the drone
     */
    attachDroneCameraInput(element) {
        if (this.inputElement === element) {
            return;
        }

        this.inputElement = element;
        element.addEventListener('wheel', (event) => {
            if (this.activeCameraName !== DRONE_TPS) {
                return;
            }
            event.preventDefault();

            const { MIN_DISTANCE, MAX_DISTANCE, ZOOM_SPEED } = DRONE_CAMERA_CONSTANTS;
            this.droneCameraDistance = THREE.MathUtils.clamp(
                this.droneCameraDistance * Math.exp(event.deltaY * ZOOM_SPEED),
                MIN_DISTANCE,
                MAX_DISTANCE
            );
        }, { passive: false });
    }

    /**
     * third person view: the camera goes smoothly to a place behind and above the drone and looks at it
     * (it uses only the horizontal front of the drone, so the lean of the drone does not shake the camera)
     * @param {number} delta seconds since the previous frame
     * @param {boolean} snap true to go straight to that place (when the camera becomes active)
     */
    followDrone(delta, snap = false) {
        if (!this.drone) return;

        const { HEIGHT_RATIO, LOOK_HEIGHT, FOLLOW_TIME } = DRONE_CAMERA_CONSTANTS;
        const camera = this.cameras[DRONE_TPS];

        const front = new THREE.Vector3(1, 0, 0).applyQuaternion(this.drone.quaternion).setY(0);
        if (front.lengthSq() < 1e-6) front.set(1, 0, 0);
        front.normalize();

        const goal = this.drone.position.clone().addScaledVector(front, -this.droneCameraDistance);
        goal.y += this.droneCameraDistance * HEIGHT_RATIO;

        const smoothing = snap ? 1 : 1 - Math.exp(-delta / FOLLOW_TIME);
        camera.position.lerp(goal, smoothing);
        this.keepAboveTerrain(camera);

        camera.lookAt(this.drone.position.x, this.drone.position.y + LOOK_HEIGHT, this.drone.position.z);
    }

    /**
     * first person view: the camera is at the lens of the drone and looks to its front
     * like a real gimbal, it only follows the turns of the drone (yaw) and stays level when the drone leans,
     * so the image does not shake while flying
     */
    lookFromDrone() {
        if (!this.drone) return;

        const camera = this.cameras[DRONE_FPS];

        this.drone.updateMatrixWorld();
        if (this.drone.lensPoint) {
            this.drone.lensPoint.getWorldPosition(camera.position);
        } else {
            camera.position.copy(this.drone.position);
        }

        // yaw of the drone; the front of the drone is +X and a camera looks to -Z, so it turns -90 degrees in Y
        const yaw = new THREE.Euler().setFromQuaternion(this.drone.quaternion, 'YZX').y;
        camera.rotation.set(DRONE_FPS_TILT, yaw - Math.PI / 2, 0, 'YXZ');
    }

    /**
     * drag: turns the telescope (slower with more zoom), mouse wheel: zoom
     */
    attachTelescopeInput(element) {
        if (this.telescopeElement === element) return;
        this.telescopeElement = element;

        const { MIN_ZOOM, MAX_ZOOM, ZOOM_SPEED } = TELESCOPE_CONSTANTS;
        const isActive = () => this.activeCameraName === TELESCOPE && this.telescope !== null;

        element.addEventListener('pointermove', (event) => {
            if (!isActive() || !(event.buttons & 1)) return;
            const camera = this.cameras[TELESCOPE];
            const radiansPerPixel = THREE.MathUtils.degToRad(camera.getEffectiveFOV()) / element.clientHeight;
            this.telescope.turn(event.movementX * radiansPerPixel, event.movementY * radiansPerPixel);
        });
        element.addEventListener('wheel', (event) => {
            if (!isActive()) return;
            event.preventDefault();
            this.telescopeZoom = THREE.MathUtils.clamp(
                this.telescopeZoom * Math.exp(-event.deltaY * ZOOM_SPEED), MIN_ZOOM, MAX_ZOOM
            );
        }, { passive: false });
    }

    lookFromTelescope(delta) {
        if (!this.telescope) return;

        const camera = this.cameras[TELESCOPE];
        this.telescope.lensPoint.getWorldPosition(camera.position);
        this.telescope.lensPoint.getWorldQuaternion(camera.quaternion);

        const smoothing = 1 - Math.exp(-delta / TELESCOPE_CONSTANTS.ZOOM_TIME);
        camera.zoom = THREE.MathUtils.lerp(camera.zoom, this.telescopeZoom, smoothing);
        camera.updateProjectionMatrix();
    }

    /**
     * the drone camera never goes under the terrain (e.g. behind the drone going down a hill)
     */
    keepAboveTerrain(camera) {
        if (!this.terrain) return;

        const minimumHeight = this.terrain.getHeightAt(camera.position.x, camera.position.z) +
            DRONE_CAMERA_CONSTANTS.TERRAIN_CLEARANCE;

        if (camera.position.y < minimumHeight) {
            camera.position.y = minimumHeight;
        }
    }

    onResize(renderer) {
        if (this.activeCamera !== null) {
            this.activeCamera.aspect = window.innerWidth / window.innerHeight;
            this.activeCamera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        }
    }
}

// inputs that keep the focus after a click but do not take text (same as in the DroneController)
const NON_TEXT_INPUTS = new Set(['checkbox', 'radio', 'button', 'range', 'color']);

/**
 * @param {KeyboardEvent} event
 * @returns {boolean} true when the user is writing in a text field (e.g. a gui number)
 */
function isTyping(event) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable || target.tagName === 'TEXTAREA') return true;
    return target.tagName === 'INPUT' && !NON_TEXT_INPUTS.has(target.type);
}

export { MyCameras, DRONE_FPS, TELESCOPE, isTyping };
