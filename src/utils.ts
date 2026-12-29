const metricNameRegex = /^[a-zA-Z_:][a-zA-Z0-9_:]*$/;
const labelNameRegex = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

/**
 * Validate a metric name against the Prometheus data model.
 * @see https://prometheus.io/docs/concepts/data_model/#metric-names-and-labels
 */
export function validateMetricName(name: string) {
	if (!metricNameRegex.test(name)) {
		throw new Error(`Invalid metric name: "${name}"`);
	}
}

/**
 * Validate a label name against the Prometheus data model.
 * @see https://prometheus.io/docs/concepts/data_model/#metric-names-and-labels
 */
export function validateLabelName(name: string) {
	if (!labelNameRegex.test(name)) {
		throw new Error(`Invalid label name: "${name}"`);
	}
}

export function hashLabels(labels: Record<string, string | undefined>) {
	const entries = Object.entries(labels)
		.filter((entry): entry is [string, string] => entry[1] !== undefined)
		.sort(([nameA], [nameB]) => (nameA < nameB ? -1 : nameA > nameB ? 1 : 0));

	let hash = "";
	for (const [name, value] of entries) {
		hash += `${name.length}:${name}${value.length}:${value}`;
	}
	return hash;
}

export type LabelObject<L extends string = string> = Partial<Record<L, string>>;

export function parseMetricParams<L extends string>(
	param1: LabelObject<L> | number | undefined,
	param2: number | undefined,
	defaultValue: number,
) {
	const value = (typeof param1 === "object" ? param2 : param1) ?? defaultValue;
	const labels = typeof param1 === "object" ? param1 : ({} as LabelObject<L>);
	return [value, labels] as const;
}

export function startTimer<L extends string>(
	collectFunction: (labels: LabelObject<L>, value: number) => void,
	startLabels: LabelObject<L> = {},
) {
	const start = process.hrtime.bigint();
	return (endLabels: LabelObject<L> = {}) => {
		const delta = Number(process.hrtime.bigint() - start) / 1e9;
		collectFunction(Object.assign({}, startLabels, endLabels), delta);
		return delta;
	};
}

export function createHook<L extends string>(
	startHook: (labels: LabelObject<L>) => () => void,
	options?: { includeExceptions?: boolean },
) {
	// Used for wrapping a function
	function wrapper<F extends (...args: never[]) => unknown>(fn: F): F;
	// Used for wrapping a function, with extra labels to set
	function wrapper<F extends (...args: never[]) => unknown>(
		labels: LabelObject<L>,
		fn: F,
	): F;
	// Used for decorating class methods
	function wrapper(
		labels?: LabelObject<L>,
	): <T, R extends unknown[], V>(
		target: (this: T, ...args: R) => V,
		context: ClassMethodDecoratorContext<T, (this: T, ...args: R) => V>,
	) => (this: T, ...args: R) => V;
	function wrapper(
		param1?: LabelObject<L> | ((...args: unknown[]) => unknown),
		param2?: (...args: unknown[]) => unknown,
	) {
		const isWrapperMode =
			typeof param1 === "function" || typeof param2 === "function";
		const labels = (typeof param1 === "object" ? param1 : {}) as LabelObject<L>;

		if (isWrapperMode) {
			// biome-ignore lint/style/noNonNullAssertion: the overload sufficiently narrows this
			const func = typeof param1 === "function" ? param1 : param2!;
			return function (this: unknown, ...args: unknown[]) {
				const endHook = startHook(labels);
				try {
					const result = func.call(this, ...args);
					if (result instanceof Promise) {
						return result.then(
							(v) => {
								endHook();
								return v;
							},
							(e) => {
								if (options?.includeExceptions) endHook();
								throw e;
							},
						);
					}
					endHook();
					return result;
				} catch (error) {
					if (options?.includeExceptions) endHook();
					throw error;
				}
			};
		}

		return <T, R extends unknown[], V>(
			target: (this: T, ...args: R) => V,
			_context: ClassMethodDecoratorContext<T, (this: T, ...args: R) => V>,
		) =>
			function (this: T, ...args: R): V {
				const endHook = startHook({
					// This seems like a nice feature, but other client libraries don't do it
					// method: String(context.name),
					...labels,
				} as LabelObject<L>);
				try {
					const result = target.call(this, ...args);
					endHook();
					return result;
				} catch (error) {
					if (options?.includeExceptions) endHook();
					throw error;
				}
			};
	}

	return wrapper;
}

// https://stackoverflow.com/a/74213179
// biome-ignore lint/suspicious/noExplicitAny: intended
export function isIn<T>(values: readonly T[], x: any): x is T {
	return values.includes(x);
}
