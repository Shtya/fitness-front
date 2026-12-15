const GLASS = 'grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-t-white/45 border-s-white/35 border-e-[rgba(15,48,120,0.25)] border-b-[rgba(15,48,120,0.35)] bg-white/15 text-white';

/** Round-cornered glass button for the actions of a phone header. */
export function PhoneHeroButton({ icon: Icon, label, className = '', ...rest }) {
	return (
		<button type='button' aria-label={label} title={label} className={`${GLASS} transition active:scale-95 ${className}`} {...rest}>
			<Icon size={18} strokeWidth={2} />
		</button>
	);
}

/** The gradient header phones show on top of a page. `tabs`: [{ id, label, badge }]. */
export default function PhoneHero({ icon: Icon, title, subtitle, actions, tabs, activeTab, onTab, tabsLabel }) {
	return (
		<div className='m-[5px] rounded-3xl shadow-[5px_7px_14px_color-mix(in_srgb,var(--color-primary-900)_45%,transparent)]'>
			<div
				className='relative overflow-hidden rounded-3xl border-[1.5px] border-t-white/40 border-s-white/30 border-e-[rgba(15,34,128,0.35)] border-b-[rgba(15,34,128,0.45)]'
				style={{ background: 'linear-gradient(135deg, var(--color-gradient-from), var(--color-primary-700), var(--color-gradient-via))' }}
			>
				<div className='pointer-events-none absolute -start-16 -top-10 h-[200px] w-[200px] rounded-full bg-white/[0.06]' />
				<div className='relative flex items-center gap-3 p-4'>
					<div className={GLASS}><Icon size={20} strokeWidth={2} /></div>
					<div className='min-w-0 flex-1'>
						<h1 className='truncate text-xl font-black leading-7 text-white ltr:tracking-[-0.3px]'>{title}</h1>
						{subtitle ? <p className='mt-0.5 truncate text-[11px] font-medium text-white/70'>{subtitle}</p> : null}
					</div>
					{actions}
				</div>
				{tabs?.length ? (
					<nav aria-label={tabsLabel} className='relative mx-4 flex gap-1.5 border-t border-white/20 pb-3 pt-2.5'>
						{tabs.map(tab => {
							const on = activeTab === tab.id;
							return (
								<button
									key={tab.id}
									type='button'
									onClick={() => onTab(tab.id)}
									aria-current={on ? 'page' : undefined}
									className={`flex h-9 min-w-0 flex-1 items-center justify-center gap-1 rounded-2xl border px-2 text-[11.5px] font-bold ${on ? 'border-white/90 bg-white text-(--color-primary-700) shadow-[2px_4px_7px_rgba(30,58,138,0.35)]' : 'border-white/30 bg-white/10 text-white/80'}`}
								>
									<span className='truncate'>{tab.label}</span>
									{tab.badge ? <span className={`rounded-full px-1.5 text-[10px] tabular-nums ${on ? 'bg-(--color-primary-50) text-(--color-primary-700)' : 'bg-white/20 text-white'}`}>{tab.badge}</span> : null}
								</button>
							);
						})}
					</nav>
				) : null}
			</div>
		</div>
	);
}
