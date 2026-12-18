<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — friendly toy robot "Robo-Pal" for Body parts
	 * mechanics round 1. Temporary inline SVG; each body part is a tappable
	 * <g data-part="..."> and reacts with lights/motion when correct.
	 */
	import type { BodyPartId } from '#lib/body-parts.js';

	interface Props {
		markPart?: BodyPartId | null;
		markKind?: 'correct' | 'wrong' | 'hint' | null;
		reactPart?: BodyPartId | null;
		hoverPart?: BodyPartId | null;
		interactive?: boolean;
		onpart?: (part: BodyPartId) => void;
	}

	let {
		markPart = null,
		markKind = null,
		reactPart = null,
		hoverPart = null,
		interactive = true,
		onpart
	}: Props = $props();

	function partClass(part: BodyPartId): string {
		const list = ['rb-part', `rb-${part}`];
		if (markPart === part && markKind) list.push(`mark-${markKind}`);
		if (hoverPart === part) list.push('part-hover');
		return list.join(' ');
	}

	function handleClick(event: MouseEvent): void {
		if (!interactive || !onpart) return;
		const target = event.target as Element | null;
		const group = target?.closest?.('[data-part]');
		const part = group?.getAttribute('data-part') as BodyPartId | null;
		if (part) onpart(part);
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_noninteractive_element_interactions -->
<svg
	viewBox="0 0 300 430"
	class="rb {interactive ? 'interactive' : ''} {reactPart ? `react react-${reactPart}` : ''}"
	role="img"
	aria-label="Friendly toy robot"
	onclick={handleClick}
>
	<ellipse cx="150" cy="415" rx="92" ry="11" fill="rgba(50, 75, 105, 0.16)" />

	<!-- legs -->
	<g data-part="leg" class={partClass('leg')}>
		<line
			x1="130"
			y1="302"
			x2="124"
			y2="380"
			stroke="transparent"
			stroke-width="50"
			pointer-events="all"
		/>
		<line
			x1="170"
			y1="302"
			x2="176"
			y2="380"
			stroke="transparent"
			stroke-width="50"
			pointer-events="all"
		/>
		<g class="rb-leg-l">
			<line
				x1="130"
				y1="304"
				x2="124"
				y2="380"
				stroke="#48647e"
				stroke-width="34"
				stroke-linecap="round"
			/>
			<line
				x1="130"
				y1="304"
				x2="124"
				y2="380"
				stroke="#8fb8db"
				stroke-width="25"
				stroke-linecap="round"
			/>
			<circle cx="127" cy="348" r="8" fill="#f5a623" stroke="#b57a16" stroke-width="2.5" />
		</g>
		<g class="rb-leg-r">
			<line
				x1="170"
				y1="304"
				x2="176"
				y2="380"
				stroke="#48647e"
				stroke-width="34"
				stroke-linecap="round"
			/>
			<line
				x1="170"
				y1="304"
				x2="176"
				y2="380"
				stroke="#8fb8db"
				stroke-width="25"
				stroke-linecap="round"
			/>
			<circle cx="173" cy="348" r="8" fill="#f5a623" stroke="#b57a16" stroke-width="2.5" />
		</g>
	</g>

	<!-- feet -->
	<g data-part="foot" class={partClass('foot')}>
		<ellipse cx="116" cy="399" rx="40" ry="24" fill="transparent" pointer-events="all" />
		<ellipse cx="184" cy="399" rx="40" ry="24" fill="transparent" pointer-events="all" />
		<g class="rb-foot-l">
			<rect
				x="86"
				y="381"
				width="60"
				height="31"
				rx="15"
				fill="#5f7f9e"
				stroke="#3d5873"
				stroke-width="3"
			/>
			<rect x="92" y="402" width="48" height="7" rx="3.5" fill="#d9e6f2" />
			<circle cx="102" cy="392" r="3" fill="#f5a623" />
		</g>
		<g class="rb-foot-r">
			<rect
				x="154"
				y="381"
				width="60"
				height="31"
				rx="15"
				fill="#5f7f9e"
				stroke="#3d5873"
				stroke-width="3"
			/>
			<rect x="160" y="402" width="48" height="7" rx="3.5" fill="#d9e6f2" />
			<circle cx="198" cy="392" r="3" fill="#f5a623" />
		</g>
	</g>

	<!-- arms -->
	<g data-part="arm" class={partClass('arm')}>
		<line
			x1="104"
			y1="204"
			x2="64"
			y2="258"
			stroke="transparent"
			stroke-width="50"
			pointer-events="all"
		/>
		<line
			x1="196"
			y1="204"
			x2="236"
			y2="258"
			stroke="transparent"
			stroke-width="50"
			pointer-events="all"
		/>
		<g class="rb-arm-l">
			<line
				x1="104"
				y1="204"
				x2="64"
				y2="258"
				stroke="#48647e"
				stroke-width="33"
				stroke-linecap="round"
			/>
			<line
				x1="104"
				y1="204"
				x2="64"
				y2="258"
				stroke="#8fb8db"
				stroke-width="24"
				stroke-linecap="round"
			/>
			<circle cx="84" cy="231" r="8" fill="#f5a623" stroke="#b57a16" stroke-width="2.5" />
		</g>
		<g class="rb-arm-r">
			<line
				x1="196"
				y1="204"
				x2="236"
				y2="258"
				stroke="#48647e"
				stroke-width="33"
				stroke-linecap="round"
			/>
			<line
				x1="196"
				y1="204"
				x2="236"
				y2="258"
				stroke="#8fb8db"
				stroke-width="24"
				stroke-linecap="round"
			/>
			<circle cx="216" cy="231" r="8" fill="#f5a623" stroke="#b57a16" stroke-width="2.5" />
		</g>
	</g>

	<!-- hip connector (decor) -->
	<rect
		x="118"
		y="298"
		width="64"
		height="26"
		rx="9"
		fill="#6f93b4"
		stroke="#48647e"
		stroke-width="3"
		pointer-events="none"
	/>

	<!-- torso / tummy -->
	<g data-part="tummy" class={partClass('tummy')}>
		<rect x="96" y="174" width="108" height="134" rx="32" fill="transparent" pointer-events="all" />
		<rect
			x="100"
			y="176"
			width="100"
			height="128"
			rx="28"
			fill="#a9d1f2"
			stroke="#48647e"
			stroke-width="3"
		/>
		<rect
			x="120"
			y="192"
			width="60"
			height="22"
			rx="8"
			fill="#eaf6ff"
			stroke="#7fa3c4"
			stroke-width="2"
		/>
		<circle cx="132" cy="203" r="4" fill="#67b96a" />
		<circle cx="150" cy="203" r="4" fill="#f5a623" />
		<circle cx="168" cy="203" r="4" fill="#e4574f" />
		<g class="rb-tummy-dial">
			<circle cx="150" cy="254" r="30" fill="#f4fbff" stroke="#48647e" stroke-width="3" />
			<g class="rb-tummy-gear">
				<circle cx="150" cy="254" r="21" fill="#ffd66e" stroke="#d99412" stroke-width="2.5" />
				<g fill="#d99412">
					<circle cx="150" cy="238" r="3.2" />
					<circle cx="161.5" cy="242.5" r="3.2" />
					<circle cx="166" cy="254" r="3.2" />
					<circle cx="161.5" cy="265.5" r="3.2" />
					<circle cx="150" cy="270" r="3.2" />
					<circle cx="138.5" cy="265.5" r="3.2" />
					<circle cx="134" cy="254" r="3.2" />
					<circle cx="138.5" cy="242.5" r="3.2" />
				</g>
				<circle cx="150" cy="254" r="6" fill="#fff7ea" stroke="#d99412" stroke-width="2" />
			</g>
		</g>
	</g>

	<!-- hands -->
	<g data-part="hand" class={partClass('hand')}>
		<circle cx="50" cy="274" r="32" fill="transparent" pointer-events="all" />
		<circle cx="250" cy="274" r="32" fill="transparent" pointer-events="all" />
		<g class="rb-hand-l">
			<circle cx="50" cy="274" r="20" fill="#f5a623" stroke="#b57a16" stroke-width="3" />
			<circle cx="50" cy="274" r="7" fill="#ffe3a1" stroke="#b57a16" stroke-width="2" />
		</g>
		<g class="rb-hand-r">
			<circle cx="250" cy="274" r="20" fill="#f5a623" stroke="#b57a16" stroke-width="3" />
			<circle cx="250" cy="274" r="7" fill="#ffe3a1" stroke="#b57a16" stroke-width="2" />
		</g>
	</g>

	<!-- neck (decor) -->
	<rect
		x="137"
		y="158"
		width="26"
		height="28"
		rx="8"
		fill="#6f8fae"
		stroke="#48647e"
		stroke-width="2.5"
		pointer-events="none"
	/>

	<!-- ears -->
	<g data-part="ear" class={partClass('ear')}>
		<circle cx="84" cy="112" r="23" fill="transparent" pointer-events="all" />
		<circle cx="216" cy="112" r="23" fill="transparent" pointer-events="all" />
		<g class="rb-ear-l">
			<circle cx="84" cy="112" r="19" fill="#f5a623" stroke="#b57a16" stroke-width="3" />
			<circle cx="84" cy="112" r="8" fill="#ffe3a1" stroke="#b57a16" stroke-width="2" />
		</g>
		<g class="rb-ear-r">
			<circle cx="216" cy="112" r="19" fill="#f5a623" stroke="#b57a16" stroke-width="3" />
			<circle cx="216" cy="112" r="8" fill="#ffe3a1" stroke="#b57a16" stroke-width="2" />
		</g>
	</g>

	<!-- head -->
	<g data-part="head" class={partClass('head')}>
		<rect x="90" y="38" width="120" height="128" rx="38" fill="transparent" pointer-events="all" />
		<line
			x1="150"
			y1="58"
			x2="150"
			y2="33"
			stroke="#48647e"
			stroke-width="5"
			stroke-linecap="round"
		/>
		<circle
			class="rb-antenna-bulb"
			cx="150"
			cy="25"
			r="10"
			fill="#e4574f"
			stroke="#b7372d"
			stroke-width="2.5"
		/>
		<rect
			x="94"
			y="56"
			width="112"
			height="106"
			rx="30"
			fill="#b9dcf5"
			stroke="#48647e"
			stroke-width="3"
		/>
		<path
			d="M110,68 Q120,64 134,64"
			fill="none"
			stroke="rgba(255,255,255,.7)"
			stroke-width="4"
			stroke-linecap="round"
		/>
		<rect
			x="110"
			y="80"
			width="80"
			height="64"
			rx="18"
			fill="#263450"
			stroke="#48647e"
			stroke-width="2.5"
		/>
		<circle cx="106" cy="146" r="4" fill="#6f8fae" />
		<circle cx="194" cy="146" r="4" fill="#6f8fae" />
	</g>

	<!-- eyes -->
	<g data-part="eye" class={partClass('eye')}>
		<circle cx="132" cy="106" r="23" fill="transparent" pointer-events="all" />
		<circle cx="168" cy="106" r="23" fill="transparent" pointer-events="all" />
		<g class="rb-eye-l">
			<circle cx="132" cy="106" r="13" fill="rgba(103, 232, 249, 0.22)" />
			<circle cx="132" cy="106" r="9" fill="#67e8f9" stroke="#22b8d4" stroke-width="2.5" />
			<circle cx="129" cy="103" r="2.4" fill="#ffffff" />
		</g>
		<g class="rb-eye-r">
			<circle cx="168" cy="106" r="13" fill="rgba(103, 232, 249, 0.22)" />
			<circle cx="168" cy="106" r="9" fill="#67e8f9" stroke="#22b8d4" stroke-width="2.5" />
			<circle cx="165" cy="103" r="2.4" fill="#ffffff" />
		</g>
	</g>

	<!-- nose -->
	<g data-part="nose" class={partClass('nose')}>
		<circle cx="150" cy="119" r="20" fill="transparent" pointer-events="all" />
		<path
			class="rb-nose"
			d="M150,111 L160,124 L140,124 Z"
			fill="#f5a623"
			stroke="#b57a16"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
	</g>

	<!-- mouth -->
	<g data-part="mouth" class={partClass('mouth')}>
		<ellipse cx="150" cy="136" rx="24" ry="13" fill="transparent" pointer-events="all" />
		<path
			class="rb-mouth"
			d="M134,131 Q150,147 166,131"
			stroke="#67e8f9"
			stroke-width="4.5"
			stroke-linecap="round"
			fill="none"
		/>
	</g>
</svg>

<style>
	.rb {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.interactive [data-part] {
		cursor: pointer;
	}

	.part-hover {
		filter: drop-shadow(0 0 5px #f5a623) drop-shadow(0 0 10px rgba(245, 166, 35, 0.7));
	}

	.mark-hint {
		filter: drop-shadow(0 0 6px #f5a623);
		animation: rb-pulse 1s ease-in-out infinite;
	}

	.mark-correct {
		filter: drop-shadow(0 0 6px #67b96a) drop-shadow(0 0 11px rgba(103, 185, 106, 0.75));
	}

	.mark-wrong {
		filter: drop-shadow(0 0 6px #e4574f);
		animation: rb-shake 420ms ease;
	}

	.rb-antenna-bulb {
		animation: rb-bulb 2.2s ease-in-out infinite;
	}

	.rb.react-head .rb-head {
		transform-box: fill-box;
		transform-origin: 50% 100%;
		animation: rb-nod 620ms ease;
	}

	.rb.react-eye .rb-eye-l,
	.rb.react-eye .rb-eye-r {
		transform-box: fill-box;
		transform-origin: center;
		animation: rb-blink 520ms ease;
	}

	.rb.react-nose .rb-nose {
		transform-box: fill-box;
		transform-origin: center;
		animation: rb-pop 520ms ease;
	}

	.rb.react-mouth .rb-mouth {
		transform-box: fill-box;
		transform-origin: 50% 40%;
		animation: rb-smile 520ms ease;
	}

	.rb.react-ear .rb-ear-l {
		transform-box: fill-box;
		transform-origin: center;
		animation: rb-ear-l 560ms ease;
	}

	.rb.react-ear .rb-ear-r {
		transform-box: fill-box;
		transform-origin: center;
		animation: rb-ear-r 560ms ease;
	}

	.rb.react-arm .rb-arm-l {
		transform-box: fill-box;
		transform-origin: 100% 0%;
		animation: rb-wave-l 640ms ease;
	}

	.rb.react-arm .rb-arm-r {
		transform-box: fill-box;
		transform-origin: 0% 0%;
		animation: rb-wave-r 640ms ease;
	}

	.rb.react-hand .rb-hand-l,
	.rb.react-hand .rb-hand-r {
		transform-box: fill-box;
		transform-origin: center;
		animation: rb-pop 520ms ease;
	}

	.rb.react-leg .rb-leg-l {
		transform-box: fill-box;
		transform-origin: 50% 0%;
		animation: rb-kick-l 560ms ease;
	}

	.rb.react-leg .rb-leg-r {
		transform-box: fill-box;
		transform-origin: 50% 0%;
		animation: rb-kick-r 560ms ease;
	}

	.rb.react-foot .rb-foot-l,
	.rb.react-foot .rb-foot-r {
		animation: rb-tap 460ms ease;
	}

	.rb.react-tummy .rb-tummy-gear {
		transform-box: fill-box;
		transform-origin: center;
		animation: rb-spin 720ms cubic-bezier(0.3, 0.7, 0.3, 1);
	}

	.rb.react-tummy .rb-tummy-dial {
		transform-box: fill-box;
		transform-origin: center;
		animation: rb-glow 600ms ease;
	}

	@keyframes rb-pulse {
		50% {
			filter: drop-shadow(0 0 11px rgba(245, 166, 35, 0.95));
		}
	}

	@keyframes rb-shake {
		0%,
		100% {
			transform: translateX(0);
		}
		20% {
			transform: translateX(-4px);
		}
		40% {
			transform: translateX(4px);
		}
		60% {
			transform: translateX(-3px);
		}
		80% {
			transform: translateX(2px);
		}
	}

	@keyframes rb-bulb {
		0%,
		100% {
			opacity: 0.7;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes rb-nod {
		0%,
		100% {
			transform: rotate(0deg) translateY(0);
		}
		35% {
			transform: rotate(-5deg) translateY(-3px);
		}
		65% {
			transform: rotate(3deg) translateY(0);
		}
	}

	@keyframes rb-blink {
		0%,
		100% {
			transform: scaleY(1);
		}
		45% {
			transform: scaleY(0.12);
		}
		65% {
			transform: scaleY(1.12);
		}
	}

	@keyframes rb-pop {
		0%,
		100% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.32);
		}
	}

	@keyframes rb-smile {
		0%,
		100% {
			transform: scaleY(1) scaleX(1);
		}
		45% {
			transform: scaleY(1.45) scaleX(1.08);
		}
	}

	@keyframes rb-ear-l {
		0%,
		100% {
			transform: rotate(0deg);
		}
		25% {
			transform: rotate(-22deg);
		}
		50% {
			transform: rotate(8deg);
		}
		75% {
			transform: rotate(-10deg);
		}
	}

	@keyframes rb-ear-r {
		0%,
		100% {
			transform: rotate(0deg);
		}
		25% {
			transform: rotate(22deg);
		}
		50% {
			transform: rotate(-8deg);
		}
		75% {
			transform: rotate(10deg);
		}
	}

	@keyframes rb-wave-l {
		0%,
		100% {
			transform: rotate(0deg);
		}
		30% {
			transform: rotate(-34deg);
		}
		55% {
			transform: rotate(-12deg);
		}
		78% {
			transform: rotate(-28deg);
		}
	}

	@keyframes rb-wave-r {
		0%,
		100% {
			transform: rotate(0deg);
		}
		30% {
			transform: rotate(34deg);
		}
		55% {
			transform: rotate(12deg);
		}
		78% {
			transform: rotate(28deg);
		}
	}

	@keyframes rb-kick-l {
		0%,
		100% {
			transform: rotate(0deg);
		}
		40% {
			transform: rotate(-16deg);
		}
	}

	@keyframes rb-kick-r {
		0%,
		100% {
			transform: rotate(0deg);
		}
		40% {
			transform: rotate(16deg);
		}
	}

	@keyframes rb-tap {
		0%,
		100% {
			transform: translateY(0);
		}
		45% {
			transform: translateY(-9px);
		}
	}

	@keyframes rb-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes rb-glow {
		0%,
		100% {
			filter: none;
		}
		50% {
			filter: drop-shadow(0 0 10px #67e8f9);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.rb-antenna-bulb,
		.mark-hint,
		.mark-wrong,
		.rb .rb-part *,
		.rb.react-head .rb-head,
		.rb.react-eye .rb-eye-l,
		.rb.react-eye .rb-eye-r,
		.rb.react-nose .rb-nose,
		.rb.react-mouth .rb-mouth,
		.rb.react-ear .rb-ear-l,
		.rb.react-ear .rb-ear-r,
		.rb.react-arm .rb-arm-l,
		.rb.react-arm .rb-arm-r,
		.rb.react-hand .rb-hand-l,
		.rb.react-hand .rb-hand-r,
		.rb.react-leg .rb-leg-l,
		.rb.react-leg .rb-leg-r,
		.rb.react-foot .rb-foot-l,
		.rb.react-foot .rb-foot-r,
		.rb.react-tummy .rb-tummy-gear,
		.rb.react-tummy .rb-tummy-dial {
			animation: none;
		}
	}
</style>
