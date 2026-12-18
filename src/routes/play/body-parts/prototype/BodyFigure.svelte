<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — round 2 realistic kid figure.
	 * Renders the generated `body.figure` die-cut WebP sticker with an SVG
	 * hotspot overlay (10 body parts) and visible honey/green/coral rings.
	 */
	import type { BodyPartId } from '#lib/body-parts.js';
	import { FIGURE_H, FIGURE_W } from '#lib/body-parts-prototype.js';

	interface Props {
		markPart?: BodyPartId | null;
		markKind?: 'correct' | 'wrong' | 'hint' | null;
		hoverPart?: BodyPartId | null;
		look?: boolean;
		interactive?: boolean;
		onpart?: (part: BodyPartId) => void;
		alt?: string;
		class?: string;
	}

	let {
		markPart = null,
		markKind = null,
		hoverPart = null,
		look = false,
		interactive = true,
		onpart,
		alt = 'Realistic friendly kid figure sticker',
		class: className = ''
	}: Props = $props();

	function partClass(part: BodyPartId): string {
		const list = ['bf-part'];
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

<div
	class="bf {className} {interactive ? 'interactive' : ''} {markKind === 'correct'
		? 'bf-correct'
		: ''} {markKind === 'wrong' ? 'bf-wrong' : ''} {look ? 'look' : ''}"
>
	<img
		class="bf-img"
		src="/stickers/body/figure.webp"
		width={FIGURE_W}
		height={FIGURE_H}
		{alt}
		draggable="false"
	/>
	<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_noninteractive_element_interactions -->
	<svg class="bf-hit" viewBox="0 0 {FIGURE_W} {FIGURE_H}" role="presentation" onclick={handleClick}>
		<!-- legs -->
		<g data-part="leg" class={partClass('leg')}>
			<rect x="58" y="300" width="59" height="148" fill="transparent" pointer-events="all" />
			<rect x="117" y="300" width="61" height="148" fill="transparent" pointer-events="all" />
			<rect class="bf-mark" x="62" y="304" width="52" height="140" rx="16" />
			<rect class="bf-mark" x="121" y="304" width="54" height="140" rx="16" />
		</g>

		<!-- feet -->
		<g data-part="foot" class={partClass('foot')}>
			<ellipse cx="68" cy="468" rx="40" ry="27" fill="transparent" pointer-events="all" />
			<ellipse cx="171" cy="467" rx="42" ry="27" fill="transparent" pointer-events="all" />
			<ellipse class="bf-mark" cx="68" cy="467" rx="36" ry="23" />
			<ellipse class="bf-mark" cx="171" cy="466" rx="38" ry="23" />
		</g>

		<!-- tummy / torso -->
		<g data-part="tummy" class={partClass('tummy')}>
			<rect
				x="64"
				y="150"
				width="108"
				height="150"
				rx="22"
				fill="transparent"
				pointer-events="all"
			/>
			<rect class="bf-mark" x="68" y="156" width="100" height="140" rx="20" />
		</g>

		<!-- arms -->
		<g data-part="arm" class={partClass('arm')}>
			<polygon
				points="84,154 50,172 36,204 58,228 78,196"
				fill="transparent"
				pointer-events="all"
			/>
			<polygon
				points="144,154 178,172 200,204 178,228 154,196"
				fill="transparent"
				pointer-events="all"
			/>
			<line
				x1="56"
				y1="214"
				x2="40"
				y2="292"
				stroke="transparent"
				stroke-width="32"
				stroke-linecap="round"
				pointer-events="all"
			/>
			<line
				x1="178"
				y1="214"
				x2="197"
				y2="292"
				stroke="transparent"
				stroke-width="32"
				stroke-linecap="round"
				pointer-events="all"
			/>
			<path class="bf-mark" d="M84,152 L48,176 L30,220 L26,290 L52,298 L62,226 L80,196 Z" />
			<path class="bf-mark" d="M152,152 L188,176 L206,220 L210,290 L184,298 L174,226 L156,196 Z" />
		</g>

		<!-- hands -->
		<g data-part="hand" class={partClass('hand')}>
			<ellipse cx="29" cy="316" rx="18" ry="26" fill="transparent" pointer-events="all" />
			<ellipse cx="209" cy="316" rx="18" ry="26" fill="transparent" pointer-events="all" />
			<ellipse class="bf-mark" cx="29" cy="316" rx="16" ry="24" />
			<ellipse class="bf-mark" cx="209" cy="316" rx="16" ry="24" />
		</g>

		<!-- head + neck -->
		<g data-part="head" class={partClass('head')}>
			<ellipse cx="114" cy="76" rx="58" ry="68" fill="transparent" pointer-events="all" />
			<ellipse cx="114" cy="146" rx="16" ry="12" fill="transparent" pointer-events="all" />
			<ellipse class="bf-mark" cx="114" cy="76" rx="56" ry="66" />
		</g>

		<!-- ears -->
		<g data-part="ear" class={partClass('ear')}>
			<ellipse cx="66" cy="96" rx="15" ry="17" fill="transparent" pointer-events="all" />
			<ellipse cx="172" cy="96" rx="15" ry="17" fill="transparent" pointer-events="all" />
			<ellipse class="bf-mark" cx="66" cy="96" rx="13" ry="15" />
			<ellipse class="bf-mark" cx="172" cy="96" rx="13" ry="15" />
		</g>

		<!-- eyes -->
		<g data-part="eye" class={partClass('eye')}>
			<ellipse cx="94" cy="91" rx="16" ry="15" fill="transparent" pointer-events="all" />
			<ellipse cx="135" cy="91" rx="16" ry="15" fill="transparent" pointer-events="all" />
			<ellipse class="bf-mark" cx="94" cy="91" rx="15" ry="14" />
			<ellipse class="bf-mark" cx="135" cy="91" rx="15" ry="14" />
		</g>

		<!-- nose -->
		<g data-part="nose" class={partClass('nose')}>
			<ellipse cx="114" cy="104" rx="11" ry="10" fill="transparent" pointer-events="all" />
			<ellipse class="bf-mark" cx="114" cy="104" rx="13" ry="12" />
		</g>

		<!-- mouth -->
		<g data-part="mouth" class={partClass('mouth')}>
			<ellipse cx="114" cy="118" rx="23" ry="11" fill="transparent" pointer-events="all" />
			<ellipse class="bf-mark" cx="114" cy="118" rx="25" ry="12" />
		</g>

		<rect class="bf-look-ring" x="4" y="4" width="228" height="504" rx="24" />
	</svg>
</div>

<style>
	.bf {
		position: relative;
		width: 100%;
		aspect-ratio: 236 / 512;
	}

	.bf-img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
		-webkit-user-drag: none;
		filter: drop-shadow(0 0.45rem 0.7rem rgba(90, 62, 34, 0.24));
	}

	.bf-hit {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.interactive [data-part] {
		cursor: pointer;
	}

	.bf-mark {
		opacity: 0;
		fill: none;
		stroke: transparent;
		stroke-width: 4;
		stroke-linecap: round;
		stroke-linejoin: round;
		pointer-events: none;
		transition: opacity 120ms ease;
	}

	.part-hover .bf-mark {
		opacity: 1;
		stroke: #f5a623;
		filter: drop-shadow(0 0 4px rgba(245, 166, 35, 0.85));
	}

	.mark-hint .bf-mark {
		opacity: 1;
		stroke: #f5a623;
		filter: drop-shadow(0 0 5px rgba(245, 166, 35, 0.9));
		animation: bf-hint 1.1s ease-in-out infinite;
	}

	.mark-correct .bf-mark {
		opacity: 1;
		stroke: #3f9f4a;
		stroke-width: 4.5;
		filter: drop-shadow(0 0 5px rgba(103, 185, 106, 0.85));
	}

	.mark-wrong .bf-mark {
		opacity: 1;
		stroke: #e4574f;
		stroke-width: 4.5;
		filter: drop-shadow(0 0 5px rgba(228, 87, 79, 0.75));
		animation: bf-ring-shake 420ms ease;
	}

	.bf-look-ring {
		opacity: 0;
		fill: none;
		stroke: #f5a623;
		stroke-width: 3;
		stroke-dasharray: 8 6;
		pointer-events: none;
	}

	.bf.look .bf-look-ring {
		opacity: 0.9;
		animation: bf-hint 1.6s ease-in-out infinite;
	}

	.bf.bf-correct .bf-img {
		animation: bf-hop 420ms ease;
	}

	.bf.bf-wrong .bf-img {
		animation: bf-wobble 420ms ease;
	}

	@keyframes bf-hop {
		0%,
		100% {
			transform: translateY(0);
		}
		45% {
			transform: translateY(-6px);
		}
	}

	@keyframes bf-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		25% {
			transform: translateX(-4px) rotate(-1.2deg);
		}
		50% {
			transform: translateX(4px) rotate(1.2deg);
		}
		75% {
			transform: translateX(-3px) rotate(-0.8deg);
		}
	}

	@keyframes bf-hint {
		0%,
		100% {
			opacity: 0.5;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes bf-ring-shake {
		0%,
		100% {
			transform: translateX(0);
		}
		25% {
			transform: translateX(-3px);
		}
		50% {
			transform: translateX(3px);
		}
		75% {
			transform: translateX(-2px);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.bf-mark {
			transition: none;
		}
		.bf.bf-correct .bf-img,
		.bf.bf-wrong .bf-img,
		.mark-hint .bf-mark,
		.mark-wrong .bf-mark,
		.bf.look .bf-look-ring {
			animation: none;
		}
	}
</style>
