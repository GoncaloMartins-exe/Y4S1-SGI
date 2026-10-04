import * as THREE from 'three';
import { MyAxis } from './MyAxis.js';
import { MyTable } from './MyTable.js';

/**
 *  This class contains the contents of out application
 */
class MyContents  {

    /**
       constructs the object
       @param {MyApp} app The application object
    */ 
    constructor(app) {
        this.app = app
        this.axis = null
        this.table = null

        // box related attributes
        this.boxMesh = null
        this.boxMeshSize = 1.0
        this.boxEnabled = false
        this.lastBoxEnabled = null
        this.boxDisplacement = new THREE.Vector3(0,2,0)

        // room related attributes
        this.roomWidth = 10
        this.roomDepth = 10
        this.wallHeight = 5

        // plane related attributes
        this.diffusePlaneColor = "#ffffff"
        // Exercise 5: pure red
        // this.diffusePlaneColor = "#ff0000"
        this.specularPlaneColor = "#808080"
        this.planeShininess = 100
        this.floorTileSize = 1
        this.planeTexture = null
        this.planeMaterial = null

        // wall related attributes
        this.walls = []
        this.wallMaterial = new THREE.MeshPhongMaterial({
            color: "#d8c9b5",
            specular: "#000000",
            side: THREE.DoubleSide
        })

        // texture related attributes
        this.textureLoader = new THREE.TextureLoader()
        this.mirroredTexture = null
        this.mirroredMaterial = null
        this.windowSize = 2.5
        this.windowWrapMode = 'Clamp to Edge'
        this.windowUpsideDown = false
        this.windowTexture = null
        this.windowMaterial = null

        this.landscapeTexture = null
        this.landscapeMaterial = null
        this.landscapeHeightRatio = 0.5

        this.woodTexture = null
        this.woodMaterial = null
    }

    /**
     * builds the floor material
     */
    buildFloorMaterial() {
        // Exercise 5: floor texture, repeat 3x4
        this.planeTexture = this.textureLoader.load('textures/floor.png')
        this.planeTexture.colorSpace = THREE.SRGBColorSpace
        this.planeTexture.wrapS = THREE.RepeatWrapping
        this.planeTexture.wrapT = THREE.RepeatWrapping
        // this.planeTexture.repeat.set(3, 4)

        // Exercise 5.1: repeat according to floor size
        this.planeTexture.repeat.set(this.roomWidth / this.floorTileSize, this.roomDepth / this.floorTileSize)

        this.planeMaterial = new THREE.MeshPhongMaterial({ color: this.diffusePlaneColor,
            specular: this.specularPlaneColor, emissive: "#000000", shininess: this.planeShininess,
            map: this.planeTexture })
    }

    /**
     * builds the mirrored repeat material
     */
    buildMirroredMaterial() {
        // Exercise 5.1: mirrored repeat
        this.mirroredTexture = this.textureLoader.load('textures/uv_grid.jpg')
        this.mirroredTexture.colorSpace = THREE.SRGBColorSpace
        this.mirroredTexture.wrapS = THREE.MirroredRepeatWrapping
        this.mirroredTexture.wrapT = THREE.MirroredRepeatWrapping
        this.mirroredTexture.repeat.set(4, 2)
        this.mirroredMaterial = new THREE.MeshPhongMaterial({
            color: "#ffffff",
            specular: "#222222",
            shininess: 10,
            map: this.mirroredTexture
        })
    }

    /**
     * builds the window material
     */
    buildWindowMaterial() {
        // Exercise 5.2: clamp to edge
        this.windowTexture = this.textureLoader.load('textures/window.jpg')
        this.windowTexture.colorSpace = THREE.SRGBColorSpace
        this.windowTexture.wrapS = THREE.ClampToEdgeWrapping
        this.windowTexture.wrapT = THREE.ClampToEdgeWrapping
        // square window centered on the wall
        this.windowTexture.repeat.set(this.roomDepth / this.windowSize, this.wallHeight / this.windowSize)
        this.updateWindowRotation(this.windowUpsideDown)
        this.windowMaterial = new THREE.MeshPhongMaterial({
            color: "#ffffff",
            specular: "#000000",
            side: THREE.DoubleSide,
            map: this.windowTexture
        })
    }

    /**
     * builds the landscape window material for the opposite wall
     */
    buildLandscapeWindowMaterial() {
        this.landscapeTexture = this.textureLoader.load('textures/landscape.jpg')
        this.landscapeTexture.colorSpace = THREE.SRGBColorSpace

        this.landscapeMaterial = new THREE.MeshPhongMaterial({
            color: "#ffffff",
            emissive: "#ffffff",
            emissiveMap: this.landscapeTexture,
            emissiveIntensity: 1,
            shininess: 20,
            side: THREE.DoubleSide,
            map: this.landscapeTexture
        })

        this.woodTexture = this.textureLoader.load('textures/wood.jpg')
        this.woodTexture.colorSpace = THREE.SRGBColorSpace
        this.woodMaterial = new THREE.MeshPhongMaterial({
            color: "#ffffff",
            specular: "#222222",
            shininess: 10,
            map: this.woodTexture
        })
    }

    /**
     * builds the box mesh with material assigned
     */
    buildBox() {    
        let boxMaterial = new THREE.MeshPhongMaterial({ color: "#ffff77", 
        specular: "#000000", emissive: "#000000", shininess: 90 })

        // Create a Cube Mesh with basic material
        let box = new THREE.BoxGeometry(  this.boxMeshSize,  this.boxMeshSize,  this.boxMeshSize );
        this.boxMesh = new THREE.Mesh( box, boxMaterial );

        // Exercise 2.1: position -> rotation -> scale
        // this.boxMesh.position.y = this.boxDisplacement.y;
        // this.boxMesh.rotation.x = Math.PI / 6;
        // this.boxMesh.scale.set(3, 2, 1);

        // Exercise 2.2: two relative rotations of 30 degrees
        this.boxMesh.position.y = this.boxDisplacement.y;
        this.boxMesh.rotateX(Math.PI / 6);
        this.boxMesh.rotateX(Math.PI / 6);
        this.boxMesh.scale.set(3, 2, 1);
    }

    /**
     * builds the floor and the four walls of the room
     */
    buildRoom() {
        const floorGeometry = new THREE.PlaneGeometry(this.roomWidth, this.roomDepth)
        this.planeMesh = new THREE.Mesh(floorGeometry, this.planeMaterial)
        this.planeMesh.rotation.x = -Math.PI / 2
        this.planeMesh.position.y = 0
        this.app.scene.add(this.planeMesh)

        const frontBackGeometry = new THREE.PlaneGeometry(this.roomWidth, this.wallHeight)
        const sideGeometry = new THREE.PlaneGeometry(this.roomDepth, this.wallHeight)
        const halfHeight = this.wallHeight / 2
        const halfWidth = this.roomWidth / 2
        const halfDepth = this.roomDepth / 2

        const backWall = new THREE.Mesh(frontBackGeometry, this.wallMaterial)
        backWall.position.set(0, halfHeight, -halfDepth)

        const frontWall = new THREE.Mesh(frontBackGeometry, this.wallMaterial)
        frontWall.position.set(0, halfHeight, halfDepth)
        frontWall.rotation.y = Math.PI

        const leftWall = new THREE.Mesh(sideGeometry, this.wallMaterial)
        leftWall.position.set(-halfWidth, halfHeight, 0)
        leftWall.rotation.y = Math.PI / 2

        // Exercise 5.2: window wall
        const rightWall = new THREE.Mesh(sideGeometry, this.windowMaterial)
        rightWall.position.set(halfWidth, halfHeight, 0)
        rightWall.rotation.y = -Math.PI / 2

        this.walls = [backWall, frontWall, leftWall, rightWall]
        for (const wall of this.walls) {
            this.app.scene.add(wall)
        }

        // Window with the landscape image centered on the front wall
        const landscapeWidth = this.roomDepth * this.landscapeHeightRatio
        const landscapeHeight = this.wallHeight * this.landscapeHeightRatio
        const landscapeGeometry = new THREE.PlaneGeometry(landscapeWidth, landscapeHeight)
        const landscapeMesh = new THREE.Mesh(landscapeGeometry, this.landscapeMaterial)
        landscapeMesh.position.set(0, halfHeight, halfDepth - 0.01)
        landscapeMesh.rotation.y = Math.PI
        this.app.scene.add(landscapeMesh)

        this.buildWindowFrame(landscapeWidth, landscapeHeight, halfDepth, halfHeight)

        // Exercise 5.1: tapestry
        const tapestryGeometry = new THREE.PlaneGeometry(6, 3)
        const tapestry = new THREE.Mesh(tapestryGeometry, this.mirroredMaterial)
        tapestry.position.set(-halfWidth + 0.01, halfHeight, 0)
        tapestry.rotation.y = Math.PI / 2
        this.app.scene.add(tapestry)
    }

    buildGeometricDecorations() {

        // wall circle: clock
        const clockTexture = this.textureLoader.load('textures/clock.png')
        clockTexture.colorSpace = THREE.SRGBColorSpace
        const circleGeometry = new THREE.CircleGeometry(0.7, 32)
        const circleMaterial = new THREE.MeshPhongMaterial({
            color: "#ffffff",
            specular: "#222222",
            shininess: 10,
            map: clockTexture
        })
        const wallCircle = new THREE.Mesh(circleGeometry, circleMaterial)
        wallCircle.position.set(0, 3.6, -this.roomDepth / 2 + 0.06)
        this.app.scene.add(wallCircle)

        // clock plate: wood
        const rimGeometry = new THREE.CylinderGeometry(0.78, 0.78, 0.08, 48)
        const rim = new THREE.Mesh(rimGeometry, this.woodMaterial)
        rim.rotation.x = Math.PI / 2
        rim.position.set(0, 3.6, -this.roomDepth / 2 + 0.005)
        this.app.scene.add(rim)

        // octahedron: polished gem
        const polyhedronGeometry = new THREE.OctahedronGeometry(0.35)
        const polyhedronMaterial = new THREE.MeshPhongMaterial({
            color: "#7fd8c4",
            specular: "#ffffff",
            shininess: 150
        })
        const polyhedron = new THREE.Mesh(polyhedronGeometry, polyhedronMaterial)
        polyhedron.position.set(1.2, 2.85, 0)
        this.app.scene.add(polyhedron)
    }

    buildPartialGeometries() {
        // partial sphere: gold
        const goldMaterial = new THREE.MeshPhongMaterial({
            color: "#8a6a1f",
            specular: "#ffd36b",
            shininess: 90,
            side: THREE.DoubleSide
        })

        // partial cylinder: wood
        const cylinderWoodTexture = this.textureLoader.load('textures/wood.jpg')
        cylinderWoodTexture.colorSpace = THREE.SRGBColorSpace
        cylinderWoodTexture.wrapS = THREE.RepeatWrapping
        cylinderWoodTexture.repeat.set(2, 1)
        const cylinderWoodMaterial = new THREE.MeshPhongMaterial({
            color: "#ffffff",
            specular: "#222222",
            shininess: 15,
            side: THREE.DoubleSide,
            map: cylinderWoodTexture
        })

        // partial cone: ceramic blue
        const ceramicMaterial = new THREE.MeshPhongMaterial({
            color: "#2f5d8a",
            specular: "#cccccc",
            shininess: 120,
            side: THREE.DoubleSide
        })

        const sphereGeometry = new THREE.SphereGeometry(
            0.6, 32, 16,
            0, Math.PI,
            0, Math.PI
        )
        const partialSphere = new THREE.Mesh(sphereGeometry, goldMaterial)
        partialSphere.position.set(-3, 0.6, -3)
        this.app.scene.add(partialSphere)

        const cylinderGeometry = new THREE.CylinderGeometry(
            0.5, 0.5, 1.2,
            32, 1, false,
            0, Math.PI
        )
        const partialCylinder = new THREE.Mesh(cylinderGeometry, cylinderWoodMaterial)
        partialCylinder.position.set(0, 0.6, -3)
        this.app.scene.add(partialCylinder)

        const coneGeometry = new THREE.ConeGeometry(
            0.6, 1.2,
            32, 1, false,
            0, Math.PI
        )
        const partialCone = new THREE.Mesh(coneGeometry, ceramicMaterial)
        partialCone.position.set(3, 0.6, -3)
        this.app.scene.add(partialCone)
    }

    buildWindowFrame(landscapeWidth, landscapeHeight, halfDepth, halfHeight) {
        const frameWidth = 0.2
        const frameThickness = 0.1

        const topBottomGeo = new THREE.BoxGeometry(landscapeWidth + 2 * frameWidth, frameWidth, frameThickness)
        const leftRightGeo = new THREE.BoxGeometry(frameWidth, landscapeHeight, frameThickness)

        // Superior Frame
        const topFrame = new THREE.Mesh(topBottomGeo, this.woodMaterial)
        topFrame.position.set(0, halfHeight + landscapeHeight / 2 + frameWidth / 2, halfDepth - frameThickness / 2 - 0.01)
        this.app.scene.add(topFrame)

        // Inferior Frame
        const bottomFrame = new THREE.Mesh(topBottomGeo, this.woodMaterial)
        bottomFrame.position.set(0, halfHeight - landscapeHeight / 2 - frameWidth / 2, halfDepth - frameThickness / 2 - 0.01)
        this.app.scene.add(bottomFrame)

        // Right Frame
        const rightFrame = new THREE.Mesh(leftRightGeo, this.woodMaterial)
        rightFrame.position.set(-landscapeWidth / 2 - frameWidth / 2, halfHeight, halfDepth - frameThickness / 2 - 0.01)
        this.app.scene.add(rightFrame)

        // Left Frame
        const leftFrame = new THREE.Mesh(leftRightGeo, this.woodMaterial)
        leftFrame.position.set(landscapeWidth / 2 + frameWidth / 2, halfHeight, halfDepth - frameThickness / 2 - 0.01)
        this.app.scene.add(leftFrame)
    }

    /**
     * initializes the contents
     */
    init() {
       
        // create once 
        if (this.axis === null) {
            // create and attach the axis to the scene
            this.axis = new MyAxis(this)
            this.app.scene.add(this.axis)
        }
        // The point light is placed at the bulb of the lamp on the table.
        this.pointLight = new THREE.PointLight( 0xfff2c2, 25, 8, 2 );
        this.pointLight.position.set( 0, 3.53, 0 );
        this.app.scene.add( this.pointLight );

        this.directionalLight = new THREE.DirectionalLight( 0xffffff, 15 );
        this.directionalLight.position.set( 5, 10, 2 );
        this.directionalLight.target.position.set( 1, 0, 1 );
        this.app.scene.add( this.directionalLight.target );
        this.app.scene.add( this.directionalLight );

        this.directionalLightHelper = new THREE.DirectionalLightHelper( this.directionalLight, 1 );
        this.app.scene.add( this.directionalLightHelper );

        // add an ambient light
        const ambientLight = new THREE.AmbientLight( 0x444444 );
        this.app.scene.add( ambientLight );

        this.spotLight = new THREE.SpotLight( 0xffffff, 15, 14, THREE.MathUtils.degToRad(20), 0, 0 );
        this.spotLight.position.set( 5, 10, 2 );
        this.spotLight.target.position.set( 1, 0, 1 );
        this.app.scene.add( this.spotLight );
        this.app.scene.add( this.spotLight.target );

        this.spotLightHelper = new THREE.SpotLightHelper( this.spotLight );
        this.app.scene.add( this.spotLightHelper );

        this.buildBox()

        this.buildFloorMaterial()
        this.buildMirroredMaterial()
        this.buildWindowMaterial()
        this.buildLandscapeWindowMaterial()
        this.buildRoom()

        // MyTable is a compound Object3D; only the complete table is added here.
        this.table = new MyTable()
        this.app.scene.add(this.table)

        this.buildGeometricDecorations()
        this.buildPartialGeometries()
    }
    
    /**
     * updates the diffuse plane color and the material
     * @param {THREE.Color} value 
     */
    updateDiffusePlaneColor(value) {
        this.diffusePlaneColor = value
        this.planeMaterial.color.set(this.diffusePlaneColor)
    }
    /**
     * updates the specular plane color and the material
     * @param {THREE.Color} value 
     */
    updateSpecularPlaneColor(value) {
        this.specularPlaneColor = value
        this.planeMaterial.specular.set(this.specularPlaneColor)
    }
    /**
     * updates the plane shininess and the material
     * @param {number} value 
     */
    updatePlaneShininess(value) {
        this.planeShininess = value
        this.planeMaterial.shininess = this.planeShininess
    }
    /**
     * updates the window texture wrap mode
     * @param {string} value 
     */
    updateWindowWrapMode(value) {
        // Exercise 5.2: change wrap mode
        this.windowWrapMode = value
        const wrap = value === 'Repeat' ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
        this.windowTexture.wrapS = wrap
        this.windowTexture.wrapT = wrap
        this.windowTexture.needsUpdate = true
    }
    /**
     * rotates the window texture
     * @param {boolean} value 
     */
    updateWindowRotation(value) {
        // Exercise 5.2: upside down
        this.windowUpsideDown = value
        const rotation = value ? Math.PI : 0
        this.windowTexture.rotation = rotation

        // keep the window centered after rotating
        const cos = Math.cos(rotation)
        const sin = Math.sin(rotation)
        const repeat = this.windowTexture.repeat
        this.windowTexture.offset.set(
            0.5 - repeat.x * (cos * 0.5 + sin * 0.5),
            0.5 - repeat.y * (-sin * 0.5 + cos * 0.5)
        )
    }
    /**
     * updates the spotlight helper after a light/target change
     */
    updateSpotLightHelper() {
        this.spotLightHelper.update();
    }
    
    /**
     * rebuilds the box mesh if required
     * this method is called from the gui interface
     */
    rebuildBox() {
        // remove boxMesh if exists
        if (this.boxMesh !== undefined && this.boxMesh !== null) {  
            this.app.scene.remove(this.boxMesh)
        }
        this.buildBox();
        this.lastBoxEnabled = null
    }
    
    /**
     * updates the box mesh if required
     * this method is called from the render method of the app
     * updates are trigered by boxEnabled property changes
     */
    updateBoxIfRequired() {
        if (this.boxEnabled !== this.lastBoxEnabled) {
            this.lastBoxEnabled = this.boxEnabled
            if (this.boxEnabled) {
                this.app.scene.add(this.boxMesh)
            }
            else {
                this.app.scene.remove(this.boxMesh)
            }
        }
    }

    /**
     * updates the contents
     * this method is called from the render method of the app
     * 
     */
    update() {
        // check if box mesh needs to be updated
        this.updateBoxIfRequired()
        this.updateSpotLightHelper()

        // sets the box mesh position based on the displacement vector
        this.boxMesh.position.x = this.boxDisplacement.x
        this.boxMesh.position.y = this.boxDisplacement.y
        this.boxMesh.position.z = this.boxDisplacement.z
        
    }

}

export { MyContents };
