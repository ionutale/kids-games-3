<script lang="ts">
	import type { JobScene } from '#lib/day-jobs.js';
	let { scene }: { scene: JobScene } = $props();
</script>

<svg class="day-jobs-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
	{#if scene === 'bandage'}
		<rect width="120" height="120" rx="18" fill="#e4f1ef" />
		<ellipse cx="58" cy="102" rx="46" ry="8" fill="#cbe2de" />
		<g class="idle-bob" stroke-linecap="round" stroke-linejoin="round">
			<!-- bandage roll -->
			<path
				d="M16,46 C8,48 8,58 14,60 C18,58 16,54 22,52 Z"
				fill="#fff6e2"
				stroke="#4a2c2a"
				stroke-width="2.3"
			/>
			<circle cx="27" cy="34" r="15" fill="#fff6e2" stroke="#4a2c2a" stroke-width="2.5" />
			<circle cx="27" cy="34" r="9.5" fill="#f7e6c4" stroke="#4a2c2a" stroke-width="2.2" />
			<path
				d="M27,34 C29,30 34,31 33,35 C32,39 25,39 24,34 C23,28 30,25 36,29"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<circle cx="27" cy="34" r="2.4" fill="#4a2c2a" />
			<!-- adhesive bandage -->
			<g transform="translate(64 20) rotate(-14)">
				<rect
					x="-17"
					y="-6"
					width="34"
					height="12"
					rx="6"
					fill="#f6c68f"
					stroke="#4a2c2a"
					stroke-width="2.3"
				/>
				<rect
					x="-6.5"
					y="-4.6"
					width="13"
					height="9.2"
					rx="2.4"
					fill="#fffaf0"
					stroke="#4a2c2a"
					stroke-width="1.7"
				/>
				<circle cx="-3.4" cy="-2" r="0.9" fill="#4a2c2a" />
				<circle cx="3.4" cy="-2" r="0.9" fill="#4a2c2a" />
				<circle cx="-3.4" cy="2" r="0.9" fill="#4a2c2a" />
				<circle cx="3.4" cy="2" r="0.9" fill="#4a2c2a" />
				<circle cx="-11" cy="0" r="1" fill="#d99a5e" />
				<circle cx="11" cy="0" r="1" fill="#d99a5e" />
			</g>
			<!-- stethoscope -->
			<path
				d="M86,12 C84,24 88,35 95,41 C103,48 104,62 100,74"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="6.6"
			/>
			<path d="M104,12 C106,24 102,35 95,41" fill="none" stroke="#4a2c2a" stroke-width="6.6" />
			<path
				d="M86,12 C84,24 88,35 95,41 C103,48 104,62 100,74"
				fill="none"
				stroke="#3f88ad"
				stroke-width="3.6"
			/>
			<path d="M104,12 C106,24 102,35 95,41" fill="none" stroke="#3f88ad" stroke-width="3.6" />
			<circle cx="86" cy="10" r="3" fill="#cfd8de" stroke="#4a2c2a" stroke-width="1.9" />
			<circle cx="104" cy="10" r="3" fill="#cfd8de" stroke="#4a2c2a" stroke-width="1.9" />
			<circle cx="98" cy="84" r="10" fill="#d5dee5" stroke="#4a2c2a" stroke-width="2.5" />
			<circle cx="98" cy="84" r="5.4" fill="#aebcc8" stroke="#4a2c2a" stroke-width="1.8" />
			<path d="M92.5,80.5 C93.5,78 95.5,77 97.5,76.6" fill="none" stroke="#fff" stroke-width="2" />
			<!-- first-aid kit -->
			<path
				d="M34,53 V46 C34,42 37,40 41,40 H47 C51,40 54,42 54,46 V53"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.6"
			/>
			<path
				d="M34,53 V46 C34,42 37,40 41,40 H47 C51,40 54,42 54,46 V53"
				fill="none"
				stroke="#d24b44"
				stroke-width="3.6"
			/>
			<rect
				x="14"
				y="52"
				width="60"
				height="46"
				rx="10"
				fill="#e2574f"
				stroke="#4a2c2a"
				stroke-width="2.6"
			/>
			<path d="M15,64 H73" stroke="#4a2c2a" stroke-width="1.8" opacity="0.5" />
			<path d="M24,58 H42" stroke="#ff9c93" stroke-width="2.6" opacity="0.85" />
			<rect
				x="19"
				y="59"
				width="6.5"
				height="10"
				rx="2"
				fill="#f5c84c"
				stroke="#4a2c2a"
				stroke-width="1.8"
			/>
			<rect
				x="62.5"
				y="59"
				width="6.5"
				height="10"
				rx="2"
				fill="#f5c84c"
				stroke="#4a2c2a"
				stroke-width="1.8"
			/>
			<circle cx="44" cy="76" r="13.5" fill="#fffaf2" stroke="#4a2c2a" stroke-width="2.4" />
			<rect
				x="40.8"
				y="67.5"
				width="6.4"
				height="17"
				rx="2"
				fill="#e2574f"
				stroke="#4a2c2a"
				stroke-width="1.8"
			/>
			<rect
				x="35.5"
				y="72.8"
				width="17"
				height="6.4"
				rx="2"
				fill="#e2574f"
				stroke="#4a2c2a"
				stroke-width="1.8"
			/>
		</g>
		<path
			d="M104,100 l1.6,3.6 l3.9,0.4 l-2.9,2.6 l0.8,3.8 l-3.4,-2 l-3.4,2 l0.8,-3.8 l-2.9,-2.6 l3.9,-0.4 Z"
			fill="#f5c84c"
			stroke="#c99a22"
			stroke-width="1.4"
			stroke-linejoin="round"
		/>
	{:else if scene === 'book'}
		<rect width="120" height="120" rx="18" fill="#f8eedb" />
		<ellipse cx="60" cy="106" rx="46" ry="7" fill="#ead9bd" />
		<g stroke-linecap="round" stroke-linejoin="round">
			<!-- chalkboard -->
			<rect
				x="16"
				y="8"
				width="88"
				height="42"
				rx="6"
				fill="#b07a4e"
				stroke="#4a2c2a"
				stroke-width="2.5"
			/>
			<rect x="21" y="13" width="78" height="29" rx="3" fill="#3f8068" />
			<path
				d="M38,19 L40.6,24.6 L46.8,25.3 L42.2,29.5 L43.5,35.6 L38,32.5 L32.5,35.6 L33.8,29.5 L29.2,25.3 L35.4,24.6 Z"
				fill="#f7f8ef"
			/>
			<path
				d="M64,36 C56,31 56,24 61,24 C62.5,24 63.5,25 64,26.5 C64.5,25 65.5,24 67,24 C72,24 72,31 64,36 Z"
				fill="#f7a8a8"
			/>
			<g fill="none" stroke="#f7c948" stroke-width="2.2">
				<circle cx="86" cy="27" r="4.6" />
				<path d="M86,18.5 V20.5 M86,33.5 V35.5 M77.5,27 H79.5 M92.5,27 H94.5" />
				<path d="M80,21 L81.5,22.5 M90.5,31.5 L92,33 M92,21 L90.5,22.5 M81.5,31.5 L80,33" />
			</g>
			<rect
				x="18"
				y="45"
				width="84"
				height="6"
				rx="3"
				fill="#8b5a3c"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="29"
				y="41.5"
				width="11"
				height="4"
				rx="2"
				fill="#fffaf0"
				stroke="#4a2c2a"
				stroke-width="1.6"
			/>
			<rect
				x="80"
				y="41.5"
				width="10"
				height="4"
				rx="2"
				fill="#f7c948"
				stroke="#4a2c2a"
				stroke-width="1.6"
			/>
			<!-- open book -->
			<g class="idle-bob">
				<path
					d="M60,66 C48,58 28,58 12,63 L14,101 C30,96 48,96 60,104 C72,96 90,96 106,101 L108,63 C92,58 72,58 60,66 Z"
					fill="#4a8fc0"
					stroke="#4a2c2a"
					stroke-width="2.5"
				/>
				<path
					d="M60,67 C49,60 31,60 17,65 L19,97 C32,93 49,93 60,100 Z"
					fill="#fffdf6"
					stroke="#4a2c2a"
					stroke-width="2.3"
				/>
				<path
					d="M60,67 C71,60 89,60 103,65 L101,97 C88,93 71,93 60,100 Z"
					fill="#fffdf6"
					stroke="#4a2c2a"
					stroke-width="2.3"
				/>
				<g fill="none" stroke="#cbb89e" stroke-width="2.2">
					<path d="M26,73 C36,71 45,72 51,74" />
					<path d="M26,80 C36,78 45,79 51,81" />
					<path d="M27,87 C35,85 43,86 49,88" />
					<path d="M69,74 C75,72 84,71 94,73" />
					<path d="M69,81 C75,79 84,78 94,80" />
					<path d="M69,88 C75,86 82,85 88,86" />
				</g>
				<path d="M60,67 V101" stroke="#4a2c2a" stroke-width="2.2" />
			</g>
			<!-- apple -->
			<circle cx="18" cy="102" r="9.5" fill="#e2574f" stroke="#4a2c2a" stroke-width="2.3" />
			<path
				d="M14.5,98.5 C15,96.5 16.5,95.5 18,95.2"
				fill="none"
				stroke="#ffb0a6"
				stroke-width="2.2"
			/>
			<path d="M18,93 C19,90 20.5,89 22,88.5" fill="none" stroke="#6b4226" stroke-width="2.5" />
			<ellipse
				cx="25"
				cy="89"
				rx="5"
				ry="2.8"
				fill="#6fbf73"
				stroke="#4a2c2a"
				stroke-width="1.8"
				transform="rotate(-25 25 89)"
			/>
			<!-- pencil -->
			<g transform="translate(85 99) rotate(-22)">
				<rect
					x="-10"
					y="-4.5"
					width="23"
					height="9"
					fill="#f7c948"
					stroke="#4a2c2a"
					stroke-width="2.2"
				/>
				<path d="M-6,-1.8 H11" stroke="#fbe39a" stroke-width="2" />
				<rect
					x="-13.5"
					y="-4.5"
					width="4.5"
					height="9"
					fill="#cfd8de"
					stroke="#4a2c2a"
					stroke-width="2"
				/>
				<rect
					x="-21.5"
					y="-4.5"
					width="9"
					height="9"
					rx="3"
					fill="#f29b9b"
					stroke="#4a2c2a"
					stroke-width="2.2"
				/>
				<path d="M13,-4.5 L24,0 L13,4.5 Z" fill="#f0d3a8" stroke="#4a2c2a" stroke-width="2.2" />
				<path d="M20.2,-1.6 L24,0 L20.2,1.6 Z" fill="#4a2c2a" />
			</g>
		</g>
	{:else if scene === 'fire'}
		<rect width="120" height="120" rx="18" fill="#fde9d4" />
		<circle cx="52" cy="60" r="42" fill="#fbd5ae" />
		<ellipse cx="58" cy="105" rx="46" ry="7.5" fill="#f3c79c" />
		<g stroke-linecap="round" stroke-linejoin="round">
			<!-- logs -->
			<g transform="rotate(-7 50 98)">
				<rect
					x="24"
					y="93.5"
					width="52"
					height="9"
					rx="4.5"
					fill="#a06a44"
					stroke="#4a2c2a"
					stroke-width="2.4"
				/>
				<path d="M31,98 H66" stroke="#7d4e30" stroke-width="2" />
			</g>
			<g transform="rotate(7 50 98)">
				<rect
					x="24"
					y="93.5"
					width="52"
					height="9"
					rx="4.5"
					fill="#8b5a3c"
					stroke="#4a2c2a"
					stroke-width="2.4"
				/>
			</g>
			<!-- flame -->
			<g class="idle-pulse">
				<path
					d="M50,12 C58,28 72,40 70,60 C75,56 78,50 78,42 C86,58 86,80 72,96 L34,96 C20,86 16,66 26,52 C28,60 33,62 35,56 C39,40 45,28 50,12 Z"
					fill="#ef7a3a"
					stroke="#a8431c"
					stroke-width="2.6"
				/>
				<path
					d="M51,42 C57,52 67,60 64,74 C67,77 71,75 71,70 C76,80 71,91 63,95 L41,95 C30,92 26,80 32,70 C34,75 39,74 39,67 C43,57 47,50 51,42 Z"
					fill="#f9c746"
					stroke="#c98b1f"
					stroke-width="2.2"
				/>
				<path
					d="M51,66 C55,72 60,78 57,86 C55,90 49,90 47,86 C43,79 47,72 51,66 Z"
					fill="#fff2b6"
				/>
			</g>
			<!-- bucket of water -->
			<g>
				<path d="M6.5,82 C4,64 32,64 29.5,82" fill="none" stroke="#4a2c2a" stroke-width="2.8" />
				<path
					d="M6,82 L30,82 L26,101 C25.5,103.5 24,104.5 22,104.5 H14 C12,104.5 10.5,103.5 10,101 Z"
					fill="#8fa9c4"
					stroke="#4a2c2a"
					stroke-width="2.5"
				/>
				<path d="M8.5,92 H27.5" stroke="#6f89a6" stroke-width="2.2" />
				<path d="M11.5,87 L12.8,99" stroke="#c7d8e8" stroke-width="2.5" />
				<ellipse
					cx="18"
					cy="82"
					rx="12"
					ry="4.5"
					fill="#62b6e6"
					stroke="#4a2c2a"
					stroke-width="2.2"
				/>
				<path d="M12,82 Q15,79 18,82" fill="none" stroke="#c9ebfa" stroke-width="1.8" />
				<path
					d="M9,70 C6,74 6,77 9,77 C12,77 12,74 9,70 Z"
					fill="#62b6e6"
					stroke="#4a2c2a"
					stroke-width="1.8"
				/>
			</g>
			<!-- firefighter helmet -->
			<g>
				<ellipse
					cx="93"
					cy="97"
					rx="20"
					ry="6.5"
					fill="#d94b3d"
					stroke="#4a2c2a"
					stroke-width="2.5"
				/>
				<path
					d="M84,74 C85,62 100,62 102,74 Z"
					fill="#c94136"
					stroke="#4a2c2a"
					stroke-width="2.3"
				/>
				<path
					d="M79,95 C79,78 85,68 93,68 C101,68 107,78 107,95 Z"
					fill="#e85a45"
					stroke="#4a2c2a"
					stroke-width="2.5"
				/>
				<path
					d="M82.5,86 C83.5,79 86.5,74.5 90,72.5"
					fill="none"
					stroke="#ffb4a4"
					stroke-width="2.5"
				/>
				<path
					d="M88,80 L98,80 L98,89 L93,93.5 L88,89 Z"
					fill="#f5c84c"
					stroke="#4a2c2a"
					stroke-width="2.1"
				/>
				<circle cx="93" cy="85.8" r="2.1" fill="#e85a45" />
			</g>
		</g>
	{:else if scene === 'kitchen'}
		<rect width="120" height="120" rx="18" fill="#fbe6c9" />
		<circle cx="54" cy="56" r="42" fill="#f8d7ae" opacity="0.75" />
		<!-- steam -->
		<g class="idle-bob" fill="none" stroke="#fffdf8" stroke-width="4" stroke-linecap="round">
			<path d="M34,34 C27,27 39,20 32,9" />
			<path d="M52,30 C45,23 59,16 52,6" />
			<path d="M70,34 C64,28 74,21 69,11" />
		</g>
		<g stroke-linecap="round" stroke-linejoin="round">
			<!-- counter -->
			<rect
				x="6"
				y="92"
				width="108"
				height="24"
				rx="8"
				fill="#d9a970"
				stroke="#a57445"
				stroke-width="2.4"
			/>
			<path d="M14,97.5 H106" stroke="#efc893" stroke-width="2.2" opacity="0.85" />
			<!-- pot -->
			<rect
				x="14"
				y="66"
				width="15"
				height="9.5"
				rx="4.7"
				fill="#3f6f96"
				stroke="#4a2c2a"
				stroke-width="2.4"
			/>
			<rect
				x="75"
				y="66"
				width="15"
				height="9.5"
				rx="4.7"
				fill="#3f6f96"
				stroke="#4a2c2a"
				stroke-width="2.4"
			/>
			<path
				d="M24,58 H80 V84 C80,89 76,92 71,92 H33 C28,92 24,89 24,84 Z"
				fill="#5f93bd"
				stroke="#4a2c2a"
				stroke-width="2.6"
			/>
			<path d="M31,66 V84" fill="none" stroke="#9cc4e2" stroke-width="3.4" />
			<path
				d="M26,87 C31,90 40,91 52,91 C64,91 73,90 78,87"
				fill="none"
				stroke="#3f6f96"
				stroke-width="2.4"
			/>
			<rect
				x="20"
				y="54"
				width="64"
				height="8.5"
				rx="4.2"
				fill="#7fb0d4"
				stroke="#4a2c2a"
				stroke-width="2.5"
			/>
			<path
				d="M25,54 C29,40 40,35 52,35 C64,35 75,40 79,54 Z"
				fill="#7fb0d4"
				stroke="#4a2c2a"
				stroke-width="2.5"
			/>
			<path d="M35,48 C37,42 43,39 49,38" fill="none" stroke="#bcdcf0" stroke-width="2.6" />
			<rect
				x="48.5"
				y="26"
				width="7"
				height="10"
				rx="2"
				fill="#3f6f96"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<ellipse
				cx="52"
				cy="25"
				rx="7.5"
				ry="3.8"
				fill="#f5c84c"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<ellipse cx="50" cy="24" rx="2.6" ry="1.2" fill="#fbe39a" />
			<!-- plate of chopped vegetables -->
			<ellipse
				cx="92"
				cy="104"
				rx="21"
				ry="8.5"
				fill="#fffaf0"
				stroke="#4a2c2a"
				stroke-width="2.4"
			/>
			<ellipse cx="92" cy="103" rx="15" ry="5.2" fill="#f1e7d6" />
			<circle cx="84" cy="97" r="4.2" fill="#f08a3c" stroke="#4a2c2a" stroke-width="2" />
			<circle cx="84" cy="97" r="1.8" fill="#f9b26a" />
			<circle cx="91" cy="92.5" r="4.4" fill="#f08a3c" stroke="#4a2c2a" stroke-width="2" />
			<circle cx="91" cy="92.5" r="1.9" fill="#f9b26a" />
			<circle cx="98" cy="96.5" r="4.2" fill="#f08a3c" stroke="#4a2c2a" stroke-width="2" />
			<circle cx="98" cy="96.5" r="1.8" fill="#f9b26a" />
			<circle cx="88.5" cy="100" r="2.8" fill="#6fbf73" stroke="#4a2c2a" stroke-width="1.8" />
			<circle cx="97.5" cy="90" r="2.8" fill="#6fbf73" stroke="#4a2c2a" stroke-width="1.8" />
			<circle cx="105" cy="94.5" r="3" fill="#6fbf73" stroke="#4a2c2a" stroke-width="1.8" />
			<circle cx="102.5" cy="100.5" r="4.3" fill="#e2574f" stroke="#4a2c2a" stroke-width="2" />
			<path
				d="M100.5,100 C101,98.5 102,97.5 103.5,97.2"
				fill="none"
				stroke="#ffb0a6"
				stroke-width="1.7"
			/>
			<!-- wooden spoon -->
			<g transform="translate(43 98) rotate(164)">
				<ellipse cx="0" cy="0" rx="9" ry="6.5" fill="#c98a4b" stroke="#4a2c2a" stroke-width="2.3" />
				<ellipse cx="0.5" cy="0" rx="4.8" ry="3.2" fill="#e3b276" />
				<path d="M7,0 H33" stroke="#4a2c2a" stroke-width="7.2" />
				<path d="M7,0 H33" stroke="#c98a4b" stroke-width="4" />
				<circle cx="31" cy="0" r="1.4" fill="#fbe6c9" stroke="#4a2c2a" stroke-width="1" />
			</g>
		</g>
	{:else if scene === 'crops'}
		<rect width="120" height="120" rx="18" fill="#cfe9f6" />
		<!-- sun -->
		<g stroke-linecap="round">
			<circle cx="25" cy="25" r="10.5" fill="#f8c948" stroke="#e0a820" stroke-width="2.4" />
			<path
				d="M25,11 V7 M25,39 V43 M11,25 H7 M39,25 H43 M15.1,15.1 L12.5,12.5 M34.9,15.1 L37.5,12.5 M15.1,34.9 L12.5,37.5 M34.9,34.9 L37.5,37.5"
				fill="none"
				stroke="#f0b429"
				stroke-width="2.6"
			/>
		</g>
		<!-- cloud -->
		<g
			transform="translate(64 12)"
			fill="#fff"
			stroke="#b9d6e4"
			stroke-width="1.8"
			stroke-linejoin="round"
		>
			<path
				d="M17,24 C12,24 9,21 10,17 C11,13 15,12 18,13 C19,8 25,6 29,9 C32,6 38,7 39,12 C43,12 46,15 45,19 C44,23 41,24 38,24 Z"
			/>
		</g>
		<!-- field -->
		<path
			d="M0,58 H120 V102 C120,112 112,120 102,120 H18 C8,120 0,112 0,102 Z"
			fill="#a6d98c"
			stroke="#7dbb63"
			stroke-width="2.4"
		/>
		<path d="M4,67 C34,61 86,61 116,67" fill="none" stroke="#92cd79" stroke-width="2.2" />
		<!-- soil rows -->
		<rect
			x="10"
			y="72"
			width="58"
			height="8.5"
			rx="4.2"
			fill="#b9895a"
			stroke="#8b5a3c"
			stroke-width="2.2"
		/>
		<rect
			x="8"
			y="91"
			width="62"
			height="10.5"
			rx="5.2"
			fill="#b9895a"
			stroke="#8b5a3c"
			stroke-width="2.2"
		/>
		<!-- back row sprouts -->
		<g class="idle-sway" stroke-linecap="round" stroke-linejoin="round">
			{#each [17, 31.5, 46, 60.5] as x}
				<path
					d="M{x - 3.8},72 A3.8,3.8 0 0 1 {x + 3.8},72 Z"
					fill="#f08a3c"
					stroke="#4a2c2a"
					stroke-width="1.9"
				/>
				<path d="M{x},70.5 V61" fill="none" stroke="#3f8550" stroke-width="4.6" />
				<path d="M{x},70.5 V61" fill="none" stroke="#5da85f" stroke-width="2.4" />
				<ellipse
					cx={x - 3.6}
					cy="59.2"
					rx="4.6"
					ry="2.5"
					fill="#6fbf73"
					stroke="#4a2c2a"
					stroke-width="1.7"
					transform="rotate(-40 {x - 3.6} 59.2)"
				/>
				<ellipse
					cx={x + 3.6}
					cy="59.2"
					rx="4.6"
					ry="2.5"
					fill="#6fbf73"
					stroke="#4a2c2a"
					stroke-width="1.7"
					transform="rotate(40 {x + 3.6} 59.2)"
				/>
				<ellipse
					cx={x}
					cy="58.2"
					rx="2.5"
					ry="3.6"
					fill="#7ccb7c"
					stroke="#4a2c2a"
					stroke-width="1.7"
				/>
			{/each}
			<!-- front row sprouts -->
			{#each [20, 39.5, 59] as x}
				<path
					d="M{x - 4.8},91 A4.8,4.8 0 0 1 {x + 4.8},91 Z"
					fill="#f08a3c"
					stroke="#4a2c2a"
					stroke-width="2"
				/>
				<path d="M{x},89.5 V77.5" fill="none" stroke="#3f8550" stroke-width="5.2" />
				<path d="M{x},89.5 V77.5" fill="none" stroke="#5da85f" stroke-width="2.8" />
				<ellipse
					cx={x - 4.4}
					cy="76"
					rx="5.6"
					ry="3"
					fill="#6fbf73"
					stroke="#4a2c2a"
					stroke-width="1.8"
					transform="rotate(-40 {x - 4.4} 76)"
				/>
				<ellipse
					cx={x + 4.4}
					cy="76"
					rx="5.6"
					ry="3"
					fill="#6fbf73"
					stroke="#4a2c2a"
					stroke-width="1.8"
					transform="rotate(40 {x + 4.4} 76)"
				/>
				<ellipse
					cx={x}
					cy="74.5"
					rx="3"
					ry="4.6"
					fill="#7ccb7c"
					stroke="#4a2c2a"
					stroke-width="1.8"
				/>
			{/each}
		</g>
		<!-- grass tufts -->
		<path
			d="M14,108 l2.5,-6 l2,6 M48,108 l2.5,-6 l2,6"
			fill="none"
			stroke="#5da85f"
			stroke-width="2.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<ellipse cx="94" cy="112" rx="21" ry="4" fill="#8bc474" />
		<!-- basket of carrots -->
		<g stroke-linecap="round" stroke-linejoin="round">
			<path d="M77,90 C77,72 111,72 111,90" fill="none" stroke="#4a2c2a" stroke-width="6.4" />
			<path d="M77,90 C77,72 111,72 111,90" fill="none" stroke="#c98e4a" stroke-width="3.4" />
			<!-- carrot leaves -->
			<g fill="#5da85f" stroke="#3f8550" stroke-width="1.7">
				<path d="M84,76 C80,69 75,68 73,71 C77,73 80,75 84,76 Z" />
				<path d="M85,76 C84,67 86,63 88,62 C90,66 89,72 86,76 Z" />
				<path d="M86,76 C89,70 94,69 96,72 C93,74 90,76 86,76 Z" />
				<path d="M93,70 C89,62 84,61 82,64 C86,66 89,68 93,70 Z" />
				<path d="M94,70 C94,60 97,56 99,56 C100,60 99,66 96,70 Z" />
				<path d="M95,70 C99,64 104,64 106,67 C102,69 99,70 95,70 Z" />
				<path d="M102,78 C98,72 94,72 92,75 C96,76 99,78 102,78 Z" />
				<path d="M103,78 C103,70 106,67 108,68 C109,72 107,76 104,78 Z" />
				<path d="M104,78 C108,74 112,75 113,78 C109,79 107,79 104,78 Z" />
			</g>
			<!-- carrots -->
			<path
				d="M80,78 C80,74 90,74 90,78 L87.5,98 L82.5,98 Z"
				fill="#f08a3c"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<path d="M83,82 H87 M84,88 H87" stroke="#c96a24" stroke-width="1.7" />
			<path
				d="M89,72 C89,67 99,67 99,72 L96.5,98 L91.5,98 Z"
				fill="#f59a4a"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<path d="M92,77 H96 M93,84 H96" stroke="#c96a24" stroke-width="1.7" />
			<path
				d="M98,80 C98,76 108,76 108,80 L105.5,98 L100.5,98 Z"
				fill="#f08a3c"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<path d="M101,84 H105 M102,90 H105" stroke="#c96a24" stroke-width="1.7" />
			<!-- basket -->
			<path
				d="M76,92 H112 L108,106 C107.5,110 104,112 100,112 H88 C84,112 80.5,110 80,106 Z"
				fill="#d9a05b"
				stroke="#4a2c2a"
				stroke-width="2.5"
			/>
			<path
				d="M78,98 C88,100.5 100,100.5 110,98 M80,105 C88,107.5 100,107.5 108,105"
				fill="none"
				stroke="#a8703c"
				stroke-width="2.2"
			/>
			<path d="M89,93 L90,110 M99,93 L99,110" fill="none" stroke="#a8703c" stroke-width="2.2" />
			<rect
				x="74"
				y="88"
				width="40"
				height="7"
				rx="3.5"
				fill="#e8b673"
				stroke="#4a2c2a"
				stroke-width="2.5"
			/>
		</g>
	{:else}
		<rect width="120" height="120" rx="18" fill="#d9edf6" />
		<!-- small cloud -->
		<g
			transform="translate(76 8) scale(0.72)"
			fill="#fff"
			stroke="#b9d6e4"
			stroke-width="2.2"
			stroke-linejoin="round"
		>
			<path
				d="M17,24 C12,24 9,21 10,17 C11,13 15,12 18,13 C19,8 25,6 29,9 C32,6 38,7 39,12 C43,12 46,15 45,19 C44,23 41,24 38,24 Z"
			/>
		</g>
		<!-- ground -->
		<path
			d="M0,98 H120 V102 C120,112 112,120 102,120 H18 C8,120 0,112 0,102 Z"
			fill="#e3d0aa"
			stroke="#c2ab80"
			stroke-width="2.4"
		/>
		<g stroke-linecap="round" stroke-linejoin="round">
			<!-- brick wall -->
			<rect
				x="10"
				y="16"
				width="74"
				height="86"
				rx="5"
				fill="#f2e7d5"
				stroke="#4a2c2a"
				stroke-width="2.6"
			/>
			<g fill="#f2e7d5" stroke="#4a2c2a" stroke-width="2.2">
				<path d="M17,17 C17,9 28,9 28,17 Z" />
				<path d="M41,17 C42,11 50,11 51,17 Z" />
				<path d="M64,17 C65,11 73,11 74,17 Z" />
			</g>
			<g stroke="#4a2c2a" stroke-width="2.1">
				<!-- row 1 -->
				<rect x="15" y="20" width="30.5" height="14" rx="2.5" fill="#d9734f" />
				<rect x="49.5" y="20" width="30.5" height="14" rx="2.5" fill="#e28860" />
				<!-- row 2 -->
				<rect x="15" y="36.5" width="13.5" height="14" rx="2.5" fill="#e28860" />
				<rect x="32" y="36.5" width="30.5" height="14" rx="2.5" fill="#d9734f" />
				<rect x="66.5" y="36.5" width="13.5" height="14" rx="2.5" fill="#e28860" />
				<!-- row 3 -->
				<rect x="15" y="53" width="30.5" height="14" rx="2.5" fill="#e28860" />
				<rect x="49.5" y="53" width="30.5" height="14" rx="2.5" fill="#d9734f" />
				<!-- row 4 -->
				<rect x="15" y="69.5" width="13.5" height="14" rx="2.5" fill="#d9734f" />
				<rect x="32" y="69.5" width="30.5" height="14" rx="2.5" fill="#e28860" />
				<rect x="66.5" y="69.5" width="13.5" height="14" rx="2.5" fill="#d9734f" />
				<!-- row 5 -->
				<rect x="15" y="86" width="30.5" height="14" rx="2.5" fill="#d9734f" />
				<rect x="49.5" y="86" width="30.5" height="14" rx="2.5" fill="#e28860" />
			</g>
			<!-- builder's hard hat -->
			<g class="idle-bob">
				<path
					d="M74,92 C74,74 82,62 91,62 C100,62 108,74 108,92 Z"
					fill="#f7c93f"
					stroke="#4a2c2a"
					stroke-width="2.5"
				/>
				<path
					d="M80.5,82 C81.5,75 84.5,70.5 88.5,68.5"
					fill="none"
					stroke="#fff0b3"
					stroke-width="2.6"
				/>
				<path
					d="M86.5,88 C86,78 87.5,71 90.5,66 M95.5,88 C96,78 94.5,71 91.5,66"
					fill="none"
					stroke="#e2ab22"
					stroke-width="2.2"
				/>
				<rect
					x="68"
					y="88.5"
					width="46"
					height="9.5"
					rx="4.7"
					fill="#f7c93f"
					stroke="#4a2c2a"
					stroke-width="2.5"
				/>
				<path d="M74,93.2 H108" stroke="#e2ab22" stroke-width="2" />
			</g>
			<!-- trowel -->
			<g transform="translate(10 103) rotate(-12)">
				<rect
					x="-1"
					y="-3.2"
					width="17"
					height="6.4"
					rx="3.2"
					fill="#b5743c"
					stroke="#4a2c2a"
					stroke-width="2.3"
				/>
				<rect
					x="15"
					y="-3.2"
					width="6"
					height="6.4"
					rx="1.5"
					fill="#aab7c2"
					stroke="#4a2c2a"
					stroke-width="2"
				/>
				<path d="M21,0 H29" fill="none" stroke="#4a2c2a" stroke-width="6.2" />
				<path d="M21,0 H29" fill="none" stroke="#cfd8de" stroke-width="3" />
				<path
					d="M26,0 L32,-7 L50,-2 L53,1 L48,6 L32,7 Z"
					fill="#cbd6df"
					stroke="#4a2c2a"
					stroke-width="2.3"
				/>
				<path d="M35,-1.5 L47,1" fill="none" stroke="#eef3f7" stroke-width="2" />
			</g>
		</g>
	{/if}
</svg>
