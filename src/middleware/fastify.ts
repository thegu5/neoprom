import type { FastifyPluginAsync } from "fastify";
import {
	createMiddlewareHelper,
	type PrometheusOptions,
	UNMATCHED_ROUTE,
} from "./utils.ts";

export type { PrometheusOptions };

const END_TIMING = Symbol("@gu5/neoprom/fastify:endTiming");
const METRICS_ROUTE = Symbol("@gu5/neoprom/fastify:metricsRoute");

declare module "fastify" {
	interface FastifyContextConfig {
		[METRICS_ROUTE]?: true;
	}

	interface FastifyRequest {
		[END_TIMING]: ReturnType<
			ReturnType<typeof createMiddlewareHelper>["startRequest"]
		> | null;
	}
}

export const prometheus: FastifyPluginAsync<PrometheusOptions> = async (
	fastify,
	options,
) => {
	const helper = createMiddlewareHelper(options);

	fastify.get(
		options.metricsPath ?? "/metrics",
		{ config: { [METRICS_ROUTE]: true } },
		async (req, res) => {
			const { body, contentType } = await helper.renderMetrics(
				req.headers.accept,
			);
			res.header("content-type", contentType);
			return res.send(body);
		},
	);

	fastify.decorateRequest(END_TIMING, null);

	fastify.addHook("onRequest", async (req) => {
		if (req.routeOptions.config?.[METRICS_ROUTE]) return;
		req[END_TIMING] = helper.startRequest();
	});

	fastify.addHook("onResponse", async (req, res) => {
		req[END_TIMING]?.({
			method: req.method,
			route: req.routeOptions.url ?? UNMATCHED_ROUTE,
			status: res.statusCode,
			ok: String(res.statusCode >= 200 && res.statusCode < 300),
		});
	});
};

Object.assign(prometheus, {
	[Symbol.for("skip-override")]: true,
	[Symbol.for("fastify.display-name")]: "@gu5/neoprom/fastify",
	[Symbol.for("plugin-meta")]: {
		name: "@gu5/neoprom/fastify",
		fastify: ">=5.0.0",
	},
});
