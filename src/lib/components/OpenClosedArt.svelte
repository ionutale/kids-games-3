<script lang="ts">
	import type { OpenClosedSubject } from '#lib/open-closed.js';
	let { subject }: { subject: OpenClosedSubject } = $props();
	const isOpen = $derived(subject.includes('open'));
</script>

<svg
	class="open-closed-art"
	class:open={isOpen}
	class:closed={!isOpen}
	viewBox="0 0 120 120"
	role="img"
	aria-hidden="true"
>
	<rect width="120" height="120" rx="18" fill="#f0e6d4" />
	{#if subject.startsWith('door')}
		<rect x="27" y="102" width="66" height="5" rx="2.5" fill="#a07850" />
		{#if isOpen}
			<rect
				x="30"
				y="14"
				width="60"
				height="88"
				rx="4"
				fill="#b98a5e"
				stroke="#8f643e"
				stroke-width="3"
			/>
			<rect x="35" y="19" width="50" height="83" fill="#3d3550" />
			<rect x="35" y="84" width="50" height="18" fill="#6b5435" />
			<path d="M62,19 V32" stroke="#c9a26a" stroke-width="2.5" />
			<circle cx="62" cy="38" r="7" fill="#ffe9a0" />
			<circle cx="62" cy="38" r="13" fill="#ffe9a0" opacity="0.28" />
			<path
				class="panel"
				d="M35,19 L14,28 V110 L35,102 Z"
				fill="#d9ab7c"
				stroke="#8f643e"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<path d="M31,28 L19,34 V97 L31,93 Z" fill="#c69564" />
			<circle cx="22" cy="66" r="3" fill="#e8c14a" stroke="#a07828" stroke-width="1.2" />
		{:else}
			<rect
				x="30"
				y="14"
				width="60"
				height="88"
				rx="4"
				fill="#b98a5e"
				stroke="#8f643e"
				stroke-width="3"
			/>
			<rect
				x="35"
				y="19"
				width="50"
				height="83"
				rx="2"
				fill="#d9ab7c"
				stroke="#8f643e"
				stroke-width="2.5"
			/>
			<rect
				x="41"
				y="26"
				width="38"
				height="28"
				rx="2"
				fill="#c69564"
				stroke="#8f643e"
				stroke-width="1.8"
			/>
			<rect
				x="41"
				y="61"
				width="38"
				height="34"
				rx="2"
				fill="#c69564"
				stroke="#8f643e"
				stroke-width="1.8"
			/>
			<circle cx="78" cy="63" r="3.4" fill="#e8c14a" stroke="#a07828" stroke-width="1.4" />
		{/if}
	{:else if subject.startsWith('box')}
		<rect
			x="22"
			y="44"
			width="76"
			height="18"
			rx="3"
			fill="#e8b05c"
			stroke="#a87432"
			stroke-width="3"
		/>
		{#if isOpen}
			<path
				class="lid"
				d="M22,44 L32,14 H88 L98,44 Z"
				fill="#e8b05c"
				stroke="#a87432"
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<rect
				x="26"
				y="44"
				width="68"
				height="58"
				rx="4"
				fill="#d99a4a"
				stroke="#a87432"
				stroke-width="3"
			/>
			<rect x="30" y="41" width="60" height="10" rx="3" fill="#5a3b20" />
			<circle cx="46" cy="43" r="9" fill="#e07070" stroke="#c04040" stroke-width="2.5" />
			<rect
				x="62"
				y="30"
				width="16"
				height="20"
				rx="2.5"
				fill="#7ec8e8"
				stroke="#4a8fc0"
				stroke-width="2.5"
			/>
			<path
				d="M83,26 L86,32 L92,32 L87,36 L89,43 L83,39 L77,43 L79,36 L74,32 L80,32 Z"
				fill="#f5c84c"
				stroke="#d4a020"
				stroke-width="1.5"
				stroke-linejoin="round"
			/>
			<path d="M35,58 V88 M43,58 V88" stroke="#b8823a" stroke-width="2.5" opacity="0.65" />
		{:else}
			<rect
				x="26"
				y="45"
				width="68"
				height="57"
				rx="4"
				fill="#d99a4a"
				stroke="#a87432"
				stroke-width="3"
			/>
			<rect x="56" y="45" width="8" height="15" fill="#f4e3b0" />
			<path d="M22,44 V36 H98 V44" fill="none" stroke="#a87432" stroke-width="3" />
			<path d="M56,36 H64" stroke="#f4e3b0" stroke-width="5" />
			<path
				d="M60,64 C60,64 49,57 49,51 C49,47 52,45 55,45 C57,45 59,46 60,48 C61,46 63,45 65,45 C68,45 71,47 71,51 C71,57 60,64 60,64 Z"
				fill="#fff8e8"
				stroke="#a87432"
				stroke-width="1.8"
			/>
		{/if}
	{:else if isOpen}
		<path
			d="M8,34 Q30,22 60,32 Q90,22 112,34 V104 Q90,92 60,102 Q30,92 8,104 Z"
			fill="#3f8f86"
			stroke="#2f6f68"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M14,36 Q32,28 60,36 V94 Q32,86 14,94 Z"
			fill="#fff8e8"
			stroke="#c9b79c"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M106,36 Q88,28 60,36 V94 Q88,86 106,94 Z"
			fill="#fff8e8"
			stroke="#c9b79c"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path d="M60,36 V94" stroke="#c9b79c" stroke-width="2.5" />
		<path
			d="M22,44 Q33,39 44,43 M22,52 Q33,47 44,51 M22,60 Q33,55 44,59 M76,43 Q87,39 98,44 M76,51 Q87,47 98,52 M76,59 Q87,55 98,60"
			fill="none"
			stroke="#b9a78c"
			stroke-width="1.8"
			stroke-linecap="round"
		/>
		<path d="M60,32 V114 L65,109 L70,114 V32 Z" fill="#e07070" />
	{:else}
		<rect x="28" y="18" width="62" height="82" rx="4" fill="#2f6f68" />
		<rect
			x="28"
			y="18"
			width="58"
			height="82"
			rx="4"
			fill="#3f8f86"
			stroke="#2f6f68"
			stroke-width="3"
		/>
		<rect x="28" y="18" width="10" height="82" rx="3" fill="#2f6f68" />
		<rect
			x="84"
			y="23"
			width="5"
			height="72"
			rx="1.5"
			fill="#fff8e8"
			stroke="#c9b79c"
			stroke-width="1.5"
		/>
		<path
			d="M48,44 L52,50 L58,50 L53,54 L55,60 L49,56 L43,60 L45,54 L40,50 L46,50 Z"
			fill="#f5c84c"
			stroke="#d4a020"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<path d="M46,70 H72 M46,77 H66" stroke="#c9e6e2" stroke-width="2.5" stroke-linecap="round" />
		<path d="M64,100 V112 L68,108 L72,112 V99 Z" fill="#e07070" />
	{/if}
</svg>

<style>
	.open-closed-art {
		display: block;
		width: 100%;
		height: 100%;
	}
	.open-closed-art.open .lid {
		transform-box: fill-box;
		transform-origin: center bottom;
		animation: oc-swing 2.4s ease-in-out infinite;
	}
	.open-closed-art.open .panel {
		transform-box: fill-box;
		transform-origin: right center;
		animation: oc-swing 2.4s ease-in-out infinite;
	}
	@keyframes oc-swing {
		0%,
		100% {
			transform: rotate(0deg);
		}
		50% {
			transform: rotate(-3deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.open-closed-art.open .lid,
		.open-closed-art.open .panel {
			animation: none;
		}
	}
</style>
