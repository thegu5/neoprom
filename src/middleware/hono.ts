// import type { Context, ExecutionContext } from "hono";
import { createMiddleware } from "hono/factory";
import { routePath } from "hono/route";
import {
	createMiddlewareHelper,
	type PrometheusOptions,
	UNMATCHED_ROUTE,
} from "./utils.ts";

export type { PrometheusOptions };

export function prometheus(options: PrometheusOptions = {}) {
	const helper = createMiddlewareHelper(options);
	return createMiddleware(async (c, next) => {
		if (helper.isMetricsRequest(c.req.method, c.req.path)) {
			const { body, contentType } = await helper.renderMetrics(
				c.req.header("Accept"),
			);
			return c.body(body, 200, { "Content-Type": contentType });
		}

		const end = helper.startRequest();
		let status = 500; // if next() throws, the server will respond with a 500
		try {
			await next();
			status = c.res.status;
		} finally {
			end({
				method: c.req.method,
				route: routePath(c) || UNMATCHED_ROUTE,
				status,
				ok: String(status >= 200 && status < 300),
			});
		}
	});
}

// function afterResponse(c: Context, func: (...args: unknown[]) => unknown) {
// 	const run = async () => {
// 		try {
// 			await func();
// 		} catch (err) {
// 			console.error("Error when recording http request metrics", err);
// 		}
// 	};
//
// 	const outgoing = c.env?.outgoing as
// 		| import("node:http").ServerResponse
// 		| undefined;
// 	if (outgoing) {
// 		if (outgoing.writableFinished || outgoing.destroyed) {
// 			void run();
// 		} else {
// 			outgoing.once("close", () => void run());
// 		}
// 		return;
// 	}
//
// 	let executionCtx: ExecutionContext | undefined;
// 	try {
// 		executionCtx = c.executionCtx;
// 	} catch {}
// 	if (executionCtx) {
// 		executionCtx.waitUntil(run());
// 	} else {
// 		void run();
// 	}
// }
