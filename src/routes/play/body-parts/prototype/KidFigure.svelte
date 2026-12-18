<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — friendly kid figure for Body parts mechanics round 1.
	 * Temporary inline SVG (realistic 3D film body stickers come in the
	 * iteration round). Every body part is a tappable <g data-part="...">.
	 */
	import type { BodyPartId } from '#lib/body-parts.js';

	interface Props {
		markPart?: BodyPartId | null;
		markKind?: 'correct' | 'wrong' | 'hint' | null;
		hoverPart?: BodyPartId | null;
		interactive?: boolean;
		onpart?: (part: BodyPartId) => void;
	}

	let {
		markPart = null,
		markKind = null,
		hoverPart = null,
		interactive = true,
		onpart
	}: Props = $props();

	function partClass(part: BodyPartId): string {
		const list = ['kp-part'];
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
	class="kp {interactive ? 'interactive' : ''}"
	role="img"
	aria-label="Friendly kid figure"
	onclick={handleClick}
>
	<ellipse cx="150" cy="415" rx="86" ry="11" fill="rgba(90, 62, 34, 0.12)" />

	<!-- legs -->
	<g data-part="leg" class={partClass('leg')}>
		<line
			x1="130"
			y1="318"
			x2="123"
			y2="384"
			stroke="transparent"
			stroke-width="52"
			pointer-events="all"
		/>
		<line
			x1="170"
			y1="318"
			x2="177"
			y2="384"
			stroke="transparent"
			stroke-width="52"
			pointer-events="all"
		/>
		<line
			x1="130"
			y1="318"
			x2="123"
			y2="384"
			stroke="#d79a6e"
			stroke-width="29"
			stroke-linecap="round"
		/>
		<line
			x1="170"
			y1="318"
			x2="177"
			y2="384"
			stroke="#d79a6e"
			stroke-width="29"
			stroke-linecap="round"
		/>
		<line
			x1="130"
			y1="318"
			x2="123"
			y2="384"
			stroke="#f5c8a2"
			stroke-width="23"
			stroke-linecap="round"
		/>
		<line
			x1="170"
			y1="318"
			x2="177"
			y2="384"
			stroke="#f5c8a2"
			stroke-width="23"
			stroke-linecap="round"
		/>
	</g>

	<!-- feet -->
	<g data-part="foot" class={partClass('foot')}>
		<ellipse cx="116" cy="399" rx="39" ry="23" fill="transparent" pointer-events="all" />
		<ellipse cx="184" cy="399" rx="39" ry="23" fill="transparent" pointer-events="all" />
		<ellipse cx="116" cy="398" rx="30" ry="15" fill="#6f8fd8" stroke="#4c6bb4" stroke-width="3" />
		<ellipse cx="184" cy="398" rx="30" ry="15" fill="#6f8fd8" stroke="#4c6bb4" stroke-width="3" />
		<path
			d="M91,404 Q116,415 145,403"
			stroke="#fff"
			stroke-width="5"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M209,404 Q184,415 155,403"
			stroke="#fff"
			stroke-width="5"
			stroke-linecap="round"
			fill="none"
		/>
		<circle cx="112" cy="392" r="2.4" fill="#fff" />
		<circle cx="120" cy="392" r="2.4" fill="#fff" />
		<circle cx="180" cy="392" r="2.4" fill="#fff" />
		<circle cx="188" cy="392" r="2.4" fill="#fff" />
	</g>

	<!-- arms -->
	<g data-part="arm" class={partClass('arm')}>
		<line
			x1="104"
			y1="196"
			x2="66"
			y2="256"
			stroke="transparent"
			stroke-width="48"
			pointer-events="all"
		/>
		<line
			x1="196"
			y1="196"
			x2="234"
			y2="256"
			stroke="transparent"
			stroke-width="48"
			pointer-events="all"
		/>
		<line
			x1="104"
			y1="196"
			x2="66"
			y2="256"
			stroke="#d79a6e"
			stroke-width="31"
			stroke-linecap="round"
		/>
		<line
			x1="196"
			y1="196"
			x2="234"
			y2="256"
			stroke="#d79a6e"
			stroke-width="31"
			stroke-linecap="round"
		/>
		<line
			x1="104"
			y1="196"
			x2="66"
			y2="256"
			stroke="#f5c8a2"
			stroke-width="25"
			stroke-linecap="round"
		/>
		<line
			x1="196"
			y1="196"
			x2="234"
			y2="256"
			stroke="#f5c8a2"
			stroke-width="25"
			stroke-linecap="round"
		/>
	</g>

	<!-- shorts (decor, taps fall through to the legs) -->
	<g pointer-events="none">
		<path
			d="M104,290 H196 L202,334 Q178,342 152,334 L150,312 L148,334 Q122,342 98,334 Z"
			fill="#4f9f8a"
			stroke="#367a68"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path d="M150,300 V326" stroke="#367a68" stroke-width="2.5" stroke-linecap="round" />
	</g>

	<!-- torso / tummy -->
	<g data-part="tummy" class={partClass('tummy')}>
		<rect x="98" y="164" width="104" height="144" rx="34" fill="transparent" pointer-events="all" />
		<rect
			x="100"
			y="166"
			width="100"
			height="140"
			rx="32"
			fill="#ffd66e"
			stroke="#dfa93b"
			stroke-width="3"
		/>
		<ellipse cx="150" cy="254" rx="34" ry="33" fill="#ffe9a8" stroke="#f0cf85" stroke-width="2.5" />
		<ellipse cx="150" cy="256" rx="4" ry="4.5" fill="#e8b866" />
		<path
			d="M126,171 Q150,186 174,171"
			fill="none"
			stroke="#dfa93b"
			stroke-width="3"
			stroke-linecap="round"
		/>
	</g>

	<!-- hands -->
	<g data-part="hand" class={partClass('hand')}>
		<circle cx="54" cy="272" r="30" fill="transparent" pointer-events="all" />
		<circle cx="246" cy="272" r="30" fill="transparent" pointer-events="all" />
		<circle cx="54" cy="272" r="18" fill="#f5c8a2" stroke="#d79a6e" stroke-width="3" />
		<circle cx="246" cy="272" r="18" fill="#f5c8a2" stroke="#d79a6e" stroke-width="3" />
		<ellipse cx="64" cy="264" rx="6" ry="7.5" fill="#f5c8a2" stroke="#d79a6e" stroke-width="2.5" />
		<ellipse cx="236" cy="264" rx="6" ry="7.5" fill="#f5c8a2" stroke="#d79a6e" stroke-width="2.5" />
	</g>

	<!-- head (neck, hair, scalp, cheeks) -->
	<g data-part="head" class={partClass('head')}>
		<circle cx="150" cy="90" r="62" fill="transparent" pointer-events="all" />
		<rect
			x="136"
			y="140"
			width="28"
			height="38"
			rx="12"
			fill="#f5c8a2"
			stroke="#d79a6e"
			stroke-width="3"
		/>
		<circle cx="150" cy="90" r="62" fill="#f7cba4" stroke="#dba07a" stroke-width="3" />
		<path
			d="M88,86 Q92,25 150,25 Q208,25 212,86 Q197,57 168,53 Q150,70 121,53 Q101,60 88,86 Z"
			fill="#6d432b"
			stroke="#563220"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<circle cx="112" cy="116" r="9" fill="#f4a3a3" opacity="0.5" />
		<circle cx="188" cy="116" r="9" fill="#f4a3a3" opacity="0.5" />
	</g>

	<!-- ears (in front of the head edge for easy tapping) -->
	<g data-part="ear" class={partClass('ear')}>
		<circle cx="82" cy="98" r="21" fill="transparent" pointer-events="all" />
		<circle cx="218" cy="98" r="21" fill="transparent" pointer-events="all" />
		<circle cx="82" cy="98" r="17" fill="#f5c8a2" stroke="#d79a6e" stroke-width="3" />
		<circle cx="218" cy="98" r="17" fill="#f5c8a2" stroke="#d79a6e" stroke-width="3" />
		<path
			d="M76,94 Q83,102 88,108"
			fill="none"
			stroke="#d79a6e"
			stroke-width="2.5"
			stroke-linecap="round"
		/>
		<path
			d="M224,94 Q217,102 212,108"
			fill="none"
			stroke="#d79a6e"
			stroke-width="2.5"
			stroke-linecap="round"
		/>
	</g>

	<!-- eyes -->
	<g data-part="eye" class={partClass('eye')}>
		<circle cx="126" cy="94" r="20" fill="transparent" pointer-events="all" />
		<circle cx="174" cy="94" r="20" fill="transparent" pointer-events="all" />
		<ellipse cx="126" cy="94" rx="14" ry="16" fill="#ffffff" stroke="#d9b08c" stroke-width="2" />
		<ellipse cx="174" cy="94" rx="14" ry="16" fill="#ffffff" stroke="#d9b08c" stroke-width="2" />
		<circle cx="128" cy="96" r="7.5" fill="#4a3228" />
		<circle cx="176" cy="96" r="7.5" fill="#4a3228" />
		<circle cx="125" cy="93" r="2.5" fill="#ffffff" />
		<circle cx="173" cy="93" r="2.5" fill="#ffffff" />
		<path
			d="M114,76 Q125,71 137,75"
			fill="none"
			stroke="#6d432b"
			stroke-width="2.6"
			stroke-linecap="round"
		/>
		<path
			d="M163,75 Q175,71 186,76"
			fill="none"
			stroke="#6d432b"
			stroke-width="2.6"
			stroke-linecap="round"
		/>
	</g>

	<!-- nose -->
	<g data-part="nose" class={partClass('nose')}>
		<circle cx="150" cy="114" r="14" fill="transparent" pointer-events="all" />
		<ellipse
			cx="150"
			cy="114"
			rx="9.5"
			ry="7.5"
			fill="#e8a97e"
			stroke="#c9855b"
			stroke-width="2.5"
		/>
		<circle cx="147" cy="113" r="1.6" fill="#a5633d" />
		<circle cx="153" cy="113" r="1.6" fill="#a5633d" />
	</g>

	<!-- mouth -->
	<g data-part="mouth" class={partClass('mouth')}>
		<ellipse cx="150" cy="134" rx="24" ry="12" fill="transparent" pointer-events="all" />
		<path
			d="M131,130 Q150,153 169,130 Q150,137 131,130 Z"
			fill="#c95b4f"
			stroke="#a8463c"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<ellipse cx="150" cy="141" rx="7" ry="3.5" fill="#f08a8a" />
	</g>
</svg>

<style>
	.kp {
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
		animation: kp-pulse 1s ease-in-out infinite;
	}

	.mark-correct {
		filter: drop-shadow(0 0 6px #67b96a) drop-shadow(0 0 11px rgba(103, 185, 106, 0.75));
	}

	.mark-wrong {
		filter: drop-shadow(0 0 6px #e4574f);
		animation: kp-shake 420ms ease;
	}

	@keyframes kp-pulse {
		50% {
			filter: drop-shadow(0 0 11px rgba(245, 166, 35, 0.95));
		}
	}

	@keyframes kp-shake {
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

	@media (prefers-reduced-motion: reduce) {
		.mark-hint,
		.mark-wrong {
			animation: none;
		}
	}
</style>
