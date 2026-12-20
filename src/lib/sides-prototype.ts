/**
 * THROWAWAY PROTOTYPE — How many sides? redesign, round 1 (mechanics).
 *
 * Three candidate mechanics over the same four demo boards mirroring levels
 * 1 / 4 / 7 / 10 and validated against sides.ts, reusing only the existing
 * shared art (SidesArt shapes, BunnyFace happy bunny, FruitArt fruit.*
 * stickers, Confetti):
 *   A. Shape garden — a sunny garden with a wooden flower sign showing the
 *      shape and numbered flower pots as options.
 *   B. Geoboard workshop — a cozy carpenter workbench with an easel card and
 *      chunky wooden number blocks.
 *   C. Shape-bot scanner — a toy factory with a friendly boxy shape-bot, a
 *      conveyor tray carrying the shape card and number console keys.
 * Never merged.
 */
import { SIDES, getSidesLevel, type SideShape, type SidesRound } from './sides.js';
import type { FruitId } from './count-fruit.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: 'Shape garden',
		tagline: "Count the shape's sides and tap the matching number flower pot",
		subtitle:
			'Count the straight sides on the wooden garden sign, then tap the matching number flower pot — honey ticks mark every side.',
		doneTitle: 'Shape garden complete!',
		doneSubtitle: "Every shape's sides were counted."
	},
	{
		key: 'B',
		label: 'Geoboard workshop',
		tagline: "Tap the number block that matches the shape's sides",
		subtitle:
			'Count the straight sides on the easel card, then tap the matching wooden number block — honey pegs mark every side.',
		doneTitle: 'Geoboard workshop complete!',
		doneSubtitle: "Every shape's sides were counted."
	},
	{
		key: 'C',
		label: 'Shape-bot scanner',
		tagline: 'Press the number of sides and let the robot scan the shape',
		subtitle:
			'Count the straight sides on the conveyor tray, then press the matching number button — Shape-bot scans and highlights every side.',
		doneTitle: 'Shape-bot complete!',
		doneSubtitle: "Every shape's sides were counted."
	}
];

export interface SidesDemoBoard extends SidesRound {
	id: number;
	level: number;
	label: string;
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 7 and 10). */
export const DEMO_BOARDS: SidesDemoBoard[] = [
	{
		id: 1,
		level: 1,
		shape: 'triangle',
		answer: 3,
		options: [3, 5, 6],
		label: 'Level 1 · triangle'
	},
	{ id: 2, level: 4, shape: 'square', answer: 4, options: [4, 3, 7], label: 'Level 4 · square' },
	{
		id: 3,
		level: 7,
		shape: 'hexagon',
		answer: 6,
		options: [5, 6, 7],
		label: 'Level 7 · hexagon (tight)'
	},
	{
		id: 4,
		level: 10,
		shape: 'pentagon',
		answer: 5,
		options: [4, 5, 6],
		label: 'Level 10 · pentagon (tight)'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

export const DEMO_FRUITS: FruitId[] = [
	'apple',
	'banana',
	'cherry',
	'grapes',
	'lemon',
	'orange',
	'peach',
	'pear',
	'strawberry',
	'watermelon'
];

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

/** True when a demo board is legal for its level config in sides.ts. */
export function boardFitsLevel(
	board: SidesDemoBoard,
	config = getSidesLevel(board.level)
): boolean {
	if (!config) return false;
	if (!config.shapes.includes(board.shape)) return false;
	if (board.answer !== SIDES[board.shape]) return false;
	if (board.options.length !== 3) return false;
	if (new Set(board.options).size !== board.options.length) return false;
	if (!board.options.includes(board.answer)) return false;
	if (!board.options.every((value) => Number.isInteger(value) && value >= 2 && value <= 8)) {
		return false;
	}
	if (config.tight) {
		const near = [board.answer - 1, board.answer + 1].filter((value) => value >= 2 && value <= 8);
		if (!near.every((value) => board.options.includes(value))) return false;
	}
	return true;
}

export function equationFor(shape: SideShape): string {
	return `${shape} = ?`;
}

export interface SideMarker {
	index: number;
	/** Marker position in the SidesArt 64×64 viewBox, just outside the side midpoint. */
	x: number;
	y: number;
	/** Outward normal angle in degrees. */
	angle: number;
	/** Side midpoint in the 64×64 viewBox. */
	midX: number;
	midY: number;
}

/**
 * One tick per straight side, placed just outside each side midpoint of the
 * SidesArt shape geometry (triangle / square / pentagon / hexagon).
 */
export function sideMarkerGeometry(shape: SideShape, offset = 4.8): SideMarker[] {
	const sides = SIDES[shape];
	const cx = 32;
	const cy = shape === 'triangle' ? 34 : shape === 'pentagon' ? 33 : 32;
	const radius = 22;
	let vertices: { x: number; y: number }[];
	if (shape === 'square') {
		vertices = [
			{ x: 14, y: 14 },
			{ x: 50, y: 14 },
			{ x: 50, y: 50 },
			{ x: 14, y: 50 }
		];
	} else {
		const start = sides === 6 ? -Math.PI / 2 + Math.PI / 6 : -Math.PI / 2;
		vertices = Array.from({ length: sides }, (_, index) => {
			const angle = start + (index * 2 * Math.PI) / sides;
			return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
		});
	}
	return vertices.map((a, index) => {
		const b = vertices[(index + 1) % vertices.length];
		const midX = (a.x + b.x) / 2;
		const midY = (a.y + b.y) / 2;
		const dx = midX - cx;
		const dy = midY - cy;
		const length = Math.hypot(dx, dy) || 1;
		const nx = dx / length;
		const ny = dy / length;
		const angle = (Math.atan2(ny, nx) * 180) / Math.PI;
		return {
			index,
			x: Number((midX + nx * offset).toFixed(2)),
			y: Number((midY + ny * offset).toFixed(2)),
			angle: Number(angle.toFixed(1)),
			midX: Number(midX.toFixed(2)),
			midY: Number(midY.toFixed(2))
		};
	});
}
