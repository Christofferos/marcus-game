// Keyboard state and the touch joystick (drag anywhere on the canvas).
// onKeyDown runs before a key is recorded; return false from it to keep the key out of `keys`.
export function createInput({ canvas, stickEl, onKeyDown, onPointerDown }) {
	const keys = {};
	const joystick = { on: false, id: null, x: 0, y: 0, mag: 0, ox: 0, oy: 0 };

	addEventListener("keydown", (event) => {
		if (onKeyDown && onKeyDown(event) === false) return;
		keys[event.code] = true;
	});

	addEventListener("keyup", (event) => {
		keys[event.code] = false;
	});

	canvas.addEventListener("pointerdown", (event) => {
		if (onPointerDown) onPointerDown(event);
		if (joystick.on) return;
		joystick.on = true;
		joystick.id = event.pointerId;
		joystick.ox = event.clientX;
		joystick.oy = event.clientY;
		joystick.x = 0;
		joystick.y = 0;

		if (event.pointerType !== "mouse") {
			stickEl.style.display = "block";
			stickEl.style.left = event.clientX + "px";
			stickEl.style.top = event.clientY + "px";
			stickEl.firstChild.style.transform = "";
		}
	});

	addEventListener("pointermove", (event) => {
		if (!joystick.on || event.pointerId !== joystick.id) return;
		const dx = event.clientX - joystick.ox;
		const dy = event.clientY - joystick.oy;
		const dist = Math.hypot(dx, dy) / 50;
		const norm = Math.max(1, dist);
		joystick.mag = dist;
		joystick.x = dx / 50 / norm;
		joystick.y = dy / 50 / norm;
		stickEl.firstChild.style.transform = `translate(${joystick.x * 34}px,${joystick.y * 34}px)`;
	});

	function endJoystick(event) {
		if (event.pointerId !== joystick.id) return;
		joystick.on = false;
		joystick.x = 0;
		joystick.y = 0;
		joystick.mag = 0;
		stickEl.style.display = "none";
	}
	addEventListener("pointerup", endJoystick);
	addEventListener("pointercancel", endJoystick);

	// Tank-style steering: turn left/right, move forward/back, run with Shift or a long drag.
	function getSteering() {
		const turn = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0) - joystick.x;
		const move = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joystick.y;
		const running = (keys.ShiftLeft || keys.ShiftRight || joystick.mag > 1.6) && move > 0.5;
		return { turn, move, running };
	}

	// Forget held keys, e.g. when an overlay takes the keyboard and the keyup goes elsewhere.
	function releaseKeys() {
		for (const code in keys) keys[code] = false;
	}

	return { keys, joystick, getSteering, releaseKeys };
}
