<script lang="ts">
	import type { PlaceId } from '#lib/map-places.js';

	interface Props {
		place: PlaceId;
		/** Stagger index for the idle motion phase. */
		i?: number;
	}

	let { place, i = 0 }: Props = $props();
</script>

{#if place === 'home'}
	<svg
		class="place-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<rect x="52" y="15" width="8" height="15" rx="1.5" fill="#b85a3c" />
		<rect x="50" y="13" width="12" height="4" rx="1.5" fill="#9c482e" />
		<circle cx="58" cy="9" r="3" fill="#e8e2d8" opacity="0.9" />
		<path
			d="M10,42 L40,16 L70,42"
			fill="#c45c3a"
			stroke="#9c482e"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<rect
			x="18"
			y="42"
			width="44"
			height="26"
			rx="2"
			fill="#f4d6a8"
			stroke="#d4a574"
			stroke-width="3"
		/>
		<rect
			x="34"
			y="50"
			width="12"
			height="18"
			rx="2"
			fill="#7ec8e8"
			stroke="#4a8fc0"
			stroke-width="2"
		/>
		<circle cx="43" cy="59" r="1.4" fill="#4a2c2a" />
		<rect
			x="23"
			y="49"
			width="7"
			height="8"
			rx="1"
			fill="#fff8e8"
			stroke="#d4a574"
			stroke-width="1.5"
		/>
		<rect
			x="50"
			y="49"
			width="7"
			height="8"
			rx="1"
			fill="#fff8e8"
			stroke="#d4a574"
			stroke-width="1.5"
		/>
		<ellipse cx="15" cy="68" rx="6" ry="3.5" fill="#7fd18a" />
		<ellipse cx="65" cy="68" rx="6" ry="3.5" fill="#7fd18a" />
	</svg>
{:else if place === 'school'}
	<svg
		class="place-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<rect x="39" y="5" width="2.5" height="15" fill="#8b5a3c" />
		<path d="M41.5,6 L54,9 L41.5,13 Z" fill="#e07070" />
		<path
			d="M10,35 L40,15 L70,35 Z"
			fill="#e8a04a"
			stroke="#c47a28"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<rect
			x="32"
			y="20"
			width="16"
			height="14"
			rx="1.5"
			fill="#fff8e8"
			stroke="#c47a28"
			stroke-width="2"
		/>
		<circle cx="40" cy="27" r="4.5" fill="#fff8e8" stroke="#4a8fc0" stroke-width="2" />
		<path
			d="M40,27 V24 M40,27 L42.5,28.5"
			stroke="#4a2c2a"
			stroke-width="1.5"
			stroke-linecap="round"
		/>
		<rect
			x="12"
			y="35"
			width="56"
			height="33"
			rx="3"
			fill="#7ec8e8"
			stroke="#4a8fc0"
			stroke-width="3"
		/>
		<rect x="18" y="41" width="8" height="7" rx="1" fill="#fff8e8" />
		<rect x="30" y="41" width="8" height="7" rx="1" fill="#fff8e8" />
		<rect x="42" y="41" width="8" height="7" rx="1" fill="#fff8e8" />
		<rect x="54" y="41" width="8" height="7" rx="1" fill="#fff8e8" />
		<rect
			x="34"
			y="53"
			width="12"
			height="15"
			rx="1.5"
			fill="#fff8e8"
			stroke="#4a8fc0"
			stroke-width="2"
		/>
		<path d="M40,53 V68" stroke="#4a8fc0" stroke-width="1.5" />
		<rect x="31" y="67" width="18" height="3" rx="1" fill="#d4a574" />
	</svg>
{:else if place === 'park'}
	<svg
		class="place-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<ellipse cx="40" cy="62" rx="28" ry="8" fill="#b8e0a0" />
		<rect x="36" y="40" width="8" height="22" rx="2" fill="#8b5a3c" />
		<circle cx="40" cy="32" r="16" fill="#6fbf73" />
		<circle cx="28" cy="36" r="10" fill="#7fd18a" />
		<circle cx="52" cy="36" r="10" fill="#7fd18a" />
	</svg>
{:else if place === 'store'}
	<svg
		class="place-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<rect
			x="22"
			y="8"
			width="36"
			height="10"
			rx="3"
			fill="#fff8e8"
			stroke="#d4a020"
			stroke-width="2"
		/>
		<circle cx="30" cy="13" r="2.5" fill="#e07070" />
		<path
			d="M36,13 H52"
			stroke="#d4a020"
			stroke-width="2.5"
			stroke-linecap="round"
			stroke-dasharray="3 4"
		/>
		<path
			d="M12,32 L20,20 H60 L68,32 Z"
			fill="#fff8e8"
			stroke="#c04040"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path d="M20,20 H28 L24,32 H16 Z" fill="#e07070" />
		<path d="M36,20 H44 L42,32 H34 Z" fill="#e07070" />
		<path d="M52,20 H60 L64,32 H56 Z" fill="#e07070" />
		<circle cx="17" cy="33" r="4" fill="#e07070" />
		<circle cx="27" cy="33" r="4" fill="#fff8e8" stroke="#c04040" stroke-width="1.5" />
		<circle cx="37" cy="33" r="4" fill="#e07070" />
		<circle cx="47" cy="33" r="4" fill="#fff8e8" stroke="#c04040" stroke-width="1.5" />
		<circle cx="57" cy="33" r="4" fill="#e07070" />
		<circle cx="67" cy="33" r="4" fill="#fff8e8" stroke="#c04040" stroke-width="1.5" />
		<rect
			x="14"
			y="36"
			width="52"
			height="30"
			rx="3"
			fill="#f0c060"
			stroke="#d4a020"
			stroke-width="3"
		/>
		<rect
			x="19"
			y="42"
			width="20"
			height="16"
			rx="2"
			fill="#fff8e8"
			stroke="#d4a020"
			stroke-width="2"
		/>
		<rect x="23" y="49" width="4" height="7" rx="1" fill="#e07070" />
		<rect x="29" y="46" width="6" height="10" rx="1" fill="#7ec8e8" />
		<rect
			x="46"
			y="42"
			width="14"
			height="24"
			rx="2"
			fill="#fff8e8"
			stroke="#d4a020"
			stroke-width="2"
		/>
		<circle cx="56" cy="55" r="1.4" fill="#4a2c2a" />
	</svg>
{:else if place === 'library'}
	<svg
		class="place-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<path
			d="M10,22 Q26,15 40,24 Q54,15 70,22 V60 Q54,53 40,62 Q26,53 10,60 Z"
			fill="#3f8f86"
			stroke="#2f6f68"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path d="M14,22 Q27,17 40,25 Q53,17 66,22 V55 Q53,49 40,57 Q27,49 14,55 Z" fill="#fff8e8" />
		<path d="M40,25 V57" stroke="#c9b79c" stroke-width="2.5" />
		<path
			d="M20,27 Q27,24 35,28 M20,33 Q27,30 35,34 M20,39 Q27,36 35,40 M45,28 Q53,24 60,27 M45,34 Q53,30 60,33 M45,40 Q53,36 60,39"
			stroke="#c9b79c"
			stroke-width="1.6"
			fill="none"
			stroke-linecap="round"
		/>
		<path d="M45,14 V24 L48.5,21.5 L52,24 V14 Z" fill="#e07070" />
	</svg>
{:else}
	<svg
		class="place-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<circle cx="67" cy="14" r="7" fill="#f5c84c" />
		<path d="M8,44 Q20,40 32,44 T56,44 T72,44 V58 Q56,62 40,58 Q24,54 8,58 Z" fill="#7ec8e8" />
		<path
			d="M10,50 Q22,47 34,50 T58,50"
			fill="none"
			stroke="#fff8e8"
			stroke-width="2"
			opacity="0.7"
			stroke-linecap="round"
		/>
		<path
			d="M8,55 Q40,49 72,55 V68 Q40,74 8,68 Z"
			fill="#f4e0a0"
			stroke="#e0c060"
			stroke-width="2"
		/>
		<rect x="24" y="24" width="3" height="35" rx="1.5" fill="#8b5a3c" />
		<path
			d="M8,29 Q25.5,6 43,29 Z"
			fill="#e07070"
			stroke="#c04040"
			stroke-width="2"
			stroke-linejoin="round"
		/>
		<path d="M18,29 Q25.5,11 33,29 Z" fill="#fff8e8" />
		<path d="M25.5,11 V7" stroke="#c04040" stroke-width="2" stroke-linecap="round" />
		<path
			d="M45,32 L56,32 L70,53 L59,58 Z"
			fill="#e07070"
			stroke="#c04040"
			stroke-width="2"
			stroke-linejoin="round"
		/>
		<path d="M50,32 L63,56 M55,32 L67,54" stroke="#fff8e8" stroke-width="2" />
		<path
			d="M43,32 L56,64 M55,30 L73,53 M55,63 L51,69 M71,53 L76,64"
			fill="none"
			stroke="#a07850"
			stroke-width="3"
			stroke-linecap="round"
		/>
	</svg>
{/if}
