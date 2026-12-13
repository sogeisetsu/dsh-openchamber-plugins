/**
 * dsh-composer-draft-refine — Client half.
 *
 * Scaffold slice: the composer sparkle button lands in the next slice.
 * This stub only registers the locale dictionary so the bundle enters the
 * Client boot graph and installs cleanly in the meantime.
 */

window.__ModuleLoader__.load({
	id: "dsh-composer-draft-refine",
	factory() {
		const NS = "composerDraftRefine";

		const DICTS = {
			en: {
				title: "Refine draft",
			},
			zh: {
				title: "优化草稿",
			},
		};

		return {
			inject: ["locale"],
			apply(ctx) {
				try {
					ctx.effect(() => ctx.locale.register(NS, DICTS));
				} catch {
					// dictionary registration must never block activation
				}
			},
		};
	},
});
