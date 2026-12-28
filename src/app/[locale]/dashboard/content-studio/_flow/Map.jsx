import { Check, ChevronLeft, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AGENTS } from './agents';

const SAY = { done: 'خلص', work: 'شغال', you: 'دورك', fail: 'وقف', next: 'اللي عليه الدور', plan: 'في الدور', skip: 'مش محتاجها', wait: 'لسه' };

/** The whole line of work in one row: where it is now, and what every step hands to the next. */
export default function Map({ out, job, pick, onPick, who, connect }) {
	return (
		<ol className="cs-map" aria-label="خطوات الشغل">
			{AGENTS.map(([k, name, Icon, , gives], i) => {
				const state = out[k];
				const Box = onPick ? 'button' : 'div';
				const w = who?.[k];
				return (
					<li key={k} className={cn('cs-map__item', `is-${state}`)}>
						<Box {...(onPick ? { type: 'button', onClick: () => onPick(k), 'aria-current': pick === k ? 'step' : undefined } : {})} className="cs-map__box">
							<span className="cs-map__icon" aria-hidden>{state === 'done' ? <Check /> : state === 'skip' ? <Minus /> : <Icon />}</span>
							<b className="cs-map__name">{name}</b>
							<span className="cs-map__say">{state === 'work' && job?.progress ? `${job.progress}%` : SAY[state]}</span>
							{state !== 'skip' && <span className="cs-map__gives">بيطلع منها: {gives}</span>}
						</Box>
						{w && state !== 'skip' && <span className="cs-map__who">{w.who || 'تجريبي'}{(!w.who || w.soft) && w.need && connect && <button type="button" onClick={() => connect(w.need === 'meta' ? ['meta', 'buffer'] : [w.need])}>وصّله</button>}</span>}
						{i < AGENTS.length - 1 && <ChevronLeft className="cs-map__next" aria-hidden />}
					</li>
				);
			})}
		</ol>
	);
}
