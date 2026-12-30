// Every balance number in one place. Distances are metres, times are seconds.
export const MOVE = { speed: 6.4, accel: 60, airAccel: 22, gravity: 23, jump: 8.4 };
export const BOOMERANG = { damage: 35, farDamage: 22, fullDamageRange: 11, range: 19, speed: 34, returnSpeed: 40, radius: .45, cooldown: .75 };
export const BLADE = { damage: 25, reach: 2.9, cooldown: .45 };
export const LEAP = { cooldown: 8, launch: 15.5, carry: .55 };                 // carry: how long the boomerang is busy underfoot
export const TORNADO = { cooldown: 14, range: 9, speed: 24, duration: 4, radius: 6.5, pull: 9, dps: 9, canThrow: true }; // canThrow: may throw while it spins
export const GLIDE = { fall: 1.7, speed: 8 };
export const DUMMY = { respawn: 2.5 };
