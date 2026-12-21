<script lang="ts">
	let { scene }: { scene: string } = $props();
</script>

{#if scene === 'paperclip'}
	<svg
		class="batch-scene-art magnet-or-not-art"
		viewBox="0 0 120 120"
		role="img"
		aria-hidden="true"
	>
		<rect width="120" height="120" rx="18" fill="#e9f2fb" />
		<ellipse cx="60" cy="110" rx="22" ry="3.6" fill="#b9cde0" opacity="0.55" />

		<!-- attraction sparkles and pull lines -->
		<path
			d="M24,64 Q25.2,68.8 30,70 Q25.2,71.2 24,76 Q22.8,71.2 18,70 Q22.8,68.8 24,64 Z"
			fill="#f7c948"
			stroke="#b47a1e"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<path
			d="M98,69.5 Q98.9,73.1 102.5,74 Q98.9,74.9 98,78.5 Q97.1,74.9 93.5,74 Q97.1,73.1 98,69.5 Z"
			fill="#f7c948"
			stroke="#b47a1e"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<path
			d="M44,69 Q38,76 42,85"
			fill="none"
			stroke="#6aa6d6"
			stroke-width="2.6"
			stroke-linecap="round"
		/>
		<path
			d="M89,64 Q95,71 90,80"
			fill="none"
			stroke="#6aa6d6"
			stroke-width="2.6"
			stroke-linecap="round"
		/>

		<!-- chunky red horseshoe magnet -->
		<g transform="translate(60 8) rotate(-8) scale(0.86)">
			<path
				d="M-32,56 L-32,32 A32,32 0 0 1 32,32 L32,56 L12,56 L12,32 A12,12 0 0 0 -12,32 L-12,56 Z"
				fill="#e2503f"
				stroke="#7a2a22"
				stroke-width="3.2"
				stroke-linejoin="round"
			/>
			<path
				d="M-25,33 Q-25,7 0,7"
				fill="none"
				stroke="#ff9a8c"
				stroke-width="4"
				stroke-linecap="round"
				opacity="0.8"
			/>
			<rect
				x="-32"
				y="54"
				width="20"
				height="14"
				rx="3"
				fill="#dde4ec"
				stroke="#7a2a22"
				stroke-width="3.2"
			/>
			<rect
				x="12"
				y="54"
				width="20"
				height="14"
				rx="3"
				fill="#dde4ec"
				stroke="#7a2a22"
				stroke-width="3.2"
			/>
			<path
				d="M-27,60 H-18 M17,60 H26"
				stroke="#ffffff"
				stroke-width="2.2"
				stroke-linecap="round"
				opacity="0.85"
			/>
		</g>

		<!-- silver paperclip lifted toward the magnet -->
		<g transform="translate(60 89) rotate(16) scale(0.64) translate(-56 -84)">
			<path
				d="M50,74 L50,92 A7,7 0 0 0 64,92 L64,74 A11,11 0 0 0 42,74 L42,98 A15,15 0 0 0 72,98 L72,74 A19,19 0 0 0 34,74"
				fill="none"
				stroke="#5b6675"
				stroke-width="9"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			<path
				d="M50,74 L50,92 A7,7 0 0 0 64,92 L64,74 A11,11 0 0 0 42,74 L42,98 A15,15 0 0 0 72,98 L72,74 A19,19 0 0 0 34,74"
				fill="none"
				stroke="#dde5ed"
				stroke-width="4.6"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			<path
				d="M46,86 L46,96 M68,80 L68,92"
				fill="none"
				stroke="#ffffff"
				stroke-width="1.6"
				stroke-linecap="round"
				opacity="0.85"
			/>
		</g>
	</svg>
{:else if scene === 'key'}
	<svg
		class="batch-scene-art magnet-or-not-art"
		viewBox="0 0 120 120"
		role="img"
		aria-hidden="true"
	>
		<rect width="120" height="120" rx="18" fill="#e9f2fb" />
		<ellipse cx="60" cy="108" rx="26" ry="4" fill="#b9cde0" opacity="0.55" />

		<path
			d="M24,66 Q25.2,70.8 30,72 Q25.2,73.2 24,78 Q22.8,73.2 19,72 Q22.8,70.8 24,66 Z"
			fill="#f7c948"
			stroke="#b47a1e"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<path
			d="M99,61.5 Q99.9,65.1 103.5,66 Q99.9,66.9 99,70.5 Q98.1,66.9 94.5,66 Q98.1,65.1 99,61.5 Z"
			fill="#f7c948"
			stroke="#b47a1e"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<path
			d="M42,68 Q38,72 41,77"
			fill="none"
			stroke="#6aa6d6"
			stroke-width="2.6"
			stroke-linecap="round"
		/>
		<path
			d="M90,63 Q95,67 93,73"
			fill="none"
			stroke="#6aa6d6"
			stroke-width="2.6"
			stroke-linecap="round"
		/>

		<g transform="translate(60 8) rotate(-8) scale(0.86)">
			<path
				d="M-32,56 L-32,32 A32,32 0 0 1 32,32 L32,56 L12,56 L12,32 A12,12 0 0 0 -12,32 L-12,56 Z"
				fill="#e2503f"
				stroke="#7a2a22"
				stroke-width="3.2"
				stroke-linejoin="round"
			/>
			<path
				d="M-25,33 Q-25,7 0,7"
				fill="none"
				stroke="#ff9a8c"
				stroke-width="4"
				stroke-linecap="round"
				opacity="0.8"
			/>
			<rect
				x="-32"
				y="54"
				width="20"
				height="14"
				rx="3"
				fill="#dde4ec"
				stroke="#7a2a22"
				stroke-width="3.2"
			/>
			<rect
				x="12"
				y="54"
				width="20"
				height="14"
				rx="3"
				fill="#dde4ec"
				stroke="#7a2a22"
				stroke-width="3.2"
			/>
			<path
				d="M-27,60 H-18 M17,60 H26"
				stroke="#ffffff"
				stroke-width="2.2"
				stroke-linecap="round"
				opacity="0.85"
			/>
		</g>

		<!-- silver key pulled up toward the magnet -->
		<g transform="translate(46 94) rotate(-22) scale(0.92)">
			<rect
				x="42"
				y="5.5"
				width="8"
				height="13"
				rx="2"
				fill="#d7dfe8"
				stroke="#55606e"
				stroke-width="3.4"
			/>
			<rect
				x="52"
				y="5.5"
				width="6.5"
				height="10"
				rx="2"
				fill="#d7dfe8"
				stroke="#55606e"
				stroke-width="3.4"
			/>
			<rect
				x="10"
				y="-5.5"
				width="48"
				height="11"
				rx="3"
				fill="#d7dfe8"
				stroke="#55606e"
				stroke-width="3.4"
			/>
			<circle cx="0" cy="0" r="14" fill="#d7dfe8" stroke="#55606e" stroke-width="3.4" />
			<circle cx="0" cy="0" r="6" fill="#e9f2fb" stroke="#55606e" stroke-width="3" />
			<path
				d="M20,-1.8 H48"
				stroke="#ffffff"
				stroke-width="2.4"
				stroke-linecap="round"
				opacity="0.85"
			/>
			<path
				d="M-9,-6 A11,11 0 0 1 -2,-11"
				fill="none"
				stroke="#ffffff"
				stroke-width="2.4"
				stroke-linecap="round"
				opacity="0.85"
			/>
		</g>
	</svg>
{:else if scene === 'nail'}
	<svg
		class="batch-scene-art magnet-or-not-art"
		viewBox="0 0 120 120"
		role="img"
		aria-hidden="true"
	>
		<rect width="120" height="120" rx="18" fill="#e9f2fb" />
		<ellipse cx="60" cy="110" rx="20" ry="3.4" fill="#b9cde0" opacity="0.55" />

		<path
			d="M28,70 Q29.2,74.8 34,76 Q29.2,77.2 28,82 Q26.8,77.2 22,76 Q26.8,74.8 28,70 Z"
			fill="#f7c948"
			stroke="#b47a1e"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<path
			d="M96,77.5 Q96.9,81.1 100.5,82 Q96.9,82.9 96,86.5 Q95.1,82.9 91.5,82 Q95.1,81.1 96,77.5 Z"
			fill="#f7c948"
			stroke="#b47a1e"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<path
			d="M42,68 Q38,74 42,82"
			fill="none"
			stroke="#6aa6d6"
			stroke-width="2.6"
			stroke-linecap="round"
		/>
		<path
			d="M88,62 Q94,68 90,78"
			fill="none"
			stroke="#6aa6d6"
			stroke-width="2.6"
			stroke-linecap="round"
		/>

		<g transform="translate(60 8) rotate(-8) scale(0.86)">
			<path
				d="M-32,56 L-32,32 A32,32 0 0 1 32,32 L32,56 L12,56 L12,32 A12,12 0 0 0 -12,32 L-12,56 Z"
				fill="#e2503f"
				stroke="#7a2a22"
				stroke-width="3.2"
				stroke-linejoin="round"
			/>
			<path
				d="M-25,33 Q-25,7 0,7"
				fill="none"
				stroke="#ff9a8c"
				stroke-width="4"
				stroke-linecap="round"
				opacity="0.8"
			/>
			<rect
				x="-32"
				y="54"
				width="20"
				height="14"
				rx="3"
				fill="#dde4ec"
				stroke="#7a2a22"
				stroke-width="3.2"
			/>
			<rect
				x="12"
				y="54"
				width="20"
				height="14"
				rx="3"
				fill="#dde4ec"
				stroke="#7a2a22"
				stroke-width="3.2"
			/>
			<path
				d="M-27,60 H-18 M17,60 H26"
				stroke="#ffffff"
				stroke-width="2.2"
				stroke-linecap="round"
				opacity="0.85"
			/>
		</g>

		<!-- metal nail with flat head, lifted slightly off the ground -->
		<g transform="translate(60 89) rotate(-10) scale(0.72)">
			<path
				d="M-5,-21 L5,-21 L3,7 L0,28 L-3,7 Z"
				fill="#d7dfe8"
				stroke="#55606e"
				stroke-width="3.4"
				stroke-linejoin="round"
			/>
			<path
				d="M-1.5,-17 V5"
				stroke="#ffffff"
				stroke-width="2.2"
				stroke-linecap="round"
				opacity="0.85"
			/>
			<rect
				x="-13"
				y="-28"
				width="26"
				height="7"
				rx="3"
				fill="#cfd8e2"
				stroke="#55606e"
				stroke-width="3.4"
			/>
			<path
				d="M-8,-24.5 H-2"
				stroke="#ffffff"
				stroke-width="2"
				stroke-linecap="round"
				opacity="0.8"
			/>
		</g>
	</svg>
{:else if scene === 'wood'}
	<svg
		class="batch-scene-art magnet-or-not-art"
		viewBox="0 0 120 120"
		role="img"
		aria-hidden="true"
	>
		<rect width="120" height="120" rx="18" fill="#fbefdd" />
		<!-- magnet resting quietly on its little shelf, no pull -->
		<rect
			x="26"
			y="54"
			width="68"
			height="8"
			rx="4"
			fill="#e6c99f"
			stroke="#8a6a45"
			stroke-width="2.5"
		/>
		<g transform="translate(60 17.5) scale(0.54)">
			<path
				d="M-32,56 L-32,32 A32,32 0 0 1 32,32 L32,56 L12,56 L12,32 A12,12 0 0 0 -12,32 L-12,56 Z"
				fill="#e2503f"
				stroke="#7a2a22"
				stroke-width="3.6"
				stroke-linejoin="round"
			/>
			<path
				d="M-25,33 Q-25,7 0,7"
				fill="none"
				stroke="#ff9a8c"
				stroke-width="4.4"
				stroke-linecap="round"
				opacity="0.8"
			/>
			<rect
				x="-32"
				y="54"
				width="20"
				height="14"
				rx="3"
				fill="#dde4ec"
				stroke="#7a2a22"
				stroke-width="3.6"
			/>
			<rect
				x="12"
				y="54"
				width="20"
				height="14"
				rx="3"
				fill="#dde4ec"
				stroke="#7a2a22"
				stroke-width="3.6"
			/>
		</g>

		<ellipse cx="67" cy="107" rx="38" ry="4.5" fill="#d8bf98" />

		<!-- wooden block -->
		<path
			d="M30,80 L44,66 L104,66 L90,80 Z"
			fill="#f0c486"
			stroke="#6b4423"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M90,80 L104,66 L104,92 L90,106 Z"
			fill="#bf8041"
			stroke="#6b4423"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<rect
			x="30"
			y="80"
			width="60"
			height="26"
			rx="3"
			fill="#dda05c"
			stroke="#6b4423"
			stroke-width="3"
		/>
		<path
			d="M38,89 Q46,85 54,89 Q62,93 70,89"
			fill="none"
			stroke="#b47a3e"
			stroke-width="2.2"
			stroke-linecap="round"
		/>
		<path
			d="M44,99 Q52,95 60,99 Q68,103 80,99"
			fill="none"
			stroke="#b47a3e"
			stroke-width="2.2"
			stroke-linecap="round"
		/>
		<ellipse cx="60" cy="93" rx="4.5" ry="3" fill="none" stroke="#b47a3e" stroke-width="2" />
		<path
			d="M46,73 L82,73"
			stroke="#fbe2b8"
			stroke-width="3"
			stroke-linecap="round"
			opacity="0.85"
		/>
	</svg>
{:else if scene === 'plastic'}
	<svg
		class="batch-scene-art magnet-or-not-art"
		viewBox="0 0 120 120"
		role="img"
		aria-hidden="true"
	>
		<rect width="120" height="120" rx="18" fill="#fbefdd" />
		<rect
			x="26"
			y="54"
			width="68"
			height="8"
			rx="4"
			fill="#e6c99f"
			stroke="#8a6a45"
			stroke-width="2.5"
		/>
		<g transform="translate(60 17.5) scale(0.54)">
			<path
				d="M-32,56 L-32,32 A32,32 0 0 1 32,32 L32,56 L12,56 L12,32 A12,12 0 0 0 -12,32 L-12,56 Z"
				fill="#e2503f"
				stroke="#7a2a22"
				stroke-width="3.6"
				stroke-linejoin="round"
			/>
			<path
				d="M-25,33 Q-25,7 0,7"
				fill="none"
				stroke="#ff9a8c"
				stroke-width="4.4"
				stroke-linecap="round"
				opacity="0.8"
			/>
			<rect
				x="-32"
				y="54"
				width="20"
				height="14"
				rx="3"
				fill="#dde4ec"
				stroke="#7a2a22"
				stroke-width="3.6"
			/>
			<rect
				x="12"
				y="54"
				width="20"
				height="14"
				rx="3"
				fill="#dde4ec"
				stroke="#7a2a22"
				stroke-width="3.6"
			/>
		</g>

		<ellipse cx="60" cy="108" rx="28" ry="4.2" fill="#d8bf98" />

		<!-- translucent plastic cup -->
		<path
			d="M36,66 L84,66 L76,106 L44,106 Z"
			fill="#bfeaf2"
			opacity="0.92"
			stroke="#3f7f90"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<ellipse cx="60" cy="66" rx="24" ry="6" fill="#dcf5f9" stroke="#3f7f90" stroke-width="3" />
		<ellipse cx="60" cy="67" rx="17" ry="3.8" fill="#a9dfe8" opacity="0.85" />
		<path
			d="M50,74 Q52,90 52,102 M70,74 Q68,90 68,102"
			fill="none"
			stroke="#7fc4d4"
			stroke-width="2.2"
			stroke-linecap="round"
		/>
		<path
			d="M45,76 Q45,88 47,100"
			fill="none"
			stroke="#ffffff"
			stroke-width="4"
			stroke-linecap="round"
			opacity="0.85"
		/>
	</svg>
{:else}
	<svg
		class="batch-scene-art magnet-or-not-art"
		viewBox="0 0 120 120"
		role="img"
		aria-hidden="true"
	>
		<rect width="120" height="120" rx="18" fill="#fbefdd" />
		<rect
			x="26"
			y="54"
			width="68"
			height="8"
			rx="4"
			fill="#e6c99f"
			stroke="#8a6a45"
			stroke-width="2.5"
		/>
		<g transform="translate(60 17.5) scale(0.54)">
			<path
				d="M-32,56 L-32,32 A32,32 0 0 1 32,32 L32,56 L12,56 L12,32 A12,12 0 0 0 -12,32 L-12,56 Z"
				fill="#e2503f"
				stroke="#7a2a22"
				stroke-width="3.6"
				stroke-linejoin="round"
			/>
			<path
				d="M-25,33 Q-25,7 0,7"
				fill="none"
				stroke="#ff9a8c"
				stroke-width="4.4"
				stroke-linecap="round"
				opacity="0.8"
			/>
			<rect
				x="-32"
				y="54"
				width="20"
				height="14"
				rx="3"
				fill="#dde4ec"
				stroke="#7a2a22"
				stroke-width="3.6"
			/>
			<rect
				x="12"
				y="54"
				width="20"
				height="14"
				rx="3"
				fill="#dde4ec"
				stroke="#7a2a22"
				stroke-width="3.6"
			/>
		</g>

		<ellipse cx="58" cy="108" rx="33" ry="4.5" fill="#d8bf98" />

		<!-- sheet of paper -->
		<g transform="rotate(-5 60 88)">
			<path
				d="M34,68 L82,68 L82,86 L68,106 L34,106 Z"
				fill="#fffdf8"
				stroke="#6b5a4c"
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<path
				d="M82,86 L68,86 L68,106 Z"
				fill="#e9e1d2"
				stroke="#6b5a4c"
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<path
				d="M42,79 H72 M42,90 H62 M42,100 H58"
				fill="none"
				stroke="#b9c7d6"
				stroke-width="2.6"
				stroke-linecap="round"
			/>
		</g>
	</svg>
{/if}
