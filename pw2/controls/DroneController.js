import * as THREE from 'three';

// keys used to pilot the drone (KeyboardEvent.code, so it does not depend on the keyboard layout)
const DRONE_KEYS = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyI', 'KeyJ']);

/**
 * keyboard control of the drone (user-piloted exploration)
 *   W / S  forward / backward (the front of the drone, where the camera is, is +X)
 *   A / D  turn left / right around the vertical axis
 *   I / J  up / down
 * the drone accelerates and brakes smoothly, stays above the terrain and inside it,
 * and leans while it moves (only visual)
 *
 * the current state is kept in the drone itself, so other parts (ui) can read it:
 *   drone.speed    forward speed in units per second (negative when going backward)
 *   drone.heading  angle around the vertical axis in radians, [0, 2π[ (0 = facing +X)
 */
class DroneController {
    /**
     * @param {THREE.Object3D} drone
     * @param {Terrain} terrain
     * @param {Object} params                       read every frame, so the gui can change them
     * @param {number} params.moveSpeed             base moving speed in units per second
     * @param {number} params.rotationSpeed         base rotating speed in degrees per second
     * @param {Object} options
     * @param {number} options.verticalSpeedRatio   up / down speed relative to the moving speed
     * @param {number} options.accelerationTime     seconds to get close (63%) to the target speed
     * @param {number} options.minAltitude          minimum height above the terrain
     * @param {number} options.maxAltitude          maximum height above the terrain
     * @param {number} options.boundsMargin         distance kept from the edges of the terrain
     * @param {number} options.maxPitch             radians, nose down at full forward speed
     * @param {number} options.maxRoll              radians, sideways lean when turning at full speed
     * @param {number} options.tiltTime             seconds to follow a change of the lean
     * @param {number} options.propellerBoost       extra propeller speed at full effort (0.5 = +50%)
     */
    constructor(drone, terrain, params, {
        verticalSpeedRatio = 0.6,
        accelerationTime = 0.35,
        minAltitude = 0.5,
        maxAltitude = 30,
        boundsMargin = 5,
        maxPitch = 0.25,
        maxRoll = 0.3,
        tiltTime = 0.2,
        propellerBoost = 0.6
    } = {}) {
        this.drone = drone;
        this.terrain = terrain;
        this.params = params;
        this.options = {
            verticalSpeedRatio, accelerationTime, minAltitude, maxAltitude,
            boundsMargin, maxPitch, maxRoll, tiltTime, propellerBoost
        };

        this.keys = new Set();
        this.basePropellerSpeed = drone.propellerSpeed;
        this.takeControl();
        this.attachKeyboard();
    }

    attachKeyboard() {
        window.addEventListener('keydown', (event) => {
            if (!DRONE_KEYS.has(event.code) || isTyping(event)) return;
            this.keys.add(event.code);
        });
        window.addEventListener('keyup', (event) => this.keys.delete(event.code));
        window.addEventListener('blur', () => this.keys.clear());
    }

    /**
     * @returns {boolean} true while the user is pressing a key of the drone
     */
    hasInput() {
        return this.keys.size > 0;
    }

    /**
     * the user starts piloting the drone from where it is (e.g. after the test patrol)
     */
    takeControl() {
        // the same order used in update(): yaw, then pitch (around Z), then roll (around X)
        const rotation = new THREE.Euler().setFromQuaternion(this.drone.quaternion, 'YZX');
        this.drone.heading = THREE.MathUtils.euclideanModulo(rotation.y, Math.PI * 2);
        this.pitch = rotation.z;
        this.roll = rotation.x;

        this.drone.speed = 0;
        this.verticalSpeed = 0;
        this.yawRate = 0;
        this.collisionSlowdown = false;
    }

    /**
     * Applies or clears the speed limit used while moving through vegetation.
     * @param {boolean} active
     */
    setCollisionSlowdown(active) {
        this.collisionSlowdown = active;
        if (!active) return;

        const maxSpeed = 2 * Math.abs(this.params.moveSpeed) / 3;
        const maxVerticalSpeed = maxSpeed * this.options.verticalSpeedRatio;
        this.drone.speed = THREE.MathUtils.clamp(this.drone.speed, -maxSpeed, maxSpeed);
        this.verticalSpeed = THREE.MathUtils.clamp(this.verticalSpeed, -maxVerticalSpeed, maxVerticalSpeed);
    }

    /**
     * @param {number} delta seconds since the previous frame
     */
    update(delta) {
        const { moveSpeed } = this.params;
        const rotationSpeed = THREE.MathUtils.degToRad(this.params.rotationSpeed);
        const speedLimit = this.collisionSlowdown ? 2 * Math.abs(moveSpeed) / 3 : Math.abs(moveSpeed);
        const verticalSpeed = speedLimit * this.options.verticalSpeedRatio;

        // -1, 0 or 1 for each pair of keys
        const forward = this.axis('KeyW', 'KeyS');
        const turn = this.axis('KeyA', 'KeyD');
        const lift = this.axis('KeyI', 'KeyJ');

        // smooth acceleration and braking towards the speed asked by the keys
        const smoothing = 1 - Math.exp(-delta / this.options.accelerationTime);
        this.drone.speed = THREE.MathUtils.lerp(this.drone.speed, forward * Math.sign(moveSpeed) * speedLimit, smoothing);
        this.verticalSpeed = THREE.MathUtils.lerp(this.verticalSpeed, lift * verticalSpeed, smoothing);
        this.yawRate = THREE.MathUtils.lerp(this.yawRate, turn * rotationSpeed, smoothing);

        // positive yaw turns the front (+X) towards -Z, which is the left of the drone
        this.drone.heading = THREE.MathUtils.euclideanModulo(
            this.drone.heading + this.yawRate * delta,
            Math.PI * 2
        );
        const direction = new THREE.Vector3(Math.cos(this.drone.heading), 0, -Math.sin(this.drone.heading));

        const position = this.drone.position;
        position.addScaledVector(direction, this.drone.speed * delta);
        position.y += this.verticalSpeed * delta;
        this.keepInsideLimits();

        this.updateTilt(delta, moveSpeed, rotationSpeed);
        this.updatePropellers(moveSpeed, verticalSpeed);
    }

    /**
     * @returns {number} 1 if only the positive key is pressed, -1 if only the negative one, 0 otherwise
     */
    axis(positiveKey, negativeKey) {
        return (this.keys.has(positiveKey) ? 1 : 0) - (this.keys.has(negativeKey) ? 1 : 0);
    }

    /**
     * the drone stays inside the terrain and between the minimum and maximum height above it
     */
    keepInsideLimits() {
        const position = this.drone.position;
        const halfSize = this.terrain.terrainWidth / 2 - this.options.boundsMargin;
        position.x = THREE.MathUtils.clamp(position.x, -halfSize, halfSize);
        position.z = THREE.MathUtils.clamp(position.z, -halfSize, halfSize);

        const ground = this.terrain.getHeightAt(position.x, position.z);
        const minimum = ground + this.options.minAltitude;
        const maximum = ground + this.options.maxAltitude;

        // at a limit the drone stops going further in that direction
        if (position.y <= minimum) {
            position.y = minimum;
            this.verticalSpeed = Math.max(this.verticalSpeed, 0);
        } else if (position.y >= maximum) {
            position.y = maximum;
            this.verticalSpeed = Math.min(this.verticalSpeed, 0);
        }
    }

    /**
     * nose down when going forward (up when going backward) and sideways lean when turning while moving
     */
    updateTilt(delta, moveSpeed, rotationSpeed) {
        const speedRatio = moveSpeed > 0 ? THREE.MathUtils.clamp(this.drone.speed / moveSpeed, -1, 1) : 0;
        const turnRatio = rotationSpeed > 0 ? THREE.MathUtils.clamp(this.yawRate / rotationSpeed, -1, 1) : 0;

        // a negative rotation around Z lowers the front (+X); a negative rotation around X lowers the left (-Z)
        const targetPitch = -this.options.maxPitch * speedRatio;
        const targetRoll = -this.options.maxRoll * turnRatio * Math.abs(speedRatio);

        const smoothing = 1 - Math.exp(-delta / this.options.tiltTime);
        this.pitch = THREE.MathUtils.lerp(this.pitch, targetPitch, smoothing);
        this.roll = THREE.MathUtils.lerp(this.roll, targetRoll, smoothing);

        this.drone.rotation.set(this.roll, this.drone.heading, this.pitch, 'YZX');
    }

    /**
     * the propellers spin faster while the drone moves
     */
    updatePropellers(moveSpeed, verticalSpeed) {
        if (this.basePropellerSpeed === undefined) return;

        const horizontal = moveSpeed > 0 ? Math.abs(this.drone.speed) / moveSpeed : 0;
        const vertical = verticalSpeed > 0 ? Math.abs(this.verticalSpeed) / verticalSpeed : 0;
        const effort = Math.min(1, Math.max(horizontal, vertical));

        this.drone.propellerSpeed = this.basePropellerSpeed * (1 + this.options.propellerBoost * effort);
    }
}

// inputs that keep the focus after a click but do not take text (the drone keys still work)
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

export { DroneController };
