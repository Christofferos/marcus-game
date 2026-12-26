// Game-clock timers: wait() resolves after `seconds` of frame time, so cutscenes pause with the render loop.
// Skippable waits (dialogue lines) can be cut short with skip().
export function createTimers() {
	const active = [];

	return {
		wait(seconds, skippable) {
			return new Promise((resolve) => active.push({ t: seconds, r: resolve, skippable }));
		},
		// Shortens every skippable wait; returns whether there was one.
		skip() {
			let skippedAny = false;
			active.forEach((timer) => {
				if (timer.skippable) {
					skippedAny = true;
					timer.t = Math.min(timer.t, 0.04);
				}
			});
			return skippedAny;
		},
		tick(dt) {
			for (let i = active.length - 1; i >= 0; i--) {
				const timer = active[i];
				timer.t -= dt;
				if (timer.t <= 0) {
					active.splice(i, 1);
					timer.r();
				}
			}
		},
		clear() {
			active.length = 0;
		},
	};
}
