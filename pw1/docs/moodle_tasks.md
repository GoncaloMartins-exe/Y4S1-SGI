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
Yes, when only the directional light was on the scene went dark with a small light focus only for the target. When disabling the spotlight barely any change was noticed. After the position was set to (5,3,2) and the target to 3, the cone was almost horizontal and the lit area was unusual.

### 2
The helper is not updated automatically, so it needs an update() after making changes to angle, position, distance, etc. Also penumbra had no effect on the helper because it only uses distance and angle.
When disabling the checkbox “visible” didn’t hide the helper so the cone stayed visible in the scene.

## PW1 - E

Yes, the changes of the wrap mode were visible in real time, but only after setting **texture.needsUpdate = true**. Changing only **wrapS** and **wrapT** is not enough, because the wrap mode is applied when the texture is sent to the GPU, which had already happened. Setting **needsUpdate** makes the texture be updated on the next render.

The wrap mode is changed through a dropdown in the GUI that switches the window texture between **Clamp to Edge** and **Repeat**. With Clamp to Edge the window only appears once, centered on the wall, and the rest of the wall is filled with the edge pixels of the image stretched out. With Repeat the whole wall is filled with copies of the window.