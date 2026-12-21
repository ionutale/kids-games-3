<script lang="ts">
	import type { ClothesId } from '#lib/dress-weather.js';

	interface Props {
		clothes: ClothesId;
		/** Stagger index for the idle motion phase. */
		i?: number;
	}

	let { clothes, i = 0 }: Props = $props();
</script>

{#if clothes === 'hat'}
	<svg
		class="clothes-art idle-sway"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke="#4a2c2a" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
			<ellipse cx="40" cy="53" rx="33" ry="11.5" fill="#e3b45c" />
			<ellipse cx="40" cy="50.5" rx="33" ry="10.8" fill="#f2cf7a" />
			<path
				d="M13,54.5 Q40,62 67,54.5"
				fill="none"
				stroke="#b98a3e"
				stroke-width="1.6"
				stroke-dasharray="0.5 4.5"
			/>
			<path
				d="M12,50.5 Q15,55.5 22,58"
				fill="none"
				stroke="#fbe6a8"
				stroke-width="2.2"
				opacity="0.9"
			/>
			<path d="M24,49 C24,27 30,15 40,15 C50,15 56,27 56,49 Q40,54 24,49 Z" fill="#f6d98f" />
			<path
				d="M47,20 C52,26 53.5,37 53.5,47 L56,49 C56,33 52.5,23 47,20 Z"
				fill="#e9c16f"
				stroke="none"
			/>
			<path
				d="M29.5,35 C30,28.5 32.5,22 36.5,18.8"
				fill="none"
				stroke="#fff7df"
				stroke-width="3"
				opacity="0.85"
			/>
			<path d="M24,38 Q40,44 56,38 L56,49 Q40,54 24,49 Z" fill="#e07070" stroke-width="2.4" />
			<path
				d="M55,42 Q61.5,43 66,48.5 L63,52 Q59.5,47.8 55,46.5 Z"
				fill="#e07070"
				stroke-width="2.2"
			/>
			<g fill="#fff7e8" stroke="#4a2c2a" stroke-width="1.7">
				<circle cx="47" cy="35.8" r="3.1" />
				<circle cx="50.9" cy="38.6" r="3.1" />
				<circle cx="49.4" cy="43.2" r="3.1" />
				<circle cx="44.6" cy="43.2" r="3.1" />
				<circle cx="43.1" cy="38.6" r="3.1" />
			</g>
			<circle cx="47" cy="39.9" r="2.7" fill="#f5c84c" stroke="#4a2c2a" stroke-width="1.7" />
		</g>
	</svg>
{:else if clothes === 'coat'}
	<svg
		class="clothes-art idle-sway"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke="#4a2c2a" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
			<ellipse cx="40" cy="73.5" rx="27" ry="3.5" fill="#2f3e55" opacity="0.15" stroke="none" />
			<path d="M27,23 Q15,35 11,55 L22,58 Q26,44 32,35 Z" fill="#3f6fae" />
			<path d="M53,23 Q65,35 69,55 L58,58 Q54,44 48,35 Z" fill="#3f6fae" />
			<path
				d="M23,28 Q17.5,37 15,50"
				fill="none"
				stroke="#6a9bd8"
				stroke-width="2.2"
				opacity="0.85"
			/>
			<path d="M26,21 L54,21 L62,67 Q40,72 18,67 Z" fill="#4a7fc0" />
			<path
				d="M30.5,29 Q27.5,38 26.5,48"
				fill="none"
				stroke="#7fabe0"
				stroke-width="3"
				opacity="0.85"
			/>
			<path
				d="M56.5,30 Q58.5,45 59.8,57"
				fill="none"
				stroke="#2f5c96"
				stroke-width="2.4"
				opacity="0.55"
			/>
			<path d="M40,28 L40,70" fill="none" stroke="#2c4f80" stroke-width="2.2" />
			<rect x="22.5" y="50" width="11" height="11" rx="2.5" fill="#3f6fae" stroke-width="2.2" />
			<path d="M22.5,54 H33.5" fill="none" stroke="#2c4f80" stroke-width="1.6" />
			<rect x="46.5" y="50" width="11" height="11" rx="2.5" fill="#3f6fae" stroke-width="2.2" />
			<path d="M46.5,54 H57.5" fill="none" stroke="#2c4f80" stroke-width="1.6" />
			<circle cx="36.5" cy="38" r="2.7" fill="#f5c84c" stroke-width="1.6" />
			<circle cx="36.5" cy="48" r="2.7" fill="#f5c84c" stroke-width="1.6" />
			<circle cx="36.5" cy="58" r="2.7" fill="#f5c84c" stroke-width="1.6" />
			<path d="M26,21 L39,21 L40,35 L28,32 Z" fill="#6a9bd8" stroke-width="2.4" />
			<path d="M54,21 L41,21 L40,35 L52,32 Z" fill="#6a9bd8" stroke-width="2.4" />
			<rect
				x="9.5"
				y="53.5"
				width="13"
				height="6"
				rx="3"
				transform="rotate(10 16 56.5)"
				fill="#fff4dc"
				stroke-width="2.2"
			/>
			<rect
				x="57.5"
				y="53.5"
				width="13"
				height="6"
				rx="3"
				transform="rotate(-10 64 56.5)"
				fill="#fff4dc"
				stroke-width="2.2"
			/>
			<path
				d="M17,64.5 A4.2,4.2 0 0 1 24.67,66.02 A4.2,4.2 0 0 1 32.33,66.95 A4.2,4.2 0 0 1 40,67.25 A4.2,4.2 0 0 1 47.67,66.95 A4.2,4.2 0 0 1 55.33,66.02 A4.2,4.2 0 0 1 63,64.5 L63.5,69 Q40,75 16.5,69 Z"
				fill="#fff4dc"
				stroke-width="2.4"
			/>
		</g>
	</svg>
{:else if clothes === 'raincoat'}
	<svg
		class="clothes-art idle-sway"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke="#4a2c2a" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
			<ellipse cx="40" cy="72.5" rx="25" ry="3.5" fill="#3f5870" opacity="0.15" stroke="none" />
			<path
				d="M11,7 C11,7 6.5,13.5 6.5,16.5 A4.5,4.5 0 0 0 15.5,16.5 C15.5,13.5 11,7 11,7 Z"
				fill="#7ec8e8"
				stroke="#2f6f9f"
				stroke-width="2"
			/>
			<path
				d="M69,6 C69,6 64.5,12.5 64.5,15.5 A4.5,4.5 0 0 0 73.5,15.5 C73.5,12.5 69,6 69,6 Z"
				fill="#7ec8e8"
				stroke="#2f6f9f"
				stroke-width="2"
			/>
			<path
				d="M7,29 C7,29 3.8,34 3.8,36.3 A3.2,3.2 0 0 0 10.2,36.3 C10.2,34 7,29 7,29 Z"
				fill="#7ec8e8"
				stroke="#2f6f9f"
				stroke-width="1.8"
			/>
			<path
				d="M73,27 C73,27 69.8,32 69.8,34.3 A3.2,3.2 0 0 0 76.2,34.3 C76.2,32 73,27 73,27 Z"
				fill="#7ec8e8"
				stroke="#2f6f9f"
				stroke-width="1.8"
			/>
			<path d="M27,35 Q17,43 14.5,56 L25,59.5 Q27,49 32,41 Z" fill="#ebba3c" />
			<path d="M53,35 Q63,43 65.5,56 L55,59.5 Q53,49 48,41 Z" fill="#ebba3c" />
			<path d="M27,33 L53,33 L62,67 Q40,72.5 18,67 Z" fill="#f5c84c" />
			<path d="M53,36 Q57,48 59,62" fill="none" stroke="#dfa526" stroke-width="2.8" opacity="0.8" />
			<path
				d="M29,38 Q26.5,47 25.5,55"
				fill="none"
				stroke="#ffe38a"
				stroke-width="3"
				opacity="0.9"
			/>
			<path d="M36.5,36 L35.5,69" fill="none" stroke="#c9961e" stroke-width="1.8" />
			<path d="M43.5,36 L44.5,68.5" fill="none" stroke="#c9961e" stroke-width="1.8" />
			<rect x="22.5" y="51" width="11.5" height="11.5" rx="2.6" fill="#f7d169" stroke-width="2.2" />
			<path d="M22.5,55 H34" fill="none" stroke="#c9961e" stroke-width="1.6" />
			<rect x="46" y="51" width="11.5" height="11.5" rx="2.6" fill="#f7d169" stroke-width="2.2" />
			<path d="M46,55 H57.5" fill="none" stroke="#c9961e" stroke-width="1.6" />
			<circle cx="40" cy="45" r="2.6" fill="#e07070" stroke-width="1.6" />
			<circle cx="40" cy="54" r="2.6" fill="#e07070" stroke-width="1.6" />
			<circle cx="40" cy="63" r="2.6" fill="#e07070" stroke-width="1.6" />
			<path
				d="M19.5,37 C17.5,17 26.5,7 40,7 C53.5,7 62.5,17 60.5,37 Q40,43 19.5,37 Z"
				fill="#f5c84c"
			/>
			<path
				d="M28,34 C26.5,21 32,15 40,15 C48,15 53.5,21 52,34 Q40,38 28,34 Z"
				fill="#b47f1e"
				stroke-width="2.2"
			/>
			<path
				d="M27.5,20 Q29,12.5 37,10.2"
				fill="none"
				stroke="#ffecb0"
				stroke-width="2.6"
				opacity="0.9"
			/>
			<path
				d="M22.5,36.5 Q30,40 40,40.5 Q50,40 57.5,36.5"
				fill="none"
				stroke="#c9961e"
				stroke-width="1.8"
				opacity="0.8"
			/>
		</g>
	</svg>
{:else if clothes === 'boots'}
	<svg
		class="clothes-art idle-sway"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<ellipse cx="40" cy="70.5" rx="34" ry="4" fill="#3f5870" opacity="0.16" stroke="none" />
			<g transform="translate(29 7) scale(0.86)">
				<path
					d="M4,57 Q4,55 7,55 L47,55 Q51,55 51,59 L51,61 Q51,64 48,64 L8,64 Q4,64 4,60 Z"
					fill="#3d4a5c"
					stroke="#4a2c2a"
					stroke-width="2.9"
				/>
				<path
					d="M5,22 C5,18 8,16 12,16 L25,16 C29,16 32,18 32,22 L32,38 C32,41.5 35,44.5 39,45.5 L43,46.5 C48,47.8 50,51 50,55 L5,55 Z"
					fill="#dd4e45"
					stroke="#4a2c2a"
					stroke-width="2.9"
				/>
				<path
					d="M3,21 C3,16 6,13 11,13 L26,13 C31,13 34,16 34,21 L34,26 C26,30 11,30 3,26 Z"
					fill="#ef8177"
					stroke="#4a2c2a"
					stroke-width="2.9"
				/>
				<ellipse
					cx="18.5"
					cy="15"
					rx="9.5"
					ry="3"
					fill="#8a2c28"
					stroke="#4a2c2a"
					stroke-width="2.6"
				/>
				<path d="M10,24 L10,40" fill="none" stroke="#ffd6cf" stroke-width="3" opacity="0.85" />
				<path
					d="M39,50 Q43,50 46,52"
					fill="none"
					stroke="#ffd6cf"
					stroke-width="2.2"
					opacity="0.85"
				/>
			</g>
			<g transform="translate(3 4)">
				<path
					d="M4,57 Q4,55 7,55 L47,55 Q51,55 51,59 L51,61 Q51,64 48,64 L8,64 Q4,64 4,60 Z"
					fill="#3d4a5c"
					stroke="#4a2c2a"
					stroke-width="2.9"
				/>
				<path
					d="M5,22 C5,18 8,16 12,16 L25,16 C29,16 32,18 32,22 L32,38 C32,41.5 35,44.5 39,45.5 L43,46.5 C48,47.8 50,51 50,55 L5,55 Z"
					fill="#e8574d"
					stroke="#4a2c2a"
					stroke-width="2.9"
				/>
				<path
					d="M3,21 C3,16 6,13 11,13 L26,13 C31,13 34,16 34,21 L34,26 C26,30 11,30 3,26 Z"
					fill="#f58a80"
					stroke="#4a2c2a"
					stroke-width="2.9"
				/>
				<ellipse
					cx="18.5"
					cy="15"
					rx="9.5"
					ry="3"
					fill="#8a2c28"
					stroke="#4a2c2a"
					stroke-width="2.6"
				/>
				<path d="M10,24 L10,41" fill="none" stroke="#ffd6cf" stroke-width="3.2" opacity="0.9" />
				<path
					d="M39,50 Q43,50 46,52"
					fill="none"
					stroke="#ffd6cf"
					stroke-width="2.4"
					opacity="0.9"
				/>
				<path d="M44,57 L48,57" fill="none" stroke="#6b7d94" stroke-width="1.6" opacity="0.9" />
			</g>
		</g>
	</svg>
{:else if clothes === 'scarf'}
	<svg
		class="clothes-art idle-sway"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke="#4a2c2a" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
			<path d="M43,31 Q50,35 57,31 L58,62 Q51,67 44,62 Z" fill="#d95f5f" />
			<path d="M43.6,40 Q51,44 57.4,40 L57.6,46 Q51,50 43.8,46 Z" fill="#fff4dc" stroke="none" />
			<path d="M44.1,54 Q51,58 57.9,54 L58,57 Q51,61 44.2,57 Z" fill="#f5c84c" stroke="none" />
			<path
				d="M47.5,37 L48,60 M52.5,37 L53,60"
				fill="none"
				stroke="#8f3434"
				stroke-width="1.4"
				stroke-dasharray="1.5 3.5"
				opacity="0.5"
			/>
			<path d="M23,29 Q30,33 37,29 L36,63 Q29.5,68 23,63 Z" fill="#e06a6a" />
			<path
				d="M23.2,41 Q29.5,45 36.8,41 L36.7,48 Q29.5,52 23.2,48 Z"
				fill="#fff4dc"
				stroke="none"
			/>
			<path
				d="M23.3,55 Q29.5,59 36.6,55 L36.5,59 Q29.5,63 23.4,59 Z"
				fill="#f5c84c"
				stroke="none"
			/>
			<path
				d="M27,35 L27,61 M32,35 L32,61"
				fill="none"
				stroke="#8f3434"
				stroke-width="1.4"
				stroke-dasharray="1.5 3.5"
				opacity="0.5"
			/>
			<g fill="none" stroke="#4a2c2a" stroke-width="4">
				<path d="M24.5,63.5 L23.5,69.5" />
				<path d="M28,64.5 L28,70.5" />
				<path d="M31.5,64.5 L32,70.5" />
				<path d="M35,63.5 L36,69.5" />
				<path d="M45,63.5 L44,69.5" />
				<path d="M48.5,64.5 L48.5,70.5" />
				<path d="M52,64.5 L52.5,70.5" />
				<path d="M55.5,63.5 L56.5,69.5" />
			</g>
			<g fill="none" stroke-width="2.2">
				<path d="M24.5,63.5 L23.5,69.5" stroke="#f5c84c" />
				<path d="M28,64.5 L28,70.5" stroke="#fff4dc" />
				<path d="M31.5,64.5 L32,70.5" stroke="#f5c84c" />
				<path d="M35,63.5 L36,69.5" stroke="#fff4dc" />
				<path d="M45,63.5 L44,69.5" stroke="#fff4dc" />
				<path d="M48.5,64.5 L48.5,70.5" stroke="#f5c84c" />
				<path d="M52,64.5 L52.5,70.5" stroke="#fff4dc" />
				<path d="M55.5,63.5 L56.5,69.5" stroke="#f5c84c" />
			</g>
			<path
				d="M11.5,24.5 A28.5,15.5 0 1 1 68.5,24.5 A28.5,15.5 0 1 1 11.5,24.5 Z M27.5,21 A12.5,5.8 0 1 1 52.5,21 A12.5,5.8 0 1 1 27.5,21 Z"
				fill="#e06a6a"
				fill-rule="evenodd"
			/>
			<path
				d="M32.62,9.53 A28.5,15.5 0 0 1 47.38,9.53 L43.23,15.4 A12.5,5.8 0 0 0 36.77,15.4 Z"
				fill="#fff4dc"
				stroke="none"
			/>
			<path
				d="M55.1,11.36 A28.5,15.5 0 0 1 62.46,14.96 L49.85,17.43 A12.5,5.8 0 0 0 46.62,16.08 Z"
				fill="#f5c84c"
				stroke="none"
			/>
			<path
				d="M17.54,14.96 A28.5,15.5 0 0 1 24.9,11.36 L33.38,16.08 A12.5,5.8 0 0 0 30.15,17.43 Z"
				fill="#f5c84c"
				stroke="none"
			/>
			<path
				d="M34.07,39.66 A28.5,15.5 0 0 0 45.93,39.66 L42.6,26.67 A12.5,5.8 0 0 1 37.4,26.67 Z"
				fill="#fff4dc"
				stroke="none"
			/>
			<path
				d="M17,30.5 Q40,41.5 63,30.5"
				fill="none"
				stroke="#b84a4a"
				stroke-width="2"
				opacity="0.55"
			/>
			<path
				d="M21,15.5 Q26,10.8 34,9.9"
				fill="none"
				stroke="#ffd6cf"
				stroke-width="2.4"
				opacity="0.7"
			/>
		</g>
	</svg>
{:else}
	<svg
		class="clothes-art idle-sway"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke="#4a2c2a" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
			<path
				d="M61,8 Q62.3,13.7 67.5,15 Q62.3,16.3 61,22 Q59.7,16.3 54.5,15 Q59.7,13.7 61,8 Z"
				fill="#f5c84c"
				stroke="#b87a1e"
				stroke-width="1.8"
			/>
			<path
				d="M72,9 Q72.6,11.4 75,12 Q72.6,12.6 72,15 Q71.4,12.6 69,12 Q71.4,11.4 72,9 Z"
				fill="#f5c84c"
				stroke="#b87a1e"
				stroke-width="1.5"
			/>
			<g transform="translate(0 7)">
				<path
					d="M14,29 L6,22.5 Q4,21 5.5,19 Q7,17 10,19.5 L17,26.5 Z"
					fill="#c94f47"
					stroke-width="2.2"
				/>
				<path
					d="M66,29 L74,22.5 Q76,21 74.5,19 Q73,17 70,19.5 L63,26.5 Z"
					fill="#c94f47"
					stroke-width="2.2"
				/>
				<rect x="8.5" y="28" width="29" height="25" rx="10.5" fill="#e8685e" stroke-width="2.6" />
				<rect x="42.5" y="28" width="29" height="25" rx="10.5" fill="#e8685e" stroke-width="2.6" />
				<rect
					x="11.8"
					y="31"
					width="22.4"
					height="19"
					rx="7.8"
					fill="#26344c"
					stroke="#1c2739"
					stroke-width="1.6"
				/>
				<rect
					x="45.8"
					y="31"
					width="22.4"
					height="19"
					rx="7.8"
					fill="#26344c"
					stroke="#1c2739"
					stroke-width="1.6"
				/>
				<path d="M15.5,38 L21.5,31 L25.5,31 L17.2,43 Z" fill="#fff" opacity="0.32" stroke="none" />
				<path d="M49.5,38 L55.5,31 L59.5,31 L51.2,43 Z" fill="#fff" opacity="0.32" stroke="none" />
				<path
					d="M15.6,44.5 Q19.5,47.5 26,48"
					fill="none"
					stroke="#5f86b8"
					stroke-width="2"
					opacity="0.65"
				/>
				<path
					d="M49.6,44.5 Q53.5,47.5 60,48"
					fill="none"
					stroke="#5f86b8"
					stroke-width="2"
					opacity="0.65"
				/>
				<path d="M35.5,34 Q40,29.8 44.5,34" fill="none" stroke="#4a2c2a" stroke-width="6.2" />
				<path d="M35.5,34 Q40,29.8 44.5,34" fill="none" stroke="#e8685e" stroke-width="3.2" />
				<path d="M12,31.8 Q14,29.6 17.5,29.6" fill="none" stroke="#ffb3a8" stroke-width="1.8" />
				<path d="M46,31.8 Q48,29.6 51.5,29.6" fill="none" stroke="#ffb3a8" stroke-width="1.8" />
				<circle cx="10.3" cy="36.5" r="1.1" fill="#f5c84c" stroke-width="1" />
				<circle cx="69.7" cy="36.5" r="1.1" fill="#f5c84c" stroke-width="1" />
			</g>
		</g>
	</svg>
{/if}
