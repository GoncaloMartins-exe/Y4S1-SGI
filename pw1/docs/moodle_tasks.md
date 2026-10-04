# Moodle Task

---



## PW1 - A

I did not notice any visual difference when I changed the order of the lines setting **position**, **rotation**, and **scale**. I was only assigning values to the object's properties, and Three.js uses those values to build its transformation matrix before rendering. So changing the order of these assignments did not change the final result.

## PW1 - B

Setting **rotation.x** to 30° twice did not add the angles: the second assignment just set the same value again, so the box stayed at 30°. When I called **rotateX()** twice with 30° each time, the rotations accumulated and the box ended up rotated by 60°. This is similar to WebGL/WebCGF, where successive rotation calls are combined. The difference is that assigning **rotation.x** sets an absolute angle, while **rotateX()** rotates the object relative to its current orientation.

## PW1 - C

### 1 
Shininess only affects the specular component. Higher values ​​produce a sharper, smaller focal point. Lower values ​​produce a softer, broader point. Diffuse and specular do not depend on shininess so they stay the same.

### 2
Red Point: diffuse gradient and specular highlight are still the same but now red instead of white. The gradient still exists but in red. Red Ambient: The whole scene is more white, so the red now is pinkish, probably due to the white light that adds blue and green to the ambient.


### 3
After the light source was moved it was below the floor so it no longer receives specular or diffuse light, only showing the ambient component only for the ground floor. The walls are still lit but from below, so the gradient is inverted.

## PW1 - D

### 1

### 2

## PW1 - E
