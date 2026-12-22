import { describe, expect, test } from 'vitest';
import { SoundPlayer, trackForPath } from './sound';

describe('trackForPath', () => {
	test('shelf uses home, play routes use game', () => {
		expect(trackForPath('/')).toBe('home');
		expect(trackForPath('/it')).toBe('home');
		expect(trackForPath('/play/count-fruit')).toBe('game');
		expect(trackForPath('/ro/play/jigsaw/3')).toBe('game');
	});
});

describe('SoundPlayer volumes', () => {
	test('stores music and sfx multipliers clamped to 0..1', () => {
		const player = new SoundPlayer();
		expect(player.musicVolumeLevel).toBe(1);
		expect(player.sfxVolumeLevel).toBe(1);
		player.setMusicVolume(0.4);
		player.setSfxVolume(0.7);
		expect(player.musicVolumeLevel).toBeCloseTo(0.4);
		expect(player.sfxVolumeLevel).toBeCloseTo(0.7);
		player.setMusicVolume(2);
		player.setSfxVolume(-1);
		expect(player.musicVolumeLevel).toBe(1);
		expect(player.sfxVolumeLevel).toBe(0);
	});
});
