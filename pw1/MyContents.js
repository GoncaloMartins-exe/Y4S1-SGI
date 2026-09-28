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

        // plane related attributes
        this.diffusePlaneColor = "#808080"
        this.specularPlaneColor = "#808080"
        this.planeShininess = 100
        this.planeMaterial = new THREE.MeshPhongMaterial({ color: this.diffusePlaneColor, 
            specular: this.specularPlaneColor, emissive: "#000000", shininess: this.planeShininess })

        // room related attributes
        this.roomWidth = 10
        this.roomDepth = 10
        this.wallHeight = 5
        this.walls = []
        this.wallMaterial = new THREE.MeshPhongMaterial({
            color: "#d8c9b5",
            specular: "#333333",
            shininess: 20,
            side: THREE.DoubleSide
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

        const rightWall = new THREE.Mesh(sideGeometry, this.wallMaterial)
        rightWall.position.set(halfWidth, halfHeight, 0)
        rightWall.rotation.y = -Math.PI / 2

        this.walls = [backWall, frontWall, leftWall, rightWall]
        for (const wall of this.walls) {
            this.app.scene.add(wall)
        }
    }

    buildGeometricDecorations() {
        
        const circleGeometry = new THREE.CircleGeometry(0.7, 32)
        const circleMaterial = new THREE.MeshPhongMaterial({
            color: "#4f86c6",
            specular: "#555555",
            shininess: 30,
            side: THREE.DoubleSide
        })
        const wallCircle = new THREE.Mesh(circleGeometry, circleMaterial)
        wallCircle.position.set(0, 3.6, -this.roomDepth / 2 + 0.01)
        this.app.scene.add(wallCircle)

        const polyhedronGeometry = new THREE.OctahedronGeometry(0.35)
        const polyhedronMaterial = new THREE.MeshPhongMaterial({
            color: "#55aa77",
            specular: "#888888",
            shininess: 60
        })
        const polyhedron = new THREE.Mesh(polyhedronGeometry, polyhedronMaterial)
        polyhedron.position.set(1.2, 2.85, 0)
        this.app.scene.add(polyhedron)
    }

    buildPartialGeometries() {
        const partialMaterial = new THREE.MeshPhongMaterial({
            color: "#d98236",
            specular: "#666666",
            shininess: 40,
            side: THREE.DoubleSide
        })

        const sphereGeometry = new THREE.SphereGeometry(
            0.6, 32, 16,
            0, Math.PI,
            0, Math.PI
        )
        const partialSphere = new THREE.Mesh(sphereGeometry, partialMaterial)
        partialSphere.position.set(-3, 0.6, -3)
        this.app.scene.add(partialSphere)

        const cylinderGeometry = new THREE.CylinderGeometry(
            0.5, 0.5, 1.2,
            32, 1, false,
            0, Math.PI
        )
        const partialCylinder = new THREE.Mesh(cylinderGeometry, partialMaterial)
        partialCylinder.position.set(0, 0.6, -3)
        this.app.scene.add(partialCylinder)

        const coneGeometry = new THREE.ConeGeometry(
            0.6, 1.2,
            32, 1, false,
            0, Math.PI
        )
        const partialCone = new THREE.Mesh(coneGeometry, partialMaterial)
        partialCone.position.set(3, 0.6, -3)
        this.app.scene.add(partialCone)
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
/* ____________________________________________________________________________________________
        // add a point light on top of the model
        const pointLight = new THREE.PointLight( 0xffffff, 500, 0 );
        pointLight.position.set( 0, -20, 0 );
        this.app.scene.add( pointLight );

        // add a point light helper for the previous point light
        const sphereSize = 0.5;
        const pointLightHelper = new THREE.PointLightHelper( pointLight, sphereSize );
        this.app.scene.add( pointLightHelper );
   ____________________________________________________________________________________________ */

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
