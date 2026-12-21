<script lang="ts">
	import type { HungryThirstyCue } from '#lib/hungry-thirsty.js';
	import KindArt from '#lib/components/KindArt.svelte';
	let { cue }: { cue: HungryThirstyCue } = $props();
</script>

{#if cue === 'apple'}
	<span class="hunger-art"><KindArt face="apple" /></span>
{:else if cue === 'bread'}
	<svg class="hunger-art idle-bob" viewBox="0 0 80 80" role="img" aria-hidden="true">
		<g stroke="#4a2c2a" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
			<ellipse cx="34" cy="62.5" rx="26" ry="4.5" fill="#8a5a2b" opacity="0.18" stroke="none" />
			<ellipse cx="65" cy="69.5" rx="11" ry="3.2" fill="#8a5a2b" opacity="0.18" stroke="none" />
			<path
				d="M7,51 C7,35 19,24 35,24 C50,24 61,34 61,49 C61,56 56,60 49,60 L18,60 C11,60 7,56 7,51 Z"
				fill="#e2a557"
			/>
			<path
				d="M13,44 C14,34 23,28 35,28 C46,28 54,34 56,43 C47,37 26,37 13,44 Z"
				fill="#f4c986"
				stroke="none"
				opacity="0.9"
			/>
			<path
				d="M9,52 Q34,63 59,51 Q57,58 49,60 L18,60 Q11,60 9,52 Z"
				fill="#c4863e"
				stroke="none"
				opacity="0.65"
			/>
			<g fill="#fbe9c2" stroke="#7a4a20" stroke-width="2">
				<path d="M-6,2 Q-2,-4 5,-4 Q3,2 -3,4 Z" transform="translate(21 39) rotate(-16)" />
				<path d="M-6,2 Q-2,-4 5,-4 Q3,2 -3,4 Z" transform="translate(34 35.5) rotate(-6)" />
				<path d="M-6,2 Q-2,-4 5,-4 Q3,2 -3,4 Z" transform="translate(47 39) rotate(-16)" />
			</g>
			<path
				d="M54,62 L54,43 C54,35 59,31 65.5,31 C72,31 76,35 76,43 L76,62 Q76,67 71,67 L59,67 Q54,67 54,62 Z"
				fill="#dfa052"
			/>
			<path
				d="M58,62 L58,44 C58,38 61,35 65.5,35 C70,35 72.5,38 72.5,44 L72.5,62 Q72.5,64 70,64 L60.5,64 Q58,64 58,62 Z"
				fill="#fbe9c2"
				stroke="#7a4a20"
				stroke-width="1.8"
			/>
			<g fill="#d9b47a" stroke="none">
				<circle cx="63" cy="43" r="1.1" />
				<circle cx="68.5" cy="47" r="1.3" />
				<circle cx="63.5" cy="52" r="1" />
				<circle cx="68" cy="57" r="1.1" />
				<circle cx="62.5" cy="59.5" r="0.8" />
			</g>
			<path
				d="M58,39 Q59.5,35 63,33.5"
				fill="none"
				stroke="#f7d391"
				stroke-width="2"
				opacity="0.9"
			/>
			<circle cx="14" cy="66" r="1.7" fill="#e2a557" stroke="#7a4a20" stroke-width="1.3" />
			<circle cx="20" cy="69.5" r="1.2" fill="#e2a557" stroke="#7a4a20" stroke-width="1.3" />
		</g>
	</svg>
{:else if cue === 'cookie'}
	<svg class="hunger-art idle-bob" viewBox="0 0 80 80" role="img" aria-hidden="true">
		<g stroke="#4a2c2a" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
			<ellipse cx="36" cy="70" rx="24" ry="3.8" fill="#6a4a2a" opacity="0.15" stroke="none" />
			<path d="M59.14,32.55 A25,25 0 1 1 46.69,19.4 A9.5,9.5 0 0 0 59.14,32.55 Z" fill="#d39450" />
			<path
				d="M12.8,48.5 Q16.5,60.5 31,65.5 Q45,67.5 56,55 Q50,60 37.5,61 Q22.5,61 12.8,48.5 Z"
				fill="#ab6f32"
				stroke="none"
				opacity="0.6"
			/>
			<path
				d="M14.5,35 Q20,24 33,19.5 Q25,25.5 20.5,36 Q17.5,41 14.5,35 Z"
				fill="#efc888"
				stroke="none"
				opacity="0.8"
			/>
			<g fill="#5a3520" stroke="#3b2314" stroke-width="1.2">
				<g transform="translate(23 33) rotate(-20)">
					<ellipse rx="4.2" ry="3.5" />
					<ellipse cx="-1.2" cy="-1.1" rx="1.2" ry="0.7" fill="#9b6b45" stroke="none" />
				</g>
				<g transform="translate(35 27.5) rotate(10)">
					<ellipse rx="3.6" ry="3" />
					<ellipse cx="-1" cy="-1" rx="1" ry="0.6" fill="#9b6b45" stroke="none" />
				</g>
				<g transform="translate(45 36.5) rotate(25)">
					<ellipse rx="3.6" ry="3.1" />
					<ellipse cx="-1" cy="-1" rx="1" ry="0.6" fill="#9b6b45" stroke="none" />
				</g>
				<g transform="translate(21 45) rotate(15)">
					<ellipse rx="3.4" ry="2.8" />
					<ellipse cx="-0.9" cy="-0.9" rx="0.9" ry="0.55" fill="#9b6b45" stroke="none" />
				</g>
				<g transform="translate(32 42.5) rotate(-15)">
					<ellipse rx="4.3" ry="3.6" />
					<ellipse cx="-1.2" cy="-1.1" rx="1.2" ry="0.7" fill="#9b6b45" stroke="none" />
				</g>
				<g transform="translate(43.5 48) rotate(-25)">
					<ellipse rx="3.5" ry="3" />
					<ellipse cx="-1" cy="-1" rx="1" ry="0.6" fill="#9b6b45" stroke="none" />
				</g>
				<g transform="translate(29 56) rotate(20)">
					<ellipse rx="3.9" ry="3.2" />
					<ellipse cx="-1.1" cy="-1" rx="1.1" ry="0.65" fill="#9b6b45" stroke="none" />
				</g>
				<g transform="translate(41 58.5) rotate(-5)">
					<ellipse rx="3.2" ry="2.7" />
					<ellipse cx="-0.9" cy="-0.9" rx="0.9" ry="0.55" fill="#9b6b45" stroke="none" />
				</g>
			</g>
			<g fill="#d39450" stroke="#6f431e" stroke-width="1.3">
				<circle cx="62" cy="38" r="1.8" />
				<circle cx="65.5" cy="43.5" r="1.3" />
				<circle cx="61.5" cy="48" r="1.1" />
				<circle cx="62" cy="67.5" r="2.1" />
				<circle cx="67.5" cy="70.5" r="1.4" />
				<circle cx="10.5" cy="64.5" r="1.8" />
				<circle cx="16" cy="69" r="1.3" />
				<circle cx="55" cy="70.5" r="1.5" />
				<circle cx="72" cy="64" r="1.3" />
			</g>
		</g>
	</svg>
{:else if cue === 'water'}
	<svg class="hunger-art idle-bob" viewBox="0 0 80 80" role="img" aria-hidden="true">
		<g stroke-linejoin="round" stroke-linecap="round">
			<ellipse cx="40" cy="72.2" rx="20" ry="3.2" fill="#3f6f95" opacity="0.16" stroke="none" />
			<path
				d="M18,17 L24,66 Q24.6,70 29,70 L51,70 Q55.4,70 56,66 L62,17 Z"
				fill="#e6f5fc"
				fill-opacity="0.9"
				stroke="#33556f"
				stroke-width="2.6"
			/>
			<path
				d="M22.5,33 L27.4,66.6 Q27.8,67.8 29.4,67.8 L50.6,67.8 Q52.2,67.8 52.6,66.6 L57.5,33 Z"
				fill="#6cc4ea"
			/>
			<path
				d="M26.2,55 Q40,60 53.8,55 L52.6,66.6 Q52.2,67.8 50.6,67.8 L29.4,67.8 Q27.8,67.8 27.4,66.6 Z"
				fill="#4aa8d8"
				opacity="0.5"
			/>
			<ellipse
				cx="40"
				cy="33"
				rx="17.5"
				ry="3.4"
				fill="#a8e0f5"
				stroke="#3f8fc0"
				stroke-width="1.8"
			/>
			<g transform="rotate(12 43 25.5)">
				<rect
					x="35.5"
					y="18"
					width="15"
					height="15"
					rx="3.6"
					fill="#d6f0fb"
					fill-opacity="0.95"
					stroke="#3f8fc0"
					stroke-width="2.2"
				/>
				<path d="M39,22 L46,22" fill="none" stroke="#fff" stroke-width="2" opacity="0.9" />
				<path d="M39,22 L39,27.5 L43,30" fill="none" stroke="#8ccbe6" stroke-width="1.6" />
			</g>
			<g fill="#d8f4ff" stroke="#3f8fc0" stroke-width="1.4">
				<circle cx="32" cy="45" r="2.8" />
				<circle cx="38" cy="39.5" r="1.8" />
				<circle cx="29.5" cy="57" r="2" />
				<circle cx="45" cy="51" r="2.6" />
				<circle cx="40" cy="61" r="1.7" />
				<circle cx="49" cy="42" r="1.5" />
			</g>
			<g fill="#fff" stroke="none">
				<circle cx="31.2" cy="44.2" r="0.9" />
				<circle cx="44.1" cy="50.1" r="0.8" />
				<circle cx="28.8" cy="56.2" r="0.6" />
			</g>
			<path d="M21.8,21 L25.6,58" fill="none" stroke="#fff" stroke-width="3" opacity="0.8" />
			<path d="M57.8,38 L56.6,48" fill="none" stroke="#fff" stroke-width="2.2" opacity="0.55" />
			<ellipse
				cx="40"
				cy="16"
				rx="22"
				ry="3.8"
				fill="#eaf7fd"
				stroke="#33556f"
				stroke-width="2.6"
			/>
			<ellipse
				cx="40"
				cy="16"
				rx="17.8"
				ry="2.3"
				fill="#c3e6f6"
				stroke="#6fa8c8"
				stroke-width="1.4"
			/>
		</g>
	</svg>
{:else if cue === 'juice'}
	<svg class="hunger-art idle-bob" viewBox="0 0 80 80" role="img" aria-hidden="true">
		<g stroke-linejoin="round" stroke-linecap="round">
			<ellipse cx="39" cy="72" rx="19" ry="3.2" fill="#8a5a2b" opacity="0.16" stroke="none" />
			<path
				d="M18,24 L23.5,64 Q24,69 29,69 L45,69 Q50,69 50.5,64 L56,24 Z"
				fill="#fff6ea"
				fill-opacity="0.9"
				stroke="#33556f"
				stroke-width="2.6"
			/>
			<path
				d="M21.2,30 L27.2,65.8 Q27.6,66.9 29.2,66.9 L45,66.9 Q46.6,66.9 47,65.8 L52.8,30 Z"
				fill="#f8a63c"
			/>
			<path
				d="M25.8,53 Q37,57.5 48.2,53 L47,65.8 Q46.6,66.9 45,66.9 L29.2,66.9 Q27.6,66.9 27.2,65.8 Z"
				fill="#ef8c2a"
				opacity="0.55"
			/>
			<ellipse
				cx="37"
				cy="30"
				rx="15.8"
				ry="3.1"
				fill="#ffc66e"
				stroke="#c97a1e"
				stroke-width="1.8"
			/>
			<g fill="#ffe0a0" stroke="none">
				<circle cx="31" cy="29.5" r="0.9" />
				<circle cx="40" cy="31" r="0.8" />
				<circle cx="44" cy="28.8" r="0.7" />
				<circle cx="33" cy="43" r="1.3" />
				<circle cx="40" cy="51" r="1.6" />
				<circle cx="31" cy="57" r="1" />
			</g>
			<path d="M21.8,27 L25.8,57" fill="none" stroke="#fff" stroke-width="2.6" opacity="0.75" />
			<path d="M51,37 L50,47" fill="none" stroke="#fff" stroke-width="2" opacity="0.5" />
			<ellipse
				cx="37"
				cy="22"
				rx="19"
				ry="3.4"
				fill="#fdf6ec"
				stroke="#33556f"
				stroke-width="2.6"
			/>
			<ellipse
				cx="37"
				cy="22"
				rx="15.2"
				ry="2.1"
				fill="#e9f4fa"
				stroke="#6fa8c8"
				stroke-width="1.4"
			/>
			<ellipse cx="31.5" cy="30.4" rx="3.6" ry="1.2" fill="#ffe0a0" opacity="0.9" />
			<g transform="rotate(-16 31 30)">
				<rect
					x="28"
					y="5"
					width="6.5"
					height="46"
					rx="3.2"
					fill="#fff4dc"
					stroke="#4a2c2a"
					stroke-width="2.4"
				/>
				<path d="M28.6,13 L34.1,9.6 L34.1,14.2 L28.6,17.6 Z" fill="#e8685e" />
				<path d="M28.6,23 L34.1,19.6 L34.1,24.2 L28.6,27.6 Z" fill="#e8685e" />
				<path d="M28.6,33 L34.1,29.6 L34.1,34.2 L28.6,37.6 Z" fill="#e8685e" />
				<path d="M28.6,43 L34.1,39.6 L34.1,44.2 L28.6,47.6 Z" fill="#e8685e" />
				<rect
					x="28"
					y="5"
					width="6.5"
					height="46"
					rx="3.2"
					fill="none"
					stroke="#4a2c2a"
					stroke-width="2.4"
				/>
			</g>
			<circle cx="59" cy="27" r="11" fill="#f58c2a" stroke="#8a4a12" stroke-width="2.4" />
			<circle cx="59" cy="27" r="8.8" fill="#fff1d0" stroke="#d98a2a" stroke-width="1.4" />
			<circle cx="59" cy="27" r="7.6" fill="#ffb640" stroke="none" />
			<g fill="none" stroke="#fff1d0" stroke-width="1.6">
				<path d="M59,27 L66.6,27" />
				<path d="M59,27 L62.8,33.58" />
				<path d="M59,27 L55.2,33.58" />
				<path d="M59,27 L51.4,27" />
				<path d="M59,27 L55.2,20.42" />
				<path d="M59,27 L62.8,20.42" />
			</g>
			<circle cx="59" cy="27" r="1.2" fill="#fff1d0" stroke="none" />
			<path
				d="M48.7,23.3 Q50.4,19.3 53.5,17.5"
				fill="none"
				stroke="#ffc47a"
				stroke-width="1.8"
				opacity="0.85"
			/>
		</g>
	</svg>
{:else}
	<svg class="hunger-art idle-bob" viewBox="0 0 80 80" role="img" aria-hidden="true">
		<g stroke-linejoin="round" stroke-linecap="round">
			<ellipse cx="40" cy="71.5" rx="18" ry="3.2" fill="#3f6f95" opacity="0.16" stroke="none" />
			<path
				d="M32,20 L32,26 C32,31 20,33 20,42 L20,63 Q20,69 26,69 L54,69 Q60,69 60,63 L60,42 C60,33 48,31 48,26 L48,20 Z"
				fill="#e6f3fa"
				stroke="#33556f"
				stroke-width="2.6"
			/>
			<path
				d="M34.5,28 L34.5,31 C34.5,34 22.5,36 22.5,43 L22.5,62 Q22.5,66.5 27,66.5 L53,66.5 Q57.5,66.5 57.5,62 L57.5,43 C57.5,36 45.5,34 45.5,31 L45.5,28 Z"
				fill="#fffdf7"
			/>
			<path
				d="M23.5,60 Q40,66.5 56.5,60 L56.5,62 Q56.5,66.5 53,66.5 L27,66.5 Q23.5,66.5 23.5,62 Z"
				fill="#f0e6d0"
				stroke="none"
				opacity="0.85"
			/>
			<ellipse
				cx="40"
				cy="28"
				rx="5.5"
				ry="1.8"
				fill="#fffaf0"
				stroke="#d9cdb8"
				stroke-width="1.2"
			/>
			<path
				d="M24,41 C24,38.5 25.5,36 28,34.5"
				fill="none"
				stroke="#fff"
				stroke-width="2.4"
				opacity="0.9"
			/>
			<path
				d="M52,36 Q54.5,38 55.5,40.5"
				fill="none"
				stroke="#fff"
				stroke-width="2"
				opacity="0.7"
			/>
			<path d="M35,22.5 L35,25.5" fill="none" stroke="#fff" stroke-width="2" opacity="0.8" />
			<rect
				x="30.5"
				y="16.5"
				width="19"
				height="4.5"
				rx="2.2"
				fill="#e6f3fa"
				stroke="#33556f"
				stroke-width="2.4"
			/>
			<rect
				x="31.5"
				y="7"
				width="17"
				height="10.5"
				rx="3"
				fill="#3f8fc9"
				stroke="#33556f"
				stroke-width="2.4"
			/>
			<path d="M34.8,10 L34.8,14.5" fill="none" stroke="#8fd0f0" stroke-width="2" opacity="0.9" />
			<path d="M38.5,10.5 L38.5,15" fill="none" stroke="#2f74a8" stroke-width="1.3" />
			<path d="M42.5,10.5 L42.5,15" fill="none" stroke="#2f74a8" stroke-width="1.3" />
			<path
				d="M20,43 Q40,46.5 60,43 L60,58.5 Q40,62 20,58.5 Z"
				fill="#3f8fc9"
				stroke="#33556f"
				stroke-width="2.2"
			/>
			<path
				d="M26.5,50.5 Q29.5,47.2 34,48.8 Q38.2,50.2 37,54.2 Q35,58 30,57.4 Q25.8,55.8 26.5,50.5 Z"
				fill="#24364d"
				stroke="none"
			/>
			<path
				d="M47,51.2 Q50,48.8 53.5,50.4 Q56.2,52.5 54.6,55.8 Q51.8,58.2 48.4,57 Q45.5,55.2 47,51.2 Z"
				fill="#24364d"
				stroke="none"
			/>
			<path
				d="M22.8,47.6 Q24.4,45.8 26.3,47.4 Q26.6,49.6 24.4,50 Q22.4,49.4 22.8,47.6 Z"
				fill="#24364d"
				stroke="none"
			/>
			<path
				d="M42.8,47.6 Q44.6,46.2 46.4,47.5 Q46.8,49.2 45,50 Q43,49.6 42.8,47.6 Z"
				fill="#24364d"
				stroke="none"
			/>
			<path
				d="M23.5,45.4 Q40,48.4 56.5,45.4"
				fill="none"
				stroke="#8fc8ee"
				stroke-width="1.5"
				opacity="0.8"
			/>
			<path d="M24.2,46.5 L24.6,57" fill="none" stroke="#fff" stroke-width="1.6" opacity="0.45" />
		</g>
	</svg>
{/if}
